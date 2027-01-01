import { screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, test } from 'vitest';
import type { OrderActionRequest } from '../../../shared/requests.ts';
import {
  afterEachPage,
  at,
  beforeEachPage,
  CUSTOMER,
  FAULT,
  me,
  openStaff,
  press,
  refused,
  RIDER_ORDER,
  STAFF_ORDER,
  textOf,
  typeInto,
  type OpenedPages,
} from './open-pages.tsx';

beforeEach(beforeEachPage);
afterEach(afterEachPage);

const ORDER = 'GET /api/staff/orders/1040';
const ACT = 'POST /api/staff/orders/1040/actions';
const row = {
  orderNumber: '1040',
  step: 'placed',
  placedAt: at('18:42'),
  total: 1340,
  itemCount: 4,
  nextAction: 'tellKitchen',
};
const list = (...orders: object[]) => ({
  body: { asOf: at('19:00'), orders, moreNotShown: false },
});
const actions = (pages: OpenedPages): OrderActionRequest[] =>
  pages
    .sentTo('POST', '/api/staff/orders/1040/actions')
    .map(({ body }) => body as OrderActionRequest);
const told = { ...STAFF_ORDER, step: 'kitchenTold', allowedActions: ['assignRider'] };
const RIDERS = {
  body: {
    list: [
      { staffId: '7', username: 'rider-a' },
      { staffId: '8', username: 'rider-b' },
    ],
  },
};
const DELIVERED = {
  asOf: at('19:00'),
  orderNumber: '1040',
  state: 'delivered',
  endedAt: at('19:00'),
  cash: 340,
  allowedActions: [],
};

test('S1: missing, wrong and right details, and then the page that belongs to the role', async () => {
  const pages = await openStaff('rider', '/staff', {
    answers: {
      'GET /api/staff/me': refused('SIGNED_OUT'),
      'POST /api/staff/sign-in': refused('NOT_ALLOWED'),
      'GET /api/staff/deliveries': { body: { asOf: at('19:00'), active: [], finishedToday: [] } },
    },
  });
  expect(screen.queryByTestId('sign-in-ended')).toBeNull();
  await press(pages, 'sign-in-button');
  expect(textOf('username-mistake')).toBe('Enter your username');
  expect(textOf('password-mistake')).toBe('Enter your password');

  await typeInto(pages, 'username', 'rider-a');
  await typeInto(pages, 'password', 'made-up-word');
  await press(pages, 'show-password-button');
  const password = screen.getByTestId<HTMLInputElement>('password-field');
  expect(password.type).toBe('text');
  await press(pages, 'sign-in-button');
  expect(textOf('sign-in-problem')).toBe('That username or password is not right');
  expect(password.value).toBe('');
  expect(screen.getByTestId<HTMLInputElement>('username-field').value).toBe('rider-a');

  pages.answer('POST /api/staff/sign-in', { body: me('rider') });
  await typeInto(pages, 'password', 'made-up-word');
  await press(pages, 'sign-in-button');
  expect(window.location.pathname).toBe('/staff/deliveries');
  expect(textOf('no-deliveries')).toBe('No deliveries right now');
  expect(textOf('signed-in-as')).toBe('rider-a');
});

test('S1: after too many tries the page says when to try again', async () => {
  const pages = await openStaff('rider', '/staff', {
    answers: {
      'GET /api/staff/me': refused('SIGNED_OUT'),
      'POST /api/staff/sign-in': refused('TOO_MANY_TRIES', { tryAgainAt: at('19:57') }),
    },
  });
  await typeInto(pages, 'username', 'rider-a');
  await typeInto(pages, 'password', 'made-up-word');
  await press(pages, 'sign-in-button');
  expect(textOf('sign-in-problem')).toBe('Too many tries. Try again at 7:57 pm');
});

test('BR4.14: when a sign-in ends, details go at once, and signing in leads back to the same page', async () => {
  const pages = await openStaff('administrator', '/staff/orders/1040', {
    answers: { [ORDER]: { body: STAFF_ORDER } },
  });
  expect(document.body.textContent).toContain(CUSTOMER.name);
  pages.answer(ORDER, refused('SIGNED_OUT'));
  await pages.forward(9_000);
  expect(textOf('sign-in-ended')).toBe('Your sign-in has ended. Sign in again');
  expect(document.body.textContent).not.toContain(CUSTOMER.name);
  const askedSoFar = pages.sent.length;
  await pages.forward(30_000);
  expect(pages.sent).toHaveLength(askedSoFar);

  pages.answer('POST /api/staff/sign-in', { body: me('administrator') });
  pages.answer(ORDER, { body: STAFF_ORDER });
  await typeInto(pages, 'username', 'administrator-a');
  await typeInto(pages, 'password', 'made-up-word');
  await press(pages, 'sign-in-button');
  expect(window.location.pathname).toBe('/staff/orders/1040');
  expect(textOf('customer-card')).toContain(CUSTOMER.name);
});

