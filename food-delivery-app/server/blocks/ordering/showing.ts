import type {
  CustomerAnswer,
  CustomerOrderAnswer,
  PricedLine,
  StaffOrderAnswer,
  StaffOrderListAnswer,
} from '../../../shared/answers.ts';
import { businessDayOf, businessDayOn, indiaTime } from '../../../shared/india-time.ts';
import { MOST_ORDERS_IN_A_LIST } from '../../../shared/protocol.ts';
import { refusal } from '../../../shared/refusals.ts';
import {
  customerStep,
  FINISHED_STEPS,
  isActive,
  ORDER_STEPS,
  type OrderStep,
  type PageAction,
} from '../../../shared/words.ts';
import type { Clock } from '../../platform/clock.ts';
import { sql, type Reading } from '../../platform/database.ts';
import { sameText, type Locker } from '../../platform/locker.ts';
import { Refused } from '../../platform/problems.ts';
import type { Person, Staff } from '../staff/index.ts';
import { readAddress, readDetails } from './customer-details.ts';
import { lastRiderIn, readEvents, stepTimes } from './history.ts';
import {
  ORDER_COLUMNS,
  readLines,
  readOrders,
  toOrder,
  type OrderRow,
  type OrderState,
} from './orders.ts';

/** What each reader may see of an order. Details that they may not see are never sent (BR1.10). */
export interface OrderFilter {
  steps?: readonly OrderStep[];
  /** The business day on which an order finished. */
  businessDay?: string | undefined;
  orderNumber?: number | undefined;
  notSeenOnly?: boolean;
}

export interface OrderWithDetails {
  order: OrderState;
  lines: PricedLine[];
  customer: CustomerAnswer | undefined;
}

export interface Showing {
  readForCustomer(
    reading: Reading,
    orderNumber: number,
    viewingKey: string | undefined,
  ): Promise<CustomerOrderAnswer>;
  readOrder(reading: Reading, by: Person, orderNumber: number): Promise<StaffOrderAnswer>;
  /** Without a filter: every active order, then those that finished today (BR4.11). */
  listOrders(reading: Reading, by: Person, filter?: OrderFilter): Promise<StaffOrderListAnswer>;
  /** For Delivery, which has checked that these orders are the rider's now. */
  readForRider(
    reading: Reading,
    orderNumbers: readonly number[],
    withDetailsOf: readonly number[],
  ): Promise<Map<number, OrderWithDetails>>;
  countsToday(reading: Reading): Promise<{ placed: number; finished: number; open: number }>;
}

/** What an administrator can do next in U1. Later units add to this. */
const NEXT_ACTION: Partial<Record<OrderStep, 'tellKitchen' | 'assignRider'>> = {
  placed: 'tellKitchen',
  kitchenTold: 'assignRider',
};

