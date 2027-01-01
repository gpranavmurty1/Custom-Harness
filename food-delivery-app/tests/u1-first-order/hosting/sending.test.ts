import {
  chmodSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  truncateSync,
  utimesSync,
  writeFileSync,
} from 'node:fs';
import { join, resolve } from 'node:path';
import { text } from 'node:stream/consumers';
import { generateIdentity, identityToRecipient } from 'age-encryption';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { createStorage, oldestOfEach, type Storage } from '../../../hosting/amazon/storage.ts';
import { keepChange } from '../../../hosting/backups/keep-change.ts';
import { openLocked } from '../../../hosting/backups/locking.ts';
import { finishedCopies } from '../../../hosting/backups/restore.ts';
import { createSender, MOST_WAITING, type Sender } from '../../../hosting/backups/sender.ts';
import {
  readBackupSecrets,
  readBackupSettings,
  type BackupSettings,
} from '../../../hosting/backups/settings.ts';
import { newKey } from '../../../server/platform/locker.ts';
import { readSenderState } from '../../../server/platform/sender-state.ts';
import { createAmazonStandIn, SURROUNDINGS, type AmazonStandIn } from '../support/amazon.ts';
import { createTestClock, DAY, HOUR, type TestClock } from '../support/test-clock.ts';

let folder: string;
let clock: TestClock;
let amazon: AmazonStandIn;
let settings: BackupSettings;
let backups: Storage;
let sender: Sender;
let key: string;
let said: string[];

beforeEach(async () => {
  folder = resolve(import.meta.dirname, '../../../.local', `sending-${newKey()}`);
  mkdirSync(join(folder, 'sign-ins'), { recursive: true });
  key = await generateIdentity();
  clock = createTestClock();
  amazon = createAmazonStandIn(clock);
  settings = {
    backups: SURROUNDINGS.BACKUPS,
    securityRecords: SURROUNDINGS.RECORDS,
    region: 'ap-south-1',
    lockFor: [await identityToRecipient(key)],
    waitingFolder: join(folder, 'waiting'),
    stateFolder: join(folder, 'state'),
    signInsFolder: join(folder, 'sign-ins'),
    visitsFolder: join(folder, 'visits'),
    installerMemoryFile: join(folder, 'memory.json'),
    copyDatabase: ['/bin/echo', 'the whole database'],
    readVisits: ['/bin/echo', 'visits since SINCE'],
  };
  backups = createStorage(amazon.amazon, settings.backups);
  said = [];
  startSender();
});
afterEach(() => {
  rmSync(folder, { recursive: true, force: true });
});

function startSender(): void {
  sender = createSender({
    settings,
    clock,
    backups,
    securityRecords: createStorage(amazon.amazon, settings.securityRecords),
    say: (words) => said.push(words),
  });
}
/** A change file that waits, as `keepChange` leaves it. */
function waits(name: string, minute: number): void {
  const path = join(settings.waitingFolder, 'changes', `77_${name}.gz.age`);
  writeFileSync(path, name);
  const at = new Date(clock.now().getTime() + minute * 60_000);
  utimesSync(path, at, at);
}
const waiting = (): string[] => readdirSync(join(settings.waitingFolder, 'changes')).sort();
const sent = (storage = 'backups'): string[] => amazon.files(storage).map(({ name }) => name);
const state = () => readSenderState(join(settings.stateFolder, 'state.json'));
async function contentOf(storage: Storage, beginning: string): Promise<string[]> {
  const files = await storage.versions(beginning);
  return Promise.all(
    files.map(async (file) => text(await openLocked(await storage.read(file), key))),
  );
}

test('Changes leave oldest first, and go from the disk only after they were confirmed', async () => {
  waits('B', 2);
  waits('A', 3);
  waits('C', 1);
  amazon.broken.add('storage');
  await sender.round();
  expect(waiting()).toHaveLength(3);
  expect(state()).toMatchObject({ sentUpTo: null, waitingBytes: 3 });
  expect(said.join()).toContain('Sending failed');

  amazon.broken.clear();
  await sender.round();
  expect(waiting()).toEqual([]);
  expect(sent()).toEqual(['changes/77/C.gz.age', 'changes/77/B.gz.age', 'changes/77/A.gz.age']);
  expect(state()).toMatchObject({
    sentUpTo: new Date(clock.now().getTime() + 180_000).toISOString(),
    waitingBytes: 0,
  });
});

