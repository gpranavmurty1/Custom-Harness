import { execFile } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { promisify } from 'node:util';
import { newKey } from '../../../server/platform/locker.ts';

/** Makes a certificate for an encrypted connection on this computer, and deletes the files again. */
export async function makeCertificate(
  name: string,
  days: number,
): Promise<{ key: string; cert: string }> {
  const folder = resolve(import.meta.dirname, '../../../.local', `certificate-${newKey()}`);
  mkdirSync(folder, { recursive: true, mode: 0o700 });
  const [key, cert] = [join(folder, 'key.pem'), join(folder, 'cert.pem')];
  try {
    await promisify(execFile)('openssl', [
      ...['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-sha256'],
      ...['-keyout', key, '-out', cert, '-days', String(days)],
      ...['-subj', `/CN=${name}`, '-addext', `subjectAltName=DNS:${name}`],
    ]);
    return { key: readFileSync(key, 'utf8'), cert: readFileSync(cert, 'utf8') };
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
}
