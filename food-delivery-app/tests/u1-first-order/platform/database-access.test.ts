import { setTimeout as wait } from 'node:timers/promises';
import { afterAll, beforeAll, beforeEach, expect, test } from 'vitest';
import {
  checkDiskSettings,
  openDatabase,
  sql,
  type Change,
  type Database,
} from '../../../server/platform/database.ts';
import { finishWithin } from '../../../server/platform/finishing-time.ts';
import { Fault } from '../../../server/platform/problems.ts';
import { createOwnDatabase, type OwnDatabase } from '../support/own-database.ts';

let own: OwnDatabase;
let database: Database;
beforeAll(async () => {
  own = await createOwnDatabase();
  database = openDatabase({ address: own.address });
  await own.look.query('CREATE TABLE note (id integer PRIMARY KEY, words text NOT NULL)');
});
afterAll(async () => {
  await database.close();
  await own.drop();
});
beforeEach(() => own.look.query('DELETE FROM note'));

const save = (change: Change, id: number, words = 'x'): Promise<number> =>
  change.run(sql`INSERT INTO note (id, words) VALUES (${id}, ${words})`);
const saved = async (): Promise<number[]> =>
  (await own.look.query<{ id: number }>('SELECT id FROM note ORDER BY id')).rows.map(
    ({ id }) => id,
  );

/** Cuts the connection that is carrying out this change. */
const cut = async (change: Change): Promise<void> => {
  const row = await change.row<{ id: number }>(sql`SELECT pg_backend_pid() AS id`);
  await own.look.query('SELECT pg_terminate_backend($1)', [row?.id]);
  await wait(30);
};

test('NFR8.6: values are sent apart from the instruction, also in joined instructions', async () => {
  const harmful = `'); DROP TABLE note; --`;
  const where = sql`WHERE words = ${harmful}`;
  const joined = sql`SELECT id FROM note ${where} AND id > ${0} ${sql`ORDER BY id`}`;
  expect(joined.text).toBe('SELECT id FROM note WHERE words = $1 AND id > $2 ORDER BY id');
  expect(joined.values).toEqual([harmful, 0]);
  await database.change((change) => save(change, 1, harmful));
  expect(await database.oneReading((reading) => reading.rows(joined))).toEqual([{ id: 1 }]);
});

test('BR3.9: when anything fails, nothing of the change is saved', async () => {
  const failing = database.change(async (change) => {
    await save(change, 1);
    throw new Error('made up');
  });
  await expect(failing).rejects.toThrow('made up');
  expect(await saved()).toEqual([]);
  expect(
    await database.tryAndUndo(async (change) => {
      await save(change, 2);
      return change.rows(sql`SELECT id FROM note`);
    }),
  ).toEqual([{ id: 2 }]);
  expect(await saved()).toEqual([]);
});

test('a connection that is lost before saving is tried once more, and only once', async () => {
  let tries = 0;
  await database.change(async (change) => {
    tries += 1;
    await save(change, 1);
    if (tries === 1) await cut(change);
    await change.run(sql`UPDATE note SET words = 'y'`);
  });
  expect(tries).toBe(2);
  expect(await saved()).toEqual([1]);

  tries = 0;
  const always = database.change(async (change) => {
    tries += 1;
    await save(change, 2);
    await cut(change);
    await change.run(sql`UPDATE note SET words = 'y'`);
  });
  await expect(always).rejects.toThrow('DATABASE_LOST');
  expect(tries).toBe(2);
  expect(await saved()).toEqual([1]);
});

test('a connection that is lost during the final save is a fault, and is never repeated', async () => {
  let tries = 0;
  const unclear = database.change(async (change) => {
    tries += 1;
    await save(change, 1);
    await cut(change);
  });
  await expect(unclear).rejects.toThrow('RESULT_UNKNOWN');
  expect(tries).toBe(1);
});

test('two changes that wait for each other: the dropped one is repeated, and both are saved', async () => {
  await database.change(async (change) => {
    await save(change, 1);
    await save(change, 2);
  });
  const both = (first: number, second: number) => async (change: Change) => {
    await change.run(sql`UPDATE note SET words = words || 'a' WHERE id = ${first}`);
    await wait(100);
    await change.run(sql`UPDATE note SET words = words || 'b' WHERE id = ${second}`);
  };
  await Promise.all([database.change(both(1, 2)), database.change(both(2, 1))]);
  const words = await own.look.query<{ words: string }>('SELECT words FROM note ORDER BY id');
  for (const row of words.rows) expect(row.words).toHaveLength(3);
});

test('NFR1.4: a step that is too slow ends by the finishing time, and nothing is saved', async () => {
  const start = performance.now();
  const slow = database.change(async (change) => {
    await save(change, 1);
    await change.run(sql`SELECT pg_sleep(5)`);
  }, finishWithin(400));
  await expect(slow).rejects.toThrow('DATABASE_TOO_SLOW');
  const late = database.change(async (change) => {
    await save(change, 2);
    await wait(250);
  }, finishWithin(200));
  await expect(late).rejects.toThrow('OUT_OF_TIME');
  expect(performance.now() - start).toBeLessThan(1_500);
  expect(await saved()).toEqual([]);
});

test('NFR3.3: refreshes never use the 3 connections that are kept for orders', async () => {
  let release = (): void => undefined;
  const held = new Promise<void>((done) => {
    release = done;
  });
  const busy = Array.from({ length: 7 }, () => database.oneReading(() => held));
  const eighth = database.oneReading((reading) => reading.rows(sql`SELECT 1`), finishWithin(300));
  await expect(eighth).rejects.toEqual(new Fault('NO_FREE_CONNECTION'));
  await Promise.all([1, 2, 3].map((id) => database.change((change) => save(change, id))));
  expect(await saved()).toEqual([1, 2, 3]);
  release();
  await Promise.all(busy);
  await expect(database.oneReading((reading) => reading.rows(sql`SELECT 1`))).resolves.toHaveLength(
    1,
  );
});

test('R-17: a repeat with the same key waits until its own finishing time, not 2 seconds', async () => {
  const order: string[] = [];
  const first = database.change(async (change) => {
    await change.waitForKey('same key');
    order.push('first starts');
    await wait(2_600);
    order.push('first ends');
  });
  await wait(100);
  const second = database.change(async (change) => {
    await change.waitForKey('same key');
    order.push('second starts');
  });
  const another = database.change((change) => change.waitForKey('another key'));
  await another;
  order.push('another ends');
  await Promise.all([first, second]);
  expect(order).toEqual(['first starts', 'another ends', 'first ends', 'second starts']);
});

test('NFR5.1: a database that would not wait for the disk is refused', async () => {
  await expect(checkDiskSettings(database)).resolves.toBeUndefined();
  const name = new URL(own.address).pathname.slice(1);
  await own.look.query(`ALTER DATABASE ${name} SET synchronous_commit = off`);
  const careless = openDatabase({ address: own.address });
  try {
    await expect(checkDiskSettings(careless)).rejects.toThrow(/Switch on: synchronous_commit/);
  } finally {
    await careless.close();
    await own.look.query(`ALTER DATABASE ${name} RESET synchronous_commit`);
  }
});
