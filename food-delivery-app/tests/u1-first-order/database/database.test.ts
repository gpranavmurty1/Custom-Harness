import type pg from 'pg';
import { afterAll, beforeAll, expect, test } from 'vitest';
import {
  checkDatabaseFits,
  makeDatabaseChanges,
  readChange,
  readChanges,
} from '../../../server/platform/migrations.ts';
import { createOwnDatabase, type OwnDatabase } from '../support/own-database.ts';

let database: OwnDatabase;
beforeAll(async () => {
  database = await createOwnDatabase();
  await database.look.query(`
    INSERT INTO staff_member (username, role, protected_password, password_set_at)
    VALUES ('rider-one', 'rider', 'x', now()), ('rider-two', 'rider', 'x', now())`);
});
afterAll(() => database.drop());

/** Runs instructions as one change. */
async function inOneChange(work: (client: pg.PoolClient) => Promise<void>): Promise<void> {
  const client = await database.look.connect();
  try {
    await client.query('BEGIN');
    await work(client);
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

const saveOrder = (number: number, total = 220): Promise<void> =>
  inOneChange(async (client) => {
    await client.query(
      `INSERT INTO orders (order_number, checkout_key_copy, viewing_key_locked, total, placed_at)
       VALUES ($1, $2, $3, $4, now())`,
      [number, Buffer.from(`key ${number}`), `locked ${number}`, total],
    );
    await client.query(
      `INSERT INTO order_line (order_number, dish_id, dish_name, unit_price, quantity)
       VALUES ($1, 'paneer-tikka', 'Paneer Tikka', 220, 1)`,
      [number],
    );
    await client.query(
      `INSERT INTO order_event (order_number, what_happened, happened_at, position, done_by)
       VALUES ($1, 'placed', now(), 1, 'customer')`,
      [number],
    );
  });

const refusedBy = (constraint: string): unknown => expect.objectContaining({ constraint });

test('an order needs a line, a history and a total that matches (BR2.1)', async () => {
  await expect(
    database.look.query(
      `INSERT INTO orders (order_number, checkout_key_copy, viewing_key_locked, total, placed_at)
       VALUES (2001, 'a', 'a', 220, now())`,
    ),
  ).rejects.toEqual(refusedBy('order_has_a_line'));
  await expect(saveOrder(2002, 999)).rejects.toEqual(refusedBy('total_matches_lines'));
  await saveOrder(2003);
  const saved = await database.look.query('SELECT order_number FROM orders ORDER BY 1');
  expect(saved.rows).toEqual([{ order_number: 2003 }]);
});

test('an order has one current rider, and one hold (BR3.5)', async () => {
  await saveOrder(2010);
  const assign = `INSERT INTO delivery_assignment (order_number, rider_id, assigned_at) VALUES (2010, $1, now())`;
  await database.look.query(assign, [1]);
  await expect(database.look.query(assign, [2])).rejects.toEqual(refusedBy('one_current_rider'));
  await database.look.query(
    `UPDATE delivery_assignment SET ended_at = now(), ended_because = 'givenToAnother' WHERE order_number = 2010`,
  );
  await database.look.query(assign, [2]);

  const hold = `INSERT INTO rider_hold (order_number, staff_id, held_at) VALUES (2010, $1, now())`;
  await database.look.query(hold, [1]);
  await expect(database.look.query(hold, [2])).rejects.toEqual(refusedBy('rider_hold_pkey'));
});

test('a reason is there exactly when an order was not delivered (BR3.11)', async () => {
  await saveOrder(2020);
  const move = (step: string, reason: string | null): Promise<unknown> =>
    database.look.query(
      'UPDATE orders SET step = $1, not_delivered_reason = $2, finished_at = now() WHERE order_number = 2020',
      [step, reason],
    );
  await expect(move('notDelivered', null)).rejects.toEqual(
    refusedBy('reason_exactly_when_not_delivered'),
  );
  await expect(move('delivered', 'refusedToPay')).rejects.toEqual(
    refusedBy('reason_exactly_when_not_delivered'),
  );
  await expect(move('notDelivered', 'too far')).rejects.toEqual(
    refusedBy('orders_not_delivered_reason_check'),
  );
  await move('notDelivered', 'refusedToPay');
});

test('cash is recorded only for a delivered order, and assignments are never deleted (BR3.7)', async () => {
  await saveOrder(2030);
  await database.look.query(
    'INSERT INTO delivery_assignment (order_number, rider_id, assigned_at) VALUES (2030, 1, now())',
  );
  const end = (because: string, cash: number | null): Promise<unknown> =>
    database.look.query(
      `UPDATE delivery_assignment SET ended_at = now(), ended_because = $1, cash_collected = $2 WHERE order_number = 2030`,
      [because, cash],
    );
  await expect(end('delivered', null)).rejects.toEqual(refusedBy('cash_exactly_when_delivered'));
  await expect(end('cancelled', 220)).rejects.toEqual(refusedBy('cash_exactly_when_delivered'));
  await end('delivered', 220);
  await expect(database.look.query('DELETE FROM delivery_assignment')).rejects.toThrow(
    /may not be changed/,
  );
});

test('history, dishes and totals of an order never change (BR3.8)', async () => {
  await saveOrder(2040);
  for (const instruction of [
    'DELETE FROM order_event WHERE order_number = 2040',
    `UPDATE order_event SET done_by = 'app' WHERE order_number = 2040`,
    'UPDATE order_line SET unit_price = 1 WHERE order_number = 2040',
    'UPDATE orders SET total = 1 WHERE order_number = 2040',
  ]) {
    await expect(database.look.query(instruction)).rejects.toThrow(/may not be changed/);
  }
});

test('changes are made once, all together or not at all, and an edited one stops the runner', async () => {
  const empty = await createOwnDatabase('template0');
  const client = await empty.look.connect();
  try {
    const first = await readChanges();
    const now = new Date('2027-01-04T05:45:00+05:30');
    const good = readChange('0002-good.sql', '-- kind: adds\nCREATE TABLE good (id integer);');
    const broken = readChange(
      '0003-broken.sql',
      '-- kind: adds\nCREATE TABLE broken (id nonsense);',
    );

    await expect(makeDatabaseChanges(client, [...first, good, broken], now)).rejects.toThrow(
      /nonsense/,
    );
    const nothing = await client.query(
      `SELECT to_regclass('orders') AS a, to_regclass('good') AS b`,
    );
    expect(nothing.rows).toEqual([{ a: null, b: null }]);
    await expect(checkDatabaseFits(client, first)).rejects.toThrow(/Missing changes: 0001/);

    expect(await makeDatabaseChanges(client, [...first, good], now)).toEqual(['0001', '0002']);
    expect(await makeDatabaseChanges(client, [...first, good], now)).toEqual([]);
    // The version before still starts with the newer database (NFR4.5).
    await checkDatabaseFits(client, first);

    const edited = readChange('0002-good.sql', '-- kind: adds\nCREATE TABLE good (id text);');
    await expect(makeDatabaseChanges(client, [...first, edited], now)).rejects.toThrow(
      /0002 was edited/,
    );
    await expect(checkDatabaseFits(client, [...first, edited])).rejects.toThrow(/0002 was edited/);
  } finally {
    client.release();
    await empty.drop();
  }
});

test('a removal must say so, and name the earlier change that has to be live first (R-16)', () => {
  const remove = 'ALTER TABLE orders DROP COLUMN told_kitchen;';
  expect(() => readChange('0003-a.sql', remove)).toThrow(/must start with/);
  expect(() => readChange('0003-a.sql', `-- kind: adds\n${remove}`)).toThrow(
    /removes an old form, but says/,
  );
  expect(() => readChange('0003-a.sql', `-- kind: removes\n${remove}`)).toThrow(
    /has to be live first/,
  );
  expect(() =>
    readChange('0003-a.sql', `-- kind: removes\n-- needs-live: 0003\n${remove}`),
  ).toThrow(/earlier change/);
  expect(
    readChange('0003-a.sql', `-- kind: removes\n-- needs-live: 0002\n${remove}`),
  ).toMatchObject({
    number: '0003',
    removesOldForm: true,
    needsLive: '0002',
  });
});

test('the first menu has four made-up dishes in two groups, and a number that cannot be called (BR2.4)', async () => {
  const dishes = await database.look.query(
    'SELECT dish_id, dish_group_id, price FROM dish ORDER BY dish_id',
  );
  expect(dishes.rows).toEqual([
    { dish_id: 'butter-naan', dish_group_id: 'sides', price: 40 },
    { dish_id: 'dal-makhani', dish_group_id: 'mains', price: 180 },
    { dish_id: 'paneer-tikka', dish_group_id: 'mains', price: 220 },
    { dish_id: 'sweet-lassi', dish_group_id: 'sides', price: 80 },
  ]);
  const profile = await database.look.query('SELECT name, phone_number FROM restaurant_profile');
  expect(profile.rows).toEqual([{ name: 'Test Kitchen', phone_number: '0000000000' }]);
});
