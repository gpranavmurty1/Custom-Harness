import { setTimeout as wait } from 'node:timers/promises';
import pg from 'pg';
import { finishWithin, type FinishingTime } from './finishing-time.ts';
import { Fault, Refused } from './problems.ts';
import { CannotStart } from './settings.ts';

/**
 * The only way to the database.
 *
 * - Instructions are written with `sql`, which always sends values apart from the instruction (NFR8.6).
 * - Everything that belongs to one change is saved completely or not at all (BR2.1, BR3.9).
 * - 3 of the 10 connections are kept for orders and staff actions (NFR3.3).
 */
export class Instruction {
  readonly parts: readonly string[];
  readonly values: readonly unknown[];

  constructor(parts: readonly string[], values: readonly unknown[]) {
    this.parts = parts;
    this.values = values;
  }

  get text(): string {
    return this.parts.reduce((text, part, index) => `${text}$${index}${part}`);
  }
}

/** Writes an instruction. A value that is itself an instruction becomes part of it. */
export function sql(strings: TemplateStringsArray, ...given: unknown[]): Instruction {
  const parts: string[] = [];
  const values: unknown[] = [];
  let open = strings[0] ?? '';
  given.forEach((value, index) => {
    const after = strings[index + 1] ?? '';
    if (value instanceof Instruction) {
      const [first = '', ...others] = value.parts;
      const last = others.pop();
      if (last === undefined) {
        open += first + after;
      } else {
        parts.push(open + first, ...others);
        open = last + after;
      }
      values.push(...value.values);
    } else {
      parts.push(open);
      values.push(value);
      open = after;
    }
  });
  return new Instruction([...parts, open], values);
}

export interface Reading {
  rows<Row extends object>(instruction: Instruction): Promise<Row[]>;
  row<Row extends object>(instruction: Instruction): Promise<Row | undefined>;
}

export interface Change extends Reading {
  /** Carries out an instruction, and gives the number of rows that it changed. */
  run(instruction: Instruction): Promise<number>;
  /**
   * One at a time: waits while another request with the same key is being handled, until this
   * request's own finishing time (R-17). The key is free again when the change is saved or dropped.
   */
  waitForKey(key: string): Promise<void>;
}

/** Drop this try and begin the change again, once. */
export class StartAgain extends Error {
  override name = 'StartAgain';
}

export interface Database {
  /** Runs one change, and saves it when `work` succeeds. Anything it throws drops the change. */
  change<T>(work: (change: Change) => Promise<T>, finish?: FinishingTime): Promise<T>;
  /** Goes through a change completely, and then undoes it. For the practice order. */
  tryAndUndo<T>(work: (change: Change) => Promise<T>, finish?: FinishingTime): Promise<T>;
  /** Everything that `work` reads is from one moment. Uses at most 7 of the connections. */
  oneReading<T>(work: (reading: Reading) => Promise<T>, finish?: FinishingTime): Promise<T>;
  /** Runs one instruction that may not be part of a change, such as writing a table anew. */
  alone(instruction: Instruction, finish: FinishingTime): Promise<void>;
  close(): Promise<void>;
}

export interface DatabaseOptions {
  address: string;
  connections?: number;
  forReadings?: number;
}

const WAIT_FOR_CONNECTION = 2_000;
const LONGEST_STEP = 5_000;
const LONGEST_WAIT_FOR_OTHERS = 2_000;
/** What the program itself gives the database on top, before it stops listening. */
const GRACE = 250;

const sqlState = (error: unknown): string | undefined =>
  error instanceof pg.DatabaseError ? error.code : undefined;

/** Did the database refuse a second row where only one may exist? */
export const isAlreadyTaken = (error: unknown, constraint: string): boolean =>
  sqlState(error) === '23505' && (error as pg.DatabaseError).constraint === constraint;

const isCollision = (error: unknown): boolean => ['40001', '40P01'].includes(sqlState(error) ?? '');

/** The connection is gone, or the database is stopping or starting. */
function isLost(error: unknown): boolean {
  const state = sqlState(error);
  if (state !== undefined) return /^(08|57P0)/.test(state);
  if (!(error instanceof Error)) return false;
  const { code } = error as NodeJS.ErrnoException;
  return (
    ['ECONNRESET', 'ECONNREFUSED', 'EPIPE', 'ENOTFOUND'].includes(code ?? '') ||
    /connection (terminated|ended|error)|not queryable/i.test(error.message)
  );
}

