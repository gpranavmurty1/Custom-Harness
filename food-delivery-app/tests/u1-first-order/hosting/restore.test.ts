import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { appendFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';
import { generateIdentity, identityToRecipient } from 'age-encryption';
import pg from 'pg';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { createStorage, type Storage } from '../../../hosting/amazon/storage.ts';
import { fetchBackup } from '../../../hosting/backups/restore.ts';
import { createSender, type Sender } from '../../../hosting/backups/sender.ts';
import type { BackupSettings } from '../../../hosting/backups/settings.ts';
import { createLocalDatabase, type LocalDatabase } from '../../../scripts/local-database.ts';
import { createMenu } from '../../../server/blocks/menu/index.ts';
import { createOrdering, type Ordering } from '../../../server/blocks/ordering/index.ts';
import { createStaff } from '../../../server/blocks/staff/index.ts';
import { openDatabase, type Database } from '../../../server/platform/database.ts';
import { newKey } from '../../../server/platform/locker.ts';
import { makeDatabaseChanges, readChanges } from '../../../server/platform/migrations.ts';
import { indiaTime } from '../../../shared/india-time.ts';
import { createAmazonStandIn, SURROUNDINGS, type AmazonStandIn } from '../support/amazon.ts';
import { ASHA, WEAK_PASSWORDS } from '../support/blocks.ts';
import { newLocker } from '../support/keys.ts';
import { createTestClock, DAY, SECOND, type TestClock } from '../support/test-clock.ts';

/**
 * NFR5.2 to NFR5.5: a real round trip. A real PostgreSQL hands its changes to our program, the sender
 * sends them away, and the restore command brings the orders back in another place.
 */
const NAME = `restore-${process.pid}`;
const root = resolve(import.meta.dirname, '../../..');
const folder = join(root, '.local', NAME);
const locker = newLocker();

let live: LocalDatabase;
let clock: TestClock;
let amazon: AmazonStandIn;
let storage: Storage;
let sender: Sender;
let key = '';
const said: string[] = [];

/** The test clock starts at the real time, because PostgreSQL's times are real. */
const now = (): Date => new Date();

function orderingOn(database: Database): Ordering {
  const staff = createStaff({
    database,
    locker,
    clock: { now },
    writeSignIn: () => undefined,
    onLimitReached: () => undefined,
    passwordWork: WEAK_PASSWORDS,
  });
  return createOrdering({ locker, clock: { now }, menu: createMenu(), staff }).ordering;
}

async function onDatabase<T>(
  of: LocalDatabase,
  work: (database: Database) => Promise<T>,
): Promise<T> {
  const database = openDatabase({ address: of.addressOf('postgres') });
  try {
    return await work(database);
  } finally {
    await database.close();
  }
}

const place = (name: string): Promise<number> =>
  onDatabase(live, async (database) => {
    const { orderNumber } = await database.change((change) =>
      orderingOn(database).placeOrder(change, {
        lines: [{ dishId: 'paneer-tikka', quantity: 1 }],
        totalSeen: 220,
        customer: { ...ASHA, name },
        checkoutKey: newKey(),
      }),
    );
    return Number(orderNumber);
  });

/** Closes the current change file, as PostgreSQL itself does every minute, and waits until it was kept. */
async function closeChangeFile(): Promise<void> {
  const client = new pg.Client({ connectionString: live.addressOf('postgres') });
  await client.connect();
  try {
    // An empty file would not be closed. So there is always something in it.
    await client.query("SELECT pg_logical_emit_message(true, 'test', 'something')");
    const closed = await client.query<{ name: string }>(
      'SELECT pg_walfile_name(pg_current_wal_insert_lsn()) AS name',
    );
    await client.query('SELECT pg_switch_wal()');
    const wanted = closed.rows[0]?.name ?? '';
    const deadline = Date.now() + 20_000;
    for (;;) {
      const { rows } = await client.query<{ done: boolean }>(
        'SELECT coalesce(left(last_archived_wal, 24) >= $1, false) AS done FROM pg_stat_archiver',
        [wanted],
      );
      if (rows[0]?.done === true) return;
      if (Date.now() > deadline) throw new Error('PostgreSQL could not hand over its changes');
      await wait(50);
    }
  } finally {
    await client.end();
  }
}

/** Restores into a new folder, starts a database there, and gives each order with its customer's name. */
async function restored(
  name: string,
  moment: Date | null,
): Promise<{ orders: [number, string | null][]; databaseFolder: string }> {
  const { databaseFolder } = await fetchBackup({
    storage,
    key,
    moment,
    folder: join(folder, name),
    say: (words) => said.push(words),
  });
  // This copy must not hand its own changes over to the live one's sender.
  await appendFile(join(databaseFolder, 'postgresql.auto.conf'), "archive_mode = 'off'\n");
  const again = await createLocalDatabase({
    name: `${NAME}/${name}/database`,
    keep: true,
    password: live.password,
  });
  await again.start();
  try {
    const client = new pg.Client({ connectionString: again.addressOf('postgres') });
    await client.connect();
    try {
      const { rows } = await client.query<{ number: number; name: string | null }>(
        'SELECT order_number AS number, name FROM orders LEFT JOIN customer_details USING (order_number) ORDER BY 1',
      );
      return {
        databaseFolder,
        orders: rows.map(({ number, name: locked }) => [
          number,
          locked === null ? null : locker.open({ orderNumber: number, field: 'name' }, locked),
        ]),
      };
    } finally {
      await client.end();
    }
  } finally {
    await again.stop();
  }
}

beforeAll(async () => {
  key = await generateIdentity();
  mkdirSync(folder, { recursive: true });
  live = await createLocalDatabase({ name: `${NAME}/live`, keep: true });
  const settings: BackupSettings = {
    backups: SURROUNDINGS.BACKUPS,
    securityRecords: SURROUNDINGS.RECORDS,
    region: 'ap-south-1',
    lockFor: [await identityToRecipient(key)],
    waitingFolder: join(folder, 'waiting'),
    stateFolder: join(folder, 'state'),
    signInsFolder: join(folder, 'sign-ins'),
    visitsFolder: join(folder, 'visits'),
    installerMemoryFile: join(folder, 'memory.json'),
    copyDatabase: [
      process.execPath,
      resolve(import.meta.dirname, '../support/copy-database.ts'),
      live.addressOf('postgres'),
      live.folder,
      folder,
    ],
    readVisits: ['/usr/bin/true'],
  };
  const settingsFile = join(folder, 'settings.json');
  writeFileSync(settingsFile, JSON.stringify(settings));
  writeFileSync(settings.installerMemoryFile, '{"blocked":["1.0.2"]}');
  mkdirSync(settings.signInsFolder);
  const today = indiaTime(new Date()).slice(0, 10);
  writeFileSync(join(settings.signInsFolder, `sign-ins-${today}.jsonl`), '{}\n');
  clock = createTestClock(new Date().toISOString());
  amazon = createAmazonStandIn(clock);
  storage = createStorage(amazon.amazon, settings.backups);
  sender = createSender({
    settings,
    clock,
    backups: storage,
    securityRecords: createStorage(amazon.amazon, settings.securityRecords),
    say: (words) => said.push(words),
  });
  // The same command as in hosting/shared/database/live.conf, with the paths of this computer.
  const command = `"${process.execPath}" "${root}/hosting/backups/keep-change.ts" "${settingsFile}" "%p" "%f"`;
  await appendFile(
    join(live.folder, 'postgresql.auto.conf'),
    // This database was itself restored once, to a chosen moment. That must not end a later restore early.
    `\narchive_mode = 'on'\narchive_command = '${command}'\nrecovery_target_time = '2020-01-01 00:00:00+00'\n`,
  );
  await live.start();
  const client = new pg.Client({ connectionString: live.addressOf('postgres') });
  await client.connect();
  try {
    await makeDatabaseChanges(client, await readChanges(), new Date());
  } finally {
    await client.end();
  }
}, 60_000);

afterAll(async () => {
  await live.stop();
  rmSync(folder, { recursive: true, force: true });
});

test('NFR5.5: orders come back from the backup, up to the last change or to a chosen moment', async () => {
  const first = await place('First Sample');
  await sender.fullCopyIfDue();
  await closeChangeFile();
  await sender.round();
  expect(said).toEqual([]);
  expect(amazon.files('backups').at(-1)?.name).toMatch(/^full\/.*\/finished\.json$/);

  const second = await place('Second Sample');
  await wait(1_100);
  const moment = new Date();
  await wait(1_100);
  const third = await place('Third Sample');
  await closeChangeFile();
  await sender.copyRecords();
  await sender.round();
  // The computer adds files, and asks for nothing else.
  expect(new Set(amazon.asked)).toEqual(new Set(['PUT backups', 'PUT records']));

  // Whoever gets into the storage can read nothing.
  for (const { name, content } of amazon.files('backups')) {
    if (!name.endsWith('.gz.age')) continue;
    expect(content.subarray(0, 21).toString()).toBe('age-encryption.org/v1');
  }

  const latest = await restored('latest', null);
  expect(latest.orders).toEqual([
    [first, 'First Sample'],
    [second, 'Second Sample'],
    [third, 'Third Sample'],
  ]);
  expect(readFileSync(join(folder, 'latest/installer-memory.json'), 'utf8')).toContain('1.0.2');
  const before = await restored('moment', moment);
  expect(before.orders).toEqual([
    [first, 'First Sample'],
    [second, 'Second Sample'],
  ]);

  const wrongKey = await generateIdentity();
  await expect(
    fetchBackup({
      storage,
      key: wrongKey,
      moment: null,
      folder: join(folder, 'wrong'),
      say: () => undefined,
    }),
  ).rejects.toThrow();
}, 90_000);

test('NFR9.1: removed details are in no file of the next full copy, but the order is', async () => {
  const number = await place('Leaving Sample');
  const locked = await onDatabase(live, async (database) => {
    const row = await database.oneReading((reading) =>
      reading.row<{ name: string }>({
        text: 'SELECT name FROM customer_details WHERE order_number = $1',
        values: [number],
      } as never),
    );
    const look = new pg.Client({ connectionString: live.addressOf('postgres') });
    await look.connect();
    await look.query('DELETE FROM customer_details WHERE order_number = $1', [number]);
    await look.end();
    await orderingOn(database).rewriteDetails(database);
    return row?.name ?? '';
  });
  expect(locked.length).toBeGreaterThan(20);

  clock.forward(DAY + SECOND);
  await sender.fullCopyIfDue();
  await closeChangeFile();
  await sender.round();
  expect(said.filter((words) => words.includes('failed'))).toEqual([]);
  const next = await restored('next', null);
  expect(next.orders.at(-1)).toEqual([number, null]);
  for (const entry of readdirSync(next.databaseFolder, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile()) continue;
    const content = readFileSync(join(entry.parentPath, entry.name));
    expect(content.includes(locked), entry.name).toBe(false);
  }
}, 90_000);
