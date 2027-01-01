import { readdirSync, readFileSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterAll, beforeEach, expect, test } from 'vitest';
import { Fault, placeOf } from '../../../server/platform/problems.ts';
import {
  createRecords,
  listedFieldsOf,
  referenceOf,
  type RecordLine,
} from '../../../server/platform/records.ts';
import { checkIsListed, REQUEST_LIST } from '../../../server/platform/request-list.ts';
import {
  createRequestLimits,
  internetAddressGroup,
  newDeviceMark,
  readDeviceMark,
} from '../../../server/platform/request-limits.ts';
import { newLocker } from '../support/keys.ts';
import { createTestClock, DAY } from '../support/test-clock.ts';

const folder = resolve(import.meta.dirname, '../../../.local', `records-test-${process.pid}`);
const clear = (): void => {
  rmSync(folder, { recursive: true, force: true });
};
beforeEach(clear);
afterAll(clear);

const allText = (): string =>
  readdirSync(folder)
    .map((name) => readFileSync(join(folder, name), 'utf8'))
    .join('');

test('NFR6.7: only the listed fields can be written, and only in their exact form', () => {
  const records = createRecords(folder, createTestClock());
  const careless = {
    kind: 'placeOrder',
    result: 'fault',
    code: 'DATABASE_23505',
    orderNumber: '1042',
    staffNumber: 3,
    milliseconds: 84,
    customerName: 'Asha Sample',
    message: 'Key (name)=(Asha Sample) already exists',
    place: 'Asha Sample, 12 Example Lane',
    request: '9800000001',
  } as RecordLine;
  records.write(careless);
  records.writeSignIn({ event: 'wrongTry', internetAddress: 'my-password-1' });
  const text = allText();
  expect(text).not.toMatch(/Asha|Example|9800000001|my-password/);
  expect(listedFieldsOf(careless)).toEqual({
    kind: 'placeOrder',
    result: 'fault',
    code: 'DATABASE_23505',
    orderNumber: '1042',
    staffNumber: 3,
    milliseconds: 84,
  });
});

test('NFR6.8: records stay for 30 days, and sign-in records for 180', () => {
  const clock = createTestClock('2027-01-04T19:00:00+05:30');
  const records = createRecords(folder, clock);
  const writeBoth = (): void => {
    records.write({ kind: 'menu', result: 'done' });
    records.writeSignIn({ event: 'signedIn', staffNumber: 1, internetAddress: '192.0.2.1' });
  };
  writeBoth();
  clock.forward(30 * DAY);
  records.tidy();
  expect(readdirSync(folder)).toHaveLength(2);
  clock.forward(DAY);
  records.tidy();
  expect(readdirSync(folder)).toEqual(['sign-ins-2027-01-04.jsonl']);
  clock.forward(149 * DAY);
  records.tidy();
  expect(readdirSync(folder)).toHaveLength(1);
  clock.forward(DAY);
  records.tidy();
  expect(readdirSync(folder)).toEqual([]);
});

test('a record that cannot be written stops nothing, and is counted', () => {
  const records = createRecords(folder, createTestClock());
  clear();
  records.write({ kind: 'menu', result: 'done' });
  expect(records.takeFailures()).toBe(1);
  expect(records.takeFailures()).toBe(0);
});

test('NFR6.9: a fault has a reference to read out, and a place in the program instead of its words', () => {
  expect(referenceOf('7f3a91c2000000000000000000000000')).toBe('7F3A 91C2');
  const cause = new Error('duplicate key: Asha Sample');
  cause.stack = `Error: duplicate key: Asha Sample\n    at save (file:///x/food-delivery-app/server/blocks/ordering/placing.ts:120:7)`;
  expect(placeOf(new Fault('DATABASE_23505', cause))).toBe('server/blocks/ordering/placing.ts:120');
  expect(placeOf('no error at all')).toBeUndefined();
});

test('NFR8.7: a device may ask 120 times a minute, and then waits until the first one is a minute old', () => {
  let time = 0;
  const limits = createRequestLimits(() => time);
  const visitor = { mark: 'a', internetAddress: '192.0.2.1' };
  for (let count = 0; count < 120; count += 1) {
    expect(limits.take(visitor, { isOrder: false })).toBeNull();
    time += 100;
  }
  expect(limits.take(visitor, { isOrder: false })).toBe(48);
  expect(limits.take({ ...visitor, mark: 'b' }, { isOrder: false })).toBeNull();
  time = 60_001;
  expect(limits.take(visitor, { isOrder: false })).toBeNull();
});

test('NFR8.7: 10 orders in 10 minutes for a device, and 40 for one internet address', () => {
  let time = 0;
  const limits = createRequestLimits(() => time);
  const order = (mark: string): number | null =>
    limits.take({ mark, internetAddress: '192.0.2.1' }, { isOrder: true });
  for (let count = 0; count < 10; count += 1) expect(order('a')).toBeNull();
  expect(order('a')).toBe(600);
  expect(limits.take({ mark: 'a', internetAddress: '192.0.2.1' }, { isOrder: false })).toBeNull();
  for (const mark of ['b', 'c', 'd']) {
    for (let count = 0; count < 10; count += 1) expect(order(mark)).toBeNull();
  }
  expect(order('e')).toBe(600);
  time = 600_001;
  expect(order('e')).toBeNull();
});

test('NFR8.7: throwing the mark away, or making one up, counts with everyone else without one', () => {
  const locker = newLocker();
  const mark = newDeviceMark(locker);
  expect(readDeviceMark(locker, mark)).toBe(mark.split('.')[0]);
  expect(readDeviceMark(newLocker(), mark)).toBeUndefined();
  expect(readDeviceMark(locker, `x${mark}`)).toBeUndefined();
  expect(readDeviceMark(locker, undefined)).toBeUndefined();

  const limits = createRequestLimits(() => 0);
  const without = { mark: undefined, internetAddress: '192.0.2.1' };
  for (let count = 0; count < 120; count += 1) limits.take(without, { isOrder: false });
  expect(limits.take(without, { isOrder: false })).toBe(60);
  expect(limits.take({ ...without, internetAddress: '192.0.2.2' }, { isOrder: false })).toBeNull();
});

test('one household with the newer addresses counts as one', () => {
  expect(internetAddressGroup('2001:db8:1:2:aaaa::1')).toBe(
    internetAddressGroup('2001:db8:1:2:ffff:1:2:3'),
  );
  expect(internetAddressGroup('2001:db8:1:3::1')).not.toBe(internetAddressGroup('2001:db8:1:2::1'));
  expect(internetAddressGroup('2001:db8::1')).toBe('2001:db8:0:0::/64');
  expect(internetAddressGroup('::ffff:192.0.2.1')).toBe('192.0.2.1');
});

test('NFR7.2: a request that nobody listed stops the start', () => {
  expect(() => {
    checkIsListed('GET', '/api/staff/secret');
  }).toThrow(/Nobody has said who may use/);
  expect(() => {
    checkIsListed('POST', '/api/menu');
  }).toThrow();
  for (const request of REQUEST_LIST) checkIsListed(request.method, request.path);
  expect(new Set(REQUEST_LIST.map((request) => request.kind)).size).toBe(REQUEST_LIST.length);
});
