import * as z from 'zod/mini';
import {
  faultShape,
  nothingNewShape,
  refusedShape,
  waitShape,
  type RiderOrderAnswer,
  type StaffOrderAnswer,
} from '../../shared/answers.ts';
import { HEADERS, PAGE_VERSION, SECONDS } from '../../shared/protocol.ts';
import type { Refusal, RefusalCode } from '../../shared/refusals.ts';
import { createStore, type Store } from './store.ts';

// Browsers are told to run no code that is made while the page runs, so the checks must not try to.
z.config({ jitless: true });

export interface Refused {
  kind: 'refused';
  refusals: Refusal[];
  currentOrder?: StaffOrderAnswer | RiderOrderAnswer | undefined;
  tryAgainAt?: string | undefined;
}

/** What a request led to. "Unclear" is everything that does not say whether something was saved. */
export type Outcome<Answer> =
  | { kind: 'answer'; answer: Answer; fingerprint: string | null }
  | { kind: 'nothingNew'; asOf: string }
  | Refused
  | { kind: 'unclear'; message?: string | undefined; waitSeconds?: number | undefined };

export interface Question<Answer> {
  /** Without it, the request only reads. */
  body?: unknown;
  changes?: boolean;
  shape: z.ZodMiniType<Answer>;
  headers?: Record<string, string>;
  /** Given up after this many seconds. */
  seconds?: number;
  signal?: AbortSignal;
}

export interface Asker {
  ask<Answer>(path: string, question: Question<Answer>): Promise<Outcome<Answer>>;
  /** The time as the program knows it. The clock of a phone can be wrong. */
  now(): Date;
  /** The program said that this page is too old (BR4.13). */
  reloadNeeded: Store<boolean>;
  /** Counts how often the program said that the sign-in has ended (BR4.14). */
  signInEnded: Store<number>;
}

export const hasCode = (refused: Refused, code: RefusalCode): boolean =>
  refused.refusals.some((one) => one.code === code);

export function createAsker(fetchIt: typeof fetch = (...asked) => fetch(...asked)): Asker {
  const reloadNeeded = createStore(false);
  const signInEnded = createStore(0);
  let ahead = 0;

  const understand = <Answer>(
    response: Response,
    content: unknown,
    shape: z.ZodMiniType<Answer>,
  ): Outcome<Answer> => {
    if (response.ok) {
      const nothingNew = nothingNewShape.safeParse(content);
      if (nothingNew.success) return { kind: 'nothingNew', asOf: nothingNew.data.asOf };
      const answer = shape.safeParse(content);
      if (!answer.success) return { kind: 'unclear' };
      const fingerprint = response.headers.get(HEADERS.fingerprint);
      return { kind: 'answer', answer: answer.data, fingerprint };
    }
    const refused = refusedShape.safeParse(content);
    if (refused.success) {
      const { currentOrder, tryAgainAt } = refused.data;
      const refusals = refused.data.refusals as Refusal[];
      return { kind: 'refused', refusals, currentOrder, tryAgainAt };
    }
    const wait = waitShape.safeParse(content);
    if (wait.success) return { kind: 'unclear', waitSeconds: wait.data.wait.seconds };
    const fault = faultShape.safeParse(content);
    return { kind: 'unclear', message: fault.success ? fault.data.fault.message : undefined };
  };

  return {
    now: () => new Date(Date.now() + ahead),
    reloadNeeded,
    signInEnded,
    async ask(path, { body, changes, shape, headers, seconds = SECONDS.actionTimeout, signal }) {
      const isChange = changes ?? body !== undefined;
      const limit = new AbortController();
      const giveUp = (): void => {
        limit.abort();
      };
      const timer = setTimeout(giveUp, seconds * 1_000);
      signal?.addEventListener('abort', giveUp);
      try {
        const response = await fetchIt(path, {
          method: isChange ? 'POST' : 'GET',
          headers: {
            [HEADERS.pageVersion]: String(PAGE_VERSION),
            ...(body === undefined ? {} : { 'content-type': 'application/json' }),
            ...headers,
          },
          ...(body === undefined ? {} : { body: JSON.stringify(body) }),
          cache: 'no-store',
          credentials: 'same-origin',
          signal: limit.signal,
        });
        const text = await response.text();
        const sent = Date.parse(response.headers.get('date') ?? '');
        if (!Number.isNaN(sent)) ahead = sent - Date.now();
        const outcome = understand(response, text === '' ? undefined : JSON.parse(text), shape);
        if (outcome.kind === 'refused') {
          if (hasCode(outcome, 'RELOAD_NEEDED')) reloadNeeded.set(true);
          if (hasCode(outcome, 'SIGNED_OUT')) signInEnded.set(signInEnded.get() + 1);
        }
        return outcome;
      } catch {
        // No connection, no answer in time, or something that is not ours. The page says so.
        return { kind: 'unclear' };
      } finally {
        clearTimeout(timer);
        signal?.removeEventListener('abort', giveUp);
      }
    },
  };
}