test('signing out: nothing says "signed out" before it is, and an ended sign-in is just as good', async () => {
  const pages = await openStaff('administrator', '/staff/orders', {
    answers: { 'GET /api/staff/orders': list(), 'POST /api/staff/sign-out': 'noConnection' },
  });
  expect(textOf('no-orders')).toBe('No orders yet today');
  await press(pages, 'sign-out-button');
  expect(textOf('sign-out-problem')).toContain('Not confirmed');
  expect(screen.getByTestId('no-orders')).toBeTruthy();
  pages.answer('POST /api/staff/sign-out', refused('SIGNED_OUT'));
  await press(pages, 'sign-out-button');
  expect(window.location.pathname).toBe('/staff');
  expect(screen.getByTestId('sign-in-button')).toBeTruthy();
  expect(screen.queryByTestId('sign-in-ended')).toBeNull();
});

test('BR4.11: the list shows active orders, then finished ones, and "Kitchen told" acts in the row', async () => {
  const finished = {
    ...row,
    orderNumber: '1039',
    step: 'delivered',
    placedAt: '2027-01-03T23:50:00.000+05:30',
    finishedAt: at('12:05'),
    itemCount: 1,
    riderName: 'rider-a',
    nextAction: 'none',
  };
  const pages = await openStaff('administrator', '/staff/orders', {
    answers: {
      'GET /api/staff/orders': list(row, finished),
      [ACT]: { body: { order: told }, after: 500 },
    },
  });
  expect(textOf('order-row-1040')).toContain('Placed 6:42 pm₹1,340, 4 items');
  expect(textOf('order-row-1039')).toContain('Placed 3 January, 11:50 pm, finished 12:05 pm');
  expect(textOf('order-row-1039')).toContain('1 itemRider: rider-a');
  expect(document.body.textContent).not.toContain(CUSTOMER.address);

  const button = screen.getByTestId('kitchen-told-1040-button');
  expect(button.getAttribute('aria-label')).toBe('Kitchen told, order 1040');
  await press(pages, 'kitchen-told-1040-button');
  // It shows that it is working, and never that it is done.
  expect(button.textContent).toBe('Saving');
  await press(pages, 'kitchen-told-1040-button');
  expect(textOf('order-row-1040-step')).toBe('Placed');
  pages.answer(
    'GET /api/staff/orders',
    list({ ...row, step: 'kitchenTold', nextAction: 'assignRider' }, finished),
  );
  await pages.forward(600);
  expect(actions(pages)).toHaveLength(1);
  expect(actions(pages)[0]).toMatchObject({ action: 'tellKitchen', expectedStep: 'placed' });
  expect(textOf('order-row-1040-step')).toBe('Kitchen told');
  expect(textOf('spoken')).toBe('Order 1040: Kitchen told');
  expect(screen.getByTestId('assign-rider-1040-link').getAttribute('href')).toBe(
    '/staff/orders/1040',
  );
  expect(screen.getByTestId('order-row-1040').contains(document.activeElement)).toBe(true);
});

test('BR4.12: without an answer the page says "not confirmed", looks again, and repeats the same key', async () => {
  const pages = await openStaff('administrator', '/staff/orders/1040', {
    answers: { [ORDER]: { body: STAFF_ORDER }, [ACT]: 'noConnection' },
  });
  const asked = pages.sentTo('GET', '/api/staff/orders/1040').length;
  await press(pages, 'kitchen-told-button');
  expect(textOf('action-problem')).toContain('Not confirmed. Check your connection and try again.');
  expect(textOf('order-step')).toBe('Placed');
  expect(pages.sentTo('GET', '/api/staff/orders/1040')).toHaveLength(asked + 1);
  pages.answer(ACT, FAULT);
  await press(pages, 'try-again-button');
  expect(textOf('action-problem')).toContain('Reference 7F3A 91C2');
  // It was in fact saved. The refreshed order shows it, and nothing is left to try again.
  pages.answer(ORDER, { body: told });
  await press(pages, 'kitchen-told-button');
  expect(new Set(actions(pages).map(({ requestKey }) => requestKey)).size).toBe(1);
  expect(actions(pages)).toHaveLength(3);
  expect(textOf('order-step')).toBe('Kitchen told');
  expect(screen.queryByTestId('action-problem')).toBeNull();
});

