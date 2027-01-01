import { randomBytes } from 'node:crypto';
import { createLocker, type Locker } from '../../../server/platform/locker.ts';
import type { NamedKeys } from '../../../server/platform/settings.ts';

/** Keys are made fresh for each run, and never saved in the repository. */
export const newNamedKeys = (...names: string[]): NamedKeys => {
  const all = names.length === 0 ? ['k1'] : names;
  return {
    current: all.at(-1) ?? 'k1',
    keys: Object.fromEntries(all.map((name) => [name, randomBytes(32).toString('base64')])),
  };
};

export const newLocker = (): Locker => createLocker(newNamedKeys('d1'), newNamedKeys('s1'));
