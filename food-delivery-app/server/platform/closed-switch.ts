import { existsSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { writeWhole } from './small-files.ts';

/**
 * "Closed to visitors": while this file exists, the web server shows only the plain "please call" page.
 * The page needs neither the app nor the database.
 */
export interface ClosedSwitch {
  isClosed(): boolean;
  close(): void;
  open(): void;
}

export const CLOSED_FILE = 'closed-to-visitors';

export function createClosedSwitch(stateFolder: string): ClosedSwitch {
  const file = join(stateFolder, CLOSED_FILE);
  return {
    isClosed: () => existsSync(file),
    close() {
      // The web server looks only at whether the file is there. It may read it under another account.
      writeWhole(file, 'closed\n', 0o644);
    },
    open() {
      rmSync(file, { force: true });
    },
  };
}
