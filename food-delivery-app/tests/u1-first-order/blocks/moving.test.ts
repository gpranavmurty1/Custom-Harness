import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import pg from 'pg';
import { afterAll, beforeAll, beforeEach, expect, test } from 'vitest';
import type { MoveRequest } from '../../../server/blocks/ordering/index.ts';
import type { Person } from '../../../server/blocks/staff/index.ts';
import { createLocker, newKey } from '../../../server/platform/locker.ts';
import { createOrdering } from '../../../server/blocks/ordering/index.ts';
import { MOVES, ORDER_STEPS, type Move, type OrderStep } from '../../../shared/words.ts';
import { ASHA, createBlocks, expectRefused, type Blocks } from '../support/blocks.ts';
import { newNamedKeys } from '../support/keys.ts';
import { DAY, HOUR, ORDINARY_EVENING } from '../support/test-clock.ts';

let app: Blocks;
let administrator: Person;
let rider: Person;
let otherRider: Person;
beforeAll(async () => {
  app = await createBlocks();
  administrator = (await app.newPerson('administrator')).person;
  rider = (await app.newPerson('rider')).person;
  otherRider = (await app.newPerson('rider')).person;
});
afterAll(() => app.close());
beforeEach(() => {
  app.clock.set(ORDINARY_EVENING);
});

const whoMoves = (action: Move): Person => (action === 'pickUp' ? rider : administrator);
const detailsFor = (action: Move): NonNullable<MoveRequest['details']> => {
  switch (action) {
    case 'assignRider':
      return { riderId: rider.staffId };
    case 'changeRider':
      return { fromRiderId: rider.staffId, riderId: otherRider.staffId };
    case 'failDelivery':
      return { notDeliveredReason: 'customerAbsent' };
    case 'cancel':
      return { cancellationReason: 'Asked for by phone' };
    case 'tellKitchen':
    case 'pickUp':
    case 'deliver':
    case 'undoResult':
      return {};
  }
};

const move = (
  orderNumber: number,
  action: Move,
  expectedStep: OrderStep,
  more: Partial<MoveRequest> = {},
) =>
  app.move({
    orderNumber,
    action,
    expectedStep,
    by: whoMoves(action),
    details: detailsFor(action),
    ...more,
  });

const PATH: Record<OrderStep, [Move, OrderStep][]> = {
  placed: [],
  kitchenTold: [['tellKitchen', 'placed']],
  riderAssigned: [
    ['tellKitchen', 'placed'],
    ['assignRider', 'kitchenTold'],
  ],
  onItsWay: [
    ['tellKitchen', 'placed'],
    ['assignRider', 'kitchenTold'],
    ['pickUp', 'riderAssigned'],
  ],
  delivered: [
    ['tellKitchen', 'placed'],
    ['assignRider', 'kitchenTold'],
    ['pickUp', 'riderAssigned'],
    ['deliver', 'onItsWay'],
  ],
  notDelivered: [
    ['tellKitchen', 'placed'],
    ['assignRider', 'kitchenTold'],
    ['pickUp', 'riderAssigned'],
    ['failDelivery', 'onItsWay'],
  ],
  cancelled: [['cancel', 'placed']],
};

async function orderAt(step: OrderStep): Promise<number> {
  const { number } = await app.place();
  for (const [action, expected] of PATH[step]) await move(number, action, expected);
  return number;
}

const row = async (orderNumber: number): Promise<Record<string, unknown>> =>
  (
    await app.own.look.query<Record<string, unknown>>(
      'SELECT * FROM orders WHERE order_number = $1',
      [orderNumber],
    )
  ).rows[0] ?? {};
const receipts = async (orderNumber: number): Promise<number> =>
  (
    await app.own.look.query<{ n: number }>(
      'SELECT count(*)::int AS n FROM change_receipt WHERE order_number = $1',
      [orderNumber],
    )
  ).rows[0]?.n ?? 0;

/** "Allowed Moves" of functional-spec.md, written out again here on purpose. */
const ALLOWED: Record<Move, Partial<Record<OrderStep, OrderStep>>> = {
  tellKitchen: { placed: 'kitchenTold' },
  assignRider: { kitchenTold: 'riderAssigned' },
  changeRider: { riderAssigned: 'riderAssigned', onItsWay: 'onItsWay' },
  pickUp: { riderAssigned: 'onItsWay' },
  deliver: { onItsWay: 'delivered' },
  failDelivery: { onItsWay: 'notDelivered' },
  undoResult: { delivered: 'onItsWay', notDelivered: 'onItsWay' },
  cancel: {
    placed: 'cancelled',
    kitchenTold: 'cancelled',
    riderAssigned: 'cancelled',
    onItsWay: 'cancelled',
  },
};