/** Keeps the cause for finding the place, but never its words. */
function asFault(error: unknown): unknown {
  if (error instanceof Fault || error instanceof Refused || error instanceof StartAgain)
    return error;
  const state = sqlState(error);
  if (state === '55P03' || state === '57014') return new Fault('DATABASE_TOO_SLOW', error);
  if (isLost(error)) return new Fault('DATABASE_LOST', error);
  if (state !== undefined) return new Fault(`DATABASE_${state}`, error);
  return error;
}

/** Lets a fixed number in at once. Others wait, for a limited time. */
function createGate(places: number): { enter(milliseconds: number): Promise<() => void> } {
  let free = places;
  const waiting: (() => void)[] = [];
  const leave = (): void => {
    const next = waiting.shift();
    if (next === undefined) free += 1;
    else next();
  };
  return {
    async enter(milliseconds) {
      if (free > 0) {
        free -= 1;
        return leave;
      }
      await new Promise<void>((letIn, giveUp) => {
        const enter = (): void => {
          clearTimeout(timer);
          letIn();
        };
        const timer = setTimeout(() => {
          waiting.splice(waiting.indexOf(enter), 1);
          giveUp(new Fault('NO_FREE_CONNECTION'));
        }, milliseconds);
        waiting.push(enter);
      });
      return leave;
    },
  };
}

type Ending = 'save' | 'undo';

