import { refusal } from '../../../shared/refusals.ts';
import type { Clock } from '../../platform/clock.ts';
import { sql, type Change } from '../../platform/database.ts';
import { newKey, type Locker } from '../../platform/locker.ts';
import { Fault, Refused } from '../../platform/problems.ts';
import type { Menu } from '../menu/index.ts';
import type { Staff } from '../staff/index.ts';
import { readDetails } from './customer-details.ts';
import { createMoving, type MoveDone, type MoveRequest, type Moving } from './moving.ts';
import { createPlacing, type Placing } from './placing.ts';
import { createShowing, type Showing } from './showing.ts';
import { createUpkeep, type Upkeep } from './upkeep.ts';

/**
 * The public file of the block Ordering: orders, their steps, history and customers' details.
 * Only this block changes an order (ADR-002).
 */
export interface Ordering
  extends
    Pick<Placing, 'addOrderCheck' | 'placeOrder'>,
    Pick<Moving, 'correctEarlierResult' | 'setMark'>,
    Omit<Showing, 'readForRider'>,
    Upkeep {
  /**
   * Moves an order when neither a rider nor cash is involved, which is "Kitchen told" only. Ordering
   * accepts every other move from Delivery alone (BR1.8).
   */
  moveOrder(change: Change, request: MoveRequest): Promise<MoveDone>;
  /** Goes through a whole order, and reads it back. The caller undoes it. For the practice order. */
  practise(change: Change): Promise<void>;
}

/** What only Delivery is given. */
export interface OrderingForDelivery
  extends Pick<Moving, 'begin' | 'move' | 'findReceipt'>, Pick<Showing, 'readForRider'> {}

export function createOrdering(parts: { locker: Locker; clock: Clock; menu: Menu; staff: Staff }): {
  ordering: Ordering;
  forDelivery: OrderingForDelivery;
} {
  const { locker, menu, staff } = parts;
  const placing = createPlacing(parts);
  const moving = createMoving(parts);
  const showing = createShowing(parts);

  const ordering: Ordering = {
    ...createUpkeep(parts),
    addOrderCheck: (check) => {
      placing.addOrderCheck(check);
    },
    placeOrder: (change, order) => placing.placeOrder(change, order),
    correctEarlierResult: (change, request) => moving.correctEarlierResult(change, request),
    setMark: (change, request) => moving.setMark(change, request),
    readForCustomer: (reading, number, key) => showing.readForCustomer(reading, number, key),
    readOrder: (reading, by, number) => showing.readOrder(reading, by, number),
    listOrders: (reading, by, filter) => showing.listOrders(reading, by, filter),
    countsToday: (reading) => showing.countsToday(reading),

    async moveOrder(change, request) {
      staff.mayDo(request.by, request.action);
      if (request.action !== 'tellKitchen') throw new Refused(refusal('NOT_ALLOWED'));
      const order = await moving.begin(change, request.orderNumber, request.requestKey);
      if (order === undefined) throw new Refused(refusal('NOT_FOUND', 'There is no such order.'));
      return moving.move(change, order, request);
    },

    async practise(change) {
      const dish = (await menu.menu(change)).groups[0]?.dishes[0];
      if (dish === undefined) throw new Fault('MENU_IS_EMPTY');
      const customer = {
        name: 'Practice Order',
        mobileNumber: '0000000000',
        address: 'Made up',
        pinCode: '000000',
        landmark: 'Made up',
      };
      const { orderNumber, viewingKey } = await placing.placeForPractice(change, {
        checkoutKey: newKey(),
        lines: [{ dishId: dish.dishId, quantity: 1 }],
        totalSeen: dish.price,
        customer,
      });
      // Rules that the database looks at only when it saves.
      await change.run(sql`SET CONSTRAINTS ALL IMMEDIATE`);
      const number = Number(orderNumber);
      const shown = await showing.readForCustomer(change, number, viewingKey);
      const details = (await readDetails(change, locker, [number])).get(number);
      const isWhole =
        shown.total === dish.price &&
        shown.lines[0]?.dishName === dish.name &&
        Object.entries(customer).every(
          ([field, value]) => details?.[field as keyof typeof customer] === value,
        );
      if (!isWhole) throw new Fault('PRACTICE_ORDER_DIFFERS');
    },
  };
  return {
    ordering,
    forDelivery: {
      begin: (change, number, key) => moving.begin(change, number, key),
      move: (change, order, request) => moving.move(change, order, request),
      findReceipt: (change, request) => moving.findReceipt(change, request),
      readForRider: (reading, numbers, theirs) => showing.readForRider(reading, numbers, theirs),
    },
  };
}

export { alreadyChanged, invalid } from './moving.ts';
export type { Mark, MoveRequest } from './moving.ts';
export type { OrderBeingChecked, OrderCheck, OrderToPlace, PlacedOrder } from './placing.ts';
export type { OrderFilter, OrderWithDetails } from './showing.ts';
