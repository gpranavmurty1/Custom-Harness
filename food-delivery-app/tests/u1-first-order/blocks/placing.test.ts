import { afterAll, beforeAll, beforeEach, expect, test } from 'vitest';
import type { OrderCheck, OrderToPlace } from '../../../server/blocks/ordering/index.ts';
import { createRestaurantSettings } from '../../../server/blocks/restaurant-settings/index.ts';
import { newKey } from '../../../server/platform/locker.ts';
import { refusal } from '../../../shared/refusals.ts';
import { ASHA, createBlocks, expectRefused, type Blocks } from '../support/blocks.ts';
import { ORDINARY_EVENING } from '../support/test-clock.ts';

let app: Blocks;
/** A place for checks that later units add. Each test sets its own. */
let addedCheck: OrderCheck = () => [];
beforeAll(async () => {
  app = await createBlocks();
  app.ordering.addOrderCheck({ name: 'added in tests', check: (order) => addedCheck(order) });
});
afterAll(() => app.close());
beforeEach(async () => {
  addedCheck = () => [];
  app.clock.set(ORDINARY_EVENING);
  await app.own.look.query('UPDATE dish SET sold_out = false, on_menu = true');
});

const countOrders = async (): Promise<number> =>
  (await app.own.look.query<{ n: number }>('SELECT count(*)::int AS n FROM orders')).rows[0]?.n ??
  0;
const readAs = (number: number, key: string | undefined) =>
  app.database.oneReading((reading) => app.ordering.readForCustomer(reading, number, key));

test('BR2.1, BR2.2: an order is saved with everything that belongs to it, from number 1001', async () => {
  const { orderNumber, viewingKey, isNew, checkoutKey } = await app.place();
  expect({ orderNumber, isNew }).toEqual({ orderNumber: '1001', isNew: true });
  expect((await app.place()).orderNumber).toBe('1002');

  const order = await app.own.look.query(
    'SELECT step, total, placed_at FROM orders WHERE order_number = 1001',
  );
  expect(order.rows).toEqual([
    { step: 'placed', total: 340, placed_at: new Date(ORDINARY_EVENING) },
  ]);
  const lines = await app.own.look.query(
    'SELECT dish_name, unit_price, quantity FROM order_line WHERE order_number = 1001 ORDER BY order_line_id',
  );
  expect(lines.rows).toEqual([
    { dish_name: 'Paneer Tikka', unit_price: 220, quantity: 1 },
    { dish_name: 'Butter Naan', unit_price: 40, quantity: 3 },
  ]);
  expect(await app.history(1001)).toEqual(['placed']);

  // BR5.1, NFR8.2: whoever reads the database finds nothing about the customer, and no key.
  const all = await app.own.look.query(
    'SELECT * FROM orders JOIN customer_details USING (order_number) WHERE order_number = 1001',
  );
  const text = JSON.stringify(all.rows);
  for (const secret of [...Object.values(ASHA), viewingKey, checkoutKey]) {
    expect(text).not.toContain(secret);
  }
});

test('BR2.3: the same checkout key gives the same order, even if its dish has sold out since', async () => {
  const first = await app.place();
  await app.own.look.query(`UPDATE dish SET sold_out = true WHERE dish_id = 'paneer-tikka'`);
  const before = await countOrders();
  const again = await app.place({ checkoutKey: first.checkoutKey, lines: [] });
  expect(again).toMatchObject({
    orderNumber: first.orderNumber,
    viewingKey: first.viewingKey,
    isNew: false,
  });
  expect(await countOrders()).toBe(before);
});

test('NFR3.2: the same order sent 10 times at once gives one order', async () => {
  const before = await countOrders();
  const checkoutKey = newKey();
  const all = await Promise.all(Array.from({ length: 10 }, () => app.place({ checkoutKey })));
  expect(new Set(all.map((one) => `${one.orderNumber} ${one.viewingKey}`)).size).toBe(1);
  expect(all.filter((one) => one.isNew)).toHaveLength(1);
  expect(await countOrders()).toBe(before + 1);
});

test('BR2.2: different orders at the same moment get different numbers, without a gap', async () => {
  const all = await Promise.all(Array.from({ length: 12 }, () => app.place()));
  const numbers = all.map((one) => one.number).sort((a, b) => a - b);
  expect(new Set(numbers).size).toBe(12);
  expect((numbers.at(-1) ?? 0) - (numbers[0] ?? 0)).toBe(11);
});

