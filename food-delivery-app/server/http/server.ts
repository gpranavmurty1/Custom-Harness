import { randomBytes } from 'node:crypto';
import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import cookie from '@fastify/cookie';
import files from '@fastify/static';
import Fastify, { type FastifyInstance } from 'fastify';
import type { WorkingAnswer } from '../../shared/answers.ts';
import type { Delivery } from '../blocks/delivery/index.ts';
import type { Menu } from '../blocks/menu/index.ts';
import type { Ordering } from '../blocks/ordering/index.ts';
import type { RestaurantSettings } from '../blocks/restaurant-settings/index.ts';
import { CannotStart } from '../platform/settings.ts';
import { addCustomerRequests } from './customer-requests.ts';
import { createDoor, type DoorParts } from './door.ts';
import { addStaffRequests } from './staff-requests.ts';

export interface ServerParts extends DoorParts {
  menu: Menu;
  restaurantSettings: RestaurantSettings;
  ordering: Ordering;
  delivery: Delivery;
  pagesFolder: string;
  /** The practice order. The answer for whoever asks from outside (NFR6.1). */
  practise: () => Promise<WorkingAnswer['answer']>;
}

/** Requests above this are refused before they are read (NFR8.7). */
export const MOST_BYTES = 50 * 1024;

/** The addresses of the pages. A viewing key is never part of an address. */
const PAGES = {
  'customer.html': ['/', '/menu', '/order/:orderNumber'],
  'staff.html': [
    '/staff',
    '/staff/orders',
    '/staff/orders/:orderNumber',
    '/staff/deliveries',
    '/staff/deliveries/:orderNumber',
  ],
} as const;

export async function createServer(parts: ServerParts): Promise<FastifyInstance> {
  const pagesFolder = resolve(parts.pagesFolder);
  for (const page of Object.keys(PAGES)) {
    if (!existsSync(join(pagesFolder, page))) {
      throw new CannotStart(`The pages were not built: ${join(pagesFolder, page)}`);
    }
  }
  const app = Fastify({
    logger: false,
    bodyLimit: MOST_BYTES,
    genReqId: () => randomBytes(16).toString('hex'),
    // A visitor cannot choose the number under which a request is recorded.
    requestIdHeader: false,
    exposeHeadRoutes: false,
    // Somebody who sends very slowly does not keep a connection for ever.
    requestTimeout: 15_000,
    keepAliveTimeout: 65_000,
    routerOptions: { maxParamLength: 100 },
  });
  // JSON only. A form on another website cannot send that without asking first.
  app.removeContentTypeParser('text/plain');

  await app.register(cookie);
  const door = createDoor(app, parts);
  addCustomerRequests(door, parts);
  addStaffRequests(door, parts);
  door.handle('practiceOrder', async () => {
    const answer = await parts.practise();
    const body: WorkingAnswer = { answer, version: parts.version };
    return { status: answer === 'yes' ? 200 : 503, body };
  });

  await app.register(files, {
    root: join(pagesFolder, 'files'),
    prefix: '/files/',
    index: false,
    preCompressed: true,
    cacheControl: false,
    setHeaders: (reply) => {
      // The name of each file carries its version, so a phone may keep it for a year. The first page
      // itself has the same name in every version, and is never kept.
      if (!reply.request.url.startsWith('/files/')) return;
      void reply.header('cache-control', 'public, max-age=31536000, immutable');
    },
  });
  for (const [page, addresses] of Object.entries(PAGES)) {
    for (const address of addresses) {
      app.get(address, (_request, reply) =>
        reply.sendFile(page, pagesFolder, { cacheControl: false }),
      );
    }
  }
  return app;
}
