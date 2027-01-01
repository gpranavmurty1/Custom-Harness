import type { PricedLine } from '../../../shared/answers.ts';
import type { NotDeliveredReason, OrderStep } from '../../../shared/words.ts';
import { sql, type Change, type Reading } from '../../platform/database.ts';

/** The order itself, without anything about the customer. */
export interface OrderState {
  orderNumber: number;
  step: OrderStep;
  total: number;
  placedAt: Date;
  seenAt: Date | null;
  finishedAt: Date | null;
  toldKitchen: boolean;
  enteredInTill: boolean;
  isTest: boolean;
  notDeliveredReason: NotDeliveredReason | null;
}

export interface OrderRow {
  order_number: number;
  step: OrderStep;
  total: number;
  placed_at: Date;
  seen_at: Date | null;
  finished_at: Date | null;
  told_kitchen: boolean;
  entered_in_till: boolean;
  is_test: boolean;
  not_delivered_reason: NotDeliveredReason | null;
}

export const ORDER_COLUMNS = sql`order_number, step, total, placed_at, seen_at, finished_at,
  told_kitchen, entered_in_till, is_test, not_delivered_reason`;

export const toOrder = (row: OrderRow): OrderState => ({
  orderNumber: row.order_number,
  step: row.step,
  total: row.total,
  placedAt: row.placed_at,
  seenAt: row.seen_at,
  finishedAt: row.finished_at,
  toldKitchen: row.told_kitchen,
  enteredInTill: row.entered_in_till,
  isTest: row.is_test,
  notDeliveredReason: row.not_delivered_reason,
});

export async function readOrders(
  reading: Reading,
  orderNumbers: readonly number[],
): Promise<Map<number, OrderState>> {
  if (orderNumbers.length === 0) return new Map();
  const rows = await reading.rows<OrderRow>(sql`
    SELECT ${ORDER_COLUMNS} FROM orders WHERE order_number = ANY(${orderNumbers}::int[])`);
  return new Map(rows.map((row) => [row.order_number, toOrder(row)]));
}

/** Another request about the same order waits here until this change is saved or dropped. */
export async function lockOrder(
  change: Change,
  orderNumber: number,
): Promise<OrderState | undefined> {
  const row = await change.row<OrderRow>(sql`
    SELECT ${ORDER_COLUMNS} FROM orders WHERE order_number = ${orderNumber} FOR UPDATE`);
  return row === undefined ? undefined : toOrder(row);
}

export async function readLines(
  reading: Reading,
  orderNumbers: readonly number[],
): Promise<Map<number, PricedLine[]>> {
  const lines = new Map<number, PricedLine[]>(orderNumbers.map((number) => [number, []]));
  if (orderNumbers.length === 0) return lines;
  const rows = await reading.rows<{
    order_number: number;
    dish_name: string;
    unit_price: number;
    quantity: number;
  }>(sql`
    SELECT order_number, dish_name, unit_price, quantity FROM order_line
    WHERE order_number = ANY(${orderNumbers}::int[]) ORDER BY order_line_id`);
  for (const row of rows) {
    lines
      .get(row.order_number)
      ?.push({ dishName: row.dish_name, unitPrice: row.unit_price, quantity: row.quantity });
  }
  return lines;
}