test('BR2.3: when the first try was refused, the second with the same key is checked afresh', async () => {
  const checkoutKey = newKey();
  const firstIsChecking = Promise.withResolvers<undefined>();
  const finishFirst = Promise.withResolvers<undefined>();
  let checks = 0;
  addedCheck = async () => {
    checks += 1;
    if (checks > 1) return [];
    firstIsChecking.resolve(undefined);
    await finishFirst.promise;
    return [refusal('CLOSED')];
  };
  const first = expectRefused(app.place({ checkoutKey }), 'CLOSED');
  // The second one arrives while the first holds the key, and has to wait for it.
  await firstIsChecking.promise;
  const second = app.place({ checkoutKey });
  await new Promise((done) => setTimeout(done, 200));
  expect(checks).toBe(1);
  finishFirst.resolve(undefined);
  await first;
  await expect(second).resolves.toMatchObject({ isNew: true });
});

test('FD5: names and prices come from the menu, never from the phone', async () => {
  const lines = [{ dishId: 'paneer-tikka', quantity: 1, dishName: 'Free Meal', unitPrice: 1 }];
  const { number } = await app.place({ lines, totalSeen: 1 });
  const saved = await app.own.look.query(
    'SELECT dish_name, unit_price, total FROM order_line JOIN orders USING (order_number) WHERE order_number = $1',
    [number],
  );
  expect(saved.rows).toEqual([{ dish_name: 'Paneer Tikka', unit_price: 220, total: 220 }]);
});

test('BR2.4, BR2.5, BR2.6: every problem comes back together, and nothing is saved', async () => {
  await app.own.look.query(`UPDATE dish SET sold_out = true WHERE dish_id = 'dal-makhani'`);
  const before = await countOrders();
  const order: Partial<OrderToPlace> = {
    lines: [
      { dishId: 'dal-makhani', quantity: 1 },
      { dishId: 'not-a-dish', quantity: 1 },
      { dishId: 'butter-naan', quantity: 21 },
    ],
    customer: { name: ' ', mobileNumber: '123', address: 'x', pinCode: '12' },
  };
  addedCheck = () => [refusal('BELOW_MINIMUM')];
  const refused = await expectRefused(
    app.place(order),
    'DISH_UNAVAILABLE',
    'DISH_UNAVAILABLE',
    'DETAILS_INVALID',
    'DETAILS_INVALID',
    'DETAILS_INVALID',
    'DETAILS_INVALID',
    'BELOW_MINIMUM',
  );
  expect(refused.refusals.map(({ field, dishId }) => field ?? dishId)).toEqual([
    'dal-makhani',
    'not-a-dish',
    'lines',
    'name',
    'mobileNumber',
    'pinCode',
    undefined,
  ]);
  expect(refused.refusals[0]?.message).toBe('Dal Makhani cannot be ordered right now.');
  await expectRefused(app.place({ lines: [] }), 'DETAILS_INVALID', 'BELOW_MINIMUM');
  expect(await countOrders()).toBe(before);
});

test('BR2.6: an added check sees the menu prices, and one that breaks saves nothing and uses no number', async () => {
  const { number } = await app.place();
  addedCheck = ({ total, totalSeen, lines, consentGivenAt }) => {
    expect({ total, totalSeen, consentGivenAt }).toEqual({
      total: 340,
      totalSeen: 999,
      consentGivenAt: null,
    });
    expect(lines[0]).toEqual({
      dishId: 'paneer-tikka',
      dishName: 'Paneer Tikka',
      unitPrice: 220,
      quantity: 1,
    });
    throw new Error('this check is broken');
  };
  await expect(app.place({ totalSeen: 999 })).rejects.toThrow('this check is broken');
  addedCheck = () => [];
  expect((await app.place()).number).toBe(number + 1);
});

test('BR2.5: the mobile number is tidied before it is saved, and the same number can be found again', async () => {
  const plain = await app.place();
  const typed = await app.place({ customer: { ...ASHA, mobileNumber: ' +91 98000 00001' } });
  const rows = await app.own.look.query<{ copy: string }>(
    'SELECT mobile_number_search AS copy FROM customer_details WHERE order_number = ANY($1)',
    [[plain.number, typed.number]],
  );
  expect(rows.rows).toHaveLength(2);
  expect(rows.rows[0]?.copy).toBe(rows.rows[1]?.copy);
  expect(rows.rows[0]?.copy).toBe(app.locker.scramble('mobileNumber', '9800000001'));
});

