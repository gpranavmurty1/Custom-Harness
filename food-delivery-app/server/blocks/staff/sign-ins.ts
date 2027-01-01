import type { StaffMeAnswer } from '../../../shared/answers.ts';
import { indiaTime, signInEnd } from '../../../shared/india-time.ts';
import { refusal } from '../../../shared/refusals.ts';
import type { Role } from '../../../shared/words.ts';
import type { Clock } from '../../platform/clock.ts';
import { sql, type Change, type Database } from '../../platform/database.ts';
import type { FinishingTime } from '../../platform/finishing-time.ts';
import { copyOf, newKey, type Locker } from '../../platform/locker.ts';
import { Refused } from '../../platform/problems.ts';
import type { SignInRecord } from '../../platform/records.ts';
import type { Passwords } from './passwords.ts';
import { giveTryBack, takeTry, type TakenTry } from './tries.ts';

export interface SignInTry {
  username: string;
  password: string;
  /** The number in this device's cookie, if it has one. */
  device: string | undefined;
  internetAddress: string;
  /** The visitor's household, for devices that have never signed in here. */
  internetAddressGroup: string;
}

export interface SignedIn {
  me: StaffMeAnswer;
  /** Goes into the protected cookie. Only a scrambled copy is stored. */
  signIn: string;
  endsAt: Date;
  device: string;
}

/** What the watcher wants to know. */
export type LimitReached = { kind: 'username'; staffNumber: number } | { kind: 'device' };

export interface SignIns {
  signIn(attempt: SignInTry, finish: FinishingTime): Promise<SignedIn>;
  signOut(change: Change, signIn: string | undefined): Promise<void>;
  endSignIns(change: Change, staffId: string): Promise<void>;
}

const WRONG = 'That username or password is not right';
const KNOWN_DEVICE_FOR = 90 * 86_400_000;

/** Capital letters and spaces around the username do not matter. */
export const tidyUsername = (typed: string): string => typed.trim().toLowerCase();

export interface SignInParts {
  database: Database;
  locker: Locker;
  clock: Clock;
  passwords: Passwords;
  writeSignIn: (record: SignInRecord) => void;
  onLimitReached: (limit: LimitReached) => void;
}

interface FoundPerson {
  id: number;
  role: Role;
  protected_password: string;
}

export function createSignIns(parts: SignInParts): SignIns {
  const { database, locker, clock, passwords, writeSignIn, onLimitReached } = parts;

  /** Finds the person, works out which device this is, and takes a place in both counts. */
  async function begin(
    change: Change,
    attempt: SignInTry,
    username: string,
  ): Promise<{ person: FoundPerson | undefined; taken: TakenTry }> {
    const person = await change.row<FoundPerson>(sql`
      SELECT staff_id AS id, role, protected_password FROM staff_member WHERE username = ${username} AND removed_at IS NULL`);
    const device = attempt.device === undefined ? undefined : copyOf(attempt.device);
    const isKnown =
      person !== undefined &&
      device !== undefined &&
      (await change.row(sql`
        SELECT 1 FROM known_device
        WHERE device_copy = ${device} AND staff_id = ${person.id} AND ends_at > ${clock.now()}`)) !==
        undefined;
    const keys = {
      device: isKnown
        ? `device|${device.toString('hex')}`
        : `address|${locker.scramble('internetAddress', attempt.internetAddressGroup)}`,
      // Scrambled, because people sometimes type their password here.
      username: `username|${locker.scramble('username', username)}`,
    };
    return { person, taken: await takeTry(change, keys, clock.now()) };
  }

  return {
    async signIn(attempt, finish) {
      const username = tidyUsername(attempt.username);
      const { internetAddress } = attempt;
      const { person, taken } = await database
        .change((change) => begin(change, attempt, username), finish)
        .catch((error: unknown) => {
          if (error instanceof Refused) writeSignIn({ event: 'refusedByLimit', internetAddress });
          throw error;
        });
      const staffNumber = person?.id;

      let isRight: boolean;
      try {
        isRight = await passwords.isRight(
          attempt.password,
          person?.protected_password ?? null,
          finish,
        );
      } catch (error) {
        // The password was not checked, so this was not a wrong try.
        await database.change((change) => giveTryBack(change, taken));
        throw error;
      }
      const signedIn =
        isRight && person !== undefined
          ? await database.change(
              (change) => complete(change, person, username, attempt.device, taken),
              finish,
            )
          : undefined;
      if (signedIn !== undefined) {
        writeSignIn({ event: 'signedIn', staffNumber, internetAddress });
        return signedIn;
      }
      writeSignIn({ event: 'wrongTry', staffNumber, internetAddress });
      for (const kind of taken.reached) {
        if (kind === 'device') onLimitReached({ kind });
        else if (staffNumber !== undefined) onLimitReached({ kind, staffNumber });
      }
      throw new Refused(refusal('NOT_ALLOWED', WRONG));
    },

    async signOut(change, signIn) {
      if (signIn === undefined) return;
      const ended = await change.row<{ id: number }>(sql`
        UPDATE sign_in SET ended_early_at = ${clock.now()}
        WHERE sign_in_copy = ${copyOf(signIn)} AND ended_early_at IS NULL
        RETURNING staff_id AS id`);
      if (ended !== undefined) writeSignIn({ event: 'signedOut', staffNumber: ended.id });
    },

    async endSignIns(change, staffId) {
      await change.run(sql`
        UPDATE sign_in SET ended_early_at = ${clock.now()}
        WHERE staff_id = ${Number(staffId)} AND ended_early_at IS NULL`);
    },
  };

  /** Starts the sign-in, unless the person was removed or got a new password a moment ago. */
  async function complete(
    change: Change,
    person: FoundPerson,
    username: string,
    deviceNumber: string | undefined,
    taken: TakenTry,
  ): Promise<SignedIn | undefined> {
    const still = await change.row(sql`
      SELECT 1 FROM staff_member
      WHERE staff_id = ${person.id} AND removed_at IS NULL
        AND protected_password = ${person.protected_password} FOR SHARE`);
    if (still === undefined) return undefined;
    await giveTryBack(change, taken);
    const startedAt = clock.now();
    const endsAt = signInEnd(startedAt);
    const signIn = newKey();
    await change.run(sql`
      INSERT INTO sign_in (sign_in_copy, staff_id, started_at, ends_at)
      VALUES (${copyOf(signIn)}, ${person.id}, ${startedAt}, ${endsAt})`);
    // A number that we did not give out is never taken over.
    const isOurs =
      deviceNumber !== undefined &&
      (await change.row(sql`
        SELECT 1 FROM known_device WHERE device_copy = ${copyOf(deviceNumber)} AND ends_at > ${startedAt}`)) !==
        undefined;
    const device = isOurs ? deviceNumber : newKey();
    await change.run(sql`
      INSERT INTO known_device (device_copy, staff_id, ends_at)
      VALUES (${copyOf(device)}, ${person.id}, ${new Date(startedAt.getTime() + KNOWN_DEVICE_FOR)})
      ON CONFLICT (device_copy, staff_id) DO UPDATE SET ends_at = excluded.ends_at`);
    return {
      me: { username, role: person.role, endsAt: indiaTime(endsAt) },
      signIn,
      endsAt,
      device,
    };
  }
}