test.each(MOVES)(
  'BR3.1, BR3.8: %s is possible exactly where the table says, with one history line',
  async (action) => {
    for (const step of ORDER_STEPS) {
      const number = await orderAt(step);
      const before = {
        history: await app.history(number),
        order: await row(number),
        kept: await receipts(number),
      };
      const to = ALLOWED[action][step];
      if (to === undefined) {
        await expectRefused(move(number, action, step), 'NOT_ALLOWED');
        expect({
          history: await app.history(number),
          order: await row(number),
          kept: await receipts(number),
        }).toEqual(before);
      } else {
        await move(number, action, step);
        expect(await app.step(number)).toBe(to);
        expect(await app.history(number)).toHaveLength(before.history.length + 1);
        expect(await receipts(number)).toBe(before.kept + 1);
        const isFinished = ['delivered', 'notDelivered', 'cancelled'].includes(to);
        expect((await row(number)).finished_at !== null).toBe(isFinished);
      }
    }
  },
);

test('BR3.2: a request that expects another step is refused, and hears the step it is at now', async () => {
  const number = await orderAt('kitchenTold');
  const refused = await expectRefused(move(number, 'tellKitchen', 'placed'), 'ALREADY_CHANGED');
  expect(refused.refusals[0]?.message).toContain('Kitchen told');
  expect(await app.history(number)).toEqual(['placed', 'kitchenTold']);
});

test('FD7: two people act at the same moment: one change counts, and there is one history line', async () => {
  const { number } = await app.place();
  const both = await Promise.allSettled([
    move(number, 'tellKitchen', 'placed'),
    move(number, 'cancel', 'placed'),
  ]);
  expect(both.filter((one) => one.status === 'fulfilled')).toHaveLength(1);
  expect(await app.history(number)).toHaveLength(2);
});

test('BR3.3: the same request twice at once, and again later, acts once and gets the same result', async () => {
  const { number } = await app.place();
  const requestKey = newKey();
  const press = () => move(number, 'tellKitchen', 'placed', { requestKey });
  const both = await Promise.all([press(), press()]);
  expect(both.map((one) => (one as { repeated: boolean }).repeated).sort()).toEqual([false, true]);
  await move(number, 'assignRider', 'kitchenTold');
  await expect(press()).resolves.toMatchObject({ repeated: true });
  expect(await app.history(number)).toEqual(['placed', 'kitchenTold', 'riderAssigned']);
});

test('BR3.3: a key that was used for something else, or by someone else, is refused', async () => {
  const number = await orderAt('riderAssigned');
  const other = await orderAt('riderAssigned');
  const requestKey = newKey();
  await move(number, 'cancel', 'riderAssigned', { requestKey });
  await expectRefused(move(other, 'cancel', 'riderAssigned', { requestKey }), 'DETAILS_INVALID');
  const details = { cancellationReason: 'Another reason' };
  await expectRefused(
    move(number, 'cancel', 'riderAssigned', { requestKey, details }),
    'DETAILS_INVALID',
  );
  const { person: colleague } = await app.newPerson('administrator');
  await expectRefused(
    move(number, 'cancel', 'riderAssigned', { requestKey, by: colleague }),
    'DETAILS_INVALID',
  );
  expect(await app.step(other)).toBe('riderAssigned');
  const receipt = await app.own.look.query('SELECT * FROM change_receipt WHERE order_number = $1', [
    number,
  ]);
  expect(JSON.stringify(receipt.rows)).not.toContain('Asked for by phone');
});

test('BR3.4: "Kitchen told" also means seen, without a second history line', async () => {
  const number = await orderAt('kitchenTold');
  const time = new Date(ORDINARY_EVENING);
  expect(await row(number)).toMatchObject({ told_kitchen: true, seen_at: time });
  expect(await app.history(number)).toEqual(['placed', 'kitchenTold']);
});

