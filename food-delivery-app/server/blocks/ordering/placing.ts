import { totalOf } from '../../../shared/money.ts';
import {
  checkDetails,
  checkLines,
  joinLines,
  tidyDetails,
  type CustomerDetails,
  type WantedLine,
} from '../../../shared/order-details.ts';
import { refusal, type Refusal } from '../../../shared/refusals.ts';
import type { Clock } from '../../platform/clock.ts';
import { isAlreadyTaken, sql, StartAgain, type Change } from '../../platform/database.ts';
import { copyOf, newKey, type Locker } from '../../platform/locker.ts';
import { Fault, Refused } from '../../platform/problems.ts';
import type { Menu } from '../menu/index.ts';
import { saveDetails } from './customer-details.ts';
import { addEvent } from './history.ts';

/** Placing one order: completely or not at all, and never twice (BR2.1 to BR2.6, contract C5). */
export interface OrderToPlace {
  checkoutKey: string;
  lines: readonly WantedLine[];
  /** What the customer saw. U4 adds the check that compares it. */
  totalSeen: number;
  customer: Omit<CustomerDetails, 'landmark'> & { landmark?: string | undefined };
  /** Set by the app when an order arrives with the box ticked. U1 has no box, and leaves it empty. */
  consentGivenAt?: Date;
}

export interface PlacedOrder {
  orderNumber: string;
  viewingKey: string;
  /** False when the same checkout key had made this order before. */
  isNew: boolean;
}

export interface PricedCartLine {
  dishId: string;
  dishName: string;
  unitPrice: number;
  quantity: number;
}

/** What a check that another unit adds can look at. */
export interface OrderBeingChecked {
  reading: Change;
  lines: readonly PricedCartLine[];
  total: number;
  totalSeen: number;
  customer: CustomerDetails;
  consentGivenAt: Date | null;
  at: Date;
}

export type OrderCheck = (order: OrderBeingChecked) => Promise<Refusal[]> | Refusal[];

export interface Placing {
  addOrderCheck(check: { name: string; check: OrderCheck }): void;
  placeOrder(change: Change, order: OrderToPlace): Promise<PlacedOrder>;
  /** The same steps for the practice order. A check that says "no" is working, so it goes on. */
  placeForPractice(change: Change, order: OrderToPlace): Promise<PlacedOrder>;
}

export function createPlacing(parts: { locker: Locker; clock: Clock; menu: Menu }): Placing {
  const { locker, clock, menu } = parts;
  const addedChecks: { name: string; check: OrderCheck }[] = [];

  async function findByCheckoutKey(
    change: Change,
    checkoutKey: string,
  ): Promise<PlacedOrder | undefined> {
    const row = await change.row<{ order_number: number; viewing_key_locked: string }>(sql`
      SELECT order_number, viewing_key_locked FROM orders WHERE checkout_key_copy = ${copyOf(checkoutKey)}`);
    if (row === undefined) return undefined;
    const place = { orderNumber: row.order_number, field: 'viewingKey' } as const;
    return {
      orderNumber: String(row.order_number),
      viewingKey: locker.open(place, row.viewing_key_locked),
      isNew: false,
    };
  }

  /** Names and prices come from the menu, never from the phone (BR2.4). */
  async function price(
    change: Change,
    wanted: readonly WantedLine[],
  ): Promise<{ lines: PricedCartLine[]; refusals: Refusal[] }> {
    const dishes = await menu.currentDishes(
      change,
      wanted.map((line) => line.dishId),
    );
    const lines = wanted.map(({ dishId, quantity }, index) => ({
      dishId,
      quantity,
      dishName: dishes[index]?.name ?? '',
      unitPrice: dishes[index]?.price ?? 0,
    }));
    const refusals = dishes
      .filter((dish) => !dish.canOrder)
      .map(({ dishId, name }) =>
        refusal(
          'DISH_UNAVAILABLE',
          name === '' ? undefined : `${name} cannot be ordered right now.`,
          { dishId },
        ),
      );
    return { lines, refusals };
  }

  async function place(
    change: Change,
    order: OrderToPlace,
    refuse: (refusals: Refusal[]) => void,
  ): Promise<PlacedOrder> {
    // 1. One at a time for this key, before anything is checked.
    await change.waitForKey(`checkout|${copyOf(order.checkoutKey).toString('hex')}`);
    // 2. Has it made an order already? Then give that one, whatever else was sent.
    const earlier = await findByCheckoutKey(change, order.checkoutKey);
    if (earlier !== undefined) return earlier;

    // 3. Every check runs, and all refusals come back together.
    const at = clock.now();
    const customer = tidyDetails(order.customer);
    const wanted = joinLines(order.lines);
    const { lines, refusals } = await price(change, wanted);
    refusals.push(...checkLines(order.lines, wanted), ...checkDetails(customer));
    const total = totalOf(lines);
    const consentGivenAt = order.consentGivenAt ?? null;
    for (const { check } of addedChecks) {
      const { totalSeen } = order;
      const checked = { reading: change, lines, total, totalSeen, customer, consentGivenAt, at };
      refusals.push(...(await check(checked)));
    }
    if (refusals.length > 0) refuse(refusals);

    // 4. The next number. Whoever takes it keeps the counter until the order is saved or dropped.
    const counter = await change.row<{ number: number }>(sql`
      UPDATE order_number_counter SET last_number = last_number + 1 RETURNING last_number AS number`);
    if (counter === undefined) throw new Fault('ORDER_NUMBER_COUNTER_MISSING');
    const orderNumber = counter.number;

    // 5. The order, its dishes, the customer's details and the first line of history.
    const viewingKey = newKey();
    const locked = locker.lock({ orderNumber, field: 'viewingKey' }, viewingKey);
    try {
      await change.run(sql`
        INSERT INTO orders (order_number, checkout_key_copy, viewing_key_locked, total, placed_at)
        VALUES (${orderNumber}, ${copyOf(order.checkoutKey)}, ${locked}, ${total}, ${at})`);
    } catch (error) {
      // The last safety net: another request saved this order after all. Begin again and find it.
      if (isAlreadyTaken(error, 'orders_checkout_key_copy_key')) throw new StartAgain();
      throw error;
    }
    await change.run(sql`
      INSERT INTO order_line (order_number, dish_id, dish_name, unit_price, quantity)
      SELECT ${orderNumber}, * FROM unnest(
        ${lines.map((line) => line.dishId)}::text[], ${lines.map((line) => line.dishName)}::text[],
        ${lines.map((line) => line.unitPrice)}::int[], ${lines.map((line) => line.quantity)}::int[])`);
    await saveDetails(change, locker, orderNumber, customer, consentGivenAt);
    await addEvent(change, {
      orderNumber,
      whatHappened: 'placed',
      happenedAt: at,
      doneBy: 'customer',
    });
    return { orderNumber: String(orderNumber), viewingKey, isNew: true };
  }

  return {
    addOrderCheck(check) {
      addedChecks.push(check);
    },
    placeOrder: (change, order) =>
      place(change, order, (refusals) => {
        throw new Refused(refusals);
      }),
    placeForPractice: (change, order) => place(change, order, () => undefined),
  };
}
