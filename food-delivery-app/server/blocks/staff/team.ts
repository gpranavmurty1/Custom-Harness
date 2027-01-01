import type { Role } from '../../../shared/words.ts';
import type { Clock } from '../../platform/clock.ts';
import { sql, type Change, type Reading } from '../../platform/database.ts';
import type { SignInRecord } from '../../platform/records.ts';
import type { Holds } from './holds.ts';
import { SHORTEST_PASSWORD, type Passwords } from './passwords.ts';
import { tidyUsername, type SignIns } from './sign-ins.ts';

/**
 * Creating and removing people, for the commands that developers run on the computer (BR1.11).
 * No page can ask for any of this in U1.
 */
export interface NewPerson {
  username: string;
  role: Role;
  password: string;
  isTemporary?: boolean;
}

/** Says in words what is wrong. Nobody was created or changed. */
export class PersonNotChanged extends Error {
  override name = 'PersonNotChanged';
}

export interface Team {
  createPerson(change: Change, person: NewPerson): Promise<string>;
  setPassword(change: Change, username: string, password: string): Promise<void>;
  /** Ends their sign-ins, and forgets their devices. The usernames are never used again. */
  removeTemporaryStaff(change: Change): Promise<number>;
  temporaryStaffExist(reading: Reading): Promise<boolean>;
  endAllSignIns(change: Change): Promise<number>;
}

export function createTeam(parts: {
  clock: Clock;
  passwords: Passwords;
  signIns: SignIns;
  holds: Holds;
  writeSignIn: (record: SignInRecord) => void;
}): Team {
  const { clock, passwords, signIns, holds, writeSignIn } = parts;

  function checkPassword(password: string): void {
    if (Array.from(password).length < SHORTEST_PASSWORD) {
      throw new PersonNotChanged(`The password needs at least ${SHORTEST_PASSWORD} characters`);
    }
  }

  const forgetDevices = (change: Change, id: number): Promise<number> =>
    change.run(sql`DELETE FROM known_device WHERE staff_id = ${id}`);

  return {
    async createPerson(change, { username: typed, role, password, isTemporary = false }) {
      const username = tidyUsername(typed);
      const length = Array.from(username).length;
      if (length < 3 || length > 40) {
        throw new PersonNotChanged('The username needs 3 to 40 characters');
      }
      checkPassword(password);
      const protectedPassword = await passwords.protect(password);
      const created = await change.row<{ id: number }>(sql`
        INSERT INTO staff_member (username, role, protected_password, password_set_at, is_temporary)
        VALUES (${username}, ${role}, ${protectedPassword}, ${clock.now()}, ${isTemporary})
        ON CONFLICT (username) DO NOTHING RETURNING staff_id AS id`);
      if (created === undefined) {
        throw new PersonNotChanged('This username is or was used by someone. Choose another');
      }
      writeSignIn({ event: 'personCreated', staffNumber: created.id });
      return String(created.id);
    },

    async setPassword(change, typed, password) {
      checkPassword(password);
      const protectedPassword = await passwords.protect(password);
      const person = await change.row<{ id: number }>(sql`
        UPDATE staff_member SET protected_password = ${protectedPassword}, password_set_at = ${clock.now()}
        WHERE username = ${tidyUsername(typed)} AND removed_at IS NULL RETURNING staff_id AS id`);
      if (person === undefined) throw new PersonNotChanged('Nobody can sign in with this username');
      await signIns.endSignIns(change, String(person.id));
      await forgetDevices(change, person.id);
      writeSignIn({ event: 'passwordChanged', staffNumber: person.id });
    },

    async removeTemporaryStaff(change) {
      const people = await change.rows<{ id: number; username: string }>(sql`
        SELECT staff_id AS id, username FROM staff_member
        WHERE is_temporary AND removed_at IS NULL ORDER BY staff_id FOR UPDATE`);
      for (const { id, username } of people) {
        const orders = await holds.holdsOf(change, String(id));
        if (orders.length > 0) {
          throw new PersonNotChanged(
            `${username} still has order ${orders.join(', ')}. Mark it as delivered first`,
          );
        }
        await change.run(
          sql`UPDATE staff_member SET removed_at = ${clock.now()} WHERE staff_id = ${id}`,
        );
        await signIns.endSignIns(change, String(id));
        await forgetDevices(change, id);
        writeSignIn({ event: 'personRemoved', staffNumber: id });
      }
      return people.length;
    },

    async temporaryStaffExist(reading) {
      const row = await reading.row<{ found: boolean }>(sql`
        SELECT EXISTS (SELECT FROM staff_member WHERE is_temporary AND removed_at IS NULL) AS found`);
      return row?.found ?? false;
    },

    endAllSignIns: (change) =>
      change.run(
        sql`UPDATE sign_in SET ended_early_at = ${clock.now()} WHERE ended_early_at IS NULL`,
      ),
  };
}
