import { randomBytes } from 'node:crypto';
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

/** Small files that programs on this computer leave for each other. */

/** The new content is there completely, or not at all, even when the computer stops in between. */
export function writeWhole(path: string, content: string, mode = 0o640): void {
  mkdirSync(dirname(path), { recursive: true });
  const beside = `${path}.${randomBytes(4).toString('hex')}.new`;
  writeFileSync(beside, content, { mode, flush: true });
  renameSync(beside, path);
}

/** Undefined when the file does not exist or cannot be read. */
export function readText(path: string): string | undefined {
  try {
    return readFileSync(path, 'utf8');
  } catch {
    return undefined;
  }
}

/** Undefined when the file does not exist or is not valid JSON. The caller checks what is inside. */
export function readJsonFile(path: string): unknown {
  const text = readText(path);
  if (text === undefined) return undefined;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return undefined;
  }
}
