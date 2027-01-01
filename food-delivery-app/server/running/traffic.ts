import { join } from 'node:path';
import * as z from 'zod/mini';
import type { Clock } from '../platform/clock.ts';
import type { ClosedSwitch } from '../platform/closed-switch.ts';
import { readJsonFile, writeWhole } from '../platform/small-files.ts';

/**
 * Adds up the month's traffic (NFR13.3). Above 1 TB each GB costs money, so at 90% visitors see only the
 * plain page until someone decides. The system counts from its last start, so the sum is kept in a file.
 */
export interface TrafficMeter {
  note(sinceStart: number): { used: number; justClosed: boolean };
  /** Closed because of the traffic, and nobody has opened again since. */
  isClosed(): boolean;
}

/** What the price of the computer includes each month. */
const INCLUDED = 1_000_000_000_000;
const CLOSE_AT = 0.9;
const SAVE_EVERY = 10;

const stateShape = z.object({
  month: z.string(),
  bytes: z.number(),
  sinceStart: z.number(),
  /** Closes once a month at most: whoever opens again has decided. */
  closed: z.boolean(),
});

export function createTrafficMeter(
  stateFolder: string,
  clock: Clock,
  closedSwitch: ClosedSwitch,
): TrafficMeter {
  const file = join(stateFolder, 'traffic.json');
  const read = stateShape.safeParse(readJsonFile(file));
  const monthNow = (): string => clock.now().toISOString().slice(0, 7);
  let state = read.success ? read.data : null;
  let looks = 0;

  return {
    note(sinceStart) {
      const month = monthNow();
      // On the very first look, what the computer has sent before belongs to this month as well.
      const before = state ?? { month, bytes: 0, sinceStart: 0, closed: false };
      const more = sinceStart >= before.sinceStart ? sinceStart - before.sinceStart : sinceStart;
      state =
        before.month === month
          ? { ...before, bytes: before.bytes + more, sinceStart }
          : { month, bytes: more, sinceStart, closed: false };
      const used = state.bytes / INCLUDED;
      const justClosed = used >= CLOSE_AT && !state.closed;
      if (justClosed) {
        closedSwitch.close();
        state.closed = true;
      }
      if (justClosed || looks % SAVE_EVERY === 0) writeWhole(file, JSON.stringify(state));
      looks += 1;
      return { used, justClosed };
    },
    isClosed: () => state?.closed === true && closedSwitch.isClosed(),
  };
}
