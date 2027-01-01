import type { LightMyRequestResponse } from 'fastify';
import { afterAll, afterEach, beforeAll, beforeEach, expect, test } from 'vitest';
import type * as z from 'zod/mini';
import {
  actionDoneShape,
  customerOrderShape,
  faultShape,
  menuShape,
  nothingNewShape,
  placedOrderShape,
  refusedShape,
  restaurantShape,
  riderDeliveriesShape,
  riderOrderPageShape,
  ridersShape,
  staffMeShape,
  staffOrderListShape,
  staffOrderShape,
  waitShape,
} from '../../../shared/answers.ts';
import { visitorAddress } from '../../../server/http/protection.ts';
import { newKey } from '../../../server/platform/locker.ts';
import { HEADERS } from '../../../shared/protocol.ts';
import { ASHA, type SignedInPerson } from '../support/blocks.ts';
import { createRequestTests, ORDER, OUR_ADDRESS, type RequestTests } from '../support/requests.ts';
import { MINUTE, ORDINARY_EVENING, SECOND } from '../support/test-clock.ts';

let app: RequestTests;
let administrator: SignedInPerson;
let rider: SignedInPerson;
beforeAll(async () => {
  app = await createRequestTests();
  administrator = await app.blocks.newPerson('administrator');
  rider = await app.blocks.newPerson('rider');
});
afterAll(() => app.close());
beforeEach(() => {
  app.blocks.clock.set(ORDINARY_EVENING);
});
afterEach(() => {
  app.loseAnswers(false);
});

/** The answer, checked against the shape that pages rely on. */
function answerOf<Shape extends z.ZodMiniType>(
  shape: Shape,
  response: LightMyRequestResponse,
  status = 200,
): z.infer<Shape> {
  expect([response.statusCode, response.body.slice(0, 300)]).toEqual([status, expect.any(String)]);
  return shape.parse(response.json());
}
const codesIn = (response: LightMyRequestResponse): string[] =>
  refusedShape.parse(response.json()).refusals.map(({ code }) => code);
const countOf = async (table: string): Promise<number> =>
  (await app.blocks.own.look.query<{ n: number }>(`SELECT count(*)::int AS n FROM ${table}`))
    .rows[0]?.n ?? 0;

test('the whole order goes through the requests, and every answer has the agreed shape', async () => {
  const staff = { signIn: administrator.signIn };
  const courier = { signIn: rider.signIn };
  answerOf(restaurantShape, await app.ask('restaurant'));
  answerOf(menuShape, await app.ask('menu'));
  const { orderNumber, viewingKey } = answerOf(
    placedOrderShape,
    await app.ask('placeOrder', { body: { ...ORDER, checkoutKey: newKey() } }),
    201,
  );
  const act = async (who: object, action: string, expectedStep: string, more = {}) =>
    answerOf(
      actionDoneShape,
      await app.ask('orderAction', {
        ...who,
        orderNumber,
        body: { action, expectedStep, requestKey: newKey(), ...more },
      }),
    ).order;

  expect(answerOf(staffMeShape, await app.ask('staffMe', staff)).role).toBe('administrator');
  const list = answerOf(staffOrderListShape, await app.ask('staffOrders', staff));
  expect(list.orders.find((order) => order.orderNumber === orderNumber)?.nextAction).toBe(
    'tellKitchen',
  );
  expect(await act(staff, 'tellKitchen', 'placed')).toMatchObject({
    allowedActions: ['assignRider'],
  });
  const riders = answerOf(ridersShape, await app.ask('riders', staff)).list;
  const riderId = riders.find(({ username }) => username === rider.person.username)?.staffId;
  expect(await act(staff, 'assignRider', 'kitchenTold', { riderId })).toMatchObject({
    step: 'riderAssigned',
    rider: { username: rider.person.username },
  });
  expect(await act(courier, 'pickUp', 'riderAssigned')).toMatchObject({
    state: 'onTheWay',
    customer: ASHA,
  });
  const mine = answerOf(
    riderOrderPageShape,
    await app.ask('staffOrder', { ...courier, orderNumber }),
  );
  expect(mine).toMatchObject({ total: 340, allowedActions: ['deliver'] });
  const done = await act(courier, 'deliver', 'onItsWay', { cashConfirmed: 340 });
  expect(done).toMatchObject({ state: 'delivered', cash: 340, allowedActions: [] });
  expect(done).not.toHaveProperty('customer');

  const deliveries = answerOf(riderDeliveriesShape, await app.ask('deliveries', courier));
  expect(deliveries.finishedToday.map((order) => order.orderNumber)).toEqual([orderNumber]);
  const seen = answerOf(
    customerOrderShape,
    await app.ask('customerOrder', { orderNumber, viewingKey }),
  );
  expect(seen.finishedSteps.map(({ step }) => step)).toEqual([
    'placed',
    'riderAssigned',
    'onItsWay',
    'delivered',
  ]);
  const whole = answerOf(staffOrderShape, await app.ask('staffOrder', { ...staff, orderNumber }));
  expect(whole).toMatchObject({ step: 'delivered', customer: ASHA, allowedActions: [] });
});

