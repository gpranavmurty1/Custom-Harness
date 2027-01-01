import { businessDayOf } from '../../../shared/india-time.ts';
import { LONGEST } from '../../../shared/order-details.ts';
import { refusal } from '../../../shared/refusals.ts';
import {
  ACTIVE_STEPS,
  isActive,
  isNotDeliveredReason,
  isResult,
  STAFF_SEES,
  type EventKind,
  type Move,
  type NotDeliveredReason,
  type OrderStep,
  type Result,
} from '../../../shared/words.ts';
import type { Clock } from '../../platform/clock.ts';
import { sql, type Change } from '../../platform/database.ts';
import type { Locker } from '../../platform/locker.ts';
import { Refused } from '../../platform/problems.ts';
import type { Person, Staff } from '../staff/index.ts';
import { detailsExist, saveCancellationReason } from './customer-details.ts';
import { addEvent, lastRiderIn, readEvents, type OrderEvent } from './history.ts';
import { lockOrder, type OrderState } from './orders.ts';

/** Moving and marking orders. Only this file changes an order's step (contract C2, ADR-002). */
export interface MoveDetails {
  riderId?: string | undefined;
  /** changeRider: the rider who is being replaced. */
  fromRiderId?: string | undefined;
  notDeliveredReason?: string | undefined;
  cancellationReason?: string | undefined;
  /** The amount that the rider confirmed. Delivery compares it. It is part of the same request. */
  cashConfirmed?: number | undefined;
}

export interface MoveRequest {
  orderNumber: number;
  action: Move;
  expectedStep: OrderStep;
  by: Person;
  requestKey: string;
  details?: MoveDetails;
}

export interface CorrectionRequest {
  orderNumber: number;
  expectedStep: Result;
  newResult: Result;
  notDeliveredReason?: string | undefined;
  by: Person;
  requestKey: string;
}

export interface MoveDone {
  order: OrderState;
  /** This request had already been carried out. Nothing was changed now (BR3.3). */
  repeated: boolean;
}

export type Mark = 'seen' | 'enteredInTill' | 'isTest';

/** "Allowed Moves" in functional-spec.md. Who may ask is decided by Staff and Delivery. */
const MOVE_TABLE: Record<
  Move,
  { from: readonly OrderStep[]; to: OrderStep | 'same'; event: EventKind }
> = {
  tellKitchen: { from: ['placed'], to: 'kitchenTold', event: 'kitchenTold' },
  assignRider: { from: ['kitchenTold'], to: 'riderAssigned', event: 'riderAssigned' },
  changeRider: { from: ['riderAssigned', 'onItsWay'], to: 'same', event: 'riderChanged' },
  pickUp: { from: ['riderAssigned'], to: 'onItsWay', event: 'pickedUp' },
  deliver: { from: ['onItsWay'], to: 'delivered', event: 'delivered' },
  failDelivery: { from: ['onItsWay'], to: 'notDelivered', event: 'notDelivered' },
  undoResult: { from: ['delivered', 'notDelivered'], to: 'onItsWay', event: 'resultUndone' },
  cancel: { from: ACTIVE_STEPS, to: 'cancelled', event: 'cancelled' },
};

/** The administrator is told why, as far as it helps. */
const WHY_NOT: Partial<Record<Move, string>> = {
  assignRider: 'Tell the kitchen first.',
  deliver: 'This order is not on its way.',
};

export const invalid = (message: string, field: string): Refused =>
  new Refused(refusal('DETAILS_INVALID', message, { field }));

export const alreadyChanged = (message: string): Refused =>
  new Refused(refusal('ALREADY_CHANGED', message));

const notAllowed = (message?: string): Refused => new Refused(refusal('NOT_ALLOWED', message));

export interface Moving {
  /** Waits for its turn and locks the order. Gives nothing for an unknown number. */
  begin(change: Change, orderNumber: number, requestKey: string): Promise<OrderState | undefined>;
  move(change: Change, order: OrderState, request: MoveRequest): Promise<MoveDone>;
  correctEarlierResult(change: Change, request: CorrectionRequest): Promise<MoveDone>;
  setMark(
    change: Change,
    request: { orderNumber: number; mark: Mark; value: boolean; by: Person },
  ): Promise<OrderState>;
  /** Was exactly this request carried out before? (BR3.3) */
  findReceipt(change: Change, request: MoveRequest): Promise<boolean>;
}

