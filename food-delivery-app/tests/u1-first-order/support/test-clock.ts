/** A clock that the test sets. */
export interface TestClock {
  now(): Date;
  set(time: string): void;
  forward(milliseconds: number): void;
}

export const SECOND = 1_000;
export const MINUTE = 60 * SECOND;
export const HOUR = 60 * MINUTE;
export const DAY = 24 * HOUR;

/** Monday 4 January 2027, 7 pm in India: an ordinary evening. */
export const ORDINARY_EVENING = '2027-01-04T19:00:00+05:30';

export function createTestClock(start: string = ORDINARY_EVENING): TestClock {
  let time = new Date(start).getTime();
  return {
    now: () => new Date(time),
    set(next) {
      time = new Date(next).getTime();
      if (Number.isNaN(time)) throw new Error(`Not a time: ${next}`);
    },
    forward(milliseconds) {
      time += milliseconds;
    },
  };
}
