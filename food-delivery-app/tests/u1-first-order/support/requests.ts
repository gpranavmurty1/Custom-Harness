import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { gzipSync } from 'node:zlib';
import type { FastifyInstance, InjectOptions, LightMyRequestResponse } from 'fastify';
import { createRestaurantSettings } from '../../../server/blocks/restaurant-settings/index.ts';
import type { HandledRequest } from '../../../server/http/door.ts';
import { COOKIES, VISITOR_ADDRESS_HEADER } from '../../../server/http/protection.ts';
import { createServer, type ServerParts } from '../../../server/http/server.ts';
import type { Database } from '../../../server/platform/database.ts';
import { newKey } from '../../../server/platform/locker.ts';
import { createRecords } from '../../../server/platform/records.ts';
import { createRequestLimits } from '../../../server/platform/request-limits.ts';
import { listedRequest, type RequestKind } from '../../../server/platform/request-list.ts';
import { HEADERS, PAGE_VERSION } from '../../../shared/protocol.ts';
import { ASHA, createBlocks, type Blocks } from './blocks.ts';

export const OUR_ADDRESS = 'https://order.example.test';

export interface Asking {
  /** For the address: the order number, or anything else after the last fixed part. */
  orderNumber?: number | string;
  query?: Record<string, string>;
  body?: unknown;
  signIn?: string | undefined;
  viewingKey?: string | undefined;
  /** Replaces or removes what an ordinary page sends. */
  headers?: Record<string, string | undefined>;
  cookies?: Record<string, string>;
}

export interface RequestTests {
  blocks: Blocks;
  server: FastifyInstance;
  handled: HandledRequest[];
  /** Sends a request in the way that our own pages do. */
  ask(kind: RequestKind, asking?: Asking): Promise<LightMyRequestResponse>;
  plain(options: InjectOptions): Promise<LightMyRequestResponse>;
  /** Everything in the program's records. */
  records(): string;
  /** While this is set, a change is saved and then answered as if nobody knew. */
  loseAnswers(on: boolean): void;
  close(): Promise<void>;
}

/** Pages with nothing in them, so that these tests need no build. */
function makePages(folder: string): string {
  const files = join(folder, 'files', 'customer');
  mkdirSync(files, { recursive: true });
  writeFileSync(join(folder, 'customer.html'), '<!doctype html><title>Customer</title>');
  writeFileSync(join(folder, 'staff.html'), '<!doctype html><title>Staff</title>');
  writeFileSync(join(files, 'look-abc123.css'), 'body { color: black }');
  writeFileSync(join(files, 'look-abc123.css.gz'), gzipSync('body { color: black }'));
  return folder;
}

export const ORDER = {
  lines: [
    { dishId: 'paneer-tikka', quantity: 1 },
    { dishId: 'butter-naan', quantity: 3 },
  ],
  totalSeen: 340,
  consent: false,
  customer: ASHA,
};

export async function createRequestTests(
  change: (parts: ServerParts) => ServerParts = (parts) => parts,
): Promise<RequestTests> {
  const blocks = await createBlocks();
  const folder = resolve(import.meta.dirname, '../../../.local', `requests-${newKey()}`);
  const recordsFolder = join(folder, 'records');
  const handled: HandledRequest[] = [];
  let losesAnswers = false;
  const { database, locker, clock, staff, menu, ordering, delivery } = blocks;
  const losing: Database = {
    ...database,
    async change(work, finish) {
      const result = await database.change(work, finish);
      if (losesAnswers) throw new Error('The connection was lost while saving');
      return result;
    },
  };
  const server = await createServer(
    change({
      database: losing,
      locker,
      clock,
      staff,
      menu,
      ordering,
      delivery,
      restaurantSettings: createRestaurantSettings(clock),
      records: createRecords(recordsFolder, clock),
      limits: createRequestLimits(() => clock.now().getTime()),
      version: '1.2.3',
      addresses: [OUR_ADDRESS],
      behindWebServer: true,
      pagesFolder: makePages(join(folder, 'pages')),
      practise: () => Promise.resolve('yes'),
      onHandled: (request) => handled.push(request),
    }),
  );

  let visitors = 0;
  return {
    blocks,
    server,
    handled,
    ask(kind, asking = {}) {
      const { method, path } = listedRequest(kind);
      const cookies = {
        ...(asking.signIn === undefined ? {} : { [COOKIES.signIn]: asking.signIn }),
        ...asking.cookies,
      };
      visitors += 1;
      const headers: Record<string, string | undefined> = {
        [HEADERS.pageVersion]: String(PAGE_VERSION),
        [HEADERS.viewingKey]: asking.viewingKey,
        // Another household each time, so that only the tests about limits meet one.
        [VISITOR_ADDRESS_HEADER]: `10.${visitors >> 16}.${(visitors >> 8) & 255}.${visitors & 255}`,
        ...(method === 'POST' ? { origin: OUR_ADDRESS } : {}),
        ...asking.headers,
      };
      return server.inject({
        method,
        url: path.replace(':orderNumber', String(asking.orderNumber ?? 1001)),
        headers: Object.fromEntries(
          Object.entries(headers).filter(([, value]) => value !== undefined),
        ) as Record<string, string>,
        cookies,
        ...(asking.query === undefined ? {} : { query: asking.query }),
        ...(method === 'POST' ? { payload: asking.body ?? {} } : {}),
      });
    },
    plain: (options) => server.inject(options),
    records: () =>
      readdirSync(recordsFolder)
        .map((name) => readFileSync(join(recordsFolder, name), 'utf8'))
        .join(''),
    loseAnswers(on) {
      losesAnswers = on;
    },
    async close() {
      await server.close();
      await blocks.close();
      rmSync(folder, { recursive: true, force: true });
    },
  };
}