test('FD11: no result without a reason, and no cancelling without one', async () => {
  const number = await orderAt('onItsWay');
  for (const notDeliveredReason of [undefined, 'too far']) {
    await expectRefused(
      move(number, 'failDelivery', 'onItsWay', { details: { notDeliveredReason } }),
      'DETAILS_INVALID',
    );
  }
  for (const cancellationReason of [undefined, '   ', 'x'.repeat(201)]) {
    await expectRefused(
      move(number, 'cancel', 'onItsWay', { details: { cancellationReason } }),
      'DETAILS_INVALID',
    );
  }
  expect(await app.step(number)).toBe('onItsWay');
  await move(number, 'cancel', 'onItsWay', {
    details: { cancellationReason: ` ${'x'.repeat(200)} ` },
  });
  const stored = await app.own.look.query<{ reason: string }>(
    'SELECT cancellation_reason AS reason FROM customer_details WHERE order_number = $1',
    [number],
  );
  const locked = stored.rows[0]?.reason ?? '';
  expect(locked).not.toContain('xxx');
  const place = { orderNumber: number, field: 'cancellationReason' } as const;
  expect(app.locker.open(place, locked)).toBe('x'.repeat(200));
});

test('BR3.13: changing the rider names both riders, and only the current one can be replaced', async () => {
  const number = await orderAt('riderAssigned');
  const change = (fromRiderId?: string, riderId?: string) =>
    move(number, 'changeRider', 'riderAssigned', { details: { fromRiderId, riderId } });
  await expectRefused(change(rider.staffId, rider.staffId), 'DETAILS_INVALID');
  await expectRefused(change(rider.staffId), 'DETAILS_INVALID');
  await expectRefused(change(otherRider.staffId, rider.staffId), 'ALREADY_CHANGED');
  await change(rider.staffId, otherRider.staffId);
  await expectRefused(change(rider.staffId, otherRider.staffId), 'ALREADY_CHANGED');
  const line = await app.own.look.query(
    `SELECT from_rider_id, to_rider_id FROM order_event WHERE order_number = $1 AND what_happened = 'riderChanged'`,
    [number],
  );
  expect(line.rows).toEqual([
    { from_rider_id: Number(rider.staffId), to_rider_id: Number(otherRider.staffId) },
  ]);
});

test('BR3.10, BR3.14: a result can be undone until 5 am, and never after', async () => {
  const first = await orderAt('notDelivered');
  const second = await orderAt('delivered');
  app.clock.set('2027-01-05T04:59:59+05:30');
  await move(first, 'undoResult', 'notDelivered');
  expect(await row(first)).toMatchObject({
    step: 'onItsWay',
    finished_at: null,
    not_delivered_reason: null,
  });
  app.clock.set('2027-01-05T05:00:00+05:30');
  await expectRefused(move(second, 'undoResult', 'delivered'), 'NOT_ALLOWED');
  // The customer sees no time for a step that was undone (BR4.1).
  const { viewingKey, number } = await app.place();
  for (const [action, expected] of PATH.delivered) await move(number, action, expected);
  await move(number, 'undoResult', 'delivered');
  const shown = await app.database.oneReading((reading) =>
    app.ordering.readForCustomer(reading, number, viewingKey),
  );
  expect(shown.finishedSteps.map(({ step }) => step)).toEqual([
    'placed',
    'riderAssigned',
    'onItsWay',
  ]);
});

test('BR3.15, FD11: an earlier result can be corrected until the details are removed', async () => {
  const number = await orderAt('delivered');
  const finishedAt = (await row(number)).finished_at;
  const correct = (more: object = {}) =>
    app.database.change((change) =>
      app.ordering.correctEarlierResult(change, {
        orderNumber: number,
        expectedStep: 'delivered',
        newResult: 'notDelivered',
        notDeliveredReason: 'refusedToPay',
        by: administrator,
        requestKey: newKey(),
        ...more,
      }),
    );
  await expectRefused(correct(), 'NOT_ALLOWED');
  app.clock.forward(DAY);
  await expectRefused(correct({ notDeliveredReason: undefined }), 'DETAILS_INVALID');
  await expectRefused(correct({ newResult: 'delivered' }), 'NOT_ALLOWED');
  await expectRefused(correct({ by: rider }), 'NOT_ALLOWED');
  await correct();
  expect(await row(number)).toMatchObject({
    step: 'notDelivered',
    not_delivered_reason: 'refusedToPay',
    finished_at: finishedAt,
  });
  await expectRefused(correct(), 'ALREADY_CHANGED');
  await app.database.change((change) => app.ordering.removeDetails(change, number));
  await expectRefused(
    correct({ expectedStep: 'notDelivered', newResult: 'delivered' }),
    'DETAILS_REMOVED',
  );
  expect(await app.step(number)).toBe('notDelivered');
  expect((await app.history(number)).slice(-2)).toEqual(['resultCorrected', 'detailsRemoved']);
});