export function createShowing(parts: { locker: Locker; clock: Clock; staff: Staff }): Showing {
  const { locker, clock, staff } = parts;

  return {
    async readForCustomer(reading, orderNumber, viewingKey) {
      const row = await reading.row<OrderRow & { viewing_key_locked: string }>(sql`
        SELECT ${ORDER_COLUMNS}, viewing_key_locked FROM orders WHERE order_number = ${orderNumber}`);
      const now = clock.now();
      const opens =
        row !== undefined &&
        viewingKey !== undefined &&
        sameText(
          locker.open({ orderNumber, field: 'viewingKey' }, row.viewing_key_locked),
          viewingKey,
        ) &&
        (row.finished_at === null || businessDayOf(row.finished_at).endsAt > now);
      // A wrong number, a wrong key and an ended key all give the same answer (BR2.7).
      if (!opens) throw new Refused(refusal('NOT_FOUND'));
      const events = (await readEvents(reading, [orderNumber])).get(orderNumber) ?? [];
      const lines = (await readLines(reading, [orderNumber])).get(orderNumber) ?? [];
      const address = await readAddress(reading, locker, orderNumber);
      return {
        orderNumber: String(orderNumber),
        step: customerStep(row.step),
        finishedSteps: stepTimes(events, row.step).map(({ step, at }) => ({
          step,
          at: indiaTime(at),
        })),
        lines,
        total: row.total,
        ...(address === undefined ? {} : { address }),
        // U5 says "please call" when an order was not seen for 5 minutes.
        askToCall: false,
        asOf: indiaTime(now),
      };
    },

    async readOrder(reading, by, orderNumber) {
      staff.mayDo(by, 'seeAnyOrder');
      const order = (await readOrders(reading, [orderNumber])).get(orderNumber);
      if (order === undefined) throw new Refused(refusal('NOT_FOUND', 'There is no such order.'));
      const events = (await readEvents(reading, [orderNumber])).get(orderNumber) ?? [];
      const lines = (await readLines(reading, [orderNumber])).get(orderNumber) ?? [];
      const customer = (await readDetails(reading, locker, [orderNumber])).get(orderNumber);
      const riderId = lastRiderIn(events);
      const names = await staff.namesOf(reading, riderId === undefined ? [] : [riderId]);
      const username = riderId === undefined ? undefined : names.get(riderId);
      const next: PageAction | undefined = NEXT_ACTION[order.step];
      return {
        asOf: indiaTime(clock.now()),
        orderNumber: String(orderNumber),
        step: order.step,
        placedAt: indiaTime(order.placedAt),
        ...(order.finishedAt === null ? {} : { finishedAt: indiaTime(order.finishedAt) }),
        lines,
        total: order.total,
        ...(customer === undefined ? {} : { customer }),
        ...(riderId === undefined || username === undefined
          ? {}
          : { rider: { staffId: riderId, username } }),
        allowedActions: next === undefined ? [] : [next],
      };
    },

    async listOrders(reading, by, filter = {}) {
      staff.mayDo(by, 'seeOrders');
      const now = clock.now();
      const { steps = ORDER_STEPS, businessDay, orderNumber, notSeenOnly = false } = filter;
      const day = businessDay === undefined ? businessDayOf(now) : businessDayOn(businessDay);
      const finishedThatDay = sql`(finished_at >= ${day.startsAt} AND finished_at < ${day.endsAt})`;
      const which =
        orderNumber !== undefined
          ? sql`order_number = ${orderNumber}`
          : businessDay !== undefined
            ? finishedThatDay
            : sql`(finished_at IS NULL OR ${finishedThatDay})`;
      // One more than is shown, to know whether there are more.
      const rows = await reading.rows<OrderRow & { item_count: number }>(sql`
        SELECT ${ORDER_COLUMNS}, (
          SELECT sum(quantity)::int FROM order_line WHERE order_line.order_number = orders.order_number
        ) AS item_count
        FROM orders
        WHERE ${which} AND step = ANY(${steps}::text[]) AND (seen_at IS NULL OR NOT ${notSeenOnly}::boolean)
        ORDER BY finished_at IS NOT NULL,
                 CASE WHEN finished_at IS NULL THEN placed_at END, finished_at DESC, order_number
        LIMIT ${MOST_ORDERS_IN_A_LIST + 1}`);
      const shown = rows.slice(0, MOST_ORDERS_IN_A_LIST);
      const events = await readEvents(
        reading,
        shown.map((row) => row.order_number),
      );
      const riderOf = (row: OrderRow): string | undefined =>
        lastRiderIn(events.get(row.order_number) ?? []);
      const riderIds = new Set(shown.flatMap((row) => riderOf(row) ?? []));
      const names = await staff.namesOf(reading, [...riderIds]);
      return {
        asOf: indiaTime(now),
        orders: shown.map((row) => {
          const order = toOrder(row);
          const riderName = names.get(riderOf(row) ?? '');
          return {
            orderNumber: String(order.orderNumber),
            step: order.step,
            placedAt: indiaTime(order.placedAt),
            ...(order.finishedAt === null ? {} : { finishedAt: indiaTime(order.finishedAt) }),
            total: order.total,
            itemCount: row.item_count,
            ...(riderName === undefined ? {} : { riderName }),
            nextAction: NEXT_ACTION[order.step] ?? 'none',
          };
        }),
        moreNotShown: rows.length > shown.length,
      };
    },

    async readForRider(reading, orderNumbers, withDetailsOf) {
      const orders = await readOrders(reading, orderNumbers);
      const stillActive = withDetailsOf.filter((number) => {
        const order = orders.get(number);
        return order !== undefined && isActive(order.step);
      });
      const lines = await readLines(reading, stillActive);
      const details = await readDetails(reading, locker, stillActive);
      return new Map(
        Array.from(orders, ([number, order]) => [
          number,
          { order, lines: lines.get(number) ?? [], customer: details.get(number) },
        ]),
      );
    },

    async countsToday(reading) {
      const { startsAt } = businessDayOf(clock.now());
      const row = await reading.row<{ placed: number; finished: number; open: number }>(sql`
        SELECT count(*) FILTER (WHERE placed_at >= ${startsAt})::int AS placed,
               count(*) FILTER (WHERE finished_at >= ${startsAt})::int AS finished,
               count(*) FILTER (WHERE NOT step = ANY(${FINISHED_STEPS}::text[]))::int AS open
        FROM orders`);
      return row ?? { placed: 0, finished: 0, open: 0 };
    },
  };
}
