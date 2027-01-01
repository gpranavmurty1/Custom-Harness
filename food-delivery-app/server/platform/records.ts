import { appendFileSync, mkdirSync, readdirSync, rmSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { indiaTime } from '../../shared/india-time.ts';
import type { Clock } from './clock.ts';

/**
 * Writes records. Only the listed fields exist, and each has an exact form. Everything else is
 * dropped, so that a customer's detail or a password can never get in by mistake (NFR6.7).
 */
const FIELDS = {
  event: /^[a-zA-Z]{1,40}$/,
  request: /^[0-9a-f]{32}$/,
  kind: /^[a-zA-Z]{1,40}$/,
  result: /^(done|refused|fault|wait|notUnderstood)$/,
  code: /^[A-Z][A-Z0-9_]{1,59}$/,
  milliseconds: /^\d{1,9}$/,
  version: /^[\w.-]{1,40}$/,
  orderNumber: /^\d{1,9}$/,
  staffNumber: /^\d{1,9}$/,
  place: /^(shared|server|web|hosting|scripts)\/[\w./-]+:\d+$/,
  job: /^[a-zA-Z]{1,40}$/,
  count: /^\d{1,9}$/,
} as const;

export type RecordField = keyof typeof FIELDS;
export type RecordLine = Partial<Record<RecordField, string | number | undefined>>;

export const SIGN_IN_EVENTS = [
  'signedIn',
  'wrongTry',
  'refusedByLimit',
  'signedOut',
  'personCreated',
  'personRemoved',
  'passwordChanged',
] as const;

export interface SignInRecord {
  event: (typeof SIGN_IN_EVENTS)[number];
  /** Left out when the username does not belong to anyone: people sometimes type a password there. */
  staffNumber?: number | undefined;
  internetAddress?: string | undefined;
}

export interface Records {
  /** One line for each request, fault, warning or job. */
  write(line: RecordLine): void;
  /** Kept apart, and for 180 days. */
  writeSignIn(record: SignInRecord): void;
  /** Deletes what is too old, and the oldest error records when there is too much. */
  tidy(): void;
  /** How many lines could not be written since the last look. */
  takeFailures(): number;
}

const DAY = 86_400_000;
export const KEEP_RECORDS_DAYS = 30;
export const KEEP_SIGN_INS_DAYS = 180;
const MOST_BYTES = 1_000_000_000;

const REQUESTS = /^requests-(\d{4}-\d{2}-\d{2})\.jsonl$/;
const SIGN_INS = /^sign-ins-(\d{4}-\d{2}-\d{2})\.jsonl$/;
const INTERNET_ADDRESS = /^[0-9a-fA-F.:]{2,45}$/;

/** Only the listed fields, and only when they have the right form. */
export function listedFieldsOf(line: RecordLine): Record<string, string | number> {
  const listed: Record<string, string | number> = {};
  for (const [field, form] of Object.entries(FIELDS)) {
    const value = line[field as RecordField];
    if (value !== undefined && form.test(String(value))) listed[field] = value;
  }
  return listed;
}

export function createRecords(folder: string, clock: Clock): Records {
  mkdirSync(folder, { recursive: true, mode: 0o750 });
  let failures = 0;

  function append(name: 'requests' | 'sign-ins', content: Record<string, unknown>): void {
    const time = indiaTime(clock.now());
    const file = join(folder, `${name}-${time.slice(0, 10)}.jsonl`);
    try {
      appendFileSync(file, `${JSON.stringify({ time, ...content })}\n`, { mode: 0o640 });
    } catch {
      // A full disk must not stop orders. The watcher warns about it.
      failures += 1;
    }
  }

  const filesOf = (form: RegExp): { path: string; day: string }[] =>
    readdirSync(folder)
      .flatMap((name) => {
        const day = form.exec(name)?.[1];
        return day === undefined ? [] : [{ path: join(folder, name), day }];
      })
      .sort((a, b) => a.day.localeCompare(b.day));

  function deleteOlderThan(form: RegExp, days: number): void {
    const oldest = indiaTime(new Date(clock.now().getTime() - days * DAY)).slice(0, 10);
    for (const { path, day } of filesOf(form)) if (day < oldest) rmSync(path);
  }

  return {
    write(line) {
      append('requests', listedFieldsOf(line));
    },
    writeSignIn({ event, staffNumber, internetAddress }) {
      append('sign-ins', {
        event,
        ...(staffNumber === undefined ? {} : { staffNumber }),
        ...(internetAddress !== undefined && INTERNET_ADDRESS.test(internetAddress)
          ? { internetAddress }
          : {}),
      });
    },
    tidy() {
      deleteOlderThan(REQUESTS, KEEP_RECORDS_DAYS);
      deleteOlderThan(SIGN_INS, KEEP_SIGN_INS_DAYS);
      const files = filesOf(REQUESTS).map((file) => ({ ...file, size: statSync(file.path).size }));
      let total = files.reduce((sum, file) => sum + file.size, 0);
      // Today's file stays. Sign-in records are never deleted early.
      for (const { path, size } of files.slice(0, -1)) {
        if (total <= MOST_BYTES) break;
        rmSync(path);
        total -= size;
      }
    },
    takeFailures() {
      const count = failures;
      failures = 0;
      return count;
    },
  };
}

/** What a person can read out: the first 8 characters of the request number, as "7F3A 91C2" (NFR6.9). */
export const referenceOf = (requestNumber: string): string =>
  `${requestNumber.slice(0, 4)} ${requestNumber.slice(4, 8)}`.toUpperCase();
