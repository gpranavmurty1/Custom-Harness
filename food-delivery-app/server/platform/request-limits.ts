import { randomBytes } from 'node:crypto';
import { isIPv6 } from 'node:net';
import { sameText, type Locker } from './locker.ts';

/**
 * "Too many requests, wait" (NFR8.7). Counted in memory only, before anything else is done.
 *
 * A device is recognised by a random mark that the app signs. Someone who throws the mark away counts
 * with all others without one at the same internet address.
 */
export const LIMITS = {
  device: { requests: 120, orders: 10 },
  withoutMark: { requests: 120, orders: 10 },
  internetAddress: { requests: 1_200, orders: 40 },
} as const;

const MINUTE = 60_000;
const PERIODS = { requests: MINUTE, orders: 10 * MINUTE } as const;
type Counted = keyof typeof PERIODS;

export interface Visitor {
  /** The device's mark, when it carries a valid one. */
  mark: string | undefined;
  internetAddress: string;
}

export interface RequestLimits {
  /** Counts this request, or gives the number of seconds to wait. A refused one is not counted. */
  take(visitor: Visitor, kind: { isOrder: boolean }): number | null;
}

/** For the newer addresses (IPv6), everyone in the first 64 bits is one household. */
export function internetAddressGroup(address: string): string {
  const plain = address.replace(/^::ffff:(?=\d+\.)/i, '');
  if (!isIPv6(plain)) return plain;
  const [start = '', end] = (plain.split('%')[0] ?? '').split('::');
  const first = start === '' ? [] : start.split(':');
  const last = end === undefined || end === '' ? [] : end.split(':');
  const zeros = Array.from({ length: Math.max(0, 8 - first.length - last.length) }, () => '0');
  const parts = [...first, ...zeros, ...last].slice(0, 4);
  return `${parts.map((part) => Number.parseInt(part, 16).toString(16)).join(':')}::/64`;
}

/** Times come from a clock that never jumps, in milliseconds. */
export function createRequestLimits(now: () => number = () => performance.now()): RequestLimits {
  const counts = new Map<string, number[]>();
  let lastTidy = now();

  function tidy(time: number): void {
    if (time - lastTidy < MINUTE) return;
    lastTidy = time;
    for (const [key, times] of counts) {
      const period = PERIODS[key.startsWith('orders|') ? 'orders' : 'requests'];
      if ((times.at(-1) ?? 0) <= time - period) counts.delete(key);
    }
  }

  function timesOf(key: string, counted: Counted, time: number): number[] {
    const times = (counts.get(key) ?? []).filter((one) => one > time - PERIODS[counted]);
    counts.set(key, times);
    return times;
  }

  return {
    take(visitor, { isOrder }) {
      const time = now();
      tidy(time);
      const address = internetAddressGroup(visitor.internetAddress);
      const who: [string, keyof typeof LIMITS][] = [
        visitor.mark === undefined
          ? [`no mark|${address}`, 'withoutMark']
          : [`mark|${visitor.mark}`, 'device'],
        [`address|${address}`, 'internetAddress'],
      ];
      const kinds: Counted[] = isOrder ? ['requests', 'orders'] : ['requests'];
      const all = kinds.flatMap((counted) =>
        who.map(([key, limit]) => ({
          counted,
          times: timesOf(`${counted}|${key}`, counted, time),
          most: LIMITS[limit][counted],
        })),
      );
      const waits = all
        .filter(({ times, most }) => times.length >= most)
        .map(({ times, most, counted }) => {
          const freed = times[times.length - most] ?? time;
          return freed + PERIODS[counted] - time;
        });
      if (waits.length > 0) return Math.max(1, Math.ceil(Math.max(...waits) / 1000));
      for (const { times } of all) times.push(time);
      return null;
    },
  };
}

/** A new mark: a random number and the app's signature. It says nothing about the person. */
export function newDeviceMark(locker: Locker): string {
  const mark = randomBytes(16).toString('base64url');
  return `${mark}.${locker.signMark(mark)}`;
}

export function readDeviceMark(locker: Locker, value: string | undefined): string | undefined {
  const [mark, signature] = value?.split('.') ?? [];
  if (mark === undefined || signature === undefined) return undefined;
  return sameText(locker.signMark(mark), signature) ? mark : undefined;
}