test('FD9: a saved order whose answer was lost is found again, and there is only one', async () => {
  const before = await countOf('orders');
  const body = { ...ORDER, checkoutKey: newKey() };
  app.loseAnswers(true);
  const { fault } = answerOf(faultShape, await app.ask('placeOrder', { body }), 500);
  expect(fault.message).toMatch(
    /^Something went wrong on our side\. Reference [0-9A-F]{4} [0-9A-F]{4}\.$/,
  );
  app.loseAnswers(false);
  const again = await app.ask('placeOrder', { body });
  answerOf(placedOrderShape, again, 200);
  expect((await app.ask('placeOrder', { body })).json()).toEqual(again.json());
  expect(await countOf('orders')).toBe(before + 1);
});

test('FD6: a page that is too old hears "reload" before anything else, and can order afterwards', async () => {
  const before = await countOf('orders');
  const body = { ...ORDER, checkoutKey: newKey() };
  for (const version of [undefined, '0', 'something']) {
    const headers = { [HEADERS.pageVersion]: version, origin: undefined };
    const old = await app.ask('placeOrder', { body, headers });
    expect([old.statusCode, codesIn(old)]).toEqual([409, ['RELOAD_NEEDED']]);
    const staffPage = await app.ask('staffOrders', { headers });
    expect(codesIn(staffPage)).toEqual(['RELOAD_NEEDED']);
  }
  expect(await countOf('orders')).toBe(before);
  answerOf(placedOrderShape, await app.ask('placeOrder', { body }), 201);
});

test('NFR8.5: another website cannot order, act or sign anyone out, not even a neighbouring one', async () => {
  const { number: orderNumber } = await app.blocks.place();
  const before = await countOf('orders');
  const { signIn } = administrator;
  const action = { action: 'tellKitchen', expectedStep: 'placed', requestKey: newKey() };
  for (const origin of [
    'https://example.test',
    'https://order.example.test.evil.test',
    'null',
    undefined,
  ]) {
    const headers = { origin };
    const all = [
      await app.ask('orderAction', { signIn, orderNumber, body: action, headers }),
      await app.ask('placeOrder', { body: { ...ORDER, checkoutKey: newKey() }, headers }),
      await app.ask('signOut', { signIn, headers }),
      await app.ask('signIn', { headers }),
    ];
    expect(all.map((one) => one.statusCode)).toEqual([403, 403, 403, 403]);
  }
  expect(await app.blocks.step(orderNumber)).toBe('placed');
  expect(await countOf('orders')).toBe(before);
  expect((await app.ask('staffMe', { signIn })).statusCode).toBe(200);
});

