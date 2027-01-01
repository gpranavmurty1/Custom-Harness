import { afterAll, beforeAll, beforeEach, expect, test } from 'vitest';
import type { DeliveryRequest } from '../../../server/blocks/delivery/index.ts';
import type { Person } from '../../../server/blocks/staff/index.ts';
import { newKey } from '../../../server/platform/locker.ts';
import { ASHA, createBlocks, expectRefused, type Blocks } from '../support/blocks.ts';
import { HOUR, MINUTE, ORDINARY_EVENING } from '../support/test-clock.ts';

let app: Blocks;
let administrator: Person;
let rider: Person;
let otherRider: Person;
beforeAll(async () => {
  app = await createBlocks();
});
afterAll(() => app.close());
beforeEach(async () => {
  app.clock.set(ORDINARY_EVENING);
  administrator = (await app.newPerson('administrator')).person;
  rider = (await app.newPerson('rider')).person;
  otherRider = (await app.newPerson('rider')).person;
});

const order = (step: 'kitchenTold' | 'riderAssigned' | 'onItsWay' | 'delivered') =>
  app.orderWithRider(step, { administrator, rider });
const assign = (
  orderNumber: number,
  riderId: string | undefined,
  more: Partial<DeliveryRequest> = {},
) =>
  app.act({
    orderNumber,
    action: 'assignRider',
    expectedStep: 'kitchenTold',
    by: administrator,
    details: { riderId },
    ...more,
  });
const pickUp = (orderNumber: number, by: Person) =>
  app.act({ orderNumber, action: 'pickUp', expectedStep: 'riderAssigned', by });
const deliver = (orderNumber: number, by: Person, cashConfirmed?: number, requestKey = newKey()) =>
  app.act({
    orderNumber,
    action: 'deliver',
    expectedStep: 'onItsWay',
    by,
    requestKey,
    details: { cashConfirmed },
  });
const look = (by: Person, orderNumber: number) =>
  app.database.oneReading((reading) => app.delivery.orderFor(reading, by, orderNumber));
const deliveriesOf = (by: Person) =>
  app.database.oneReading((reading) => app.delivery.deliveriesOf(reading, by));

const assignments = async (orderNumber: number) =>
  (
    await app.own.look.query(
      `SELECT rider_id, picked_up_at IS NOT NULL AS picked_up, ended_because, cash_collected
       FROM delivery_assignment WHERE order_number = $1 ORDER BY assignment_id`,
      [orderNumber],
    )
  ).rows as unknown[];
const holds = (staffId: string) =>
  app.database.oneReading((reading) => app.staff.holdsOf(reading, staffId));

/** U7 builds the actions that end an assignment early, so the test sets the ended record up itself. */
const endFor = (orderNumber: number, because: string, at = app.clock.now()) =>
  app.own.look.query(
    `UPDATE delivery_assignment SET ended_at = $3, ended_because = $2 WHERE order_number = $1 AND ended_at IS NULL`,
    [orderNumber, because, at],
  );

test('US3.4, BR3.5: assigning a rider moves the order, starts the assignment and holds the rider', async () => {
  const number = await order('kitchenTold');
  await assign(number, rider.staffId);
  expect(await app.step(number)).toBe('riderAssigned');
  expect(await assignments(number)).toEqual([
    {
      rider_id: Number(rider.staffId),
      picked_up: false,
      ended_because: null,
      cash_collected: null,
    },
  ]);
  expect(await holds(rider.staffId)).toEqual([String(number)]);
  expect(await app.history(number)).toEqual(['placed', 'kitchenTold', 'riderAssigned']);
});

test('BR3.5, BR3.9: when one block refuses, none of them saves anything', async () => {
  const number = await order('kitchenTold');
  await app.own.look.query('UPDATE staff_member SET removed_at = now() WHERE staff_id = $1', [
    Number(otherRider.staffId),
  ]);
  await expectRefused(assign(number, otherRider.staffId), 'RIDER_UNAVAILABLE');
  await expectRefused(assign(number, administrator.staffId), 'RIDER_UNAVAILABLE');
  await expectRefused(assign(number, '999999'), 'RIDER_UNAVAILABLE');
  await expectRefused(assign(number, undefined), 'DETAILS_INVALID');
  const { number: tooEarly } = await app.place();
  const early = await expectRefused(
    assign(tooEarly, rider.staffId, { expectedStep: 'placed' }),
    'NOT_ALLOWED',
  );
  expect(early.refusals[0]?.message).toBe('Tell the kitchen first.');
  expect(await app.step(number)).toBe('kitchenTold');
  expect(await app.history(number)).toEqual(['placed', 'kitchenTold']);
  expect(await assignments(number)).toEqual([]);
  expect(await holds(rider.staffId)).toEqual([]);
});

