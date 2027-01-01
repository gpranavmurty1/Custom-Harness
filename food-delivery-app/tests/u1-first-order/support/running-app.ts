import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { join, resolve } from 'node:path';
import { newKey } from '../../../server/platform/locker.ts';
import {
  checkSettings,
  type NamedKeys,
  type Secrets,
  type Settings,
} from '../../../server/platform/settings.ts';
import { startApp, type RunningApp, type StartOptions } from '../../../server/running/app.ts';
import type { Asking } from './requests.ts';
import { HEADERS, PAGE_VERSION } from '../../../shared/protocol.ts';
import { listedRequest, type RequestKind } from '../../../server/platform/request-list.ts';
import { COOKIES } from '../../../server/http/protection.ts';
import { WEAK_PASSWORDS } from './blocks.ts';
import { newNamedKeys } from './keys.ts';
import { createOwnDatabase, type OwnDatabase } from './own-database.ts';
import { createTestClock, type TestClock } from './test-clock.ts';

/** A message that a stand-in for PagerDuty or Amazon received. */
export interface Received {
  path: string;
  headers: Record<string, string | string[] | undefined>;
  body: string;
}

export interface StandIn {
  address: string;
  received: Received[];
  /** From now on it answers with this status. */
  answerWith(status: number): void;
  close(): Promise<void>;
}

/** Stands in for an outside service, on this computer. No test calls the real ones. */
export async function createStandIn(): Promise<StandIn> {
  const received: Received[] = [];
  let status = 202;
  const server: Server = createServer((request, response) => {
    const parts: Buffer[] = [];
    request.on('data', (part: Buffer) => parts.push(part));
    request.on('end', () => {
      received.push({
        path: request.url ?? '',
        headers: request.headers,
        body: Buffer.concat(parts).toString('utf8'),
      });
      response.writeHead(status).end('{}');
    });
  });
  await new Promise<void>((ready) => server.listen(0, '127.0.0.1', ready));
  return {
    address: `http://127.0.0.1:${(server.address() as AddressInfo).port}`,
    received,
    answerWith(next) {
      status = next;
    },
    close: () =>
      new Promise((done) => {
        server.closeAllConnections();
        server.close(() => {
          done();
        });
      }),
  };
}

export interface AppTests {
  own: OwnDatabase;
  clock: TestClock;
  settings: Settings;
  secrets: Secrets;
  pagerDuty: StandIn;
  email: StandIn;
  /** Folder for everything that this test writes. */
  folder: string;
  start(more?: Partial<StartOptions>): Promise<RunningApp>;
  /** Sends a request over the network, as our own pages do. */
  ask(app: RunningApp, kind: RequestKind, asking?: Asking): Promise<Response>;
  /** Everything in the records, or in the files whose names begin like this. */
  records(name?: string): string;
  close(): Promise<void>;
}

const OPEN_ALL_DAY = [{ opens: '00:00', closes: '00:00' }];
export const ALWAYS_OPEN = {
  sunday: OPEN_ALL_DAY,
  monday: OPEN_ALL_DAY,
  tuesday: OPEN_ALL_DAY,
  wednesday: OPEN_ALL_DAY,
  thursday: OPEN_ALL_DAY,
  friday: OPEN_ALL_DAY,
  saturday: OPEN_ALL_DAY,
};
export const NEVER_OPEN = {
  sunday: [],
  monday: [],
  tuesday: [],
  wednesday: [],
  thursday: [],
  friday: [],
  saturday: [],
};

export async function createAppTests(change: Partial<Settings> = {}): Promise<AppTests> {
  const own = await createOwnDatabase();
  const clock = createTestClock();
  const [pagerDuty, email] = await Promise.all([createStandIn(), createStandIn()]);
  email.answerWith(200);
  const folder = resolve(import.meta.dirname, '../../../.local', `running-${newKey()}`);
  const pagesFolder = join(folder, 'pages');
  mkdirSync(join(pagesFolder, 'files'), { recursive: true });
  for (const page of ['customer', 'staff']) {
    writeFileSync(join(pagesFolder, `${page}.html`), `<!doctype html><title>${page}</title>`);
  }
  const openingHoursFile = join(folder, 'opening-hours.json');
  writeFileSync(openingHoursFile, JSON.stringify(ALWAYS_OPEN));
  const keys = (name: string): NamedKeys => newNamedKeys(name);
  const secrets: Secrets = {
    databaseAddress: own.address,
    detailsKeys: keys('d1'),
    searchKeys: keys('s1'),
    alerts: {
      pagerDutyKey: 'made-up-key',
      warningsTopic: 'made-up-list',
      amazonKeyId: 'made-up-id',
      amazonSecretKey: 'made-up-secret',
    },
  };
  const settings = checkSettings({
    environment: 'test',
    addresses: ['http://localhost'],
    port: 0,
    behindWebServer: false,
    pagesFolder,
    recordsFolder: join(folder, 'records'),
    stateFolder: join(folder, 'state'),
    secretsFile: join(folder, 'secrets.json'),
    openingHoursFile,
    senderStateFile: null,
    watchComputer: false,
    alerts: {
      pagerDutyAddress: `${pagerDuty.address}/v2/enqueue`,
      warningsAddress: `${email.address}/`,
      warningsRegion: 'ap-south-1',
      repairSteps: 'https://example.test/repair',
    },
    passwordWork: WEAK_PASSWORDS,
    ...change,
  });
  const apps: RunningApp[] = [];

  return {
    own,
    clock,
    settings,
    secrets,
    pagerDuty,
    email,
    folder,
    async start(more = {}) {
      const app = await startApp({
        settings,
        secrets,
        version: '1.2.3',
        clock,
        withTimer: false,
        ...more,
      });
      apps.push(app);
      return app;
    },
    ask(app, kind, asking = {}) {
      const { method, path } = listedRequest(kind);
      const cookies = {
        ...(asking.signIn === undefined ? {} : { [COOKIES.signIn]: asking.signIn }),
        ...asking.cookies,
      };
      const headers = Object.entries({
        [HEADERS.pageVersion]: String(PAGE_VERSION),
        [HEADERS.viewingKey]: asking.viewingKey,
        cookie: Object.entries(cookies)
          .map(([name, value]) => `${name}=${value}`)
          .join('; '),
        ...(method === 'POST'
          ? { origin: settings.addresses[0], 'content-type': 'application/json' }
          : {}),
        ...asking.headers,
      }).filter((entry): entry is [string, string] => entry[1] !== undefined && entry[1] !== '');
      return fetch(
        `${app.address}${path.replace(':orderNumber', String(asking.orderNumber ?? 1001))}`,
        {
          method,
          headers,
          ...(method === 'POST' ? { body: JSON.stringify(asking.body ?? {}) } : {}),
        },
      );
    },
    records: (name = '') =>
      readdirSync(settings.recordsFolder, { withFileTypes: true })
        .filter((entry) => entry.isFile() && entry.name.startsWith(name))
        .map((entry) => readFileSync(join(settings.recordsFolder, entry.name), 'utf8'))
        .join(''),
    async close() {
      for (const app of apps) await app.stop();
      await Promise.all([pagerDuty.close(), email.close()]);
      await own.drop();
      rmSync(folder, { recursive: true, force: true });
    },
  };
}