test('NFR8.5, NFR8.6: every answer tells browsers to protect the page, and none is kept', async () => {
  const answers = [
    await app.plain({ url: '/' }),
    await app.plain({ url: '/order/1001' }),
    await app.plain({ url: '/staff/orders/1001' }),
    await app.ask('menu'),
    await app.ask('staffMe'),
    await app.plain({ url: '/nothing-here' }),
    await app.plain({ url: '/api/nothing-here' }),
  ];
  expect(answers.map((one) => one.statusCode)).toEqual([200, 200, 200, 200, 401, 404, 404]);
  for (const { headers } of answers) {
    expect(headers['cache-control']).toBe('no-store');
    expect(headers['x-frame-options']).toBe('DENY');
    expect(headers['strict-transport-security']).toBe('max-age=31536000');
    const policy = String(headers['content-security-policy']);
    expect(policy).toContain("frame-ancestors 'none'");
    expect(policy).toContain("script-src 'self'");
    expect(policy).not.toMatch(/unsafe|\*|https?:/);
  }
});

test('files with a version in their name are kept for a year, and are sent compressed', async () => {
  const url = '/files/customer/look-abc123.css';
  const file = await app.plain({ url, headers: { 'accept-encoding': 'gzip' } });
  expect(file.statusCode).toBe(200);
  expect(file.headers['cache-control']).toBe('public, max-age=31536000, immutable');
  expect(file.headers['content-encoding']).toBe('gzip');
  expect((await app.plain({ url })).body).toBe('body { color: black }');
  for (const outside of ['/files/../customer.html', '/files/%2e%2e/customer.html', '/files/']) {
    expect((await app.plain({ url: outside })).statusCode).toBeGreaterThanOrEqual(400);
  }
});

test('signing in: the answer has no secret, and the cookies are protected', async () => {
  const { person, password } = rider;
  const answer = await app.ask('signIn', { body: { username: person.username, password } });
  expect(answerOf(staffMeShape, answer).username).toBe(person.username);
  const cookies = answer.cookies as { name: string; value: string; [more: string]: unknown }[];
  expect(cookies.map(({ name }) => name).sort()).toEqual([
    '__Host-known-device',
    '__Host-mark',
    '__Host-sign-in',
  ]);
  for (const cookie of cookies) {
    expect(cookie).toMatchObject({ httpOnly: true, secure: true, sameSite: 'Strict', path: '/' });
    expect(cookie).not.toHaveProperty('domain');
    expect(answer.body).not.toContain(cookie.value);
  }
  // From Monday 7 pm to Wednesday 5 am. The mark ends with the browser.
  const ages = Object.fromEntries(cookies.map((cookie) => [cookie.name, cookie.maxAge]));
  expect(ages).toEqual({
    '__Host-sign-in': 34 * 3600,
    '__Host-known-device': 90 * 86_400,
    '__Host-mark': undefined,
  });

  const signIn = cookies.find(({ name }) => name === '__Host-sign-in')?.value;
  expect((await app.ask('signOut', { signIn })).statusCode).toBe(204);
  expect(codesIn(await app.ask('staffMe', { signIn }))).toEqual(['SIGNED_OUT']);
});

test('BR1.3, BR1.4: a wrong password is 401, and the sixth try says when to try again', async () => {
  const headers = { 'x-visitor-address': '203.0.113.77' };
  const body = { username: rider.person.username, password: 'wrong' };
  for (let tries = 0; tries < 5; tries += 1) {
    const wrong = await app.ask('signIn', { body, headers });
    expect([wrong.statusCode, codesIn(wrong)]).toEqual([401, ['NOT_ALLOWED']]);
  }
  const limited = await app.ask('signIn', { body, headers });
  expect(limited.statusCode).toBe(429);
  expect(refusedShape.parse(limited.json())).toMatchObject({
    refusals: [{ code: 'TOO_MANY_TRIES' }],
    tryAgainAt: '2027-01-04T19:15:00.000+05:30',
  });
});

