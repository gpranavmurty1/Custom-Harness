import type { RiderAnswer, StaffMeAnswer } from '../../../shared/answers.ts';
import { indiaTime } from '../../../shared/india-time.ts';
import { refusal } from '../../../shared/refusals.ts';
import type { Move, Role } from '../../../shared/words.ts';
import type { Clock } from '../../platform/clock.ts';
import { sql, type Reading } from '../../platform/database.ts';
import { copyOf } from '../../platform/locker.ts';
import { Refused } from '../../platform/problems.ts';

/** Who is asking, and may they? (contract C3) */
export interface Person {
  readonly staffId: string;
  readonly username: string;
  readonly role: Role;
}

export type StaffAction =
  | Move
  | 'correctEarlierResult'
  | 'setMark'
  | 'seeOrders'
  | 'seeAnyOrder'
  | 'seeRiders'
  | 'seeOwnDeliveries';

/** An administrator may do everything except these (BR1.8). They have no deliveries of their own. */
const NOT_FOR_ADMINISTRATORS: readonly StaffAction[] = ['pickUp', 'seeOwnDeliveries'];
/** Only for their own orders. Delivery decides which those are (BR1.9). */
const FOR_RIDERS: readonly StaffAction[] = [
  'pickUp',
  'deliver',
  'failDelivery',
  'seeOwnDeliveries',
];

export interface People {
  whoIsAsking(reading: Reading, signIn: string | undefined): Promise<Person>;
  mayDo(person: Person, action: StaffAction): void;
  me(person: Person): StaffMeAnswer;
  listRiders(reading: Reading, by: Person): Promise<RiderAnswer[]>;
  namesOf(reading: Reading, staffIds: readonly string[]): Promise<Map<string, string>>;
}

export function createPeople(clock: Clock): People {
  /** Only a person who was found by a valid sign-in is ever in here. Nobody can make one up. */
  const known = new WeakMap<Person, Date>();

  function endOf(person: Person): Date {
    const endsAt = known.get(person);
    if (endsAt === undefined) throw new Refused(refusal('SIGNED_OUT'));
    return endsAt;
  }

  const people: People = {
    async whoIsAsking(reading, signIn) {
      const found =
        signIn === undefined
          ? undefined
          : await reading.row<{ id: number; username: string; role: Role; ends_at: Date }>(sql`
              SELECT staff_id AS id, username, role, ends_at
              FROM sign_in JOIN staff_member USING (staff_id)
              WHERE sign_in_copy = ${copyOf(signIn)}
                AND ended_early_at IS NULL
                AND ends_at > ${clock.now()}
                AND removed_at IS NULL
                AND password_set_at <= started_at`);
      if (found === undefined) throw new Refused(refusal('SIGNED_OUT'));
      const { id, username, role, ends_at } = found;
      const person = Object.freeze({ staffId: String(id), username, role });
      known.set(person, ends_at);
      return person;
    },

    mayDo(person, action) {
      endOf(person);
      const allowed =
        person.role === 'administrator'
          ? !NOT_FOR_ADMINISTRATORS.includes(action)
          : FOR_RIDERS.includes(action);
      if (!allowed) throw new Refused(refusal('NOT_ALLOWED'));
    },

    me(person) {
      const { username, role } = person;
      return { username, role, endsAt: indiaTime(endOf(person)) };
    },

    async listRiders(reading, by) {
      people.mayDo(by, 'seeRiders');
      const riders = await reading.rows<{ id: number; username: string }>(sql`
        SELECT staff_id AS id, username FROM staff_member
        WHERE role = 'rider' AND removed_at IS NULL ORDER BY username`);
      return riders.map(({ id, username }) => ({ staffId: String(id), username }));
    },

    async namesOf(reading, staffIds) {
      if (staffIds.length === 0) return new Map();
      const names = await reading.rows<{ id: number; username: string }>(sql`
        SELECT staff_id AS id, username FROM staff_member
        WHERE staff_id = ANY(${staffIds.map(Number)}::int[])`);
      return new Map(names.map(({ id, username }) => [String(id), username]));
    },
  };
  return people;
}
