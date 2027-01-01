import { randomInt } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import pg from 'pg';
import { minutesInSpan } from '../../shared/india-time.ts';
import { readOpeningHours } from '../../shared/opening-hours.ts';
import type { Role } from '../../shared/words.ts';
import { PersonNotChanged } from '../blocks/staff/index.ts';
import type { Clock } from '../platform/clock.ts';
import { createClosedSwitch } from '../platform/closed-switch.ts';
import { createLocker } from '../platform/locker.ts';
import { makeDatabaseChanges, readChanges } from '../platform/migrations.ts';
import { readSenderState } from '../platform/sender-state.ts';
import type { Secrets, Settings } from '../platform/settings.ts';
import { readText } from '../platform/small-files.ts';
import { percent } from '../running/developers-page.ts';
import { measure, readMinutes, sharesOf } from '../running/figures.ts';
import { createParts, type AppParts } from '../running/parts.ts';

/**
 * What developers can do on the computer, and nobody can do from a page (BR1.11).
 * Each command gives the lines to show. A password is shown once and is not kept anywhere.
 */
export interface Commanding {
  settings: Settings;
  secrets: Secrets;
  clock: Clock;
}

/** The command was typed wrongly, or may not run now. Nothing was changed. */
export class CommandRefused extends Error {
  override name = 'CommandRefused';
}

export interface Command {
  usage: string;
  what: string;
  run(on: Commanding, given: string[]): Promise<string[]>;
}

/** Without signs that look alike, such as 0 and O. 20 of these cannot be guessed. */
const SIGNS = 'abcdefghjkmnpqrstuvwxyz23456789';
export function newPassword(): string {
  const group = (): string =>
    Array.from({ length: 4 }, () => SIGNS[randomInt(SIGNS.length)] ?? '').join('');
  return Array.from({ length: 5 }, group).join('-');
}

async function withParts<T>(on: Commanding, work: (parts: AppParts) => Promise<T>): Promise<T> {
  const parts = createParts(on);
  try {
    return await work(parts);
  } finally {
    await parts.database.close();
  }
}

const shownOnce = (username: string, password: string): string[] => [
  `Username: ${username}`,
  `Password: ${password}`,
];
const HAND_OVER = 'This password is shown only now. Hand it over in person or by phone.';

const need = (command: string, value: string | undefined): string => {
  if (value === undefined || value === '') {
    throw new CommandRefused(`Use it like this: ${COMMANDS[command]?.usage ?? command}`);
  }
  return value;
};

const TEMPORARY = [
  ['temporary-admin', 'administrator'],
  ['temporary-rider', 'rider'],
] as const;

const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;

/** The failed minutes from the minute check's email, as they stand there. */
function readFailedOutside(file: string): Set<string> {
  let lines: string[];
  try {
    lines = readFileSync(file, 'utf8')
      .split(/\s+/)
      .filter((line) => line !== '');
  } catch {
    throw new CommandRefused(`This file cannot be read: ${file}`);
  }
  return new Set(
    lines.flatMap((line) => {
      const minutes = minutesInSpan(line);
      if (minutes === null) {
        throw new CommandRefused(
          `Not a minute such as 2027-01-04T19:42 or 2027-01-04T19:42+3: ${line}`,
        );
      }
      return minutes;
    }),
  );
}

