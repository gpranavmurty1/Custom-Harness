import { screen, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, test } from 'vitest';
import type { PlaceOrderRequest } from '../../../shared/requests.ts';
import {
  afterEachPage,
  at,
  beforeEachPage,
  CUSTOMER_ORDER,
  FAULT,
  MENU,
  now,
  openCustomer,
  press,
  refused,
  rememberOrder,
  textOf,
  typeInto,
  type OpenedPages,
  type Reply,
} from './open-pages.tsx';

beforeEach(beforeEachPage);
afterEach(afterEachPage);

const NOT_SURE =
  'We are not sure your order went through. Try again: we will not make a second order.';
const VIEWING_KEY = 'v'.repeat(43);
const PLACED: Reply = { status: 201, body: { orderNumber: '1040', viewingKey: VIEWING_KEY } };

async function fillIn(pages: OpenedPages): Promise<void> {
  await press(pages, 'dish-tikka-plus-button');
  for (let count = 0; count < 3; count += 1) await press(pages, 'dish-naan-plus-button');
  await typeInto(pages, 'name', 'Asha Test');
  await typeInto(pages, 'mobileNumber', '+91 98000 00001');
  await typeInto(pages, 'address', '1 Test Street');
  await typeInto(pages, 'pinCode', '560001');
}
const pending = (): unknown => JSON.parse(localStorage.getItem('pendingCheckout') ?? 'null');
const bodies = (pages: OpenedPages): PlaceOrderRequest[] =>
  pages.sentTo('POST', '/api/orders').map(({ body }) => body as PlaceOrderRequest);
const field = (name: string): HTMLInputElement => screen.getByTestId(`${name}-field`);

test('W2: from the first page to the status page of a new order', async () => {
  const pages = await openCustomer('/', {
    answers: {
      'POST /api/orders': PLACED,
      'GET /api/orders/1040': ({ headers }) =>
        headers.get('x-viewing-key') === VIEWING_KEY
          ? { body: CUSTOMER_ORDER }
          : refused('NOT_FOUND'),
    },
  });
  expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Test Kitchen');
  expect(textOf('test-version-notice')).toBe('Test version. Do not enter real details');
  await press(pages, 'see-menu-button');
  await fillIn(pages);
  expect(textOf('order-form-total')).toBe('Cash to pay: ₹340');
  await press(pages, 'place-order-button');

  expect(bodies(pages)).toEqual([
    {
      checkoutKey: expect.stringMatching(/^[\w-]{43}$/) as string,
      lines: [
        { dishId: 'tikka', quantity: 1 },
        { dishId: 'naan', quantity: 3 },
      ],
      totalSeen: 340,
      consent: false,
      customer: {
        name: 'Asha Test',
        mobileNumber: '9800000001',
        address: '1 Test Street',
        pinCode: '560001',
      },
    },
  ]);
  expect(window.location.pathname).toBe('/order/1040');
  expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Order 1040');
  expect(document.activeElement?.textContent).toBe('Order 1040');
  expect(textOf('step-placed')).toContain('6:42 pm');
  expect(pending()).toBeNull();
});

test('the form: every mistake is named beside its field, and the first one gets the keyboard', async () => {
  const pages = await openCustomer('/menu');
  await press(pages, 'place-order-button');
  expect(textOf('lines-mistake')).toBe('Choose at least one dish');
  expect(textOf('name-mistake')).toBe('Enter your name');
  expect(textOf('mobileNumber-mistake')).toBe('Enter a 10-digit mobile number');
  expect(textOf('address-mistake')).toBe('Enter your address');
  expect(textOf('pinCode-mistake')).toBe('Enter a 6-digit PIN code');
  expect(document.activeElement).toBe(screen.getByTestId('lines-mistake'));
  expect(field('name').getAttribute('aria-describedby')).toBe(
    screen.getByTestId('name-mistake').id,
  );

  await press(pages, 'dish-tikka-plus-button');
  await press(pages, 'place-order-button');
  expect(document.activeElement).toBe(field('name'));
  await typeInto(pages, 'name', 'Asha');
  expect(screen.queryByTestId('name-mistake')).toBeNull();
  await typeInto(pages, 'landmark', 'x'.repeat(101));
  await pages.user.tab();
  expect(textOf('landmark-mistake')).toBe('Use up to 100 letters');
  expect(bodies(pages)).toEqual([]);
});

