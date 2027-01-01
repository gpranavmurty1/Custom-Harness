import { createReadStream, existsSync } from 'node:fs';
import { open } from 'node:fs/promises';
import { join } from 'node:path';
import { LOCKED, lockTo } from './locking.ts';
import { readBackupSettings, type BackupSettings } from './settings.ts';

/**
 * PostgreSQL starts this for each finished change file, and forgets the file only when it succeeds
 * (archive_command in hosting/shared/database/live.conf). The file is locked at once, so that nothing
 * readable ever waits outside the database.
 */

/** While this file exists, 5 GB were reached: orders come first, and changes are thrown away. */
export const THROWING_AWAY = 'throwing-away';
/** 0000000100000000000000AB, its notes about a full copy (.backup), and histories of restores. */
const NAME = /^[0-9A-F]{8}(\.history|[0-9A-F]{16}(\.partial|\.[0-9A-F]{8}\.backup)?)$/;

export async function keepChange(on: {
  settings: Pick<BackupSettings, 'waitingFolder' | 'stateFolder' | 'lockFor'>;
  /** The folder of the database. */
  databaseFolder: string;
  path: string;
  name: string;
}): Promise<void> {
  const { settings, databaseFolder, path, name } = on;
  if (!NAME.test(name)) throw new Error('This is not the name of a change file');
  if (existsSync(join(settings.stateFolder, THROWING_AWAY))) return;
  const database = await numberOfDatabase(databaseFolder);
  await lockTo(
    createReadStream(join(databaseFolder, path)),
    join(settings.waitingFolder, 'changes', `${database}_${name}${LOCKED}`),
    settings.lockFor,
  );
}

/**
 * Every database gets a number of its own when it is made. With it in the name, a completely new database
 * can never add its first change under the name of an old one.
 */
export async function numberOfDatabase(folder: string): Promise<string> {
  const file = await open(join(folder, 'global/pg_control'));
  try {
    const { buffer, bytesRead } = await file.read(Buffer.alloc(8), 0, 8, 0);
    if (bytesRead !== 8) throw new Error("The database's own number cannot be read");
    return buffer.readBigUInt64LE().toString();
  } finally {
    await file.close();
  }
}

if (import.meta.main) {
  const [settingsFile = '', path = '', name = ''] = process.argv.slice(2);
  try {
    await keepChange({
      settings: await readBackupSettings(settingsFile),
      // PostgreSQL starts its commands in its own folder.
      databaseFolder: process.cwd(),
      path,
      name,
    });
  } catch (error) {
    console.error(error instanceof Error ? error.message : 'The change was not kept');
    // PostgreSQL keeps the file, and tries again.
    process.exitCode = 1;
  }
}
