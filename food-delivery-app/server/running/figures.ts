import { appendFileSync, mkdirSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import * as z from 'zod/mini';
import { indiaTime } from '../../shared/india-time.ts';
import { isOpen, type OpeningHours } from '../../shared/opening-hours.ts';
import { SECONDS } from '../../shared/protocol.ts';

/**
 * One line for each minute that the app was running (R-21). They are kept for longer than a month, and
 * hold only counts. A minute without a line is a minute in which the app was not running.
 */
const minuteShape = z.object({
  /** Such as "2027-01-04T19:42", in India. */
  minute: z.string().check(z.regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/)),
  /** Was the restaurant open? The hours can change later, so it is written down now. */
  open: z.boolean(),
  /** The practice order said "no", or a real order or staff action ended in a fault. */
  failed: z.boolean(),
  requests: z.int(),
  /** Answered after more than 1 second. */
  slow: z.int(),
  faults: z.int(),
  gaps: z.int(),
  /** More than 12 seconds between two received answers. */
  lateGaps: z.int(),
});
export type Minute = z.infer<typeof minuteShape>;

export interface Figures {
  add(minute: Minute): void;
  /** The minutes that began at this time or later. */
  since(from: Date): Minute[];
  tidy(now: Date): void;
}

/** The longest gap between two received answers that still shows a change in time (R-15). */
export const FRESH_GAP = SECONDS.freshGap;

const DAY = 86_400_000;
const MINUTE = 60_000;
const KEEP_DAYS = 100;
/** What the measures of the developers' page look back on, and a little more. */
const IN_MEMORY_DAYS = 31;
const FILES = /^figures-(\d{4}-\d{2}-\d{2})\.jsonl$/;

export const minuteOf = (at: Date): string => indiaTime(at).slice(0, 16);
const startOf = (minute: string): Date => new Date(`${minute}:00+05:30`);

/** Reads the lines of the days that may hold this span. A broken line is left out: it counts as failed. */
export function readMinutes(folder: string, from: Date, to: Date): Minute[] {
  let names: string[];
  try {
    names = readdirSync(folder).sort();
  } catch {
    return [];
  }
  const [first, last] = [minuteOf(from), minuteOf(to)];
  return names
    .filter((name) => {
      const day = FILES.exec(name)?.[1];
      return day !== undefined && day >= first.slice(0, 10) && day <= last.slice(0, 10);
    })
    .flatMap((name) => readFileSync(join(folder, name), 'utf8').split('\n'))
    .flatMap((line) => {
      if (line === '') return [];
      try {
        const read = minuteShape.safeParse(JSON.parse(line));
        return read.success ? [read.data] : [];
      } catch {
        return [];
      }
    })
    .filter(({ minute }) => minute >= first && minute < last);
}

export function createFigures(folder: string, now: Date, onNotSaved: () => void): Figures {
  mkdirSync(folder, { recursive: true, mode: 0o750 });
  let minutes = readMinutes(folder, new Date(now.getTime() - IN_MEMORY_DAYS * DAY), now);
  return {
    add(minute) {
      minutes.push(minute);
      try {
        const file = join(folder, `figures-${minute.minute.slice(0, 10)}.jsonl`);
        appendFileSync(file, `${JSON.stringify(minute)}\n`, { mode: 0o640 });
      } catch {
        onNotSaved();
      }
    },
    since(from) {
      const first = minuteOf(from);
      return minutes.filter(({ minute }) => minute >= first);
    },
    tidy(today) {
      const inMemory = minuteOf(new Date(today.getTime() - IN_MEMORY_DAYS * DAY));
      minutes = minutes.filter(({ minute }) => minute >= inMemory);
      const oldest = indiaTime(new Date(today.getTime() - KEEP_DAYS * DAY)).slice(0, 10);
      for (const name of readdirSync(folder)) {
        const day = FILES.exec(name)?.[1];
        if (day !== undefined && day < oldest) rmSync(join(folder, name));
      }
    },
  };
}

/** Shares between 0 and 1. Null when there was nothing to measure. */
export interface Shares {
  fastAnswers: number | null;
  freshPages: number | null;
  faults: number | null;
}

export interface Measures {
  openMinutes: number;
  failedMinutes: number;
  /** Between 0 and 1. Null when the restaurant was never open. */
  orderingWorks: number | null;
}

const share = (part: number, whole: number): number | null => (whole === 0 ? null : part / whole);

/** Adds up what the pages and requests showed. */
export function sumUp(
  minutes: Minute[],
): Record<'requests' | 'slow' | 'faults' | 'gaps' | 'lateGaps', number> {
  const sum = { requests: 0, slow: 0, faults: 0, gaps: 0, lateGaps: 0 };
  for (const minute of minutes) {
    for (const count of Object.keys(sum) as (keyof typeof sum)[]) sum[count] += minute[count];
  }
  return sum;
}

export function sharesOf(minutes: Minute[]): Shares {
  const { requests, slow, faults, gaps, lateGaps } = sumUp(minutes);
  return {
    fastAnswers: share(requests - slow, requests),
    freshPages: share(gaps - lateGaps, gaps),
    faults: share(faults, requests),
  };
}

/**
 * How well ordering worked between two moments (NFR4.1). A minute of opening time fails if the app noticed it, if the
 * minute check noticed it (`failedOutside`), or if the app was not running. No minute counts twice.
 */
export function measure(span: {
  minutes: Minute[];
  from: Date;
  to: Date;
  hours: OpeningHours | null;
  failedOutside?: ReadonlySet<string>;
}): Measures {
  const { minutes, from, to, hours, failedOutside = new Set() } = span;
  const known = new Map(minutes.map((minute) => [minute.minute, minute]));
  let openMinutes = 0;
  let failedMinutes = 0;
  const first = Math.ceil(from.getTime() / MINUTE) * MINUTE;
  for (let at = first; at < to.getTime(); at += MINUTE) {
    const name = minuteOf(new Date(at));
    const minute = known.get(name);
    if (!(minute?.open ?? isOpen(hours, new Date(at)))) continue;
    openMinutes += 1;
    if (minute === undefined || minute.failed || failedOutside.has(name)) failedMinutes += 1;
  }
  return {
    openMinutes,
    failedMinutes,
    orderingWorks: share(openMinutes - failedMinutes, openMinutes),
  };
}

/** The first minute that was written down: the time before it cannot be judged. */
export const beginningOf = (minutes: Minute[]): Date | undefined =>
  minutes[0] === undefined ? undefined : startOf(minutes[0].minute);