test('quantities go from 0 to 20, and a dish that cannot be ordered has no buttons', async () => {
  const pages = await openCustomer('/menu');
  const minus = screen.getByTestId('dish-naan-minus-button');
  expect(minus.getAttribute('aria-disabled')).toBe('true');
  expect(minus.getAttribute('aria-label')).toBe('One Butter Naan less');
  for (let count = 0; count < 22; count += 1) await press(pages, 'dish-naan-plus-button');
  expect(textOf('dish-naan-quantity')).toBe('20');
  expect(textOf('dish-naan')).toContain('20 is the most for one dish');
  expect(textOf('order-form-total')).toBe('Cash to pay: ₹800');
  await press(pages, 'dish-naan-minus-button');
  expect(textOf('dish-naan-quantity')).toBe('19');
  expect(within(screen.getByTestId('dish-soup')).queryAllByRole('button')).toEqual([]);
});

test('while sending, nothing can be changed or pressed, and the order is already kept on the phone', async () => {
  const pages = await openCustomer('/menu', {
    answers: { 'POST /api/orders': { ...PLACED, after: 3_000 } },
  });
  await fillIn(pages);
  await press(pages, 'place-order-button');
  expect(textOf('place-order-button')).toBe('Placing your order');
  expect(field('name').readOnly).toBe(true);
  await press(pages, 'place-order-button');
  await press(pages, 'dish-naan-plus-button');
  expect(textOf('dish-naan-quantity')).toBe('3');
  expect(bodies(pages)).toHaveLength(1);
  expect(pending()).toEqual({
    whatWasSent: bodies(pages)[0],
    sentAt: expect.stringMatching(/^2027-01-04T13:30:00/) as string,
  });
});

test('BR2.9: a refusal unlocks the form, keeps everything typed, and the next try has the same key', async () => {
  const pages = await openCustomer('/menu', {
    answers: {
      'POST /api/orders': {
        status: 422,
        body: {
          refusals: [
            { code: 'DETAILS_INVALID', message: 'Enter a 6-digit PIN code', field: 'pinCode' },
            { code: 'DISH_UNAVAILABLE', message: 'This dish is gone.', dishId: 'naan' },
          ],
        },
      },
    },
  });
  await fillIn(pages);
  await press(pages, 'place-order-button');
  expect(textOf('pinCode-mistake')).toBe('Enter a 6-digit PIN code');
  expect(textOf('dish-naan-mistake')).toBe('This dish is gone.');
  expect(field('address').value).toBe('1 Test Street');
  expect(field('address').readOnly).toBe(false);
  expect(pending()).toBeNull();
  expect(pages.sentTo('GET', '/api/menu')).toHaveLength(2);

  pages.answer('POST /api/orders', PLACED);
  await press(pages, 'place-order-button');
  const [first, second] = bodies(pages);
  expect(second?.checkoutKey).toBe(first?.checkoutKey);
  expect(window.location.pathname).toBe('/order/1040');
});

test.each([
  ['a fault', FAULT],
  ['no connection', 'noConnection'],
  ['no answer within 10 seconds', { ...PLACED, after: 60_000 }],
  ['a page that is not ours', { status: 200, text: '<h1>Please sign in to this network</h1>' }],
  ['an answer with an unknown code', refused('SOMETHING_NEW')],
  ['too many requests', { status: 429, body: { wait: { seconds: 30, message: 'Wait.' } } }],
  ['a request that was not understood', { status: 400, body: { notUnderstood: { message: '?' } } }],
] satisfies [string, Reply | 'noConnection'][])(
  'BR2.9: after %s the order still waits, the form is locked, and "Try again" sends the same',
  async (_what, answering) => {
    const pages = await openCustomer('/menu', { answers: { 'POST /api/orders': answering } });
    await fillIn(pages);
    await press(pages, 'place-order-button');
    await pages.forward(10_000);
    expect(textOf('pending-order-notice')).toContain(NOT_SURE);
    expect(field('name').readOnly).toBe(true);
    expect(screen.queryByTestId('place-order-button')).toBeNull();
    expect(screen.getByTestId('call-restaurant-button').getAttribute('href')).toBe(
      'tel:0000000000',
    );
    expect(pending()).toMatchObject({ whatWasSent: bodies(pages)[0] });

    pages.answer('POST /api/orders', { ...PLACED, status: 200 });
    await press(pages, 'try-again-button');
    expect(bodies(pages)[1]).toEqual(bodies(pages)[0]);
    expect(window.location.pathname).toBe('/order/1040');
    expect(pending()).toBeNull();
  },
);

