import { expect, test } from 'vitest';
import {
  businessDayOf,
  businessDayOn,
  indiaTime,
  showTime,
  signInEnd,
} from '../../../shared/india-time.ts';
import { showMoney, totalOf } from '../../../shared/money.ts';
import { checkDetails, checkLines, joinLines, tidyDetails } from '../../../shared/order-details.ts';
import { orderActionShape, placeOrderShape } from '../../../shared/requests.ts';
import { CUSTOMER_SEES, customerStep, ORDER_STEPS } from '../../../shared/words.ts';

const india = (time: string): Date => new Date(`${time}+05:30`);

test('BR2.8: a business day runs from 5 am up to, but not including, the next 5 am', () => {
  const day = (time: string): string => businessDayOf(india(time)).businessDay;
  expect(day('2027-03-02T01:00:00')).toBe('2027-03-01');
  expect(day('2027-03-02T04:59:59.999')).toBe('2027-03-01');
  expect(day('2027-03-02T05:00:00')).toBe('2027-03-02');
  expect(day('2027-01-01T04:00:00')).toBe('2026-12-31');
  const evening = businessDayOf(india('2027-03-01T19:00:00'));
  expect(evening.endsAt).toEqual(india('2027-03-02T05:00:00'));
  expect(evening.startsAt).toEqual(india('2027-03-01T05:00:00'));
  expect(businessDayOn('2027-03-01')).toEqual(evening);
});

test('BR1.6: a sign-in ends at the first 5 am that is at least 12 hours after it started', () => {
  // 4 January 2027 is a Monday.
  expect(signInEnd(india('2027-01-04T09:00:00'))).toEqual(india('2027-01-05T05:00:00'));
  expect(signInEnd(india('2027-01-04T17:00:00'))).toEqual(india('2027-01-05T05:00:00'));
  expect(signInEnd(india('2027-01-04T17:00:01'))).toEqual(india('2027-01-06T05:00:00'));
  expect(signInEnd(india('2027-01-04T18:00:00'))).toEqual(india('2027-01-06T05:00:00'));
});

test('times are sent with the offset of India, and shown as people say them', () => {
  const at = india('2026-12-24T19:42:07');
  expect(indiaTime(at)).toBe('2026-12-24T19:42:07.000+05:30');
  expect(showTime(at, india('2026-12-24T23:59:00'))).toBe('7:42 pm');
  expect(showTime(at, india('2026-12-25T00:01:00'))).toBe('24 December, 7:42 pm');
  expect(showTime(india('2026-12-25T00:05:00'), at)).toBe('25 December, 12:05 am');
  expect(showTime(india('2026-12-24T12:00:00'), at)).toBe('12:00 pm');
});

test('money is whole rupees, with a comma from one thousand', () => {
  expect(showMoney(340)).toBe('₹340');
  expect(showMoney(1250)).toBe('₹1,250');
  expect(showMoney(125000)).toBe('₹1,25,000');
  expect(
    totalOf([
      { unitPrice: 220, quantity: 1 },
      { unitPrice: 40, quantity: 3 },
    ]),
  ).toBe(340);
});

test('BR2.5: details are tidied first, and then every wrong field is named at once', () => {
  const tidy = tidyDetails({
    name: '  Asha Sample ',
    mobileNumber: ' +91 98000 00001 ',
    address: ' 12 Example Lane ',
    pinCode: ' 560001 ',
  });
  expect(tidy).toEqual({
    name: 'Asha Sample',
    mobileNumber: '9800000001',
    address: '12 Example Lane',
    pinCode: '560001',
    landmark: '',
  });
  expect(checkDetails(tidy)).toEqual([]);
  expect(tidyDetails({ ...tidy, mobileNumber: '09800000001' }).mobileNumber).toBe('9800000001');

  const wrong = checkDetails(
    tidyDetails({
      name: '   ',
      mobileNumber: '98000 0001',
      address: 'a'.repeat(301),
      pinCode: '56001a',
      landmark: 'b'.repeat(101),
    }),
  );
  expect(wrong.map((refusal) => refusal.field)).toEqual([
    'name',
    'mobileNumber',
    'address',
    'pinCode',
    'landmark',
  ]);
  expect(checkDetails({ ...tidy, name: 'न'.repeat(100), landmark: '' })).toEqual([]);
});

test('BR2.5: an order has at least one dish, and 1 to 20 of each after adding up', () => {
  const check = (lines: { dishId: string; quantity: number }[]): unknown[] =>
    checkLines(lines, joinLines(lines)).map(({ field, dishId }) => ({ field, dishId }));
  expect(check([])).toEqual([{ field: 'lines', dishId: undefined }]);
  expect(check([{ dishId: 'a', quantity: 20 }])).toEqual([]);
  expect(
    check([
      { dishId: 'a', quantity: 15 },
      { dishId: 'b', quantity: 1 },
      { dishId: 'a', quantity: 6 },
    ]),
  ).toEqual([{ field: 'lines', dishId: 'a' }]);
  // A negative number must not hide behind another line.
  expect(
    check([
      { dishId: 'a', quantity: 5 },
      { dishId: 'a', quantity: -3 },
    ]),
  ).toEqual([{ field: 'lines', dishId: 'a' }]);
  expect(check([{ dishId: 'a', quantity: 0 }])).toHaveLength(1);
});

test('requests with unknown fields, short keys or unknown actions do not fit their shape (NFR8.6)', () => {
  const order = {
    checkoutKey: 'k'.repeat(43),
    lines: [{ dishId: 'paneer-tikka', quantity: 1 }],
    totalSeen: 220,
    consent: false,
    customer: { name: 'a', mobileNumber: 'b', address: 'c', pinCode: 'd' },
  };
  expect(placeOrderShape.safeParse(order).success).toBe(true);
  expect(placeOrderShape.safeParse({ ...order, checkoutKey: 'short' }).success).toBe(false);
  expect(placeOrderShape.safeParse({ ...order, extra: 1 }).success).toBe(false);
  const withPrice = { ...order, lines: [{ dishId: 'a', quantity: 1, unitPrice: 1 }] };
  expect(placeOrderShape.safeParse(withPrice).success).toBe(false);

  const action = { action: 'pickUp', requestKey: 'k'.repeat(43), expectedStep: 'riderAssigned' };
  expect(orderActionShape.safeParse(action).success).toBe(true);
  expect(orderActionShape.safeParse({ ...action, action: 'cancel' }).success).toBe(false);
});

test('BR4.1: customers never see "Kitchen told"', () => {
  expect(ORDER_STEPS.map((step) => CUSTOMER_SEES[customerStep(step)])).toEqual([
    'Order placed',
    'Order placed',
    'Rider assigned',
    'On its way',
    'Delivered',
    'Not delivered',
    'Cancelled',
  ]);
});
