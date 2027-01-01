import { mkdirSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';

/** A home folder for the test browsers, so that they leave nothing in the real one. */
export const BROWSER_HOME = resolve(import.meta.dirname, '../../../../.local/browser-home');

/** If one of the usual folders is missing, macOS makes it, in a way that forbids deleting it. */
const FOLDERS = [
  'Library/Application Support',
  'Library/Caches',
  ...['Desktop', 'Documents', 'Downloads', 'Movies', 'Music', 'Pictures', 'Public'],
];

export function makeBrowserHome(): void {
  for (const folder of FOLDERS) mkdirSync(join(BROWSER_HOME, folder), { recursive: true });
}

export function removeBrowserHome(): void {
  // A browser that is just closing may still write its last file.
  rmSync(BROWSER_HOME, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
}
