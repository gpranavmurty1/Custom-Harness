import { expect } from 'vitest';
import type { RefusalCode } from '../../../shared/refusals.ts';
import type { OrderStep, Role } from '../../../shared/words.ts';
import {
  createDelivery,
  type Delivery,
  type DeliveryRequest,
} from '../../../server/blocks/delivery/index.ts';
import { createMenu, type Menu } from '../../../server/blocks/menu/index.ts';
import {
  createOrdering,
  type MoveRequest,
  type Ordering,
  type OrderingForDelivery,
  type OrderToPlace,
  type PlacedOrder,
} from '../../../server/blocks/ordering/index.ts';
import {
  createStaff,
  type LimitReached,
  type Person,
  type Staff,
} from '../../../server/blocks/staff/index.ts';
import { openDatabase, type Database } from '../../../server/platform/database.ts';
import { finishWithin } from '../../../server/platform/finishing-time.ts';
import { newKey, type Locker } from '../../../server/platform/locker.ts';
import { Refused } from '../../../server/platform/problems.ts';
import type { SignInRecord } from '../../../server/platform/records.ts';
import { newLocker } from './keys.ts';
import { createOwnDatabase, type OwnDatabase } from './own-database.ts';
import { createTestClock, type TestClock } from './test-clock.ts';

/** Saves time. The program refuses this outside tests. */
export const WEAK_PASSWORDS = { memoryKiB: 8, rounds: 1 };

/** Made up, and easy to recognise in records. */
export const ASHA = {
  name: 'Asha Sample',
  mobileNumber: '9800000001',
  address: '12 Example Lane, near the made-up park',
  pinCode: '560001',
  landmark: 'Blue gate',
};

export interface SignedInPerson {
  /** The very object that Staff gave out. Blocks accept no other. */
  person: Person;
  password: string;
  signIn: string;
  device: string;
}

export interface Blocks {
  own: OwnDatabase;
  database: Database;
  clock: TestClock;
  locker: Locker;
  menu: Menu;
  staff: Staff;
  ordering: Ordering;
  forDelivery: OrderingForDelivery;
  delivery: Delivery;
  signInRecords: SignInRecord[];
  limitsReached: LimitReached[];
  newPerson(role: Role, username?: string): Promise<SignedInPerson>;
  /** A sign-in with sensible values for whatever the test does not mention. */
  signIn(
    username: string,
    password: string,
    more?: { device?: string; internetAddress?: string },
  ): ReturnType<Staff['signIn']>;
  place(
    order?: Partial<OrderToPlace>,
  ): Promise<PlacedOrder & { number: number; checkoutKey: string }>;
  /** Asks Ordering directly, as Delivery does. U7 builds Delivery's part of the later moves. */
  move(
    request: Partial<MoveRequest> &
      Pick<MoveRequest, 'orderNumber' | 'action' | 'expectedStep' | 'by'>,
  ): Promise<unknown>;
  /** Through the public ways: Ordering for the kitchen, Delivery for everything with a rider. */
  act(
    request: Partial<DeliveryRequest> &
      Pick<DeliveryRequest, 'orderNumber' | 'action' | 'expectedStep' | 'by'>,
  ): Promise<void>;
  tellKitchen(orderNumber: number, by: Person): Promise<unknown>;
  /** An order that went through Delivery up to this step. */
  orderWithRider(
    step: 'kitchenTold' | 'riderAssigned' | 'onItsWay' | 'delivered',
    people: { administrator: Person; rider: Person },
  ): Promise<number>;
  step(orderNumber: number): Promise<OrderStep>;
  history(orderNumber: number): Promise<string[]>;
  close(): Promise<void>;
}

let count = 0;