test('US4.2, BR3.6: only the rider who has the order can pick it up', async () => {
  const number = await order('riderAssigned');
  await expectRefused(pickUp(number, otherRider), 'NOT_ALLOWED');
  await expectRefused(pickUp(number, administrator), 'NOT_ALLOWED');
  expect(await app.step(number)).toBe('riderAssigned');
  await pickUp(number, rider);
  expect(await app.step(number)).toBe('onItsWay');
  expect(await assignments(number)).toMatchObject([{ picked_up: true, ended_because: null }]);
});

test('US4.3, BR3.7: delivering records the cash, ends the assignment and releases the rider', async () => {
  const number = await order('onItsWay');
  await deliver(number, rider, 340);
  expect(await app.step(number)).toBe('delivered');
  expect(await assignments(number)).toEqual([
    {
      rider_id: Number(rider.staffId),
      picked_up: true,
      ended_because: 'delivered',
      cash_collected: 340,
    },
  ]);
  expect(await holds(rider.staffId)).toEqual([]);
});

test('BR3.7: another amount, no amount, or too early: nothing is saved', async () => {
  const number = await order('onItsWay');
  for (const amount of [339, 0, -340, undefined]) {
    await expectRefused(deliver(number, rider, amount), 'DETAILS_INVALID');
  }
  await expectRefused(deliver(number, administrator, 340), 'NOT_ALLOWED');
  expect(await app.step(number)).toBe('onItsWay');
  expect(await assignments(number)).toMatchObject([{ ended_because: null, cash_collected: null }]);
  expect(await holds(rider.staffId)).toEqual([String(number)]);
  const early = await order('riderAssigned');
  const tooEarly = app.act({
    orderNumber: early,
    action: 'deliver',
    expectedStep: 'riderAssigned',
    by: rider,
    details: { cashConfirmed: 340 },
  });
  await expectRefused(tooEarly, 'NOT_ALLOWED');
});

test('W8: a rider who tries again after a saved delivery hears that it was saved, also after 5 am', async () => {
  const number = await order('onItsWay');
  const requestKey = newKey();
  const both = await Promise.allSettled([
    deliver(number, rider, 340, requestKey),
    deliver(number, rider, 340, requestKey),
  ]);
  expect(both.map((one) => one.status)).toEqual(['fulfilled', 'fulfilled']);
  app.clock.forward(12 * HOUR);
  await deliver(number, rider, 340, requestKey);
  expect(await app.history(number)).toHaveLength(5);
  expect(await assignments(number)).toHaveLength(1);
  await expectRefused(deliver(number, rider, 340), 'NOT_ALLOWED');
});

test('BR4.7: my deliveries has the orders on the way, to pick up and finished today, oldest first', async () => {
  const done = await order('delivered');
  app.clock.forward(MINUTE);
  const second = await order('onItsWay');
  app.clock.forward(MINUTE);
  const third = await order('riderAssigned');
  const { active, finishedToday } = await deliveriesOf(rider);
  expect(active.map(({ orderNumber, state }) => [Number(orderNumber), state])).toEqual([
    [second, 'onTheWay'],
    [third, 'toPickUp'],
  ]);
  expect(finishedToday.map(({ orderNumber, cash }) => [Number(orderNumber), cash])).toEqual([
    [done, 340],
  ]);
  expect((await deliveriesOf(otherRider)).active).toEqual([]);
  // After 5 am the finished one is gone. Active ones stay, however old they are.
  app.clock.set('2027-01-05T05:00:00+05:30');
  const later = await deliveriesOf(rider);
  expect(later.active).toHaveLength(2);
  expect(later.finishedToday).toEqual([]);
  await expectRefused(deliveriesOf(administrator), 'NOT_ALLOWED');
});

