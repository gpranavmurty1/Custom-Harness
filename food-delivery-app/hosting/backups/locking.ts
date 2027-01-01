import { createWriteStream, renameSync, rmSync } from 'node:fs';
import { chmod, open } from 'node:fs/promises';
import { dirname } from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { createGunzip, createGzip } from 'node:zlib';
import { Decrypter, Encrypter } from 'age-encryption';

/** Everything that leaves the computer ends like this: compressed, then locked. */
export const LOCKED = '.gz.age';

/**
 * Compresses and locks what comes in, and saves it. The file has its name only when it is complete and on
 * the disk. The key that opens it is not on this computer.
 *
 * The mode is set again after the file was made. PostgreSQL lets its commands make files that only its own
 * account can open, and the sender, which has another account, could then never send a change away.
 */
export async function lockTo(
  source: Readable,
  path: string,
  lockFor: string[],
  mode = 0o640,
): Promise<void> {
  const encrypter = new Encrypter();
  for (const key of lockFor) encrypter.addRecipient(key);
  const beside = `${path}.new`;
  const compressed = createGzip();
  try {
    const reading = pipeline(source, compressed);
    // A fault here also ends the stream below, which reports it. This only keeps it from going unheard.
    reading.catch(() => undefined);
    const locked = await encrypter.encrypt(
      Readable.toWeb(compressed) as unknown as ReadableStream<Uint8Array>,
    );
    await pipeline(
      Readable.fromWeb(locked as never),
      createWriteStream(beside, { mode, flush: true }),
    );
    await reading;
    await chmod(beside, mode);
    renameSync(beside, path);
    await saveNames(dirname(path));
  } catch (error) {
    rmSync(beside, { force: true });
    throw error;
  }
}

/** A file is only safe when its name is on the disk as well. */
async function saveNames(folder: string): Promise<void> {
  const names = await open(folder);
  try {
    await names.sync();
  } finally {
    await names.close();
  }
}

/** Opens a copy with the key from the recovery set. Notices if a single byte was changed. */
export async function openLocked(
  locked: ReadableStream<Uint8Array>,
  key: string,
): Promise<Readable> {
  const decrypter = new Decrypter();
  decrypter.addIdentity(key);
  const compressed = Readable.fromWeb((await decrypter.decrypt(locked)) as never);
  const opened = createGunzip();
  compressed.on('error', (error) => opened.destroy(error));
  return compressed.pipe(opened);
}