test('A full copy counts only with its note, which follows every change before it', async () => {
  waits('A', 0);
  await sender.fullCopyIfDue();
  expect(await finishedCopies(backups)).toEqual([]);
  expect(state()?.fullBackupAt ?? null).toBeNull();
  await sender.round();
  expect(sent().at(-2)).toBe('changes/77/A.gz.age');
  expect(sent().at(-1)).toMatch(/finished\.json$/);
  const [copy] = await finishedCopies(backups);
  expect(copy?.at).toEqual(clock.now());
  expect(state()?.fullBackupAt).toBe(clock.now().toISOString());
  expect(await contentOf(backups, 'full/2027-01-04T19-00-00/database')).toEqual([
    'the whole database\n',
  ]);

  // The next one at 5:15 in India, and not before.
  const count = sent().length;
  clock.set('2027-01-05T05:14:00+05:30');
  await sender.fullCopyIfDue();
  expect(sent()).toHaveLength(count);
  clock.set('2027-01-05T05:15:00+05:30');
  await sender.fullCopyIfDue();
  expect(sent()).toHaveLength(count + 1);
});

test('The sender can open a change, although PostgreSQL keeps the files of its commands to itself', async () => {
  const databaseFolder = join(folder, 'database');
  mkdirSync(join(databaseFolder, 'global'), { recursive: true });
  writeFileSync(join(databaseFolder, 'global/pg_control'), Buffer.from([77, 0, 0, 0, 0, 0, 0, 0]));
  writeFileSync(join(databaseFolder, 'change'), 'content');
  // This is the rule under which PostgreSQL starts its commands.
  const before = process.umask(0o077);
  try {
    await keepChange({
      settings,
      databaseFolder,
      path: 'change',
      name: '000000010000000000000001',
    });
  } finally {
    process.umask(before);
  }
  const [name = ''] = waiting();
  const { mode } = statSync(join(settings.waitingFolder, 'changes', name));
  // Its own account and its group, to which the sender belongs. Nobody else.
  expect((mode & 0o777).toString(8)).toBe('640');
  await sender.round();
  expect(await contentOf(backups, 'changes/')).toEqual(['content']);
});

test('A full copy that fails in the middle is never sent, and is tried again 5 minutes later', async () => {
  settings.copyDatabase = ['/bin/sh', '-c', 'echo half; echo broken >&2; exit 1'];
  startSender();
  await sender.fullCopyIfDue();
  await sender.round();
  expect(said.join()).toContain('The full copy failed');
  expect(sent()).toEqual([]);
  expect(readdirSync(join(settings.waitingFolder, 'others'))).toEqual([]);
  settings.copyDatabase = ['/bin/echo', 'whole'];
  await sender.fullCopyIfDue();
  expect(sent()).toEqual([]);
  clock.forward(5 * 60_000);
  await sender.fullCopyIfDue();
  expect(sent()).toHaveLength(1);
});

test('At 5 GB of waiting changes, orders come first, and a new full copy follows', async () => {
  await sender.fullCopyIfDue();
  await sender.round();
  const databaseFolder = join(folder, 'database');
  mkdirSync(join(databaseFolder, 'global'), { recursive: true });
  writeFileSync(join(databaseFolder, 'global/pg_control'), Buffer.from([77, 0, 0, 0, 0, 0, 0, 0]));
  writeFileSync(join(databaseFolder, 'change'), 'content');
  const keep = (name: string): Promise<void> =>
    keepChange({ settings, databaseFolder, path: 'change', name });
  await keep('000000010000000000000001');
  expect(waiting()).toEqual(['77_000000010000000000000001.gz.age']);
  await expect(keep('../../somewhere')).rejects.toThrow('not the name of a change file');

  // This file only says that it is so large. It takes no room.
  truncateSync(join(settings.waitingFolder, 'changes', waiting()[0] ?? ''), MOST_WAITING);
  amazon.broken.add('storage');
  await sender.round();
  expect(waiting()).toEqual([]);
  expect(state()?.threwAwayAt).toBe(clock.now().toISOString());
  await keep('000000010000000000000002');
  expect(waiting()).toEqual([]);

  // The place answers again: changes are kept again, and the next full copy does not wait for 5:15.
  amazon.broken.clear();
  clock.forward(HOUR);
  await sender.round();
  await keep('000000010000000000000003');
  expect(waiting()).toHaveLength(1);
  await sender.fullCopyIfDue();
  await sender.round();
  expect(state()?.fullBackupAt).toBe(clock.now().toISOString());
});

