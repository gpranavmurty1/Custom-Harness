import { spawn, type ChildProcess } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';
import pg from 'pg';
import { afterAll, beforeAll, expect, test } from 'vitest';
import {
  createLocalDatabase,
  freePort,
  type LocalDatabase,
} from '../../../scripts/local-database.ts';
import { newKey } from '../../../server/platform/locker.ts';
import { makeDatabaseChanges, readChanges } from '../../../server/platform/migrations.ts';
import { HEADERS, PAGE_VERSION } from '../../../shared/protocol.ts';
import { newNamedKeys } from '../support/keys.ts';
import { ORDER } from '../support/requests.ts';

/**
 * AC1.8.4 and NFR5.1: whatever the app confirmed is still there after it, or the database, was stopped
 * without any warning. This uses a database of its own, because it kills it.
 */
const ROUNDS = Number(process.env.STOP_TEST_ROUNDS ?? 10);
const AT_ONCE = 6;
const ADDRESS = 'http://localhost';
const PROGRAM = resolve(import.meta.dirname, '../../../server/main.ts');

const folder = resolve(import.meta.dirname, '../../../.local', `stopping-${newKey()}`);
let database: LocalDatabase;
let port = 0;
let app: ChildProcess | undefined;

beforeAll(async () => {
  expect(Number.isInteger(ROUNDS) && ROUNDS >= 1).toBe(true);
  database = await createLocalDatabase({ name: `stopping-database-${process.pid}`, keep: true });
  await database.start();
  await onDatabase('postgres', (client) => client.query('CREATE DATABASE orders'));
  await onDatabase('orders', async (client) =>
    makeDatabaseChanges(client, await readChanges(), new Date()),
  );
  port = await freePort();
  mkdirSync(join(folder, 'pages', 'files'), { recursive: true });
  for (const page of ['customer', 'staff']) {
    writeFileSync(join(folder, 'pages', `${page}.html`), '<!doctype html><title>Page</title>');
  }
  writeFileSync(
    join(folder, 'settings.json'),
    JSON.stringify({
      environment: 'test',
      addresses: [ADDRESS],
      port,
      behindWebServer: true,
      pagesFolder: join(folder, 'pages'),
      recordsFolder: join(folder, 'records'),
      stateFolder: join(folder, 'state'),
      secretsFile: join(folder, 'secrets.json'),
      openingHoursFile: null,
      senderStateFile: null,
      watchComputer: false,
      alerts: null,
    }),
  );
  writeFileSync(
    join(folder, 'secrets.json'),
    JSON.stringify({
      databaseAddress: database.addressOf('orders'),
      detailsKeys: newNamedKeys('d1'),
      searchKeys: newNamedKeys('s1'),
      alerts: null,
    }),
    { mode: 0o600 },
  );
}, 60_000);

afterAll(async () => {
  await killApp();
  await database.stop();
  rmSync(database.folder, { recursive: true, force: true });
  rmSync(folder, { recursive: true, force: true });
});

async function onDatabase<T>(name: string, work: (client: pg.Client) => Promise<T>): Promise<T> {
  const client = new pg.Client({ connectionString: database.addressOf(name) });
  await client.connect();
  try {
    return await work(client);
  } finally {
    await client.end();
  }
}

/** The real program, in a process of its own. */
async function startProgram(): Promise<void> {
  const started = spawn(process.execPath, [PROGRAM, join(folder, 'settings.json')]);
  app = started;
  let said = '';
  started.stderr.on('data', (part: Buffer) => (said += part.toString()));
  const deadline = Date.now() + 15_000;
  while (!said.includes('Started at')) {
    if (started.exitCode !== null || Date.now() > deadline) throw new Error(`Not started: ${said}`);
    await wait(10);
  }
}

/** Stops the app that this test started, at once and without warning. */
async function killApp(): Promise<void> {
  const running = app;
  app = undefined;
  if (running?.exitCode !== null || running.signalCode !== null) return;
  const ended = new Promise((done) => running.once('exit', done));
  running.kill('SIGKILL');
  await ended;
}

/** Stops the database that this test started, at once and without warning, and starts it again. */
async function killDatabase(): Promise<void> {
  const main = await database.processId();
  process.kill(main, 'SIGKILL');
  // Its helpers end by themselves when the main process is gone. Only then can it start again.
  await wait(200);
}

interface Try {
  checkoutKey: string;
  /** What the phone was told, if anything. */
  answer?: { orderNumber: string; viewingKey: string };
}

