import { readFile, stat } from 'node:fs/promises';
import * as z from 'zod/mini';

const text = z.string().check(z.minLength(1));

/** Where backups go. Nothing here is secret, but the addresses do not belong in a public repository. */
const settingsShape = z.strictObject({
  /** The two storages of account 2, such as "https://name.s3.ap-south-1.amazonaws.com". */
  backups: z.url(),
  securityRecords: z.url(),
  region: text,
  /** Public keys. Each of them alone can open a copy, and only the recovery set holds the other half. */
  lockFor: z.array(z.string().check(z.startsWith('age1'))).check(z.minLength(1)),
  /** A part of the disk of its own. The database writes into `changes`, the sender into `others`. */
  waitingFolder: text,
  /** What the sender remembers, and tells the app's watcher. */
  stateFolder: text,
  signInsFolder: text,
  visitsFolder: text,
  installerMemoryFile: text,
  /** Gives a full copy of the live database as one stream. */
  copyDatabase: z.array(text).check(z.minLength(1)),
  /** Gives the visits of developers since a time, which is put in place of "SINCE". */
  readVisits: z.array(text).check(z.minLength(1)),
});
export type BackupSettings = z.infer<typeof settingsShape>;

const secretsShape = z.strictObject({ amazonKeyId: text, amazonSecretKey: text });
export type BackupSecrets = z.infer<typeof secretsShape>;

async function readChecked<T>(what: string, path: string, shape: z.ZodMiniType<T>): Promise<T> {
  let value: unknown;
  try {
    value = JSON.parse(await readFile(path, 'utf8'));
  } catch {
    throw new Error(`The ${what} of the backups cannot be read: ${path}`);
  }
  const read = shape.safeParse(value);
  if (!read.success) {
    // Names the fields only, never what is in them.
    const fields = read.error.issues.map((issue) => issue.path.map(String).join('.') || 'the file');
    throw new Error(`${what} of the backups that are missing or wrong: ${fields.join(', ')}`);
  }
  return read.data;
}

export const readBackupSettings = (path: string): Promise<BackupSettings> =>
  readChecked('settings', path, settingsShape);

export async function readBackupSecrets(path: string): Promise<BackupSecrets> {
  const secrets = await readChecked('secrets', path, secretsShape);
  if (((await stat(path)).mode & 0o077) !== 0) {
    throw new Error('Other accounts can read the secrets of the backups. Allow only the sender');
  }
  return secrets;
}
