import type {
  ActionDoneAnswer,
  RiderOrderPageAnswer,
  RidersAnswer,
  StaffOrderAnswer,
} from '../../shared/answers.ts';
import { indiaTime } from '../../shared/india-time.ts';
import {
  nothingShape,
  orderActionShape,
  orderSearchShape,
  signInShape,
} from '../../shared/requests.ts';
import type { Delivery } from '../blocks/delivery/index.ts';
import type { Ordering } from '../blocks/ordering/index.ts';
import type { Person, Staff } from '../blocks/staff/index.ts';
import type { Clock } from '../platform/clock.ts';
import type { Database, Reading } from '../platform/database.ts';
import { Refused } from '../platform/problems.ts';
import { internetAddressGroup } from '../platform/request-limits.ts';
import { refusedAnswer, statusOf, understand } from './answers.ts';
import { orderNumberIn } from './customer-requests.ts';
import type { Door } from './door.ts';
import { COOKIE_SETTINGS, COOKIES } from './protection.ts';

const KNOWN_DEVICE_SECONDS = 90 * 86_400;

/** Contract C12: requests from staff pages. Every one except signing in needs a valid sign-in. */
export function addStaffRequests(
  door: Door,
  parts: { database: Database; staff: Staff; ordering: Ordering; delivery: Delivery; clock: Clock },
): void {
  const { database, staff, ordering, delivery, clock } = parts;

  /** One order, as this person may see it. */
  async function orderAs(
    reading: Reading,
    by: Person,
    orderNumber: number,
  ): Promise<StaffOrderAnswer | RiderOrderPageAnswer> {
    if (by.role === 'administrator') return ordering.readOrder(reading, by, orderNumber);
    const order = await delivery.orderFor(reading, by, orderNumber);
    return { ...order, asOf: indiaTime(clock.now()) };
  }

  door.handle('signIn', async (request, reply) => {
    const { asked, cookies } = request;
    const { username, password } = understand(signInShape, request.body);
    const { internetAddress, finish } = asked;
    const signedIn = await staff.signIn(
      {
        username,
        password,
        device: cookies[COOKIES.knownDevice],
        internetAddress,
        internetAddressGroup: internetAddressGroup(internetAddress),
      },
      finish,
    );
    // The browser counts in seconds that remain, so a wrong clock on the phone does not matter.
    const maxAge = Math.floor((signedIn.endsAt.getTime() - clock.now().getTime()) / 1000);
    reply.setCookie(COOKIES.signIn, signedIn.signIn, { ...COOKIE_SETTINGS, maxAge });
    reply.setCookie(COOKIES.knownDevice, signedIn.device, {
      ...COOKIE_SETTINGS,
      maxAge: KNOWN_DEVICE_SECONDS,
    });
    return { body: signedIn.me };
  });

  door.handle('signOut', async (request, reply) => {
    understand(nothingShape, request.body);
    await database.change(async (change) => {
      await door.personAsking(change, request);
      await staff.signOut(change, request.cookies[COOKIES.signIn]);
    }, request.asked.finish);
    reply.clearCookie(COOKIES.signIn, COOKIE_SETTINGS);
    return { status: 204, body: null };
  });

  door.readAsStaff('staffMe', (_reading, by) => Promise.resolve(staff.me(by)));

  door.readAsStaff('riders', async (reading, by): Promise<RidersAnswer> => ({
    list: await staff.listRiders(reading, by),
  }));

  door.readAsStaff('staffOrders', (reading, by, request) => {
    const { orderNumber, businessDay } = understand(orderSearchShape, request.query);
    return ordering.listOrders(reading, by, {
      orderNumber: orderNumber === undefined ? undefined : Number(orderNumber),
      businessDay,
    });
  });

  door.readAsStaff('staffOrder', (reading, by, request) =>
    orderAs(reading, by, orderNumberIn(request)),
  );

  door.readAsStaff('deliveries', (reading, by) => delivery.deliveriesOf(reading, by));

  door.handle('orderAction', async (request) => {
    const { asked } = request;
    try {
      const body = await database.change(async (change): Promise<ActionDoneAnswer> => {
        const by = await door.personAsking(change, request);
        const orderNumber = orderNumberIn(request);
        const { action, requestKey, expectedStep, riderId, cashConfirmed } = understand(
          orderActionShape,
          request.body,
        );
        asked.key = requestKey;
        const asking = { orderNumber, expectedStep, by, requestKey };
        const details = { riderId, cashConfirmed };
        if (action === 'tellKitchen') {
          await ordering.moveOrder(change, { ...asking, action, details });
        } else {
          await delivery.act(change, { ...asking, action, details });
        }
        return { order: await orderAs(change, by, orderNumber) };
      }, asked.finish);
      return { body };
    } catch (error) {
      if (!(error instanceof Refused) || !error.has('ALREADY_CHANGED')) throw error;
      // Someone else acted first. The page shows what the order is now (BR3.2).
      const currentOrder = await database.oneReading(async (reading) => {
        const by = await door.personAsking(reading, request);
        return orderAs(reading, by, orderNumberIn(request)).catch((reason: unknown) => {
          if (reason instanceof Refused) return undefined;
          throw reason;
        });
      }, asked.finish);
      asked.result = 'refused';
      asked.code = 'ALREADY_CHANGED';
      return {
        status: statusOf(error, 'orderAction'),
        body: refusedAnswer(error, currentOrder),
      };
    }
  });
}
