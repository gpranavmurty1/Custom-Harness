import type { FastifyRequest } from 'fastify';
import type { PlacedOrderAnswer } from '../../shared/answers.ts';
import { HEADERS } from '../../shared/protocol.ts';
import { orderNumberShape, placeOrderShape } from '../../shared/requests.ts';
import type { Menu } from '../blocks/menu/index.ts';
import type { Ordering } from '../blocks/ordering/index.ts';
import type { RestaurantSettings } from '../blocks/restaurant-settings/index.ts';
import type { Database } from '../platform/database.ts';
import { copyOf } from '../platform/locker.ts';
import { understand } from './answers.ts';
import type { Door } from './door.ts';

/** The order number in the address, as a number. Also kept for the record of this request. */
export function orderNumberIn(request: FastifyRequest): number {
  const { orderNumber } = request.params as { orderNumber: unknown };
  const typed = understand(orderNumberShape, orderNumber);
  request.asked.orderNumber = typed;
  return Number(typed);
}

/** Contract C11: requests from customers' pages. Nobody has to sign in. */
export function addCustomerRequests(
  door: Door,
  parts: {
    database: Database;
    menu: Menu;
    ordering: Ordering;
    restaurantSettings: RestaurantSettings;
  },
): void {
  const { database, menu, ordering, restaurantSettings } = parts;

  door.read('restaurant', (reading) => restaurantSettings.restaurant(reading));
  door.read('menu', (reading) => menu.menu(reading));

  door.handle('placeOrder', async (request) => {
    const { asked } = request;
    const { checkoutKey, lines, totalSeen, customer } = understand(placeOrderShape, request.body);
    asked.key = copyOf(checkoutKey).toString('hex');
    const { isNew, orderNumber, viewingKey } = await database.change(
      (change) => ordering.placeOrder(change, { checkoutKey, lines, totalSeen, customer }),
      asked.finish,
    );
    asked.orderNumber = orderNumber;
    const body: PlacedOrderAnswer = { orderNumber, viewingKey };
    return { status: isNew ? 201 : 200, body };
  });

  door.read('customerOrder', (reading, request) => {
    const viewingKey = request.headers[HEADERS.viewingKey];
    return ordering.readForCustomer(
      reading,
      orderNumberIn(request),
      typeof viewingKey === 'string' ? viewingKey : undefined,
    );
  });
}
