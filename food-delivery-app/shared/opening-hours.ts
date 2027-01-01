import * as z from 'zod/mini';
import { indiaTime } from './india-time.ts';

/**
 * When the restaurant is open, for alerts and releases (R-19). The app, the installer and the minute check
 * use the same words and the same rules. Until U3, the developers set the hours by hand.
 */
export const DAYS = [
  'sunday',
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'friday',
  'saturday',
] as const;

const time = z.string().check(z.regex(/^([01]\d|2[0-3]):[0-5]\d$/));
/** A closing time that is not after the opening time belongs to the next morning. */
const oneDay = z.array(z.strictObject({ opens: time, closes: time })).check(z.maxLength(3));
export const openingHoursShape = z.strictObject({
  sunday: oneDay,
  monday: oneDay,
  tuesday: oneDay,
  wednesday: oneDay,
  thursday: oneDay,
  friday: oneDay,
  saturday: oneDay,
});
export type OpeningHours = z.infer<typeof openingHoursShape>;

const MINUTE = 60_000;
const DAY_MINUTES = 24 * 60;
const WEEK_MINUTES = 7 * DAY_MINUTES;

/** Minutes since Sunday midnight in India. */
function minuteOfWeek(at: Date): number {
  const india = indiaTime(at);
  const day = new Date(`${india.slice(0, 10)}T00:00:00Z`).getUTCDay();
  return day * DAY_MINUTES + Number(india.slice(11, 13)) * 60 + Number(india.slice(14, 16));
}

const minutesOf = (clock: string): number =>
  Number(clock.slice(0, 2)) * 60 + Number(clock.slice(3, 5));

function periodsOf(hours: OpeningHours): { from: number; minutes: number }[] {
  return DAYS.flatMap((day, index) =>
    hours[day].map(({ opens, closes }) => {
      const length = minutesOf(closes) - minutesOf(opens);
      return {
        from: index * DAY_MINUTES + minutesOf(opens),
        minutes: length > 0 ? length : length + DAY_MINUTES,
      };
    }),
  );
}

/** Without valid hours (null), the app counts as always open: a fault then always rings. */
export function isOpen(hours: OpeningHours | null, at: Date): boolean {
  if (hours === null) return true;
  const now = minuteOfWeek(at);
  return periodsOf(hours).some(
    ({ from, minutes }) => (now - from + WEEK_MINUTES) % WEEK_MINUTES < minutes,
  );
}

/** An alert rings while the restaurant is open, and in the last hour before it opens. */
export const mayRing = (hours: OpeningHours | null, at: Date): boolean =>
  isOpen(hours, at) || isOpen(hours, new Date(at.getTime() + 60 * MINUTE));

/** How many minutes the restaurant is open in a usual week. */
export function openMinutesInAWeek(hours: OpeningHours | null): number {
  if (hours === null) return WEEK_MINUTES;
  return periodsOf(hours).reduce((sum, { minutes }) => sum + minutes, 0);
}

/** Null when the text does not describe valid hours. */
export function readOpeningHours(text: string): OpeningHours | null {
  try {
    const read = openingHoursShape.safeParse(JSON.parse(text));
    return read.success ? read.data : null;
  } catch {
    return null;
  }
}