test('NFR8.6: unknown fields, wrong kinds and other content are refused, and nothing is saved', async () => {
  const before = await countOf('orders');
  const good = { ...ORDER, checkoutKey: newKey() };
  const bodies: unknown[] = [
    { ...good, extra: 1 },
    { ...good, customer: { ...ASHA, isAdministrator: true } },
    { ...good, checkoutKey: 'short' },
    { ...good, lines: 'many' },
    { ...good, lines: [{ dishId: 'butter-naan', quantity: 1.5 }] },
    { ...good, customer: { ...ASHA, name: 'x'.repeat(2_001) } },
    { ...good, customer: { ...ASHA, name: 'Asha\u0000' } },
    { ...good, lines: [{ dishId: 'butter-naan\u0000', quantity: 1 }] },
    [],
  ];
  for (const body of bodies) {
    const answer = await app.ask('placeOrder', { body });
    expect([answer.statusCode, answer.json()]).toEqual([
      400,
      { notUnderstood: { message: 'The app did not understand this request.' } },
    ]);
  }
  const { signIn } = administrator;
  for (const query of [
    { businessDay: 'yesterday' },
    { orderNumber: '1 OR 1=1' },
    { step: 'placed' },
  ]) {
    expect((await app.ask('staffOrders', { signIn, query })).statusCode).toBe(400);
  }
  expect((await app.ask('customerOrder', { orderNumber: '1001%20' })).statusCode).toBe(400);
  const form = await app.ask('placeOrder', { headers: { 'content-type': 'text/plain' } });
  expect(form.statusCode).toBe(415);
  const broken = { 'content-type': 'application/json' };
  expect((await app.ask('placeOrder', { headers: broken, body: '{"lines":' })).statusCode).toBe(
    400,
  );
  expect(await countOf('orders')).toBe(before);
});

test('BR2.5, BR5.3: harmful text is only text, and problems come back in words beside their field', async () => {
  const harmful = `'); DROP TABLE orders; -- <script>alert("x")</script> $1`;
  const customer = { ...ASHA, name: harmful, address: harmful, landmark: harmful };
  const placed = answerOf(
    placedOrderShape,
    await app.ask('placeOrder', { body: { ...ORDER, customer, checkoutKey: newKey() } }),
    201,
  );
  const { signIn } = administrator;
  const shown = await app.ask('staffOrder', { signIn, orderNumber: placed.orderNumber });
  expect(answerOf(staffOrderShape, shown).customer).toEqual(customer);
  expect(shown.headers['content-type']).toBe('application/json; charset=utf-8');

  const wrong = { ...ASHA, mobileNumber: '12', pinCode: 'abc' };
  const refused = await app.ask('placeOrder', {
    body: { ...ORDER, customer: wrong, checkoutKey: newKey() },
  });
  expect(refused.statusCode).toBe(422);
  expect(refusedShape.parse(refused.json()).refusals.map(({ field }) => field)).toEqual([
    'mobileNumber',
    'pinCode',
  ]);
});

test('NFR8.7: a request above 50 KB is refused before it is read', async () => {
  const body = { ...ORDER, checkoutKey: newKey(), extra: 'x'.repeat(51 * 1024) };
  expect((await app.ask('placeOrder', { body })).statusCode).toBe(413);
});

test('NFR8.7: after 120 requests in a minute a device waits, and its neighbours do not', async () => {
  const headers = { 'x-visitor-address': '203.0.113.50' };
  const first = await app.ask('menu', { headers });
  const mark = (first.cookies as { name: string; value: string }[]).find(
    ({ name }) => name === '__Host-mark',
  );
  const cookies = { '__Host-mark': mark?.value ?? '' };
  for (let sent = 0; sent < 120; sent += 1) {
    expect((await app.ask('restaurant', { headers, cookies })).statusCode).toBe(200);
  }
  const refused = await app.ask('restaurant', { headers, cookies });
  expect(answerOf(waitShape, refused, 429).wait.seconds).toBe(60);
  expect(refused.headers['retry-after']).toBe('60');
  // A changed mark counts as none. Another device in the same household goes on.
  const other = await app.ask('restaurant', { headers, cookies: { '__Host-mark': 'made.up' } });
  expect(other.statusCode).toBe(200);
  app.blocks.clock.forward(MINUTE);
  expect((await app.ask('restaurant', { headers, cookies })).statusCode).toBe(200);
});

