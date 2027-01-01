import type * as z from 'zod/mini';
import type {
  ActionDoneAnswer,
  FaultAnswer,
  NothingNewAnswer,
  NotUnderstoodAnswer,
  WaitAnswer,
} from '../../shared/answers.ts';
import { indiaTime } from '../../shared/india-time.ts';
import type { Refusal } from '../../shared/refusals.ts';
import type { RequestKind } from '../platform/request-list.ts';
import { fingerprintOf } from '../platform/locker.ts';
import type { Refused } from '../platform/problems.ts';
import { referenceOf } from '../platform/records.ts';

/** How a request ended, for the records and the watcher (NFR6.6). */
export type RequestResult = 'done' | 'refused' | 'fault' | 'wait' | 'notUnderstood';

/** The request had a shape that no page sends. Nothing was looked up. */
export class NotUnderstood extends Error {
  override name = 'NotUnderstood';
  readonly status: number;

  constructor(status = 400) {
    super('Not understood');
    this.status = status;
  }
}

/** Checks what came in against its exact shape. Unknown fields are refused (NFR8.6). */
export function understand<Shape extends z.ZodMiniType>(
  shape: Shape,
  value: unknown,
): z.infer<Shape> {
  const result = shape.safeParse(value);
  if (!result.success) throw new NotUnderstood();
  return result.data;
}

export const notUnderstoodAnswer = (): NotUnderstoodAnswer => ({
  notUnderstood: { message: 'The app did not understand this request.' },
});

export const waitAnswer = (seconds: number): WaitAnswer => ({
  wait: { seconds, message: `Too many requests. Wait ${String(seconds)} seconds.` },
});

export function faultAnswer(requestNumber: string): FaultAnswer {
  const reference = referenceOf(requestNumber);
  return {
    fault: { reference, message: `Something went wrong on our side. Reference ${reference}.` },
  };
}

export interface RefusedAnswer {
  refusals: readonly Refusal[];
  currentOrder?: ActionDoneAnswer['order'];
  tryAgainAt?: string;
}

export function refusedAnswer(
  refused: Refused,
  currentOrder?: ActionDoneAnswer['order'],
): RefusedAnswer {
  const { refusals, tryAgainAt } = refused;
  return {
    refusals,
    ...(currentOrder === undefined ? {} : { currentOrder }),
    ...(tryAgainAt === undefined ? {} : { tryAgainAt: indiaTime(tryAgainAt) }),
  };
}

/** The numbers that contracts C11 and C12 give to each refusal. */
export function statusOf(refused: Refused, kind: RequestKind | undefined): number {
  if (refused.has('SIGNED_OUT')) return 401;
  if (refused.has('TOO_MANY_TRIES')) return 429;
  // A wrong username or password.
  if (refused.has('NOT_ALLOWED')) return kind === 'signIn' ? 401 : 403;
  if (refused.has('NOT_FOUND')) return 404;
  return refused.has('DETAILS_INVALID') ? 422 : 409;
}

/**
 * A short value worked out from the whole answer, without the time at which it was made: otherwise
 * every answer would look new (R-16 of NFR Design).
 */
export function fingerprintOfAnswer(answer: object): string {
  const content = { ...answer, asOf: undefined };
  return fingerprintOf(JSON.stringify(content));
}

export const nothingNew = (answer: object, now: Date): NothingNewAnswer => ({
  nothingNew: true,
  asOf: 'asOf' in answer && typeof answer.asOf === 'string' ? answer.asOf : indiaTime(now),
});