test('BR4.13: "reload" keeps the waiting order and its key', async () => {
  const pages = await openCustomer('/menu', {
    answers: { 'POST /api/orders': refused('RELOAD_NEEDED') },
  });
  await fillIn(pages);
  await press(pages, 'place-order-button');
  expect(textOf('reload-notice')).toContain('This page is out of date');
  expect(screen.getByTestId('reload-button')).toBeTruthy();
  expect(textOf('pending-order-notice')).toContain(NOT_SURE);
  expect(pending()).toMatchObject({ whatWasSent: { totalSeen: 340 } });
});

test('W2: a page that was closed while waiting shows the message again, until 5 am', async () => {
  const pages = await openCustomer('/menu', { answers: { 'POST /api/orders': 'noConnection' } });
  await fillIn(pages);
  await press(pages, 'place-order-button');
  const [first] = bodies(pages);
  const kept = localStorage.getItem('pendingCheckout') ?? '';

  // Closed and opened again.
  afterEachPage();
  beforeEachPage();
  localStorage.setItem('pendingCheckout', kept);
  const later = await openCustomer('/menu', { answers: { 'POST /api/orders': PLACED } });
  expect(textOf('pending-order-notice')).toContain(NOT_SURE);
  expect(field('address').value).toBe('1 Test Street');
  expect(textOf('dish-naan-quantity')).toBe('3');
  // The page stays open past 5 am: the phone forgets the order, and the form opens.
  await later.forward(10 * 3_600_000);
  expect(screen.queryByTestId('pending-order-notice')).toBeNull();
  expect(field('address').readOnly).toBe(false);
  expect(pending()).toBeNull();
  await press(later, 'place-order-button');
  expect(bodies(later)[0]?.checkoutKey).not.toBe(first?.checkoutKey);
});

test('a waiting order from an earlier business day is forgotten when the page opens', async () => {
  const whatWasSent = {
    checkoutKey: 'k'.repeat(43),
    lines: [{ dishId: 'naan', quantity: 2 }],
    totalSeen: 80,
    consent: false,
    customer: { name: 'A', mobileNumber: '9800000001', address: 'B', pinCode: '560001' },
  };
  const keep = (sentAt: string): void => {
    localStorage.setItem('pendingCheckout', JSON.stringify({ whatWasSent, sentAt }));
  };
  keep('2027-01-03T23:29:00.000Z');
  await openCustomer('/menu');
  expect(screen.queryByTestId('pending-order-notice')).toBeNull();
  expect(pending()).toBeNull();
});

test('the menu page says when it could not load, and tries again', async () => {
  const pages = await openCustomer('/menu', { answers: { 'GET /api/menu': 'noConnection' } });
  expect(textOf('could-not-load')).toContain('We could not load the menu. Try again');
  pages.answer('GET /api/menu', { body: MENU });
  await press(pages, 'load-again-button');
  expect(textOf('dish-tikka')).toContain('₹220');
});

