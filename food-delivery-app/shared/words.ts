/** One list of words for every unit, so that no unit invents its own (contract C1). */

export const ACTIVE_STEPS = ['placed', 'kitchenTold', 'riderAssigned', 'onItsWay'] as const;
export const FINISHED_STEPS = ['delivered', 'notDelivered', 'cancelled'] as const;
export const ORDER_STEPS = [...ACTIVE_STEPS, ...FINISHED_STEPS] as const;
export type ActiveStep = (typeof ACTIVE_STEPS)[number];
export type FinishedStep = (typeof FINISHED_STEPS)[number];
export type OrderStep = (typeof ORDER_STEPS)[number];

export const isActive = (step: OrderStep): step is ActiveStep =>
  (ACTIVE_STEPS as readonly string[]).includes(step);

/** What customers see. "Kitchen told" is never shown to them (BR4.1). */
export const CUSTOMER_STEPS = [
  'placed',
  'riderAssigned',
  'onItsWay',
  'delivered',
  'notDelivered',
  'cancelled',
] as const;
export type CustomerStep = (typeof CUSTOMER_STEPS)[number];

export const customerStep = (step: OrderStep): CustomerStep =>
  step === 'kitchenTold' ? 'placed' : step;

export const CUSTOMER_SEES: Record<CustomerStep, string> = {
  placed: 'Order placed',
  riderAssigned: 'Rider assigned',
  onItsWay: 'On its way',
  delivered: 'Delivered',
  notDelivered: 'Not delivered',
  cancelled: 'Cancelled',
};

export const STAFF_SEES: Record<OrderStep, string> = {
  placed: 'Placed',
  kitchenTold: 'Kitchen told',
  riderAssigned: 'Rider assigned',
  onItsWay: 'On its way',
  delivered: 'Delivered',
  notDelivered: 'Not delivered',
  cancelled: 'Cancelled',
};

export const NOT_DELIVERED_REASONS = [
  'customerAbsent',
  'refusedToPay',
  'problemOnOurSide',
] as const;
export type NotDeliveredReason = (typeof NOT_DELIVERED_REASONS)[number];

export const isNotDeliveredReason = (value: unknown): value is NotDeliveredReason =>
  (NOT_DELIVERED_REASONS as readonly unknown[]).includes(value);

export const RESULTS = ['delivered', 'notDelivered'] as const;
export type Result = (typeof RESULTS)[number];

export const isResult = (value: unknown): value is Result =>
  (RESULTS as readonly unknown[]).includes(value);

export const EVENT_KINDS = [
  'placed',
  'seen',
  'kitchenTold',
  'riderAssigned',
  'riderChanged',
  'pickedUp',
  'delivered',
  'notDelivered',
  'cancelled',
  'resultUndone',
  'resultCorrected',
  'tillMarkChanged',
  'testMarkChanged',
  'detailsRemoved',
] as const;
export type EventKind = (typeof EVENT_KINDS)[number];

export const ROLES = ['administrator', 'rider'] as const;
export type Role = (typeof ROLES)[number];

/** Every way to move an order. `correctEarlierResult` is asked for separately (contract C2). */
export const MOVES = [
  'tellKitchen',
  'assignRider',
  'changeRider',
  'pickUp',
  'deliver',
  'failDelivery',
  'undoResult',
  'cancel',
] as const;
export type Move = (typeof MOVES)[number];

/** The moves that a page can ask for in U1. Later units add theirs. */
export const PAGE_ACTIONS = ['tellKitchen', 'assignRider', 'pickUp', 'deliver'] as const;
export type PageAction = (typeof PAGE_ACTIONS)[number];

export const RIDER_ORDER_STATES = [
  'toPickUp',
  'onTheWay',
  'delivered',
  'notDelivered',
  'cancelled',
  'givenToAnother',
] as const;
export type RiderOrderState = (typeof RIDER_ORDER_STATES)[number];

export const MOST_OF_ONE_DISH = 20;