export function createMoving(parts: { locker: Locker; clock: Clock; staff: Staff }): Moving {
  const { locker, clock, staff } = parts;

  /** What was asked for, always written in the same way, so that two requests can be compared. */
  const contentOf = (orderNumber: number, action: string, details: object): string =>
    JSON.stringify([
      orderNumber,
      action,
      Object.entries(details).sort(([a], [b]) => a.localeCompare(b)),
    ]);

  const contentOfMove = (request: MoveRequest): string =>
    contentOf(request.orderNumber, request.action, {
      expectedStep: request.expectedStep,
      ...request.details,
    });

  async function receiptFor(
    change: Change,
    { requestKey, by }: { requestKey: string; by: Person },
    content: string,
  ): Promise<boolean> {
    const receipt = await change.row<{ staff_id: number; content_fingerprint: string }>(sql`
      SELECT staff_id, content_fingerprint FROM change_receipt WHERE request_key = ${requestKey}`);
    if (receipt === undefined) return false;
    // Scrambled, because a request may hold a typed reason that could be guessed.
    const isSame =
      String(receipt.staff_id) === by.staffId &&
      locker.scrambleWithEveryKey('staffRequest', content).includes(receipt.content_fingerprint);
    if (!isSame) throw invalid('This request was already used for something else.', 'requestKey');
    return true;
  }

  interface NewState {
    step: OrderStep;
    finishedAt: Date | null;
    reason: NotDeliveredReason | null;
    event: Omit<OrderEvent, 'orderNumber' | 'happenedAt' | 'doneBy'>;
  }

  /** The step, the history line and the receipt, always together. */
  async function save(
    change: Change,
    order: OrderState,
    next: NewState,
    request: { action: string; by: Person; requestKey: string; content: string },
  ): Promise<MoveDone> {
    const now = clock.now();
    const { orderNumber } = order;
    const tellsKitchen = next.event.whatHappened === 'kitchenTold';
    const moved: OrderState = {
      ...order,
      step: next.step,
      finishedAt: next.finishedAt,
      notDeliveredReason: next.reason,
      toldKitchen: order.toldKitchen || tellsKitchen,
      seenAt: order.seenAt ?? (tellsKitchen ? now : null),
    };
    await change.run(sql`
      UPDATE orders SET step = ${moved.step}, finished_at = ${moved.finishedAt},
        not_delivered_reason = ${moved.notDeliveredReason}, told_kitchen = ${moved.toldKitchen},
        seen_at = ${moved.seenAt}
      WHERE order_number = ${orderNumber}`);
    await addEvent(change, {
      ...next.event,
      orderNumber,
      happenedAt: now,
      doneBy: request.by.staffId,
    });
    await change.run(sql`
      INSERT INTO change_receipt (request_key, staff_id, order_number, action, content_fingerprint,
                                  step_after, saved_at)
      VALUES (${request.requestKey}, ${Number(request.by.staffId)}, ${orderNumber}, ${request.action},
              ${locker.scramble('staffRequest', request.content)}, ${moved.step}, ${now})`);
    return { order: moved, repeated: false };
  }

  function checkExpectedStep(order: OrderState, expected: OrderStep): void {
    if (order.step === expected) return;
    throw alreadyChanged(
      `Someone else changed this order first. It is now: ${STAFF_SEES[order.step]}.`,
    );
  }

  const isToday = (at: Date | null): boolean =>
    at !== null && businessDayOf(at).businessDay === businessDayOf(clock.now()).businessDay;

  function checkReason(reason: string | undefined): NotDeliveredReason {
    if (isNotDeliveredReason(reason)) return reason;
    throw invalid('Choose why the order was not delivered.', 'notDeliveredReason');
  }

  /** The rules of each action, and the history line that it writes (BR3.4 to BR3.14). */
  async function applyRules(
    change: Change,
    order: OrderState,
    { action, details = {} }: MoveRequest,
  ): Promise<NewState> {
    const { to, event } = MOVE_TABLE[action];
    const step = to === 'same' ? order.step : to;
    const next: NewState = {
      step,
      finishedAt: isActive(step) ? null : clock.now(),
      reason: null,
      event: { whatHappened: event },
    };
    const lastRider = async (): Promise<string | undefined> =>
      lastRiderIn((await readEvents(change, [order.orderNumber])).get(order.orderNumber) ?? []);

    switch (action) {
      case 'assignRider':
        if (details.riderId === undefined) throw invalid('Choose a rider.', 'riderId');
        next.event.toRiderId = details.riderId;
        break;
      case 'changeRider': {
        const { fromRiderId, riderId } = details;
        if (riderId === undefined || fromRiderId === undefined) {
          throw invalid('Choose a rider.', 'riderId');
        }
        if (riderId === fromRiderId) throw invalid('Choose another rider.', 'riderId');
        if ((await lastRider()) !== fromRiderId) {
          throw alreadyChanged('Someone else changed the rider first.');
        }
        Object.assign(next.event, { fromRiderId, toRiderId: riderId });
        break;
      }
      case 'failDelivery':
        next.reason = checkReason(details.notDeliveredReason);
        break;
      case 'undoResult': {
        if (!isToday(order.finishedAt)) {
          throw notAllowed('This order finished on an earlier day. Change its result instead.');
        }
        if (isResult(order.step)) next.event.oldResult = order.step;
        const fromRiderId = await lastRider();
        const { riderId } = details;
        if (riderId !== undefined && riderId !== fromRiderId) {
          Object.assign(next.event, { fromRiderId, toRiderId: riderId });
        }
        break;
      }
      case 'cancel': {
        const reason = (details.cancellationReason ?? '').trim();
        const length = Array.from(reason).length;
        if (length < 1 || length > LONGEST.cancellationReason) {
          throw invalid(
            `Give a reason of 1 to ${LONGEST.cancellationReason} letters.`,
            'cancellationReason',
          );
        }
        await saveCancellationReason(change, locker, order.orderNumber, reason);
        break;
      }
      case 'tellKitchen':
      case 'pickUp':
      case 'deliver':
        break;
    }
    return next;
  }

  const moving: Moving = {
    async begin(change, orderNumber, requestKey) {
      await change.waitForKey(`request|${requestKey}`);
      return lockOrder(change, orderNumber);
    },

    findReceipt: (change, request) => receiptFor(change, request, contentOfMove(request)),

    async move(change, order, request) {
      const { action, by, requestKey, expectedStep } = request;
      staff.mayDo(by, action);
      const content = contentOfMove(request);
      if (await receiptFor(change, request, content)) return { order, repeated: true };
      checkExpectedStep(order, expectedStep);
      if (!MOVE_TABLE[action].from.includes(order.step)) throw notAllowed(WHY_NOT[action]);
      const next = await applyRules(change, order, request);
      return save(change, order, next, { action, by, requestKey, content });
    },

    async correctEarlierResult(change, request) {
      const action = 'correctEarlierResult';
      const { orderNumber, expectedStep, newResult, notDeliveredReason, by, requestKey } = request;
      staff.mayDo(by, action);
      const order = await moving.begin(change, orderNumber, requestKey);
      if (order === undefined) throw new Refused(refusal('NOT_FOUND'));
      const content = contentOf(orderNumber, action, {
        expectedStep,
        newResult,
        notDeliveredReason,
      });
      if (await receiptFor(change, request, content)) return { order, repeated: true };
      checkExpectedStep(order, expectedStep);
      if (!isResult(order.step) || newResult === order.step) throw notAllowed();
      if (isToday(order.finishedAt)) {
        throw notAllowed('This order finished today. Undo its result instead.');
      }
      if (!(await detailsExist(change, orderNumber))) {
        throw new Refused(refusal('DETAILS_REMOVED'));
      }
      const next: NewState = {
        step: newResult,
        // The original business day and the 90 days do not change (BR3.10).
        finishedAt: order.finishedAt,
        reason: newResult === 'notDelivered' ? checkReason(notDeliveredReason) : null,
        event: { whatHappened: 'resultCorrected', oldResult: order.step, newResult },
      };
      return save(change, order, next, { action, by, requestKey, content });
    },

    async setMark(change, { orderNumber, mark, value, by }) {
      staff.mayDo(by, 'setMark');
      const order = await lockOrder(change, orderNumber);
      if (order === undefined) throw new Refused(refusal('NOT_FOUND'));
      const now = clock.now();
      const line = { orderNumber, happenedAt: now, doneBy: by.staffId };
      if (mark === 'seen') {
        if (!value) throw notAllowed('An order that was seen stays seen.');
        if (order.seenAt !== null) return order;
        await change.run(
          sql`UPDATE orders SET seen_at = ${now} WHERE order_number = ${orderNumber}`,
        );
        await addEvent(change, { ...line, whatHappened: 'seen' });
        return { ...order, seenAt: now };
      }
      if (order[mark] === value) return order;
      const column = mark === 'isTest' ? sql`is_test` : sql`entered_in_till`;
      await change.run(
        sql`UPDATE orders SET ${column} = ${value} WHERE order_number = ${orderNumber}`,
      );
      const whatHappened = mark === 'isTest' ? 'testMarkChanged' : 'tillMarkChanged';
      await addEvent(change, { ...line, whatHappened, newValue: value });
      return { ...order, [mark]: value };
    },
  };
  return moving;
}