test('BR4.1 to BR4.5: each step, and each result, in words', async () => {
  rememberOrder('1040', VIEWING_KEY);
  const pages = await openCustomer('/order/1040', {
    answers: { 'GET /api/orders/1040': { body: CUSTOMER_ORDER } },
  });
  expect(textOf('step-placed')).toBe('✓Order placed (now)6:42 pm');
  expect(screen.getByTestId('step-placed').getAttribute('aria-current')).toBe('step');
  expect(textOf('step-riderAssigned')).toBe('Rider assignedWaiting');
  expect(textOf('cash-card')).toBe('Have ₹340 ready in cash');
  expect(textOf('preparation-note')).toContain('We do not show food preparation here');
  expect(textOf('order-lines')).toBe('1 × Paneer Tikka₹2203 × Butter Naan₹120Total₹340');
  expect(textOf('spoken')).toBe('');

  const finishedSteps = [
    ...CUSTOMER_ORDER.finishedSteps,
    { step: 'riderAssigned', at: at('19:00') },
    { step: 'onItsWay', at: at('19:10') },
  ];
  const next = { ...CUSTOMER_ORDER, step: 'onItsWay', finishedSteps };
  pages.answer('GET /api/orders/1040', { body: next });
  await pages.forward(9_000);
  expect(textOf('spoken')).toBe('On its way');
  expect(screen.queryByTestId('preparation-note')).toBeNull();

  pages.answer('GET /api/orders/1040', { body: { ...next, step: 'delivered' } });
  await pages.forward(9_000);
  expect(screen.queryByTestId('cash-card')).toBeNull();
  expect(screen.getByTestId('order-steps')).toBeTruthy();

  for (const [step, words] of [
    ['cancelled', 'Cancelled. You owe nothing'],
    ['notDelivered', 'Not delivered. Please call the restaurant'],
  ]) {
    pages.answer('GET /api/orders/1040', { body: { ...next, step } });
    await pages.forward(9_000);
    expect(textOf('result-message')).toBe(words);
    expect(screen.queryByTestId('order-steps')).toBeNull();
    expect(screen.queryByTestId('cash-card')).toBeNull();
  }
});

test('BR4.4: after 30 seconds without an answer the page says how old it is, and then recovers', async () => {
  rememberOrder('1040', VIEWING_KEY);
  const pages = await openCustomer('/order/1040', {
    answers: { 'GET /api/orders/1040': { body: CUSTOMER_ORDER, fingerprint: 'f1' } },
  });
  pages.answer('GET /api/orders/1040', 'noConnection');
  await pages.forward(29_000);
  expect(screen.queryByTestId('connection-notice')).toBeNull();
  await pages.forward(2_000);
  expect(textOf('connection-notice')).toBe('Last updated at 7:00 pm. This may be out of date');
  expect(textOf('step-placed')).toContain('Order placed');

  pages.answer('GET /api/orders/1040', { body: { nothingNew: true, asOf: at('19:01') } });
  await pages.forward(9_000);
  expect(screen.queryByTestId('connection-notice')).toBeNull();
  // The page sends the fingerprint of what it shows, and afterwards the gap for the "fresh pages" figure.
  const asked = pages.sentTo('GET', '/api/orders/1040');
  expect(asked[1]?.headers.get('x-fingerprint')).toBe('f1');
  await pages.forward(9_000);
  const gap = Math.max(...pages.sent.map(({ headers }) => Number(headers.get('x-answer-gap'))));
  expect(gap).toBeGreaterThan(30);
  expect(gap).toBeLessThan(42);
});

test('"could not load" is not "cannot show this order"', async () => {
  rememberOrder('1040', VIEWING_KEY);
  const pages = await openCustomer('/order/1040', { answers: { 'GET /api/orders/1040': FAULT } });
  expect(textOf('could-not-load')).toContain('We could not load this. Try again');
  pages.answer('GET /api/orders/1040', refused('NOT_FOUND'));
  await press(pages, 'load-again-button');
  expect(textOf('cannot-show-order')).toContain(
    'We cannot show this order. It may have finished on an earlier day, or the link may be wrong',
  );
  await press(pages, 'welcome-page-button');
  expect(window.location.pathname).toBe('/');
});

test('BR4.6: a hidden page rests, and asks at once when it is looked at again', async () => {
  rememberOrder('1040', VIEWING_KEY);
  const pages = await openCustomer('/order/1040', {
    answers: { 'GET /api/orders/1040': () => ({ body: { ...CUSTOMER_ORDER, asOf: now() } }) },
  });
  const asked = (): number => pages.sentTo('GET', '/api/orders/1040').length;
  await pages.forward(17_100);
  expect(asked()).toBe(3);
  await pages.hide(true);
  await pages.forward(120_000);
  expect(asked()).toBe(3);
  await pages.hide(false);
  expect(asked()).toBe(4);
  expect(screen.queryByTestId('connection-notice')).toBeNull();
});
