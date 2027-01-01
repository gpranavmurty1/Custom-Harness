import type { RiderDeliveriesAnswer, RiderOrderAnswer } from '../../../shared/answers.ts';
import { businessDayOf, indiaTime } from '../../../shared/india-time.ts';
import { CANNOT_OPEN_ORDER, refusal } from '../../../shared/refusals.ts';
import type { OrderStep, PageAction, RiderOrderState } from '../../../shared/words.ts';
import type { Clock } from '../../platform/clock.ts';
import { sql, type Change, type Reading } from '../../platform/database.ts';
import { Refused } from '../../platform/problems.ts';
import {
  alreadyChanged,
  invalid,
  type MoveRequest,
  type OrderingForDelivery,
  type OrderWithDetails,
} from '../ordering/index.ts';
import type { Person, Staff } from '../staff/index.ts';

/**
 * The public file of the block Delivery: which rider has, or had, which order, and the cash.
 *
 * It leads every change in which a rider or cash is involved. Ordering, Delivery and Staff then save
 * together, or not at all (BR3.9, ADR-004).
 */
export interface DeliveryRequest extends MoveRequest {
  action: 'assignRider' | 'pickUp' | 'deliver';
}

export interface Delivery {
  act(change: Change, request: DeliveryRequest): Promise<void>;
  deliveriesOf(reading: Reading, rider: Person): Promise<RiderDeliveriesAnswer>;
  /** What this rider may see of an order. The same refusal for "never theirs" and "unknown" (BR1.9). */
  orderFor(reading: Reading, rider: Person, orderNumber: number): Promise<RiderOrderAnswer>;
}

interface Assignment {
  assignment_id: number;
  order_number: number;
  ended_at: Date | null;
  ended_because: 'delivered' | 'notDelivered' | 'cancelled' | 'givenToAnother' | null;
  cash_collected: number | null;
}

const cannotOpen = (): Refused => new Refused(refusal('NOT_ALLOWED', CANNOT_OPEN_ORDER));

/** What a rider hears about an order that is no longer theirs (BR4.10). Nobody else is named. */
const WHAT_HAPPENED: Record<
  NonNullable<Assignment['ended_because']>,
  (number: number) => string
> = {
  delivered: (number) => `Order ${number} was already marked as delivered.`,
  notDelivered: (number) => `Order ${number} was already marked as not delivered.`,
  cancelled: (number) =>
    `Order ${number} was cancelled. If you have taken cash, call the restaurant`,
  givenToAnother: (number) => `Order ${number} was given to someone else`,
};

const WHILE_THEIRS: Partial<Record<OrderStep, { state: RiderOrderState; next: PageAction }>> = {
  riderAssigned: { state: 'toPickUp', next: 'pickUp' },
  onItsWay: { state: 'onTheWay', next: 'deliver' },
};

