import { refusal } from '../../../shared/refusals.ts';
import { sql, type Change } from '../../platform/database.ts';
import { Refused } from '../../platform/problems.ts';

/**
 * Counts wrong sign-in tries for a device and for a username (BR1.4, BR1.5).
 *
 * Every try takes its place in the count BEFORE its password is checked, and gives it back if the
 * password was right. So however many arrive at the same moment, no more than the limit are checked.
 */
const MINUTE = 60_000;
const WAIT = 15 * MINUTE;

const LIMITS = {
  device: { tries: 5, within: 15 * MINUTE },
  username: { tries: 20, within: 60 * MINUTE },
} as const;
type Kind = keyof typeof LIMITS;

export interface TryKeys {
  device: string;
  username: string;
}

export interface TakenTry {
  keys: TryKeys;
  at: Date;
  /** This try was the last one before the wait, for these. */
  reached: Kind[];
}

interface Count {
  times: Date[];
  waitUntil: Date | null;
}

/** Always the device first, then the username, so that two tries never wait for each other for ever. */
const KINDS: readonly Kind[] = ['device', 'username'];

async function lockCount(change: Change, kind: Kind, key: string): Promise<Count> {
  await change.run(sql`
    INSERT INTO sign_in_limit (limit_key, kind) VALUES (${key}, ${kind}) ON CONFLICT DO NOTHING`);
  const row = await change.row<{ times: Date[]; wait_until: Date | null }>(sql`
    SELECT wrong_try_times AS times, wait_until FROM sign_in_limit WHERE limit_key = ${key} FOR UPDATE`);
  return { times: row?.times ?? [], waitUntil: row?.wait_until ?? null };
}

const save = (change: Change, key: string, { times, waitUntil }: Count): Promise<number> =>
  change.run(sql`
    UPDATE sign_in_limit SET wrong_try_times = ${times}, wait_until = ${waitUntil} WHERE limit_key = ${key}`);

export async function takeTry(change: Change, keys: TryKeys, at: Date): Promise<TakenTry> {
  const now = at.getTime();
  const counts: { kind: Kind; key: string; count: Count }[] = [];
  for (const kind of KINDS) {
    counts.push({ kind, key: keys[kind], count: await lockCount(change, kind, keys[kind]) });
  }
  const waits = counts
    .map(({ count }) => count.waitUntil?.getTime() ?? 0)
    .filter((waitUntil) => waitUntil > now);
  // Refused without checking the password. Not counted, and the wait does not get longer.
  if (waits.length > 0) {
    throw new Refused(refusal('TOO_MANY_TRIES'), { tryAgainAt: new Date(Math.max(...waits)) });
  }
  const reached: Kind[] = [];
  for (const { kind, key, count } of counts) {
    const { tries, within } = LIMITS[kind];
    // A wait that is over starts the count from zero.
    const earlier =
      count.waitUntil === null ? count.times.filter((time) => time.getTime() > now - within) : [];
    const times = [...earlier, at];
    const isLast = times.length >= tries;
    if (isLast) reached.push(kind);
    await save(change, key, { times, waitUntil: isLast ? new Date(now + WAIT) : null });
  }
  return { keys, at, reached };
}

export async function giveTryBack(change: Change, taken: TakenTry): Promise<void> {
  for (const kind of KINDS) {
    const key = taken.keys[kind];
    const { times, waitUntil } = await lockCount(change, kind, key);
    const place = times.findIndex((time) => time.getTime() === taken.at.getTime());
    if (place === -1) continue;
    const left = times.toSpliced(place, 1);
    await save(change, key, {
      times: left,
      waitUntil: left.length < LIMITS[kind].tries ? null : waitUntil,
    });
  }
}

/** Counts that no longer matter to anyone. */
export const tidyTries = (change: Change, now: Date): Promise<number> =>
  change.run(sql`
    DELETE FROM sign_in_limit
    WHERE coalesce(wait_until, 'epoch') <= ${now}
      AND NOT EXISTS (
        SELECT FROM unnest(wrong_try_times) AS tried
        WHERE tried > ${new Date(now.getTime() - LIMITS.username.within)})`);