let visitors = 0;
async function send(one: Try): Promise<void> {
  visitors += 1;
  const response = await fetch(`http://127.0.0.1:${port}/api/orders`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      origin: ADDRESS,
      [HEADERS.pageVersion]: String(PAGE_VERSION),
      'x-visitor-address': `10.${visitors >> 16}.${(visitors >> 8) & 255}.${visitors & 255}`,
    },
    body: JSON.stringify({ ...ORDER, checkoutKey: one.checkoutKey }),
    signal: AbortSignal.timeout(10_000),
  });
  if (response.ok) one.answer = (await response.json()) as NonNullable<Try['answer']>;
}

/** Phones order one after the other, until everything stops. */
function keepOrdering(): { tries: Try[]; end: () => Promise<void> } {
  const tries: Try[] = [];
  let goesOn = true;
  const phones = Array.from({ length: AT_ONCE }, async () => {
    while (goesOn) {
      const one: Try = { checkoutKey: newKey() };
      tries.push(one);
      await send(one).catch(() => undefined);
      if (one.answer === undefined) await wait(5);
    }
  });
  return {
    tries,
    async end() {
      goesOn = false;
      await Promise.all(phones);
    },
  };
}

/** Every confirmed order is there and whole. Trying the unclear ones again makes no second order. */
async function checkOrders(tries: Try[]): Promise<{ confirmed: number; unclear: number }> {
  const confirmed = tries.filter((one) => one.answer !== undefined);
  const unclear = tries.filter((one) => one.answer === undefined).slice(0, 20);
  const before = new Map(confirmed.map((one) => [one.checkoutKey, one.answer?.orderNumber]));
  // The same question again gets the same answer, although the app was stopped in between.
  for (const one of [...confirmed.slice(-20), ...unclear]) {
    const again: Try = { checkoutKey: one.checkoutKey };
    await send(again);
    expect(again.answer).toBeDefined();
    if (one.answer !== undefined) expect(again.answer).toEqual(one.answer);
  }
  const saved = await onDatabase('orders', (client) =>
    client.query<{ number: string; whole: boolean }>(`
      SELECT order_number::text AS number,
        (SELECT count(*) FROM order_line WHERE order_line.order_number = orders.order_number) = 2
        AND (SELECT count(*) FROM order_event WHERE order_event.order_number = orders.order_number) = 1
        AND EXISTS (SELECT FROM customer_details WHERE customer_details.order_number = orders.order_number)
        AS whole
      FROM orders`),
  );
  const wholeOrders = new Set(saved.rows.filter((row) => row.whole).map((row) => row.number));
  expect(wholeOrders.size, 'every saved order is whole').toBe(saved.rows.length);
  const missing = [...before.values()].filter((number) => !wholeOrders.has(number ?? ''));
  expect(missing, 'confirmed orders that are missing').toEqual([]);
  expect(new Set(before.values()).size, 'no number was given twice').toBe(before.size);
  return { confirmed: confirmed.length, unclear: unclear.length };
}

const aMoment = (): Promise<void> => wait(30 + Math.random() * 300);

test(
  `The program is stopped ${ROUNDS} times without warning, and no confirmed order is missing`,
  async () => {
    let confirmed = 0;
    for (let round = 0; round < ROUNDS; round += 1) {
      await startProgram();
      const ordering = keepOrdering();
      await expect.poll(() => ordering.tries.some((one) => one.answer !== undefined)).toBe(true);
      await aMoment();
      await killApp();
      await ordering.end();
      await startProgram();
      confirmed += (await checkOrders(ordering.tries)).confirmed;
      await killApp();
    }
    expect(confirmed).toBeGreaterThan(ROUNDS);
  },
  30_000 + ROUNDS * 20_000,
);

test(
  `The database is stopped ${ROUNDS} times without warning, and no confirmed order is missing`,
  async () => {
    await startProgram();
    let confirmed = 0;
    for (let round = 0; round < ROUNDS; round += 1) {
      const ordering = keepOrdering();
      await expect.poll(() => ordering.tries.some((one) => one.answer !== undefined)).toBe(true);
      await aMoment();
      await killDatabase();
      await ordering.end();
      await database.start();
      // The program itself was not started again: it finds the database by itself.
      confirmed += (await checkOrders(ordering.tries)).confirmed;
    }
    expect(confirmed).toBeGreaterThan(ROUNDS);
    await killApp();
  },
  30_000 + ROUNDS * 20_000,
);
