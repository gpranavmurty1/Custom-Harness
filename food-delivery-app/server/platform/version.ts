import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

/** The folder with `package.json`: the same from the source files and from the built program. */
export const APP_FOLDER = resolve(
  import.meta.dirname,
  import.meta.dirname.includes(join('dist', 'program')) ? '../../../..' : '../..',
);

/** The version of the whole package. Building a release writes its number into `package.json`. */
export function appVersion(): string {
  const { version } = JSON.parse(readFileSync(join(APP_FOLDER, 'package.json'), 'utf8')) as {
    version: string;
  };
  return version;
}