export function openDatabase(options: DatabaseOptions): Database {
  const { address, connections = 10, forReadings = 7 } = options;
  const pool = new pg.Pool({
    connectionString: address,
    max: connections,
    idleTimeoutMillis: 0,
    connectionTimeoutMillis: WAIT_FOR_CONNECTION,
    application_name: 'food-delivery-app',
  });
  // A resting connection was cut. The next request opens a new one, or gets a fault of its own.
  pool.on('error', () => undefined);
  const readings = createGate(forReadings);

  async function connect(finish: FinishingTime): Promise<pg.PoolClient> {
    if (finish.left() <= 0) throw new Fault('OUT_OF_TIME');
    try {
      return await pool.connect();
    } catch (error) {
      if (isLost(error)) throw error;
      throw new Fault('NO_FREE_CONNECTION', error);
    }
  }

  /** One transaction on one connection. */
  async function transaction<T>(
    begin: string,
    finish: FinishingTime,
    ending: Ending,
    work: (change: Change) => Promise<T>,
  ): Promise<T> {
    const client = await connect(finish);
    /** A broken connection is thrown away instead of being used again. */
    const connection = { broken: false };
    let stepLimit = Infinity;
    // Without this, a connection that is cut while nobody is asking would stop the whole program.
    const onError = (): void => {
      connection.broken = true;
    };
    client.on('error', onError);

    /** The database stops by itself. If it does not even answer, the connection is thrown away. */
    async function ask<Row extends pg.QueryResultRow>(
      text: string,
      values: unknown[] = [],
    ): Promise<pg.QueryResult<Row>> {
      let timer: NodeJS.Timeout | undefined;
      const silence = new Promise<never>((_, giveUp) => {
        timer = setTimeout(
          () => {
            connection.broken = true;
            giveUp(new Fault('DATABASE_TOO_SLOW'));
          },
          Math.max(finish.left(), 0) + GRACE,
        );
      });
      try {
        return await Promise.race([client.query<Row>(text, values), silence]);
      } finally {
        clearTimeout(timer);
      }
    }

    const setLimits = async (step: number, waiting: number): Promise<void> => {
      stepLimit = step;
      await ask(
        `SELECT set_config('statement_timeout', $1, true), set_config('lock_timeout', $2, true)`,
        [String(Math.max(1, Math.round(step))), String(Math.max(1, Math.round(waiting)))],
      );
    };

    /** No step may go on for longer than 5 seconds, or past the finishing time. */
    async function step<Row extends pg.QueryResultRow>(
      instruction: Instruction,
    ): Promise<pg.QueryResult<Row>> {
      const left = finish.left();
      if (left <= 0) throw new Fault('OUT_OF_TIME');
      if (left < stepLimit) {
        await setLimits(Math.min(LONGEST_STEP, left), Math.min(LONGEST_WAIT_FOR_OTHERS, left));
      }
      return ask<Row>(instruction.text, [...instruction.values]);
    }

    const change: Change = {
      async rows<Row extends object>(instruction: Instruction) {
        return (await step(instruction)).rows as Row[];
      },
      async row<Row extends object>(instruction: Instruction) {
        return (await step(instruction)).rows[0] as Row | undefined;
      },
      async run(instruction) {
        return (await step(instruction)).rowCount ?? 0;
      },
      async waitForKey(key) {
        const left = finish.left();
        if (left <= 0) throw new Fault('OUT_OF_TIME');
        await setLimits(left, left);
        await ask('SELECT pg_advisory_xact_lock(hashtextextended($1, 0))', [key]);
        stepLimit = Infinity;
      },
    };

    try {
      await ask(begin);
      const result = await work(change);
      // Just before saving, look at the time again: too late means that nothing is saved (NFR1.4).
      if (finish.left() <= 0) throw new Fault('OUT_OF_TIME');
      if (ending === 'undo') {
        await ask('ROLLBACK');
        return result;
      }
      try {
        const answer = await ask('COMMIT');
        if (answer.command !== 'COMMIT') throw new Fault('CHANGE_WAS_DROPPED');
      } catch (error) {
        // An answer from the database itself is clear. Anything else could mean "saved" or "not saved".
        const clear = error instanceof Fault && error.code === 'CHANGE_WAS_DROPPED';
        if (clear || (sqlState(error) !== undefined && !isLost(error))) throw error;
        connection.broken = true;
        throw new Fault('RESULT_UNKNOWN', error);
      }
      return result;
    } catch (error) {
      if (!connection.broken) {
        await client.query('ROLLBACK').catch(() => {
          connection.broken = true;
        });
      }
      throw error;
    } finally {
      client.off('error', onError);
      client.release(connection.broken);
    }
  }

  /** Tries once more when nothing was saved and a second try can help. */
  async function withOneRepeat<T>(finish: FinishingTime, attempt: () => Promise<T>): Promise<T> {
    try {
      return await attempt();
    } catch (error) {
      const helps = isCollision(error) || isLost(error) || error instanceof StartAgain;
      if (!helps || finish.left() <= 0) throw asFault(error);
    }
    await wait(20 + Math.random() * 80);
    try {
      return await attempt();
    } catch (error) {
      throw asFault(error instanceof StartAgain ? new Fault('CHANGE_WAS_DROPPED', error) : error);
    }
  }

  return {
    change: (work, finish = finishWithin()) =>
      withOneRepeat(finish, () => transaction('BEGIN', finish, 'save', work)),
    tryAndUndo: (work, finish = finishWithin()) =>
      withOneRepeat(finish, () => transaction('BEGIN', finish, 'undo', work)),
    async oneReading(work, finish = finishWithin()) {
      const leave = await readings.enter(Math.min(WAIT_FOR_CONNECTION, Math.max(finish.left(), 0)));
      try {
        return await withOneRepeat(finish, () =>
          transaction('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY', finish, 'undo', work),
        );
      } finally {
        leave();
      }
    },
    async alone(instruction, finish) {
      const client = await connect(finish).catch((error: unknown) => {
        throw asFault(error);
      });
      const onError = (): void => undefined;
      client.on('error', onError);
      try {
        await client.query(`SELECT set_config('statement_timeout', $1, false)`, [
          String(Math.max(1, Math.round(finish.left()))),
        ]);
        await client.query(instruction.text, [...instruction.values]);
      } catch (error) {
        throw asFault(error);
      } finally {
        client.off('error', onError);
        // The longer limit must not stay on a connection that others will use, so this one is closed.
        client.release(true);
      }
    },
    close: () => pool.end(),
  };
}

/** Refuses a database that would confirm a change before it is on the disk (NFR5.1). */
export async function checkDiskSettings(database: Database): Promise<void> {
  const unsafe = await database.oneReading((reading) =>
    reading.rows<{ name: string }>(sql`
      SELECT name FROM pg_settings
      WHERE name IN ('fsync', 'full_page_writes', 'synchronous_commit') AND setting <> 'on'
      ORDER BY name`),
  );
  if (unsafe.length > 0) {
    const names = unsafe.map((setting) => setting.name).join(', ');
    throw new CannotStart(`The database would not wait for the disk. Switch on: ${names}`);
  }
}
