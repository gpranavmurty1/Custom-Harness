import * as z from 'zod/mini';
import { REFUSAL_CODES } from './refusals.ts';
import { CUSTOMER_STEPS, ORDER_STEPS, PAGE_ACTIONS, RIDER_ORDER_STATES, ROLES } from './words.ts';

/**
 * Everything the program answers ("What the Shared Answers Contain" in functional-spec.md).
 * Later units add fields and never rename any. A page ignores fields that it does not know.
 */
const time = z.iso.datetime({ offset: true });
const money = z.int();

export const restaurantShape = z.object({
  name: z.string(),
  phoneNumber: z.string(),
  businessDayEndsAt: time,
});
export type RestaurantAnswer = z.infer<typeof restaurantShape>;

const dishShape = z.object({
  dishId: z.string(),
  name: z.string(),
  description: z.optional(z.string()),
  price: money,
  canOrder: z.boolean(),
});
export type DishAnswer = z.infer<typeof dishShape>;

export const menuShape = z.object({
  groups: z.array(
    z.object({ dishGroupId: z.string(), name: z.string(), dishes: z.array(dishShape) }),
  ),
});
export type MenuAnswer = z.infer<typeof menuShape>;

export const placedOrderShape = z.object({ orderNumber: z.string(), viewingKey: z.string() });
export type PlacedOrderAnswer = z.infer<typeof placedOrderShape>;

const pricedLine = z.object({ dishName: z.string(), unitPrice: money, quantity: z.int() });
export type PricedLine = z.infer<typeof pricedLine>;

export const customerOrderShape = z.object({
  orderNumber: z.string(),
  step: z.enum(CUSTOMER_STEPS),
  finishedSteps: z.array(z.object({ step: z.enum(CUSTOMER_STEPS), at: time })),
  lines: z.array(pricedLine),
  total: money,
  address: z.optional(z.string()),
  askToCall: z.boolean(),
  asOf: time,
});
export type CustomerOrderAnswer = z.infer<typeof customerOrderShape>;

export const staffMeShape = z.object({
  username: z.string(),
  role: z.enum(ROLES),
  endsAt: time,
});
export type StaffMeAnswer = z.infer<typeof staffMeShape>;

const riderShape = z.object({ staffId: z.string(), username: z.string() });
export type RiderAnswer = z.infer<typeof riderShape>;
export const ridersShape = z.object({ list: z.array(riderShape) });
export type RidersAnswer = z.infer<typeof ridersShape>;

const staffOrderRowShape = z.object({
  orderNumber: z.string(),
  step: z.enum(ORDER_STEPS),
  placedAt: time,
  finishedAt: z.optional(time),
  total: money,
  itemCount: z.int(),
  riderName: z.optional(z.string()),
  nextAction: z.enum(['tellKitchen', 'assignRider', 'none']),
});
export type StaffOrderRow = z.infer<typeof staffOrderRowShape>;

export const staffOrderListShape = z.object({
  asOf: time,
  orders: z.array(staffOrderRowShape),
  /** There are more orders than were sent. The page says so. */
  moreNotShown: z.boolean(),
});
export type StaffOrderListAnswer = z.infer<typeof staffOrderListShape>;

const customerShape = z.object({
  name: z.string(),
  mobileNumber: z.string(),
  address: z.string(),
  pinCode: z.string(),
  landmark: z.optional(z.string()),
});
export type CustomerAnswer = z.infer<typeof customerShape>;

export const staffOrderShape = z.object({
  asOf: time,
  orderNumber: z.string(),
  step: z.enum(ORDER_STEPS),
  placedAt: time,
  finishedAt: z.optional(time),
  lines: z.array(pricedLine),
  total: money,
  customer: z.optional(customerShape),
  rider: z.optional(riderShape),
  allowedActions: z.array(z.enum(PAGE_ACTIONS)),
});
export type StaffOrderAnswer = z.infer<typeof staffOrderShape>;

export const riderOrderShape = z.object({
  orderNumber: z.string(),
  state: z.enum(RIDER_ORDER_STATES),
  step: z.optional(z.enum(ORDER_STEPS)),
  placedAt: z.optional(time),
  lines: z.optional(z.array(z.object({ dishName: z.string(), quantity: z.int() }))),
  total: z.optional(money),
  customer: z.optional(customerShape),
  endedAt: z.optional(time),
  cash: z.optional(money),
  allowedActions: z.array(z.enum(PAGE_ACTIONS)),
});
export type RiderOrderAnswer = z.infer<typeof riderOrderShape>;

/** One order for a rider is refreshed like the others, so it also says when it was read. */
export const riderOrderPageShape = z.extend(riderOrderShape, { asOf: time });
export type RiderOrderPageAnswer = z.infer<typeof riderOrderPageShape>;

export const riderDeliveriesShape = z.object({
  asOf: time,
  active: z.array(riderOrderShape),
  finishedToday: z.array(riderOrderShape),
});
export type RiderDeliveriesAnswer = z.infer<typeof riderDeliveriesShape>;

export const actionDoneShape = z.object({ order: z.union([staffOrderShape, riderOrderShape]) });
export type ActionDoneAnswer = z.infer<typeof actionDoneShape>;

/** "Nothing new": the page already shows this answer. The time is for "Last updated at" (R-16). */
export const nothingNewShape = z.object({ nothingNew: z.literal(true), asOf: time });
export type NothingNewAnswer = z.infer<typeof nothingNewShape>;

export const refusedShape = z.object({
  refusals: z
    .array(
      z.object({
        code: z.enum(REFUSAL_CODES as [string, ...string[]]),
        message: z.string(),
        field: z.optional(z.string()),
        dishId: z.optional(z.string()),
      }),
    )
    .check(z.minLength(1)),
  currentOrder: z.optional(z.union([staffOrderShape, riderOrderShape])),
  tryAgainAt: z.optional(time),
});

/** Something went wrong on our side. The reference leads to the record (NFR6.9). */
export const faultShape = z.object({
  fault: z.object({ reference: z.string(), message: z.string() }),
});
export type FaultAnswer = z.infer<typeof faultShape>;

/** "Too many requests, wait": given before anything was looked up (NFR8.7). */
export const waitShape = z.object({ wait: z.object({ seconds: z.int(), message: z.string() }) });
export type WaitAnswer = z.infer<typeof waitShape>;

/** The request had a shape that no page sends. Nothing was looked up. */
export const notUnderstoodShape = z.object({ notUnderstood: z.object({ message: z.string() }) });
export type NotUnderstoodAnswer = z.infer<typeof notUnderstoodShape>;

export const workingShape = z.object({ answer: z.enum(['yes', 'no']), version: z.string() });
export type WorkingAnswer = z.infer<typeof workingShape>;