test('R-04: a mark that changes adds one line, and one that does not adds none', async () => {
  const { number } = await app.place();
  const set = (mark: 'seen' | 'enteredInTill' | 'isTest', value: boolean, by = administrator) =>
    app.database.change((change) =>
      app.ordering.setMark(change, { orderNumber: number, mark, value, by }),
    );
  await set('seen', true);
  await set('seen', true);
  await expectRefused(set('seen', false), 'NOT_ALLOWED');
  await set('enteredInTill', true);
  await set('enteredInTill', true);
  await set('enteredInTill', false);
  await set('isTest', false);
  await set('isTest', true);
  await expectRefused(set('isTest', false, rider), 'NOT_ALLOWED');
  const lines = await app.own.look.query(
    'SELECT what_happened, new_value FROM order_event WHERE order_number = $1 ORDER BY position',
    [number],
  );
  expect(lines.rows).toEqual([
    { what_happened: 'placed', new_value: null },
    { what_happened: 'seen', new_value: null },
    { what_happened: 'tillMarkChanged', new_value: true },
    { what_happened: 'tillMarkChanged', new_value: false },
    { what_happened: 'testMarkChanged', new_value: true },
  ]);
});

test('BR1.8: Ordering takes only "Kitchen told" from anyone but Delivery', async () => {
  const number = await orderAt('onItsWay');
  for (const action of ['deliver', 'cancel', 'failDelivery'] as const) {
    const asked = app.database.change((change) =>
      app.ordering.moveOrder(change, {
        orderNumber: number,
        action,
        expectedStep: 'onItsWay',
        by: administrator,
        requestKey: newKey(),
        details: detailsFor(action),
      }),
    );
    await expectRefused(asked, 'NOT_ALLOWED');
  }
  await expectRefused(app.tellKitchen((await app.place()).number, rider), 'NOT_ALLOWED');
  await expectRefused(app.tellKitchen(999_999, administrator), 'NOT_FOUND');
});

test('BR4.11: the list has every active order, oldest first, then today, newest first, without details', async () => {
  const fresh = await createBlocks();
  try {
    const { person: boss } = await fresh.newPerson('administrator');
    const { person: courier } = await fresh.newPerson('rider', 'listed-courier');
    const people = { administrator: boss, rider: courier };
    const yesterday = await fresh.orderWithRider('delivered', people);
    const old = (await fresh.place()).number;
    fresh.clock.forward(DAY);
    const done = await fresh.orderWithRider('delivered', people);
    fresh.clock.forward(HOUR);
    const doneLater = await fresh.orderWithRider('delivered', people);
    const onItsWay = await fresh.orderWithRider('onItsWay', people);
    const list = (filter = {}) =>
      fresh.database.oneReading((reading) => fresh.ordering.listOrders(reading, boss, filter));
    const { orders, moreNotShown } = await list();
    expect(
      orders.map((order) => [Number(order.orderNumber), order.nextAction, order.riderName]),
    ).toEqual([
      [old, 'tellKitchen', undefined],
      [onItsWay, 'none', 'listed-courier'],
      [doneLater, 'none', 'listed-courier'],
      [done, 'none', 'listed-courier'],
    ]);
    expect(orders[0]).toMatchObject({ itemCount: 4, total: 340 });
    expect(moreNotShown).toBe(false);
    expect(JSON.stringify(orders)).not.toMatch(/Asha|Example|9800000001|560001/);
    const numbers = async (filter: object): Promise<number[]> =>
      (await list(filter)).orders.map((order) => Number(order.orderNumber));
    expect(await numbers({ businessDay: '2027-01-04' })).toEqual([yesterday]);
    expect(await numbers({ orderNumber: yesterday })).toEqual([yesterday]);
    expect(await numbers({ steps: ['onItsWay'] })).toEqual([onItsWay]);
    expect(await numbers({ notSeenOnly: true })).toEqual([old]);
    const refused = fresh.database.oneReading((reading) =>
      fresh.ordering.listOrders(reading, courier),
    );
    await expectRefused(refused, 'NOT_ALLOWED');

    for (let made = 0; made < 200; made += 25) {
      await Promise.all(Array.from({ length: 25 }, () => fresh.place()));
    }
    const long = await list();
    expect(long.orders).toHaveLength(200);
    expect(long.moreNotShown).toBe(true);
  } finally {
    await fresh.close();
  }
});