export function createDelivery(parts: {
  ordering: OrderingForDelivery;
  staff: Staff;
  clock: Clock;
}): Delivery {
  const { ordering, staff, clock } = parts;

  const COLUMNS = sql`assignment_id, order_number, ended_at, ended_because, cash_collected`;

  /** This rider's latest assignment for the order decides (BR1.9). */
  const latestOf = (
    reading: Reading,
    rider: Person,
    orderNumber: number,
  ): Promise<Assignment | undefined> =>
    reading.row<Assignment>(sql`
      SELECT ${COLUMNS} FROM delivery_assignment
      WHERE order_number = ${orderNumber} AND rider_id = ${Number(rider.staffId)}
      ORDER BY assigned_at DESC, assignment_id DESC LIMIT 1`);

  /** Until 5 am, a rider learns what became of an order that was theirs. */
  const endedToday = (assignment: Assignment): boolean =>
    assignment.ended_at !== null && businessDayOf(assignment.ended_at).endsAt > clock.now();

  function show(
    assignment: Assignment,
    { order, lines, customer }: OrderWithDetails,
  ): RiderOrderAnswer | undefined {
    const { ended_at: endedAt, ended_because: because, cash_collected: cash } = assignment;
    const orderNumber = String(assignment.order_number);
    if (endedAt !== null && because !== null) {
      return {
        orderNumber,
        state: because,
        endedAt: indiaTime(endedAt),
        ...(because === 'delivered' || because === 'notDelivered' ? { cash: cash ?? 0 } : {}),
        allowedActions: [],
      };
    }
    const now = WHILE_THEIRS[order.step];
    if (now === undefined) return undefined;
    return {
      orderNumber,
      state: now.state,
      step: order.step,
      placedAt: indiaTime(order.placedAt),
      lines: lines.map(({ dishName, quantity }) => ({ dishName, quantity })),
      total: order.total,
      ...(customer === undefined ? {} : { customer }),
      allowedActions: [now.next],
    };
  }

  /**
   * Is the order this rider's now? If it was theirs, an earlier request that was in fact saved is
   * found first, so that nobody hears "too late" about their own delivery (W8).
   */
  async function checkIsTheirs(
    change: Change,
    request: DeliveryRequest,
  ): Promise<'theirs' | 'repeated'> {
    const assignment = await latestOf(change, request.by, request.orderNumber);
    if (assignment === undefined) throw cannotOpen();
    if (assignment.ended_because === null) return 'theirs';
    if (await ordering.findReceipt(change, request)) return 'repeated';
    if (!endedToday(assignment)) throw cannotOpen();
    throw alreadyChanged(WHAT_HAPPENED[assignment.ended_because](request.orderNumber));
  }

  return {
    async act(change, request) {
      const { action, by, orderNumber, requestKey, details = {} } = request;
      staff.mayDo(by, action);
      const order = await ordering.begin(change, orderNumber, requestKey);
      if (order === undefined) {
        throw by.role === 'rider'
          ? cannotOpen()
          : new Refused(refusal('NOT_FOUND', 'There is no such order.'));
      }
      if (by.role === 'rider' && (await checkIsTheirs(change, request)) === 'repeated') return;
      if (by.role === 'administrator' && action === 'deliver') {
        // U7 builds an administrator's part: whose cash it is, and which rider to release.
        throw new Refused(
          refusal('NOT_ALLOWED', 'Only the rider can mark this order as delivered.'),
        );
      }
      const { repeated } = await ordering.move(change, order, request);
      if (repeated) return;

      const now = clock.now();
      if (action === 'assignRider') {
        const riderId = details.riderId ?? '';
        await staff.holdRider(change, { riderId, orderNumber });
        await change.run(sql`
          INSERT INTO delivery_assignment (order_number, rider_id, assigned_at)
          VALUES (${orderNumber}, ${Number(riderId)}, ${now})`);
      } else if (action === 'pickUp') {
        await change.run(sql`
          UPDATE delivery_assignment SET picked_up_at = ${now}
          WHERE order_number = ${orderNumber} AND ended_at IS NULL`);
      } else {
        // Delivery compares the amount, because Delivery records the cash (BR3.7).
        if (details.cashConfirmed !== order.total) {
          throw invalid(
            'The amount is not the one to collect. Look at the order again.',
            'cashConfirmed',
          );
        }
        await change.run(sql`
          UPDATE delivery_assignment
          SET ended_at = ${now}, ended_because = 'delivered', cash_collected = ${order.total}
          WHERE order_number = ${orderNumber} AND ended_at IS NULL`);
        await staff.releaseRider(change, orderNumber);
      }
    },

    async deliveriesOf(reading, rider) {
      staff.mayDo(rider, 'seeOwnDeliveries');
      const now = clock.now();
      const today = businessDayOf(now);
      const assignments = await reading.rows<Assignment>(sql`
        SELECT ${COLUMNS} FROM (
          SELECT DISTINCT ON (order_number) * FROM delivery_assignment
          WHERE rider_id = ${Number(rider.staffId)}
            AND order_number IN (
              SELECT order_number FROM delivery_assignment
              WHERE rider_id = ${Number(rider.staffId)}
                AND (ended_at IS NULL OR ended_at >= ${today.startsAt}))
          ORDER BY order_number, assigned_at DESC, assignment_id DESC
        ) AS latest
        WHERE ended_at IS NULL
           OR (ended_at >= ${today.startsAt} AND ended_because IN ('delivered', 'notDelivered'))`);
      const numbers = assignments.map((assignment) => assignment.order_number);
      const theirs = assignments
        .filter((one) => one.ended_at === null)
        .map((one) => one.order_number);
      const orders = await ordering.readForRider(reading, numbers, theirs);
      const sorted = assignments
        .flatMap((assignment) => {
          const found = orders.get(assignment.order_number);
          const shown = found === undefined ? undefined : show(assignment, found);
          return found === undefined || shown === undefined
            ? []
            : [
                {
                  shown,
                  placedAt: found.order.placedAt.getTime(),
                  number: assignment.order_number,
                },
              ];
        })
        .sort((a, b) => a.placedAt - b.placedAt || a.number - b.number)
        .map(({ shown }) => shown);
      return {
        asOf: indiaTime(now),
        active: sorted.filter((order) => order.endedAt === undefined),
        finishedToday: sorted.filter((order) => order.endedAt !== undefined),
      };
    },

    async orderFor(reading, rider, orderNumber) {
      staff.mayDo(rider, 'seeOwnDeliveries');
      const assignment = await latestOf(reading, rider, orderNumber);
      if (assignment === undefined) throw cannotOpen();
      const isTheirs = assignment.ended_at === null;
      if (!isTheirs && !endedToday(assignment)) throw cannotOpen();
      const orders = await ordering.readForRider(
        reading,
        [orderNumber],
        isTheirs ? [orderNumber] : [],
      );
      const found = orders.get(orderNumber);
      const shown = found === undefined ? undefined : show(assignment, found);
      if (shown === undefined) throw cannotOpen();
      return shown;
    },
  };
}