test('BR4.8, BR1.10: the rider sees everything about an active delivery', async () => {
  const number = await order('riderAssigned');
  const shown = await look(rider, number);
  expect(shown).toEqual({
    orderNumber: String(number),
    state: 'toPickUp',
    step: 'riderAssigned',
    placedAt: '2027-01-04T19:00:00.000+05:30',
    lines: [
      { dishName: 'Paneer Tikka', quantity: 1 },
      { dishName: 'Butter Naan', quantity: 3 },
    ],
    total: 340,
    customer: ASHA,
    allowedActions: ['pickUp'],
  });
  await pickUp(number, rider);
  expect((await look(rider, number)).allowedActions).toEqual(['deliver']);
});

test('FD3: after delivering, a rider sees number, result, time and cash until 5 am, and nothing else', async () => {
  const number = await order('delivered');
  app.clock.set('2027-01-05T04:59:59+05:30');
  expect(await look(rider, number)).toEqual({
    orderNumber: String(number),
    state: 'delivered',
    endedAt: '2027-01-04T19:00:00.000+05:30',
    cash: 340,
    allowedActions: [],
  });
  app.clock.set('2027-01-05T05:00:00+05:30');
  const gone = await expectRefused(look(rider, number), 'NOT_ALLOWED');
  const unknown = await expectRefused(look(rider, 999_999), 'NOT_ALLOWED');
  const never = await expectRefused(look(otherRider, number), 'NOT_ALLOWED');
  expect(gone.refusals).toEqual(unknown.refusals);
  expect(never.refusals).toEqual(unknown.refusals);
});

test('FD2, BR4.10: a rider whose order was cancelled or given away hears what happened, and nothing more', async () => {
  const cancelled = await order('riderAssigned');
  await app.move({
    orderNumber: cancelled,
    action: 'cancel',
    expectedStep: 'riderAssigned',
    by: administrator,
    details: { cancellationReason: 'made up' },
  });
  await endFor(cancelled, 'cancelled');
  const given = await order('riderAssigned');
  await app.move({
    orderNumber: given,
    action: 'changeRider',
    expectedStep: 'riderAssigned',
    by: administrator,
    details: { fromRiderId: rider.staffId, riderId: otherRider.staffId },
  });
  await endFor(given, 'givenToAnother');

  const history = await app.history(given);
  const first = await expectRefused(pickUp(cancelled, rider), 'ALREADY_CHANGED');
  expect(first.refusals[0]?.message).toBe(
    `Order ${cancelled} was cancelled. If you have taken cash, call the restaurant`,
  );
  const second = await expectRefused(pickUp(given, rider), 'ALREADY_CHANGED');
  expect(second.refusals[0]?.message).toBe(`Order ${given} was given to someone else`);
  expect(await app.history(given)).toEqual(history);
  const shown = await look(rider, given);
  expect(shown).toEqual({
    orderNumber: String(given),
    state: 'givenToAnother',
    endedAt: '2027-01-04T19:00:00.000+05:30',
    allowedActions: [],
  });
  expect((await deliveriesOf(rider)).finishedToday).toEqual([]);
  app.clock.set('2027-01-05T05:00:00+05:30');
  await expectRefused(pickUp(given, rider), 'NOT_ALLOWED');
});

test('BR4.10: an order that comes back to a rider is theirs again', async () => {
  const number = await order('riderAssigned');
  await endFor(number, 'givenToAnother');
  app.clock.forward(MINUTE);
  await app.own.look.query(
    'INSERT INTO delivery_assignment (order_number, rider_id, assigned_at) VALUES ($1, $2, $3)',
    [number, Number(rider.staffId), app.clock.now()],
  );
  expect(await look(rider, number)).toMatchObject({ state: 'toPickUp', customer: ASHA });
  expect((await deliveriesOf(rider)).active).toHaveLength(1);
  await pickUp(number, rider);
  expect(await app.step(number)).toBe('onItsWay');
});

test('BR1.9: an unknown order number is refused to a rider like any other, and an administrator is told', async () => {
  await expectRefused(pickUp(999_999, rider), 'NOT_ALLOWED');
  await expectRefused(assign(999_999, rider.staffId), 'NOT_FOUND');
});
