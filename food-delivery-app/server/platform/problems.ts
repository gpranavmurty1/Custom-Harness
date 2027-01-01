import type { Refusal } from '../../shared/refusals.ts';

/** The program understood, and says no. Nothing is saved. A refusal is never a fault. */
export class Refused extends Error {
  override name = 'Refused';
  readonly refusals: readonly Refusal[];
  /** From when to try again, for a sign-in limit. */
  readonly tryAgainAt: Date | undefined;

  constructor(refusals: Refusal | readonly Refusal[], more: { tryAgainAt?: Date } = {}) {
    super('Refused');
    this.refusals = Array.isArray(refusals)
      ? (refusals as readonly Refusal[])
      : [refusals as Refusal];
    this.tryAgainAt = more.tryAgainAt;
  }

  has(code: Refusal['code']): boolean {
    return this.refusals.some((refusal) => refusal.code === code);
  }
}

/**
 * Something on our side did not work. The code and the place in the program are recorded, never the
 * words of the cause: those can contain what was being saved (NFR6.7).
 */
export class Fault extends Error {
  override name = 'Fault';
  readonly code: string;

  constructor(code: string, cause?: unknown) {
    super(code, { cause });
    this.code = code;
  }
}

const PLACE = /(?:shared|server|web|hosting|scripts)\/[\w./-]+:\d+/;

/** Where in our own program an error happened, such as "server/blocks/ordering/placing.ts:120". */
export function placeOf(error: unknown): string | undefined {
  let current = error;
  let found: string | undefined;
  for (let depth = 0; current instanceof Error && depth < 5; depth += 1) {
    const frames = (current.stack ?? '').split('\n').filter((line) => /^\s+at /.test(line));
    const place = frames
      .filter((line) => !line.includes('node_modules'))
      .map((line) => PLACE.exec(line)?.[0])
      .find((match) => match !== undefined && !match.startsWith('server/platform/database'));
    found = place ?? found;
    current = current.cause;
  }
  return found;
}

export const codeOf = (error: unknown): string =>
  error instanceof Fault ? error.code : 'UNEXPECTED';
