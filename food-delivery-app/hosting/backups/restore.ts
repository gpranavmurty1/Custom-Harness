import { createWriteStream, existsSync, mkdirSync } from 'node:fs';
import { appendFile, writeFile } from 'node:fs/promises';
import { basename, join, resolve } from 'node:path';
import { spawn } from 'node:child_process';
import { pipeline } from 'node:stream/promises';
import { text } from 'node:stream/consumers';
import { generateIdentity, identityToRecipient } from 'age-encryption';
import * as z from 'zod/mini';
import { indiaTime } from '../../shared/india-time.ts';
import { createAmazon } from '../amazon/amazon.ts';
import {
  createStorage,
  oldestOfEach,
  type Storage,
  type StoredVersion,
} from '../amazon/storage.ts';
import { numberOfDatabase } from './keep-change.ts';
import { LOCKED, openLocked } from './locking.ts';

/**
 * Brings the database back (docs/restore.md). A holder of the recovery set runs this on the new computer.
 * The keys come through the standard input for this one visit, and are never written to the disk.
 */
export interface FullCopy {
  stamp: string;
  at: Date;
  file: StoredVersion;
}

const MINUTE = 60_000;
const FULL =
  /^full\/(\d{4}-\d{2}-\d{2}T\d{2}-\d{2}-\d{2})\/(database\.tar\.gz\.age|finished\.json)$/;

/** Full copies that arrived completely, newest first. Always the oldest version of each name. */
export async function finishedCopies(storage: Storage): Promise<FullCopy[]> {
  const files = oldestOfEach(await storage.versions('full/'));
  return [...files.values()]
    .flatMap((file) => {
      const [, stamp, name] = FULL.exec(file.name) ?? [];
      if (stamp === undefined || name === 'finished.json') return [];
      if (!files.has(`full/${stamp}/finished.json`)) return [];
      const at = new Date(`${stamp.slice(0, 10)}T${stamp.slice(11).replaceAll('-', ':')}+05:30`);
      return [{ stamp, at, file }];
    })
    .sort((a, b) => b.at.getTime() - a.at.getTime());
}

/** The person compares it with the other copies: one that is far smaller is not the real database. */
export const sizeOf = ({ file }: FullCopy): string => `${Math.ceil(file.size / 1000)} KB`;

export interface Restored {
  copy: FullCopy;
  changes: number;
  databaseFolder: string;
  installerMemory: string | null;
}

/**
 * Fetches a full copy and every change after it into an empty folder. PostgreSQL does the rest when it
 * starts there: it goes through the changes up to the chosen moment.
 */
export async function fetchBackup(on: {
  storage: Storage;
  /** The key that opens backups. */
  key: string;
  /** Null: everything that was sent. Otherwise a moment before a mistake or a break-in. */
  moment: Date | null;
  folder: string;
  say: (words: string) => void;
}): Promise<Restored> {
  const { storage, key, moment, say } = on;
  const folder = resolve(on.folder);
  if (existsSync(folder)) throw new Error(`This folder exists already: ${folder}`);
  if (!/^[\w./ -]+$/.test(folder)) throw new Error('Choose a folder with an ordinary name');
  const copies = await finishedCopies(storage);
  const copy = copies.find(({ at }) => moment === null || at < moment);
  if (copy === undefined) {
    throw new Error('There is no finished full copy from before that moment');
  }
  const databaseFolder = join(folder, 'database');
  const changesFolder = join(folder, 'changes');
  mkdirSync(databaseFolder, { recursive: true, mode: 0o700 });
  mkdirSync(changesFolder, { mode: 0o700 });

  say(`Fetching the full copy of ${indiaTime(copy.at)}, ${sizeOf(copy)}`);
  await unpack(await openLocked(await storage.read(copy.file), key), databaseFolder);

  // Changes from before the copy are not needed. A little too many do no harm.
  const from = copy.at.getTime() - 10 * MINUTE;
  const database = await numberOfDatabase(databaseFolder);
  const versions = [...oldestOfEach(await storage.versions(`changes/${database}/`)).values()];
  const wanted = versions.filter(
    ({ name, at }) => at.getTime() >= from || name.includes('.history'),
  );
  say(`Fetching ${wanted.length} files with changes`);
  for (const change of wanted) {
    await pipeline(
      await openLocked(await storage.read(change), key),
      createWriteStream(join(changesFolder, basename(change.name, LOCKED)), { mode: 0o600 }),
    );
  }

  const settings = [
    `restore_command = 'cp "${changesFolder}/%f" "%p"'`,
    "recovery_target_timeline = 'latest'",
    // Always written, also empty: the copy may still hold the moment of an earlier restore.
    // While it starts, PostgreSQL does not know the "Z" at the end of a time.
    `recovery_target_time = '${moment === null ? '' : moment.toISOString().replace('Z', '+00')}'`,
    "recovery_target_action = 'promote'",
  ];
  await appendFile(join(databaseFolder, 'postgresql.auto.conf'), `\n${settings.join('\n')}\n`);
  await writeFile(join(databaseFolder, 'recovery.signal'), '');

  const memories = [...oldestOfEach(await storage.versions('installer/')).values()]
    .filter(({ at }) => moment === null || at < moment)
    .sort((a, b) => b.at.getTime() - a.at.getTime());
  let installerMemory: string | null = null;
  if (memories[0] !== undefined) {
    installerMemory = join(folder, 'installer-memory.json');
    const content = await text(await openLocked(await storage.read(memories[0]), key));
    await writeFile(installerMemory, content, { mode: 0o600 });
  }
  return { copy, changes: wanted.length, databaseFolder, installerMemory };
}