export const COMMANDS: Record<string, Command> = {
  'change-database': {
    usage: 'change-database',
    what: 'Makes the database changes that this version needs',
    async run({ secrets, clock }) {
      const client = new pg.Client({ connectionString: secrets.databaseAddress });
      await client.connect();
      try {
        const made = await makeDatabaseChanges(client, await readChanges(), clock.now());
        return [made.length === 0 ? 'Nothing to change' : `Changes made: ${made.join(', ')}`];
      } finally {
        await client.end();
      }
    },
  },

  'create-staff': {
    usage: 'create-staff <username> <administrator|rider>',
    what: 'Creates a person who can sign in, and shows their password once',
    run: (on, [first, second]) =>
      withParts(on, async ({ database, staff }) => {
        const username = need('create-staff', first);
        const role = need('create-staff', second);
        if (role !== 'administrator' && role !== 'rider') {
          throw new CommandRefused('The role is administrator or rider');
        }
        const password = newPassword();
        await database.change((change) =>
          staff.createPerson(change, { username, role: role satisfies Role, password }),
        );
        return [...shownOnce(username, password), HAND_OVER];
      }),
  },

  'reset-password': {
    usage: 'reset-password <username>',
    what: 'Gives a person a new password, shows it once, and signs them out everywhere',
    run: (on, [first]) =>
      withParts(on, async ({ database, staff }) => {
        const username = need('reset-password', first);
        const password = newPassword();
        await database.change((change) => staff.setPassword(change, username, password));
        return [...shownOnce(username, password), HAND_OVER];
      }),
  },

  'create-temporary-staff': {
    usage: 'create-temporary-staff',
    what: 'For checking a restore: closes the app to visitors, and creates an administrator and a rider',
    run: (on) =>
      withParts(on, async ({ database, staff, clock }) => {
        // Closed first, so that there is no moment in which both are true.
        createClosedSwitch(on.settings.stateFolder).close();
        // A username is never used twice, so each restore needs new ones.
        const mark = clock.now().getTime().toString(36);
        const people = TEMPORARY.map(([name, role]) => ({
          username: `${name}-${mark}`,
          role,
          password: newPassword(),
          isTemporary: true,
        }));
        await database.change(async (change) => {
          if (await staff.temporaryStaffExist(change)) {
            throw new CommandRefused('There are temporary staff already. Remove them first');
          }
          for (const person of people) await staff.createPerson(change, person);
        });
        return [
          ...people.flatMap(({ username, password }) => shownOnce(username, password)),
          'The app is closed to visitors. Afterwards: remove-temporary-staff, then open-to-visitors',
        ];
      }),
  },

  'remove-temporary-staff': {
    usage: 'remove-temporary-staff',
    what: 'Removes them and ends their sign-ins',
    run: (on) =>
      withParts(on, async ({ database, staff }) => {
        const count = await database.change((change) => staff.removeTemporaryStaff(change));
        return [`${count} temporary staff removed`];
      }),
  },

  'end-all-sign-ins': {
    usage: 'end-all-sign-ins',
    what: 'After a restore or a break-in: everyone has to sign in again',
    run: (on) =>
      withParts(on, async ({ database, staff }) => {
        const count = await database.change((change) => staff.endAllSignIns(change));
        return [`${count} sign-ins ended`];
      }),
  },

  'close-to-visitors': {
    usage: 'close-to-visitors',
    what: 'Visitors see only the page that asks them to call',
    run: ({ settings }) => {
      createClosedSwitch(settings.stateFolder).close();
      return Promise.resolve(['Closed to visitors']);
    },
  },

  'open-to-visitors': {
    usage: 'open-to-visitors',
    what: 'Opens again. Refused while temporary staff exist',
    run: (on) =>
      withParts(on, async ({ database, staff }) => {
        if (await database.oneReading((reading) => staff.temporaryStaffExist(reading))) {
          throw new CommandRefused('Temporary staff still exist. Run remove-temporary-staff first');
        }
        createClosedSwitch(on.settings.stateFolder).open();
        return ['Open to visitors'];
      }),
  },

  'set-restaurant': {
    usage: 'set-restaurant <name> <phone number>',
    what: 'Sets the name and phone number that every page shows',
    run: (on, [first, second]) =>
      withParts(on, async ({ database, restaurantSettings }) => {
        const name = need('set-restaurant', first?.trim());
        const phoneNumber = need('set-restaurant', second?.trim());
        if (name.length > 80) throw new CommandRefused('The name has at most 80 characters');
        if (!/^\d{10}$/.test(phoneNumber)) {
          throw new CommandRefused('The phone number has exactly 10 digits, without +91');
        }
        await database.change((change) =>
          restaurantSettings.setProfile(change, { name, phoneNumber }),
        );
        return [`Every page now shows ${name}, ${phoneNumber}`];
      }),
  },

  'move-numbers-forward': {
    usage: 'move-numbers-forward <how many>',
    what: 'After a restore: order numbers that may have been given out are never given again',
    run: (on, [first]) =>
      withParts(on, async ({ database, ordering }) => {
        const by = Number(need('move-numbers-forward', first));
        if (!Number.isInteger(by) || by < 1 || by > 10_000) {
          throw new CommandRefused('Give a whole number from 1 to 10000');
        }
        const last = await database.change((change) => ordering.moveNumbersForward(change, by));
        return [`The next order gets the number ${last + 1}`];
      }),
  },

  'check-values': {
    usage: 'check-values',
    what: 'Eight signs for each key, to compare with the recovery set. They say nothing about the key',
    run: ({ secrets }) =>
      Promise.resolve(
        Object.entries(createLocker(secrets.detailsKeys, secrets.searchKeys).checkValues()).map(
          ([name, value]) => `${name}: ${value}`,
        ),
      ),
  },

  'lock-again': {
    usage: 'lock-again',
    what: 'After replacing a key: locks everything with the new key, and leaves no trace of the old one',
    run: (on) =>
      withParts(on, async ({ database, ordering }) => {
        let total = 0;
        for (;;) {
          const count = await database.change((change) => ordering.relockOldValues(change));
          if (count === 0) break;
          total += count;
        }
        await ordering.rewriteDetails(database);
        return [`${total} values locked again. The old key can be removed from the secrets file`];
      }),
  },

  'monthly-figures': {
    usage: 'monthly-figures <month, such as 2027-01> [file with the failed minutes from the email]',
    what: "The numbers for the product owner, joined with the minute check's own (R-21)",
    run({ settings, clock }, [first, file]) {
      const month = need('monthly-figures', first);
      if (!MONTH.test(month)) throw new CommandRefused('Give the month like this: 2027-01');
      const from = new Date(`${month}-01T00:00:00+05:30`);
      const next = new Date(from.getTime() + 32 * 86_400_000).toISOString().slice(0, 7);
      const ends = new Date(`${next}-01T00:00:00+05:30`);
      const to = ends < clock.now() ? ends : clock.now();
      const minutes = readMinutes(join(settings.recordsFolder, 'figures'), from, to);
      const failedOutside = file === undefined ? undefined : readFailedOutside(file);
      const { openingHoursFile, senderStateFile } = settings;
      const hours =
        openingHoursFile === null ? null : readOpeningHours(readText(openingHoursFile) ?? '');
      const ordering = measure({
        minutes,
        from,
        to,
        hours,
        ...(failedOutside === undefined ? {} : { failedOutside }),
      });
      const shares = sharesOf(minutes);
      const sender = senderStateFile === null ? null : readSenderState(senderStateFile);
      const source = failedOutside === undefined ? ', seen from inside only' : '';
      return Promise.resolve([
        `Month: ${month}`,
        `Ordering works: ${percent(ordering.orderingWorks)} (target 99.5%)${source}. ${ordering.failedMinutes} of ${ordering.openMinutes} open minutes failed`,
        `Fast answers: ${percent(shares.fastAnswers)} (target 95%)`,
        `Fresh pages: ${percent(shares.freshPages)} (target 95%)`,
        `Faults: ${percent(shares.faults)} (target below 1%)`,
        `Newest full backup that arrived: ${sender?.fullBackupAt ?? 'none known'}`,
      ]);
    },
  },
};

export { PersonNotChanged };