test('NFR8.7: the eleventh order in 10 minutes has to wait, and is not looked at', async () => {
  const headers = { 'x-visitor-address': '203.0.113.60' };
  const order = () => app.ask('placeOrder', { headers, body: { ...ORDER, checkoutKey: newKey() } });
  for (let sent = 0; sent < 10; sent += 1) expect((await order()).statusCode).toBe(201);
  const before = await countOf('orders');
  answerOf(waitShape, await order(), 429);
  expect(await countOf('orders')).toBe(before);
  app.blocks.clock.forward(10 * MINUTE);
  expect((await order()).statusCode).toBe(201);
});

test('NFR1.4: a database that does not answer leads to a fault within 8 seconds, and nothing half-saved', async () => {
  const before = await countOf('orders');
  const blocker = await app.blocks.own.look.connect();
  const start = performance.now();
  try {
    await blocker.query('BEGIN');
    await blocker.query('LOCK TABLE customer_details IN ACCESS EXCLUSIVE MODE');
    const body = { ...ORDER, checkoutKey: newKey() };
    answerOf(faultShape, await app.ask('placeOrder', { body }), 500);
  } finally {
    await blocker.query('ROLLBACK');
    blocker.release();
  }
  expect(performance.now() - start).toBeLessThan(8_000);
  expect(await countOf('orders')).toBe(before);
  expect(app.handled.at(-1)).toMatchObject({ kind: 'placeOrder', result: 'fault', matters: true });
});

test('R-17: a repeat with the same key waits for the first one longer than 2 seconds', async () => {
  const blocker = await app.blocks.own.look.connect();
  const body = { ...ORDER, checkoutKey: newKey() };
  await blocker.query('BEGIN');
  await blocker.query('LOCK TABLE order_event IN ACCESS EXCLUSIVE MODE');
  const first = app.ask('placeOrder', { body });
  await new Promise((done) => setTimeout(done, 300));
  const repeat = app.ask('placeOrder', { body });
  // The first one gives up after waiting 2 seconds. The repeat still waits, and then succeeds.
  answerOf(faultShape, await first, 500);
  await blocker.query('ROLLBACK');
  blocker.release();
  answerOf(placedOrderShape, await repeat, 201);
});

test('NFR3.3: with 200 requests waiting, the next one is sent away at once', async () => {
  const blocker = await app.blocks.own.look.connect();
  await blocker.query('BEGIN');
  await blocker.query('LOCK TABLE dish_group IN ACCESS EXCLUSIVE MODE');
  const waiting = Array.from({ length: 200 }, () => app.ask('menu'));
  await new Promise((done) => setTimeout(done, 200));
  const start = performance.now();
  answerOf(waitShape, await app.ask('menu'), 429);
  expect(performance.now() - start).toBeLessThan(500);
  await blocker.query('ROLLBACK');
  blocker.release();
  await Promise.all(waiting);
  expect((await app.ask('menu')).statusCode).toBe(200);
});

test('R-16: "nothing new" as long as only the time has changed, and the whole answer after a change', async () => {
  const { number: orderNumber, viewingKey } = await app.blocks.place();
  const first = await app.ask('customerOrder', { orderNumber, viewingKey });
  const headers = { [HEADERS.fingerprint]: String(first.headers[HEADERS.fingerprint]) };
  app.blocks.clock.forward(8 * SECOND);
  const second = await app.ask('customerOrder', { orderNumber, viewingKey, headers });
  expect(answerOf(nothingNewShape, second)).toEqual({
    nothingNew: true,
    asOf: '2027-01-04T19:00:08.000+05:30',
  });
  await app.blocks.tellKitchen(orderNumber, administrator.person);
  // Customers do not see that the kitchen was told, so there is still nothing new for them.
  const third = await app.ask('customerOrder', { orderNumber, viewingKey, headers });
  answerOf(nothingNewShape, third);
  await app.blocks.act({
    orderNumber,
    action: 'assignRider',
    expectedStep: 'kitchenTold',
    by: administrator.person,
    details: { riderId: rider.person.staffId },
  });
  const fourth = await app.ask('customerOrder', { orderNumber, viewingKey, headers });
  expect(answerOf(customerOrderShape, fourth).step).toBe('riderAssigned');
});