async function unpack(from: NodeJS.ReadableStream, folder: string): Promise<void> {
  const tar = spawn('/usr/bin/tar', ['-x', '-f', '-', '-C', folder], {
    stdio: ['pipe', 'ignore', 'pipe'],
  });
  let complaint = '';
  tar.stderr.on('data', (part: Buffer) => {
    complaint = (complaint + part.toString()).slice(-300);
  });
  const ended = new Promise<void>((done, failed) => {
    tar.once('error', failed);
    tar.once('close', (result) => {
      if (result === 0) done();
      else failed(new Error(`The full copy could not be unpacked: ${complaint.trim()}`));
    });
  });
  await Promise.all([pipeline(from, tar.stdin), ended]);
}

/** From the recovery set. Short-lived keys of the holder's own sign-in. */
const keysShape = z.strictObject({
  backups: z.url(),
  region: z.string(),
  key: z.string().check(z.startsWith('AGE-SECRET-KEY-')),
  amazonKeyId: z.string(),
  amazonSecretKey: z.string(),
  amazonSessionToken: z.optional(z.string()),
});

const USAGE = `Use it like this, with the keys from the recovery set as JSON through the standard input:
  restore.ts list
  restore.ts fetch <empty folder> [moment, such as 2027-01-04T19:42:00+05:30]
To make the recovery set, on a holder's own computer and never on the rented one:
  restore.ts new-key`;

/** The two halves of the backup key. Shown once, saved nowhere. */
async function newKey(): Promise<void> {
  const key = await generateIdentity();
  console.log(`Only into the recovery set, never onto the rented computer:\n${key}\n`);
  console.log(
    `Into /etc/food/backups/settings.json, as "lockFor":\n${await identityToRecipient(key)}`,
  );
}

if (import.meta.main) {
  const [command, folder, moment] = process.argv.slice(2);
  try {
    if (command === 'new-key') {
      await newKey();
      process.exit(0);
    }
    const time = moment === undefined ? null : new Date(moment);
    if (time !== null && Number.isNaN(time.getTime())) throw new Error(`Not a time: ${moment}`);
    if (command !== 'list' && (command !== 'fetch' || folder === undefined)) throw new Error(USAGE);
    let given: unknown;
    try {
      given = JSON.parse(await text(process.stdin));
    } catch {
      throw new Error('The keys are not valid JSON');
    }
    const keys = keysShape.safeParse(given);
    if (!keys.success) throw new Error('Keys are missing. docs/restore.md lists them');
    const storage = createStorage(
      createAmazon({
        keys: {
          keyId: keys.data.amazonKeyId,
          secretKey: keys.data.amazonSecretKey,
          sessionToken: keys.data.amazonSessionToken,
        },
        region: keys.data.region,
      }),
      keys.data.backups,
    );
    if (command === 'list' || folder === undefined) {
      for (const copy of await finishedCopies(storage)) {
        console.log(`${indiaTime(copy.at)}  ${sizeOf(copy)}`);
      }
    } else {
      const say = (words: string): void => {
        console.log(words);
      };
      const done = await fetchBackup({ storage, key: keys.data.key, moment: time, folder, say });
      console.log(`Ready: ${done.databaseFolder}`);
      console.log(`Installer's memory: ${done.installerMemory ?? 'no copy was found'}`);
      console.log('Go on with step 3 of docs/restore.md. Delete the folder "changes" at the end.');
    }
  } catch (error) {
    console.error(error instanceof Error ? error.message : 'Something unknown went wrong');
    process.exitCode = 1;
  }
}
