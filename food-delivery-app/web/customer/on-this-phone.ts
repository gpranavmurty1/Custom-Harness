import * as z from 'zod/mini';
import { businessDayOf } from '../../shared/india-time.ts';
import { placeOrderShape, type PlaceOrderRequest } from '../../shared/requests.ts';

/**
 * What a customer's phone remembers (entities.md): an order without a clear answer yet, and the keys of
 * the orders placed on this phone. Neither is sent anywhere, except to place or show the order.
 */
const pendingShape = z.object({ whatWasSent: placeOrderShape, sentAt: z.iso.datetime() });

/** The checkout key is inside `whatWasSent`, exactly as it is sent again. */
export interface PendingCheckout {
  whatWasSent: PlaceOrderRequest;
  sentAt: string;
}

const rememberedShape = z.array(z.object({ orderNumber: z.string(), viewingKey: z.string() }));
type RememberedOrder = z.infer<typeof rememberedShape>[number];

const PENDING = 'pendingCheckout';
const REMEMBERED = 'rememberedOrders';
/** More than anyone needs. It only keeps the list from growing for years. */
const MOST_REMEMBERED = 50;

export interface PhoneMemory {
  pending(): PendingCheckout | null;
  keepPending(pending: PendingCheckout): void;
  /** Only the order with this key, so that another open page keeps its own. */
  forgetPending(checkoutKey: string): void;
  viewingKeyOf(orderNumber: string): string | undefined;
  remember(order: RememberedOrder): void;
}

/** A waiting order ends with the business day in which it was sent (BR2.9). */
export const isOver = (pending: PendingCheckout, businessDayEndsAt: string): boolean =>
  businessDayOf(new Date(pending.sentAt)).endsAt < new Date(businessDayEndsAt);

export function createPhoneMemory(storage: () => Storage = () => window.localStorage): PhoneMemory {
  /**
   * Some browsers allow no memory on the phone, or it is full. The page then remembers for as long as it
   * is open, so that ordering and following an order still work.
   */
  const whileOpen = new Map<string, string>();
  const read = (name: string): unknown => {
    let text = whileOpen.get(name);
    try {
      text ??= storage().getItem(name) ?? undefined;
      return text === undefined ? undefined : JSON.parse(text);
    } catch {
      return undefined;
    }
  };
  const write = (name: string, value: unknown): void => {
    const text = JSON.stringify(value);
    try {
      storage().setItem(name, text);
      whileOpen.delete(name);
    } catch {
      whileOpen.set(name, text);
    }
  };
  const remove = (name: string): void => {
    whileOpen.delete(name);
    try {
      storage().removeItem(name);
    } catch {
      // Nothing could be kept there, so there is nothing to remove.
    }
  };
  const remembered = (): RememberedOrder[] => {
    const found = rememberedShape.safeParse(read(REMEMBERED));
    return found.success ? found.data : [];
  };
  const pending = (): PendingCheckout | null => {
    const found = pendingShape.safeParse(read(PENDING));
    return found.success ? found.data : null;
  };

  return {
    pending,
    keepPending(next) {
      write(PENDING, next);
    },
    forgetPending(checkoutKey) {
      if (pending()?.whatWasSent.checkoutKey === checkoutKey) remove(PENDING);
    },
    viewingKeyOf: (orderNumber) =>
      remembered().find((order) => order.orderNumber === orderNumber)?.viewingKey,
    remember(order) {
      const others = remembered().filter((one) => one.orderNumber !== order.orderNumber);
      write(REMEMBERED, [order, ...others].slice(0, MOST_REMEMBERED));
    },
  };
}
