import type { Clock } from '../../platform/clock.ts';
import { sql, type Change, type Database } from '../../platform/database.ts';
import type { Locker } from '../../platform/locker.ts';
import type { SignInRecord } from '../../platform/records.ts';
import { createHolds, type Holds } from './holds.ts';
import { createPasswords, PASSWORD_WORK, type PasswordWork } from './passwords.ts';
import { createPeople, type People } from './people.ts';
import { createSignIns, type LimitReached, type SignIns } from './sign-ins.ts';
import { createTeam, type Team } from './team.ts';
import { tidyTries } from './tries.ts';

/** The public file of the block Staff: who can sign in, who is asking, and who is needed. */
export interface Staff extends People, SignIns, Holds, Team {
  /** Deletes ended sign-ins after 7 days, ended devices, and old counts of wrong tries. */
  tidy(change: Change): Promise<void>;
}

const SEVEN_DAYS = 7 * 86_400_000;

export function createStaff(parts: {
  database: Database;
  locker: Locker;
  clock: Clock;
  writeSignIn: (record: SignInRecord) => void;
  onLimitReached: (limit: LimitReached) => void;
  /** Weaker only in tests. The settings refuse it everywhere else. */
  passwordWork?: PasswordWork | undefined;
}): Staff {
  const { clock } = parts;
  const passwords = createPasswords(parts.passwordWork ?? PASSWORD_WORK);
  const holds = createHolds(clock);
  const signIns = createSignIns({ ...parts, passwords });
  return {
    ...createPeople(clock),
    ...signIns,
    ...holds,
    ...createTeam({ ...parts, passwords, signIns, holds }),
    async tidy(change) {
      const now = clock.now();
      const weekAgo = new Date(now.getTime() - SEVEN_DAYS);
      await change.run(sql`
        DELETE FROM sign_in WHERE least(ends_at, coalesce(ended_early_at, ends_at)) < ${weekAgo}`);
      await change.run(sql`DELETE FROM known_device WHERE ends_at <= ${now}`);
      await tidyTries(change, now);
    },
  };
}

export type { LimitReached, SignInTry } from './sign-ins.ts';
export type { PasswordWork } from './passwords.ts';
export type { Person, StaffAction } from './people.ts';
export { PersonNotChanged } from './team.ts';
