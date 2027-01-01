/** Refusal codes and the words that can be shown to people as they are (contract C1). */
export const REFUSAL_MESSAGES = {
  CLOSED: 'The restaurant is closed.',
  PAUSED: 'We are not taking orders right now.',
  DISH_UNAVAILABLE: 'This dish cannot be ordered right now.',
  PRICE_CHANGED: 'The total has changed. Check it and order again.',
  BELOW_MINIMUM: 'The total is below the smallest order.',
  PIN_NOT_SERVED: 'We do not deliver to this PIN code yet.',
  CONSENT_MISSING: 'Tick the box to place your order.',
  DETAILS_INVALID: 'A detail is missing or wrong.',
  PLEASE_CALL: 'We could not take this order. Please call the restaurant.',
  NOT_FOUND:
    'We cannot show this order. It may have finished on an earlier day, or the link may be wrong.',
  TOO_MANY_TRIES: 'Too many tries. Try again in 15 minutes.',
  ALREADY_CHANGED: 'Someone else changed this order first.',
  NOT_ALLOWED: 'You cannot do this.',
  RIDER_UNAVAILABLE: 'This rider can no longer sign in. Choose another.',
  STILL_NEEDED: 'This person is still needed.',
  DETAILS_REMOVED: "The customer's details are gone, so the result can no longer be changed.",
  SIGNED_OUT: 'Your sign-in has ended. Sign in again.',
  RELOAD_NEEDED: 'This page is out of date.',
} as const;

export type RefusalCode = keyof typeof REFUSAL_MESSAGES;
export const REFUSAL_CODES = Object.keys(REFUSAL_MESSAGES) as RefusalCode[];

export interface Refusal {
  code: RefusalCode;
  message: string;
  field?: string | undefined;
  dishId?: string | undefined;
}

export function refusal(
  code: RefusalCode,
  message: string = REFUSAL_MESSAGES[code],
  more: Pick<Refusal, 'field' | 'dishId'> = {},
): Refusal {
  return { code, message, ...more };
}

/**
 * The refusals of "Place order" that are given after the checkout key was looked up (contract C5).
 * Only these tell the phone that no order was saved (BR2.9).
 */
export const PLACE_ORDER_REFUSALS: readonly RefusalCode[] = [
  'CLOSED',
  'PAUSED',
  'DISH_UNAVAILABLE',
  'PRICE_CHANGED',
  'BELOW_MINIMUM',
  'PIN_NOT_SERVED',
  'CONSENT_MISSING',
  'DETAILS_INVALID',
  'PLEASE_CALL',
];

/** What riders are told about an order that they may not open. The same for an unknown number (BR1.9). */
export const CANNOT_OPEN_ORDER = 'You cannot open this order.';