test('BR3.2: whoever comes second hears what happened, and gets the order as it is now', async () => {
  const people = { administrator: administrator.person, rider: rider.person };
  const orderNumber = await app.blocks.orderWithRider('riderAssigned', people);
  const body = { action: 'tellKitchen', expectedStep: 'placed', requestKey: newKey() };
  const { signIn } = administrator;
  const refused = await app.ask('orderAction', { signIn, orderNumber, body });
  expect(refused.statusCode).toBe(409);
  expect(refusedShape.parse(refused.json())).toMatchObject({
    refusals: [{ code: 'ALREADY_CHANGED' }],
    currentOrder: { step: 'riderAssigned', orderNumber: String(orderNumber) },
  });
  expect(app.handled.at(-1)).toMatchObject({ result: 'refused', code: 'ALREADY_CHANGED' });
});

test('BR5.2, NFR6.7: no record holds a customer’s detail, a password or a key', async () => {
  const checkoutKey = newKey();
  const viewingKey = newKey();
  const secrets = [...Object.values(ASHA), rider.password, rider.signIn, checkoutKey, viewingKey];
  await app.ask('placeOrder', { body: { ...ORDER, checkoutKey } });
  await app.ask('placeOrder', {
    body: { ...ORDER, checkoutKey: newKey(), lines: [{ dishId: ASHA.address, quantity: 1 }] },
  });
  await app.ask('customerOrder', { viewingKey });
  await app.ask('signIn', { body: { username: rider.password, password: rider.password } });
  await app.blocks.own.look.query('ALTER TABLE customer_details RENAME TO somewhere_else');
  const broken = await app.ask('placeOrder', { body: { ...ORDER, checkoutKey: newKey() } });
  await app.blocks.own.look.query('ALTER TABLE somewhere_else RENAME TO customer_details');
  const { reference } = answerOf(faultShape, broken, 500).fault;

  const records = app.records();
  for (const secret of secrets) expect(records).not.toContain(secret);
  // The reference that a person reads out leads to the fault, its code and its place.
  const start = reference.replace(' ', '').toLowerCase();
  const fault = records
    .split('\n')
    .filter((line) => line.includes(`"request":"${start}`) && line.includes('"event":"fault"'));
  expect(fault).toHaveLength(1);
  expect(JSON.parse(fault[0] ?? '{}')).toMatchObject({
    kind: 'placeOrder',
    code: 'DATABASE_42P01',
    place: expect.stringMatching(/^server\/blocks\/ordering\/customer-details\.ts:\d+$/) as string,
    version: '1.2.3',
  });
});

test('a visitor cannot choose the internet address that counts', () => {
  const request = (remoteAddress: string, told?: string) =>
    ({
      socket: { remoteAddress },
      headers: { 'x-visitor-address': told },
    }) as unknown as Parameters<typeof visitorAddress>[0];
  expect(visitorAddress(request('127.0.0.1', '192.0.2.5'), true)).toBe('192.0.2.5');
  expect(visitorAddress(request('198.51.100.9', '192.0.2.5'), true)).toBe('198.51.100.9');
  expect(visitorAddress(request('127.0.0.1', '192.0.2.5'), false)).toBe('127.0.0.1');
  expect(visitorAddress(request('::1'), true)).toBe('::1');
  expect(OUR_ADDRESS).toMatch(/^https:/);
});