test('NFR9.1: removing details keeps the order, and leaves no trace in the database files', async () => {
  // Its own mobile number: other orders with the same number rightly keep its searchable copy.
  const { number } = await app.place({ customer: { ...ASHA, mobileNumber: '9800000077' } });
  for (const [action, expected] of PATH.delivered) await move(number, action, expected);
  const remove = () => app.database.change((change) => app.ordering.removeDetails(change, number));
  const stored = await app.own.look.query<Record<string, string>>(
    'SELECT name, address, mobile_number_search AS copy FROM customer_details WHERE order_number = $1',
    [number],
  );
  const values = Object.values(stored.rows[0] ?? {});
  expect(values).toHaveLength(3);
  await expectRefused(
    app.database.change(async (change) =>
      app.ordering.removeDetails(change, await orderAt('placed')),
    ),
    'NOT_ALLOWED',
  );

  const folder = (
    await app.own.look.query<{ folder: string }>(`
      SELECT current_setting('data_directory') || '/base/' || oid AS folder
      FROM pg_database WHERE datname = current_database()`)
  ).rows[0]?.folder;
  if (folder === undefined) throw new Error('The database folder was not found');
  /** The tables and indexes whose files hold this value. */
  const filesWith = async (value: string): Promise<string[]> => {
    const found: string[] = [];
    for (const name of await readdir(folder)) {
      const content = await readFile(join(folder, name)).catch(() => Buffer.alloc(0));
      if (!content.includes(value)) continue;
      const table = await app.own.look.query<{ name: string | null }>(
        'SELECT pg_filenode_relation(0, $1::oid)::text AS name',
        [Number.parseInt(name, 10)],
      );
      found.push(`${table.rows[0]?.name ?? 'a file of no table'} (${name})`);
    }
    return found;
  };
  await app.own.look.query('CHECKPOINT');
  for (const value of values) {
    expect((await filesWith(value)).join()).toContain('customer_details');
  }

  // Other work that began before the removal, as when an order is being placed at that moment. While
  // it goes on, PostgreSQL would copy the removed row into the new file.
  const otherWork = new pg.Client({ connectionString: app.own.address });
  await otherWork.connect();
  try {
    await otherWork.query('BEGIN');
    await otherWork.query('SELECT pg_current_xact_id()');
    await remove();
    let isRewritten = false;
    const rewriting = app.ordering.rewriteDetails(app.database).then(() => {
      isRewritten = true;
    });
    await new Promise((done) => setTimeout(done, 500));
    expect(isRewritten).toBe(false);
    await otherWork.query('COMMIT');
    await rewriting;
  } finally {
    await otherWork.end();
  }
  await app.own.look.query('CHECKPOINT');
  for (const value of values) expect(await filesWith(value)).toEqual([]);
  await remove();
  expect(await app.history(number)).toHaveLength(6);
  const shown = await app.database.oneReading((reading) =>
    app.ordering.readOrder(reading, administrator, number),
  );
  expect(shown).toMatchObject({ step: 'delivered', total: 340 });
  expect(shown).not.toHaveProperty('customer');
});

test('a replaced key: old values are locked again, and the old key is then needed by nothing', async () => {
  const { number, viewingKey } = await app.place();
  const details = newNamedKeys('n1');
  const search = newNamedKeys('n2');
  const isolated = await createBlocks();
  try {
    const { menu, staff, clock } = isolated;
    const old = createLocker(details, search);
    const both = createLocker(
      { current: 'n9', keys: { ...details.keys, ...newNamedKeys('n9').keys } },
      { current: 'n8', keys: { ...search.keys, ...newNamedKeys('n8').keys } },
    );
    const before = createOrdering({ locker: old, clock, menu, staff }).ordering;
    const after = createOrdering({ locker: both, clock, menu, staff }).ordering;
    const placed = await isolated.database.change((change) =>
      before.placeOrder(change, {
        checkoutKey: newKey(),
        lines: [{ dishId: 'butter-naan', quantity: 1 }],
        totalSeen: 40,
        customer: ASHA,
      }),
    );
    const relock = () => isolated.database.change((change) => after.relockOldValues(change));
    expect(await relock()).toBe(2);
    expect(await relock()).toBe(0);
    const stored = await isolated.own.look.query(
      'SELECT viewing_key_locked, name, mobile_number_search FROM orders JOIN customer_details USING (order_number)',
    );
    for (const value of Object.values(stored.rows[0] as Record<string, string>)) {
      expect(both.hasOldKey(value)).toBe(false);
    }
    const shown = await isolated.database.oneReading((reading) =>
      after.readForCustomer(reading, Number(placed.orderNumber), placed.viewingKey),
    );
    expect(shown.address).toBe(ASHA.address);
  } finally {
    await isolated.close();
  }
  expect(number).toBeGreaterThan(1000);
  expect(viewingKey).toHaveLength(43);
});
