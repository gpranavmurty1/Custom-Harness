import type { EventKind, OrderStep, Result } from '../../../shared/words.ts';
import { sql, type Change, type Reading } from '../../platform/database.ts';

/** One line of an order's history. Never changed, never deleted, and never with a customer's details. */
export interface OrderEvent {
  orderNumber: number;
  whatHappened: EventKind;
  happenedAt: Date;
  /** A staffId, or "customer", or "app". */
  doneBy: string;
  fromRiderId?: string | undefined;
  toRiderId?: string | undefined;
  oldResult?: Result | undefined;
  newResult?: Result | undefined;
  newValue?: boolean | undefined;
}

const numberOrNull = (id: string | undefined): number | null =>
  id === undefined ? null : Number(id);

/** Part of the same saved change as what it describes (BR3.8). The order is locked, or new. */
export async function addEvent(change: Change, event: OrderEvent): Promise<void> {
  await change.run(sql`
    INSERT INTO order_event (order_number, what_happened, happened_at, position, done_by,
                             from_rider_id, to_rider_id, old_result, new_result, new_value)
    SELECT ${event.orderNumber}, ${event.whatHappened}, ${event.happenedAt},
           coalesce(max(position), 0) + 1, ${event.doneBy},
           ${numberOrNull(event.fromRiderId)}::int, ${numberOrNull(event.toRiderId)}::int,
           ${event.oldResult ?? null}, ${event.newResult ?? null}, ${event.newValue ?? null}::boolean
    FROM order_event WHERE order_number = ${event.orderNumber}`);
}

interface EventRow {
  order_number: number;
  what_happened: EventKind;
  happened_at: Date;
  done_by: string;
  from_rider_id: number | null;
  to_rider_id: number | null;
  old_result: Result | null;
  new_result: Result | null;
  new_value: boolean | null;
}

const idOrNothing = (id: number | null): string | undefined =>
  id === null ? undefined : String(id);

/** The history of several orders with one question, each in its own order. */
export async function readEvents(
  reading: Reading,
  orderNumbers: readonly number[],
): Promise<Map<number, OrderEvent[]>> {
  const events = new Map<number, OrderEvent[]>(orderNumbers.map((number) => [number, []]));
  if (orderNumbers.length === 0) return events;
  const rows = await reading.rows<EventRow>(sql`
    SELECT order_number, what_happened, happened_at, done_by, from_rider_id, to_rider_id,
           old_result, new_result, new_value
    FROM order_event WHERE order_number = ANY(${orderNumbers}::int[])
    ORDER BY order_number, position`);
  for (const row of rows) {
    events.get(row.order_number)?.push({
      orderNumber: row.order_number,
      whatHappened: row.what_happened,
      happenedAt: row.happened_at,
      doneBy: row.done_by,
      fromRiderId: idOrNothing(row.from_rider_id),
      toRiderId: idOrNothing(row.to_rider_id),
      oldResult: row.old_result ?? undefined,
      newResult: row.new_result ?? undefined,
      newValue: row.new_value ?? undefined,
    });
  }
  return events;
}

/** The rider who has the order, or had it last. */
export const lastRiderIn = (events: readonly OrderEvent[]): string | undefined =>
  events.findLast((event) => event.toRiderId !== undefined)?.toRiderId;

/** When each step that customers see last happened. A step that was undone has no time (BR4.1). */
export function stepTimes(
  events: readonly OrderEvent[],
  step: OrderStep,
): {
  step: 'placed' | 'riderAssigned' | 'onItsWay' | 'delivered' | 'notDelivered' | 'cancelled';
  at: Date;
}[] {
  const last = (matches: (event: OrderEvent) => boolean): Date | undefined =>
    events.findLast(matches)?.happenedAt;
  const isKind = (kind: EventKind) => (event: OrderEvent) => event.whatHappened === kind;
  const times = [
    { step: 'placed' as const, at: last(isKind('placed')) },
    { step: 'riderAssigned' as const, at: last(isKind('riderAssigned')) },
    { step: 'onItsWay' as const, at: last(isKind('pickedUp')) },
  ];
  const found = times.flatMap((one) =>
    one.at === undefined ? [] : [{ step: one.step, at: one.at }],
  );
  if (step !== 'delivered' && step !== 'notDelivered' && step !== 'cancelled') return found;
  const at = last((event) => event.whatHappened === step || event.newResult === step);
  return at === undefined ? found : [...found, { step, at }];
}