export async function createBlocks(): Promise<Blocks> {
  const own = await createOwnDatabase();
  const database = openDatabase({ address: own.address });
  const clock = createTestClock();
  const locker = newLocker();
  const signInRecords: SignInRecord[] = [];
  const limitsReached: LimitReached[] = [];
  const staff = createStaff({
    database,
    locker,
    clock,
    writeSignIn: (record) => signInRecords.push(record),
    onLimitReached: (limit) => limitsReached.push(limit),
    passwordWork: WEAK_PASSWORDS,
  });
  const menu = createMenu();
  const { ordering, forDelivery } = createOrdering({ locker, clock, menu, staff });
  const delivery = createDelivery({ ordering: forDelivery, staff, clock });

  const blocks: Blocks = {
    own,
    database,
    clock,
    locker,
    menu,
    staff,
    ordering,
    forDelivery,
    delivery,
    signInRecords,
    limitsReached,

    async newPerson(role, username) {
      count += 1;
      const name = username ?? `${role}-${count}`;
      const password = newKey();
      await database.change((change) =>
        staff.createPerson(change, { username: name, role, password }),
      );
      const { signIn, device } = await blocks.signIn(name, password);
      const person = await database.change((change) => staff.whoIsAsking(change, signIn));
      return { person, password, signIn, device };
    },

    signIn: (username, password, { device, internetAddress = '192.0.2.1' } = {}) =>
      staff.signIn(
        { username, password, device, internetAddress, internetAddressGroup: internetAddress },
        finishWithin(),
      ),

    async place(order = {}) {
      const checkoutKey = order.checkoutKey ?? newKey();
      const placed = await database.change((change) =>
        ordering.placeOrder(change, {
          lines: [
            { dishId: 'paneer-tikka', quantity: 1 },
            { dishId: 'butter-naan', quantity: 3 },
          ],
          totalSeen: 340,
          customer: ASHA,
          ...order,
          checkoutKey,
        }),
      );
      return { ...placed, number: Number(placed.orderNumber), checkoutKey };
    },

    move: (request) =>
      database.change(async (change) => {
        const full = { requestKey: newKey(), ...request };
        const order = await forDelivery.begin(change, full.orderNumber, full.requestKey);
        if (order === undefined) throw new Error('No such order');
        return forDelivery.move(change, order, full);
      }),

    act: (request) =>
      database.change((change) => delivery.act(change, { requestKey: newKey(), ...request })),

    tellKitchen: (orderNumber, by) =>
      database.change((change) =>
        ordering.moveOrder(change, {
          orderNumber,
          action: 'tellKitchen',
          expectedStep: 'placed',
          by,
          requestKey: newKey(),
        }),
      ),

    async orderWithRider(step, { administrator, rider }) {
      const { number: orderNumber } = await blocks.place();
      await blocks.tellKitchen(orderNumber, administrator);
      if (step === 'kitchenTold') return orderNumber;
      await blocks.act({
        orderNumber,
        action: 'assignRider',
        expectedStep: 'kitchenTold',
        by: administrator,
        details: { riderId: rider.staffId },
      });
      if (step === 'riderAssigned') return orderNumber;
      await blocks.act({ orderNumber, action: 'pickUp', expectedStep: 'riderAssigned', by: rider });
      if (step === 'onItsWay') return orderNumber;
      await blocks.act({
        orderNumber,
        action: 'deliver',
        expectedStep: 'onItsWay',
        by: rider,
        details: { cashConfirmed: 340 },
      });
      return orderNumber;
    },

    async step(orderNumber) {
      const found = await own.look.query<{ step: OrderStep }>(
        'SELECT step FROM orders WHERE order_number = $1',
        [orderNumber],
      );
      return found.rows[0]?.step ?? 'placed';
    },

    async history(orderNumber) {
      const found = await own.look.query<{ what_happened: string }>(
        'SELECT what_happened FROM order_event WHERE order_number = $1 ORDER BY position',
        [orderNumber],
      );
      return found.rows.map((row) => row.what_happened);
    },

    async close() {
      await database.close();
      await own.drop();
    },
  };
  return blocks;
}

/** Expects a refusal with exactly these codes. */
export async function expectRefused(
  work: Promise<unknown>,
  ...codes: RefusalCode[]
): Promise<Refused> {
  const error = await work.then(
    () => new Error('It was not refused'),
    (reason: unknown) => reason,
  );
  if (!(error instanceof Refused)) throw error;
  expect(error.refusals.map((refusal) => refusal.code)).toEqual(codes);
  return error;
}