test('BR2.7, BR1.10: the viewing key shows the order and the address, never the name or number', async () => {
  const { number, viewingKey } = await app.place();
  const shown = await readAs(number, viewingKey);
  expect(shown).toEqual({
    orderNumber: String(number),
    step: 'placed',
    finishedSteps: [{ step: 'placed', at: '2027-01-04T19:00:00.000+05:30' }],
    lines: [
      { dishName: 'Paneer Tikka', unitPrice: 220, quantity: 1 },
      { dishName: 'Butter Naan', unitPrice: 40, quantity: 3 },
    ],
    total: 340,
    address: ASHA.address,
    askToCall: false,
    asOf: '2027-01-04T19:00:00.000+05:30',
  });
  expect(JSON.stringify(shown)).not.toMatch(/Asha|9800000001/);
});

test('BR2.7: a wrong number, a wrong key and an ended key all get the same answer', async () => {
  const { person: administrator } = await app.newPerson('administrator');
  const { number, viewingKey } = await app.place();
  const other = await app.place();
  const answers = [
    await expectRefused(readAs(999_999, viewingKey), 'NOT_FOUND'),
    await expectRefused(readAs(number, other.viewingKey), 'NOT_FOUND'),
    await expectRefused(readAs(number, undefined), 'NOT_FOUND'),
  ];
  app.clock.set('2027-01-05T01:00:00+05:30');
  await app.move({
    orderNumber: number,
    action: 'cancel',
    expectedStep: 'placed',
    by: administrator,
    details: { cancellationReason: 'made up' },
  });
  app.clock.set('2027-01-05T04:59:59+05:30');
  await expect(readAs(number, viewingKey)).resolves.toMatchObject({ step: 'cancelled' });
  app.clock.set('2027-01-05T05:00:00+05:30');
  answers.push(await expectRefused(readAs(number, viewingKey), 'NOT_FOUND'));
  expect(new Set(answers.map((answer) => JSON.stringify(answer.refusals))).size).toBe(1);
  // An active order stays open, however old it is.
  app.clock.set('2027-02-05T05:00:00+05:30');
  await expect(readAs(other.number, other.viewingKey)).resolves.toMatchObject({ step: 'placed' });
});

test('a value that was copied from another order does not open, and is a fault, not a refusal', async () => {
  const first = await app.place();
  const second = await app.place();
  await app.own.look.query(
    `UPDATE customer_details SET address = (SELECT address FROM customer_details WHERE order_number = $1)
     WHERE order_number = $2`,
    [first.number, second.number],
  );
  await expect(readAs(second.number, second.viewingKey)).rejects.toThrow('DETAILS_DO_NOT_OPEN');
});

test('the restaurant has a name, a number to call, and the end of its business day (C9)', async () => {
  const settings = createRestaurantSettings(app.clock);
  const read = () => app.database.oneReading((reading) => settings.restaurant(reading));
  app.clock.set('2027-01-05T04:59:59+05:30');
  expect((await read()).businessDayEndsAt).toBe('2027-01-05T05:00:00.000+05:30');
  app.clock.set('2027-01-05T05:00:00+05:30');
  await app.database.change((change) =>
    settings.setProfile(change, { name: 'Another Kitchen', phoneNumber: '0000000001' }),
  );
  expect(await read()).toEqual({
    name: 'Another Kitchen',
    phoneNumber: '0000000001',
    businessDayEndsAt: '2027-01-06T05:00:00.000+05:30',
  });
});

test('the menu gives every group and dish in its order, and says what cannot be ordered (C7)', async () => {
  await app.own.look.query(`UPDATE dish SET sold_out = true WHERE dish_id = 'butter-naan'`);
  await app.own.look.query(`UPDATE dish SET on_menu = false WHERE dish_id = 'dal-makhani'`);
  const { groups } = await app.database.oneReading((reading) => app.menu.menu(reading));
  expect(
    groups.map(({ name, dishes }) => [
      name,
      dishes.map((dish) => [dish.name, dish.price, dish.canOrder]),
    ]),
  ).toEqual([
    ['Mains', [['Paneer Tikka', 220, true]]],
    [
      'Breads and sides',
      [
        ['Butter Naan', 40, false],
        ['Sweet Lassi', 80, true],
      ],
    ],
  ]);
  const current = await app.database.oneReading((reading) =>
    app.menu.currentDishes(reading, ['dal-makhani', 'nothing', 'sweet-lassi']),
  );
  expect(current.map(({ dishId, canOrder }) => [dishId, canOrder])).toEqual([
    ['dal-makhani', false],
    ['nothing', false],
    ['sweet-lassi', true],
  ]);
});