test('W5: the kitchen first, then a rider. A refresh never clears the choice', async () => {
  const pages = await openStaff('administrator', '/staff/orders/1040', {
    answers: { [ORDER]: { body: STAFF_ORDER }, 'GET /api/staff/riders': RIDERS },
  });
  expect(textOf('rider-part')).toContain('Tell the kitchen first');
  expect(textOf('customer-card')).toContain(CUSTOMER.mobileNumber);
  pages.answer(ORDER, { body: told });
  await pages.forward(9_000);
  await press(pages, 'assign-rider-button');
  expect(textOf('rider-mistake')).toBe('Choose a rider');
  const chooser = screen.getByTestId<HTMLSelectElement>('rider-field');
  await pages.user.selectOptions(chooser, 'rider-b');
  await pages.forward(20_000);
  expect(chooser.value).toBe('8');

  // Rider B was removed a moment ago.
  pages.answer('GET /api/staff/riders', {
    body: { list: [{ staffId: '7', username: 'rider-a' }] },
  });
  await pages.forward(9_000);
  expect(chooser.value).toBe('8');
  expect(textOf('rider-mistake')).toBe('rider-b can no longer be chosen. Choose another');
  await press(pages, 'assign-rider-button');
  expect(actions(pages)).toEqual([]);

  await pages.user.selectOptions(chooser, 'rider-a');
  const assigned = {
    ...told,
    step: 'riderAssigned',
    rider: { staffId: '7', username: 'rider-a' },
    allowedActions: [],
  };
  pages.answer(ACT, { body: { order: assigned } });
  pages.answer(ORDER, { body: assigned });
  await press(pages, 'assign-rider-button');
  expect(actions(pages)[0]).toMatchObject({ action: 'assignRider', riderId: '7' });
  expect(textOf('rider-name')).toBe('rider-a');
  expect(document.activeElement?.textContent).toBe('Rider assigned');
});

test('W8: whoever comes second hears what happened, and sees the order as it is now', async () => {
  const pages = await openStaff('administrator', '/staff/orders/1040', {
    answers: {
      [ORDER]: { body: STAFF_ORDER },
      'GET /api/staff/riders': { body: { list: [] } },
    },
  });
  pages.answer(
    ACT,
    refused(
      'ALREADY_CHANGED',
      { currentOrder: told },
      'Someone else changed this order first. It is now: Kitchen told.',
    ),
  );
  pages.answer(ORDER, { body: told });
  await press(pages, 'kitchen-told-button');
  expect(textOf('action-problem')).toBe(
    'Someone else changed this order first. It is now: Kitchen told.',
  );
  expect(screen.queryByTestId('try-again-button')).toBeNull();
  expect(textOf('order-step')).toBe('Kitchen told');
  expect(textOf('no-riders')).toBe('There are no riders to choose');
});

test('Order details: "could not load" is not "could not find", and removed details say so', async () => {
  const pages = await openStaff('administrator', '/staff/orders/1040', {
    answers: { [ORDER]: 'noConnection' },
  });
  expect(textOf('could-not-load')).toContain('We could not load this. Try again');
  const removed = { ...STAFF_ORDER, customer: undefined, step: 'cancelled', allowedActions: [] };
  pages.answer(ORDER, { body: removed });
  await press(pages, 'load-again-button');
  expect(textOf('details-removed')).toBe('Details removed');
  expect(textOf('rider-part')).toContain('No rider');
  pages.answer(ORDER, refused('NOT_FOUND'));
  await pages.forward(9_000);
  expect(textOf('order-not-found')).toContain('We could not find this order');
});

test('BR4.7: a rider sees what is on the way, to pick up, and finished today', async () => {
  const active = [
    { ...RIDER_ORDER, orderNumber: '1041', state: 'toPickUp', step: 'riderAssigned' },
    RIDER_ORDER,
  ];
  const pages = await openStaff('rider', '/staff/deliveries', {
    answers: {
      'GET /api/staff/deliveries': {
        body: { asOf: at('19:00'), active, finishedToday: [{ ...DELIVERED, orderNumber: '1039' }] },
      },
    },
  });
  expect(textOf('on-the-way-part')).toBe(
    'On the wayOrder 1040Collect ₹3401 Test Street\nFlat 2\n560001',
  );
  expect(textOf('to-pick-up-part')).toContain('Order 1041');
  expect(textOf('finished-today-part')).toBe(
    'Finished todayOrder 1039Delivered at 7:00 pmCash: ₹340',
  );
  pages.answer('GET /api/staff/deliveries', 'noConnection');
  await pages.forward(31_000);
  expect(textOf('connection-notice')).toContain('Last updated at 7:00 pm');
});