test('NFR6.7: sign-ins and visits are copied once an hour, and only when something is new', async () => {
  const day = '2027-01-04';
  writeFileSync(join(settings.signInsFolder, `sign-ins-${day}.jsonl`), 'one\n');
  writeFileSync(join(settings.signInsFolder, 'sign-ins-2026-12-01.jsonl'), 'long ago\n');
  settings.readVisits = ['/bin/echo', 'since SINCE'];
  await sender.copyRecords();
  await sender.copyRecords();
  const records = createStorage(amazon.amazon, settings.securityRecords);
  expect(await contentOf(records, 'sign-ins/')).toEqual(['one\n']);
  expect(await contentOf(records, 'visits/')).toEqual([
    `since @${clock.now().getTime() / 1000 - 3600}\n`,
  ]);
  settings.readVisits = ['/usr/bin/true'];
  clock.forward(HOUR);
  await sender.copyRecords();
  expect(sent('records')).toHaveLength(2);
  writeFileSync(join(settings.signInsFolder, `sign-ins-${day}.jsonl`), 'one\ntwo\n');
  clock.forward(HOUR);
  await sender.copyRecords();
  expect(sent('records')).toHaveLength(3);
  expect(sent('records').every((name) => name.includes(day))).toBe(true);
});

test("R-18: the installer's memory is sent whenever it changed, and with each full copy", async () => {
  writeFileSync(settings.installerMemoryFile, 'first');
  await sender.copyRecords();
  await sender.copyRecords();
  expect(await contentOf(backups, 'installer/')).toEqual(['first']);
  clock.forward(1_000);
  writeFileSync(settings.installerMemoryFile, 'second');
  await sender.copyRecords();
  expect(await contentOf(backups, 'installer/')).toHaveLength(2);
  clock.forward(DAY);
  await sender.fullCopyIfDue();
  await sender.copyRecords();
  expect(await contentOf(backups, 'installer/')).toHaveLength(3);
});

test('A second file under an old name changes nothing: the first one counts', async () => {
  const at = clock.now();
  amazon.put('backups', 'changes/77/A &+ü.gz.age', 'real', at);
  for (let minute = 1; minute < 5; minute += 1) {
    amazon.put('backups', 'changes/77/A &+ü.gz.age', 'false', new Date(at.getTime() + minute));
  }
  const versions = await backups.versions('changes/');
  expect(versions).toHaveLength(5);
  const first = oldestOfEach(versions).get('changes/77/A &+ü.gz.age');
  expect(first?.at).toEqual(at);
  if (first === undefined) return;
  expect(await text((await backups.read(first)) as never)).toBe('real');
  await expect(backups.delete(first)).rejects.toThrow('AccessDenied');
  expect(await backups.lockedUntil(first)).toEqual(new Date(at.getTime() + 8 * DAY));
});

test('Settings with mistakes are refused, and so are secrets that others can read', async () => {
  const file = join(folder, 'settings.json');
  writeFileSync(file, JSON.stringify({ ...settings, lockFor: [] }));
  await expect(readBackupSettings(file)).rejects.toThrow('lockFor');
  writeFileSync(file, JSON.stringify(settings));
  expect(await readBackupSettings(file)).toEqual(settings);
  const secrets = join(folder, 'secrets.json');
  writeFileSync(secrets, JSON.stringify({ amazonKeyId: 'made-up', amazonSecretKey: 'made-up' }));
  chmodSync(secrets, 0o644);
  await expect(readBackupSecrets(secrets)).rejects.toThrow('Other accounts can read');
  chmodSync(secrets, 0o600);
  expect(await readBackupSecrets(secrets)).toMatchObject({ amazonKeyId: 'made-up' });
  expect(existsSync(join(folder, 'nothing'))).toBe(false);
  await expect(readBackupSecrets(join(folder, 'nothing'))).rejects.toThrow('cannot be read');
  expect(readFileSync(secrets, 'utf8')).toContain('made-up');
});
