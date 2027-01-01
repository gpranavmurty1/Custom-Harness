import type * as z from 'zod/mini';
import { HEADERS, SECONDS } from '../../shared/protocol.ts';
import type { SetAlarm } from './alarm.ts';
import type { Asker, Refused } from './ask.ts';
import { createStore, type Store } from './store.ts';

/** What an open page knows (BR4.4, BR4.6). */
export interface Fresh<Answer> {
  /** The last good answer. It stays when a refresh fails. */
  answer: Answer | null;
  /** When that answer was true, in the program's time. */
  asOf: Date | null;
  /** The program said no. Then there is no answer, so that no details stay on the screen. */
  refused: Refused | null;
  /** Nothing could be shown yet, and the last try failed. */
  couldNotLoad: boolean;
  /** 30 seconds without a good answer. */
  outOfDate: boolean;
}

export interface Refresher<Answer> {
  state: Store<Fresh<Answer>>;
  start: () => void;
  stop: () => void;
  /** Asks at once, instead of waiting for the next normal time. */
  refreshNow: () => void;
  /** Shows what an action was answered with. Refreshes that began earlier no longer count. */
  show: (answer: Answer) => void;
}

export interface RefresherParts<Answer> {
  asker: Asker;
  setAlarm: SetAlarm;
  path: string;
  shape: z.ZodMiniType<Answer>;
  headers?: Record<string, string> | undefined;
  /** Customers' and riders' pages may rest while nobody is looking at them. */
  restsWhileHidden: boolean;
}

const isVisible = (): boolean => document.visibilityState === 'visible';

const asOfIn = (answer: unknown): Date | null => {
  const { asOf } = (answer ?? {}) as { asOf?: unknown };
  return typeof asOf === 'string' ? new Date(asOf) : null;
};

/** Asks every 8 seconds whether anything has changed, one request at a time. */
export function createRefresher<Answer>(parts: RefresherParts<Answer>): Refresher<Answer> {
  const { asker, setAlarm, path, shape } = parts;
  const nothingYet: Fresh<Answer> = {
    answer: null,
    asOf: null,
    refused: null,
    couldNotLoad: false,
    outOfDate: false,
  };
  const state = createStore(nothingYet);
  const change = (next: Partial<Fresh<Answer>>): void => {
    state.set({ ...state.get(), ...next });
  };

  let running = false;
  /** Each request gets a number. An answer counts only while its number is the newest. */
  let newest = 0;
  let current: AbortController | null = null;
  let fingerprint: string | null = null;
  let stopAlarm = (): void => undefined;
  let stopAgeAlarm = (): void => undefined;
  let lastGoodAt: number | null = null;
  let startedAt = 0;
  /** For the measure "fresh pages": the last gap, and how much of the present one was visible. */
  let gap: number | null = null;
  let visibleSince: number | null = null;
  let visibleBefore = 0;

  const visibleTime = (now: number): number =>
    visibleBefore + (visibleSince === null ? 0 : now - visibleSince);

  const checkAge = (): void => {
    const since = lastGoodAt ?? startedAt;
    if (performance.now() - since >= SECONDS.outOfDate * 1_000) change({ outOfDate: true });
  };

  const good = (asOf: Date): void => {
    const now = performance.now();
    if (lastGoodAt !== null) gap = visibleTime(now) / 1_000;
    visibleBefore = 0;
    visibleSince = isVisible() ? now : null;
    lastGoodAt = now;
    change({ asOf, couldNotLoad: false, outOfDate: false });
    stopAgeAlarm();
    stopAgeAlarm = setAlarm(SECONDS.outOfDate * 1_000, () => {
      // A page that comes back into view asks first, and judges its age when that fails.
      if (isVisible()) checkAge();
    });
  };

  const plan = (waitSeconds = 0): void => {
    stopAlarm();
    const spread = Math.random() * SECONDS.refreshSpread;
    const wait = Math.max(SECONDS.refresh + spread, waitSeconds);
    stopAlarm = setAlarm(wait * 1_000, () => {
      if (parts.restsWhileHidden && !isVisible()) return;
      void refresh();
    });
  };

  async function refresh(): Promise<void> {
    if (!running || asker.reloadNeeded.get()) return;
    newest += 1;
    const mine = newest;
    current?.abort();
    current = new AbortController();
    plan();
    const outcome = await asker.ask(path, {
      shape,
      seconds: SECONDS.refreshTimeout,
      signal: current.signal,
      headers: {
        ...parts.headers,
        ...(fingerprint === null ? {} : { [HEADERS.fingerprint]: fingerprint }),
        ...(gap === null ? {} : { [HEADERS.answerGap]: gap.toFixed(1) }),
      },
    });
    // An older answer never replaces a newer one, and nothing is shown after the page was left.
    if (mine !== newest) return;
    if (outcome.kind !== 'unclear') gap = null;
    switch (outcome.kind) {
      case 'answer':
        fingerprint = outcome.fingerprint;
        change({ answer: outcome.answer, refused: null });
        good(asOfIn(outcome.answer) ?? asker.now());
        break;
      case 'nothingNew':
        good(new Date(outcome.asOf));
        break;
      case 'refused':
        if (asker.reloadNeeded.get()) break;
        fingerprint = null;
        change({ answer: null, refused: outcome });
        good(asker.now());
        break;
      case 'unclear': {
        const { answer, refused } = state.get();
        if (answer === null && refused === null) change({ couldNotLoad: true });
        checkAge();
        if (outcome.waitSeconds !== undefined) plan(outcome.waitSeconds);
      }
    }
  }

  const refreshNow = (): void => void refresh();
  const visibilityChanged = (): void => {
    const now = performance.now();
    if (isVisible()) {
      visibleSince = now;
      refreshNow();
    } else if (visibleSince !== null) {
      visibleBefore += now - visibleSince;
      visibleSince = null;
    }
  };

  return {
    state,
    refreshNow,
    start() {
      running = true;
      startedAt = performance.now();
      visibleSince = isVisible() ? startedAt : null;
      document.addEventListener('visibilitychange', visibilityChanged);
      window.addEventListener('online', refreshNow);
      refreshNow();
    },
    stop() {
      running = false;
      newest += 1;
      current?.abort();
      stopAlarm();
      stopAgeAlarm();
      document.removeEventListener('visibilitychange', visibilityChanged);
      window.removeEventListener('online', refreshNow);
    },
    show(answer) {
      newest += 1;
      current?.abort();
      fingerprint = null;
      change({ answer, refused: null });
      good(asOfIn(answer) ?? asker.now());
      refreshNow();
    },
  };
}