test('W6, W7: pick up, then confirm the cash. Afterwards only the result is left', async () => {
  const toPickUp = {
    ...RIDER_ORDER,
    state: 'toPickUp',
    step: 'riderAssigned',
    allowedActions: ['pickUp'],
  };
  const pages = await openStaff('rider', '/staff/deliveries/1040', {
    answers: { [ORDER]: { body: toPickUp }, [ACT]: { body: { order: RIDER_ORDER } } },
  });
  expect(textOf('cash-card')).toBe('Collect ₹340');
  expect(screen.getByTestId('call-customer-button').getAttribute('href')).toBe('tel:9800000001');
  expect(screen.getByTestId('directions-button').getAttribute('href')).toMatch(
    /^(geo:0,0\?q=|maps:\?daddr=)1%20Test%20Street%2C%20Flat%202%2C%20560001$/,
  );
  expect(screen.queryByTestId('delivered-button')).toBeNull();
  pages.answer(ORDER, { body: RIDER_ORDER });
  await press(pages, 'picked-up-button');
  expect(textOf('delivery-state')).toBe('On the way');
  expect(screen.queryByTestId('picked-up-button')).toBeNull();

  await press(pages, 'delivered-button');
  expect(textOf('confirm-cash-popup')).toContain('Did you collect ₹340?');
  await press(pages, 'go-back-button');
  expect(screen.queryByTestId('confirm-cash-popup')).toBeNull();
  expect(actions(pages)).toHaveLength(1);

  pages.answer(ACT, { body: { order: DELIVERED } });
  pages.answer(ORDER, { body: DELIVERED });
  await press(pages, 'delivered-button');
  await press(pages, 'yes-collected-button');
  expect(actions(pages)[1]).toMatchObject({
    action: 'deliver',
    expectedStep: 'onItsWay',
    cashConfirmed: 340,
  });
  expect(textOf('result-only')).toBe('Delivered at 7:00 pmCash: ₹340');
  expect(screen.queryByTestId('confirm-cash-popup')).toBeNull();
  expect(document.body.textContent).not.toContain(CUSTOMER.name);
});

test('AC4.3.2: a lost connection while confirming cash never looks saved, and "Try again" is safe', async () => {
  const pages = await openStaff('rider', '/staff/deliveries/1040', {
    answers: { [ORDER]: { body: RIDER_ORDER }, [ACT]: { body: {}, after: 60_000 } },
  });
  await press(pages, 'delivered-button');
  await press(pages, 'yes-collected-button');
  expect(textOf('yes-collected-button')).toBe('Saving');
  await press(pages, 'go-back-button');
  expect(screen.getByTestId('confirm-cash-popup')).toBeTruthy();
  await pages.forward(10_000);
  expect(textOf('confirm-cash-popup')).toContain('Not confirmed.');
  expect(textOf('delivery-state')).toBe('On the way');
  pages.answer(ACT, { body: { order: DELIVERED } });
  pages.answer(ORDER, { body: DELIVERED });
  await press(pages, 'try-again-button');
  const [first, second] = actions(pages);
  expect(second).toEqual(first);
  expect(textOf('delivery-state')).toBe('Delivered');
});

test('BR4.4: a slow old answer never replaces what an action has shown', async () => {
  const pages = await openStaff('rider', '/staff/deliveries/1040', {
    answers: { [ORDER]: { body: RIDER_ORDER } },
  });
  // This refresh begins before the action, and would answer after it.
  pages.answer(ORDER, { body: RIDER_ORDER, after: 4_000 });
  await pages.forward(8_600);
  pages.answer(ACT, { body: { order: DELIVERED } });
  pages.answer(ORDER, { body: DELIVERED, after: 5_000 });
  await press(pages, 'delivered-button');
  await press(pages, 'yes-collected-button');
  expect(textOf('delivery-state')).toBe('Delivered');
  await pages.forward(4_500);
  expect(textOf('delivery-state')).toBe('Delivered');
  await pages.forward(4_500);
  expect(textOf('delivery-state')).toBe('Delivered');
});

test('BR4.10: a rider who lost an order learns what happened, and nothing more', async () => {
  const ended = { ...DELIVERED, cash: undefined };
  const pages = await openStaff('rider', '/staff/deliveries/1040', {
    answers: { [ORDER]: { body: { ...ended, state: 'cancelled' } } },
  });
  expect(textOf('result-only')).toContain(
    'Order 1040 was cancelled. If you have taken cash, call the restaurant',
  );
  pages.answer(ORDER, { body: { ...ended, state: 'givenToAnother' } });
  await pages.forward(9_000);
  expect(textOf('result-only')).toContain('Order 1040 was given to someone else');
  expect(textOf('result-only')).not.toContain('rider-');
  pages.answer(ORDER, refused('NOT_ALLOWED'));
  await pages.forward(9_000);
  expect(textOf('cannot-open-order')).toContain('You cannot open this order');
  // An administrator's page is not there for a rider.
  await press(pages, 'my-deliveries-button');
  expect(window.location.pathname).toBe('/staff/deliveries');
});
