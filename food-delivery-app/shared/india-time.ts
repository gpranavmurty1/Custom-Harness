/** Times in India, which is always 5 hours and 30 minutes ahead, without summer time. */
const INDIA_AHEAD = 5.5 * 3_600_000;
const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const BUSINESS_DAY_STARTS = 5 * HOUR;
/** 5 am in India on the first day that computers count from. */
const A_FIVE_AM = BUSINESS_DAY_STARTS - INDIA_AHEAD;

const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;

/** A `Date` whose UTC parts read as the time in India. */
const asIndia = (at: Date): Date => new Date(at.getTime() + INDIA_AHEAD);

/** "2027-01-04T19:42:07.000+05:30": how every time is sent. */
export const indiaTime = (at: Date): string => asIndia(at).toISOString().replace('Z', '+05:30');

const A_SPAN = /^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2})(?:\+(\d{1,5}))?$/;

/**
 * "2027-01-04T19:42+3" is 3 minutes, from 19:42 to 19:44. Without "+3" it is one. The minute check writes
 * failed minutes this way, and the monthly figures read them. Null when the text is something else.
 */
export function minutesInSpan(span: string): string[] | null {
  const [, from, count = '1'] = A_SPAN.exec(span) ?? [];
  const start = new Date(`${from ?? ''}:00+05:30`).getTime();
  if (Number.isNaN(start)) return null;
  return Array.from({ length: Number(count) }, (_, index) =>
    indiaTime(new Date(start + index * 60_000)).slice(0, 16),
  );
}

export interface BusinessDay {
  /** The date on which the business day began, such as "2027-01-04". */
  businessDay: string;
  startsAt: Date;
  endsAt: Date;
}

/** From 5 am to 5 am in India: 1 am on 2 March belongs to 1 March (BR2.8, contract C9). */
export function businessDayOf(at: Date): BusinessDay {
  const start = Math.floor((at.getTime() - A_FIVE_AM) / DAY) * DAY + A_FIVE_AM;
  return {
    businessDay: indiaTime(new Date(start)).slice(0, 10),
    startsAt: new Date(start),
    endsAt: new Date(start + DAY),
  };
}

/** The business day that began on this date. */
export function businessDayOn(date: string): BusinessDay {
  return businessDayOf(new Date(`${date}T05:00:00+05:30`));
}

/** The first 5 am that is at least 12 hours after the start (BR1.6). */
export function signInEnd(startedAt: Date): Date {
  const earliest = startedAt.getTime() + 12 * HOUR;
  return new Date(Math.ceil((earliest - A_FIVE_AM) / DAY) * DAY + A_FIVE_AM);
}

const clockTime = (india: Date): string => {
  const hours = india.getUTCHours();
  const minutes = String(india.getUTCMinutes()).padStart(2, '0');
  return `${hours % 12 === 0 ? 12 : hours % 12}:${minutes} ${hours < 12 ? 'am' : 'pm'}`;
};

/** "7:42 pm", or "24 December, 7:42 pm" when it was not today in India. */
export function showTime(at: Date, now: Date): string {
  const india = asIndia(at);
  const sameDay = india.toISOString().slice(0, 10) === asIndia(now).toISOString().slice(0, 10);
  if (sameDay) return clockTime(india);
  return `${india.getUTCDate()} ${MONTHS[india.getUTCMonth()] ?? ''}, ${clockTime(india)}`;
}
