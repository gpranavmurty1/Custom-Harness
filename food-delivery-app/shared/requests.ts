import * as z from 'zod/mini';
import { KEY_PATTERN } from './protocol.ts';
import { ORDER_STEPS, PAGE_ACTIONS } from './words.ts';

/**
 * The exact shape of everything that pages may send. Fields that are not listed here are refused.
 * These shapes only keep out what no page sends. The rules for people, such as the longest name, are in
 * `order-details.ts`, because they are answered in words, after the checkout key was looked up (BR2.9).
 */
const typed = z.string().check(
  z.maxLength(2_000),
  // No keyboard types this character, and the database cannot hold it. Without this check a stranger
  // could cause faults on purpose, and ring the developers' phones.
  z.refine((text) => !text.includes('\u0000')),
);
const key = z.string().check(z.regex(KEY_PATTERN));
const smallNumber = z.int().check(z.gte(-1_000_000), z.lte(100_000_000));

export const orderNumberShape = z.string().check(z.regex(/^[0-9]{1,9}$/));
export const staffIdShape = z.string().check(z.regex(/^[0-9]{1,9}$/));

export const placeOrderShape = z.strictObject({
  checkoutKey: key,
  lines: z.array(z.strictObject({ dishId: typed, quantity: smallNumber })).check(z.maxLength(200)),
  totalSeen: smallNumber,
  consent: z.boolean(),
  customer: z.strictObject({
    name: typed,
    mobileNumber: typed,
    address: typed,
    pinCode: typed,
    landmark: z.optional(typed),
  }),
});
export type PlaceOrderRequest = z.infer<typeof placeOrderShape>;

export const signInShape = z.strictObject({
  username: typed,
  password: typed,
});
export type SignInRequest = z.infer<typeof signInShape>;

export const orderActionShape = z.strictObject({
  action: z.enum(PAGE_ACTIONS),
  requestKey: key,
  expectedStep: z.enum(ORDER_STEPS),
  riderId: z.optional(staffIdShape),
  cashConfirmed: z.optional(smallNumber),
});
export type OrderActionRequest = z.infer<typeof orderActionShape>;

export const orderSearchShape = z.strictObject({
  orderNumber: z.optional(orderNumberShape),
  businessDay: z.optional(z.iso.date()),
});
export type OrderSearch = z.infer<typeof orderSearchShape>;

/** Signing out sends nothing but the request itself. */
export const nothingShape = z.strictObject({});
