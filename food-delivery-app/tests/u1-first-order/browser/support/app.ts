import { randomBytes } from 'node:crypto';
import { rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { test as base, expect, type BrowserContext, type Page } from '@playwright/test';
import pg from 'pg';
import { newPassword } from '../../../../server/commands/commands.ts';
import { finishWithin } from '../../../../server/platform/finishing-time.ts';
import { newKey } from '../../../../server/platform/locker.ts';
import { checkSettings } from '../../../../server/platform/settings.ts';
import { startApp, type RunningApp } from '../../../../server/running/app.ts';
import { newNamedKeys } from '../../support/keys.ts';
import { PREPARED, PREPARED_DATABASE, type Prepared } from './prepare.ts';
import { startWebServer, type TestWebServer } from './web-server.ts';

/** Made up, and easy to recognise. */
export const CUSTOMER = {
  name: 'Asha Sample',
  mobileNumber: '9800000001',
  address: '12 Example Lane, near the made-up park',
  pinCode: '560001',
  landmark: 'Blue gate',
};

export interface Site {
  app: RunningApp;
  web: TestWebServer;
  database: pg.Pool;
  /** A new person with a password that only this run knows. */
  newPerson(role: 'administrator' | 'rider'): Promise<{ username: string; password: string }>;
  /** This rider picks the order up without any browser, while the connection of all of them is cut. */
  pickUp(orderNumber: string, rider: { username: string; password: string }): Promise<void>;
  history(orderNumber: string): Promise<string[]>;
}

export const test = base.extend<
  { /** A browser of its own, like another person's phone. */ newPhone: () => Promise<Page> },
  { site: Site }
>({
  site: [
    async ({ browserName }, use) => {
      const prepared = JSON.parse(process.env[PREPARED] ?? '{}') as Prepared;
      const onServer = async (instruction: string): Promise<void> => {
        const client = new pg.Client({ connectionString: prepared.databaseServer });
        await client.connect();
        await client.query(instruction);
        await client.end();
      };
      const name = `${browserName}_${randomBytes(6).toString('hex')}`;
      await onServer(`CREATE DATABASE ${name} TEMPLATE ${PREPARED_DATABASE}`);
      const address = new URL(prepared.databaseServer);
      address.pathname = `/${name}`;
      const folder = resolve(import.meta.dirname, '../../../../.local', name);
      const web = await startWebServer(prepared);
      const app = await startApp({
        settings: checkSettings({
          environment: 'test',
          addresses: [web.address],
          port: 0,
          behindWebServer: true,
          pagesFolder: resolve(import.meta.dirname, '../../../../dist/pages'),
          recordsFolder: join(folder, 'records'),
          stateFolder: join(folder, 'state'),
          secretsFile: join(folder, 'secrets.json'),
          openingHoursFile: null,
          senderStateFile: null,
          watchComputer: false,
          alerts: null,
          passwordWork: { memoryKiB: 8, rounds: 1 },
        }),
        secrets: {
          databaseAddress: address.toString(),
          detailsKeys: newNamedKeys('d1'),
          searchKeys: newNamedKeys('s1'),
          alerts: null,
        },
        version: '1.2.3',
        withTimer: false,
      });
      web.sendTo(app.address);
      const database = new pg.Pool({ connectionString: address.toString(), max: 2 });
      database.on('error', () => undefined);

      await use({
        app,
        web,
        database,
        async newPerson(role) {
          const username = `${role}-${randomBytes(3).toString('hex')}`;
          const password = newPassword();
          await app.database.change((change) =>
            app.staff.createPerson(change, { username, role, password }),
          );
          return { username, password };
        },
        async pickUp(orderNumber, { username, password }) {
          const { signIn: proof } = await app.staff.signIn(
            {
              username,
              password,
              device: undefined,
              internetAddress: '192.0.2.11',
              internetAddressGroup: '192.0.2.11',
            },
            finishWithin(),
          );
          await app.database.change(async (change) =>
            app.delivery.act(change, {
              orderNumber: Number(orderNumber),
              action: 'pickUp',
              expectedStep: 'riderAssigned',
              requestKey: newKey(),
              by: await app.staff.whoIsAsking(change, proof),
            }),
          );
        },
        async history(orderNumber) {
          const { rows } = await database.query<{ what_happened: string }>(
            'SELECT what_happened FROM order_event WHERE order_number = $1 ORDER BY position',
            [Number(orderNumber)],
          );
          return rows.map((row) => row.what_happened);
        },
      });

      await web.close();
      await app.stop();
      await database.end();
      await onServer(`DROP DATABASE ${name} WITH (FORCE)`);
      rmSync(folder, { recursive: true, force: true });
    },
    { scope: 'worker' },
  ],

  baseURL: async ({ site }, use) => {
    await use(site.web.address);
  },

  newPhone: async ({ browser, contextOptions, baseURL }, use) => {
    const phones: BrowserContext[] = [];
    await use(async () => {
      const phone = await browser.newContext({
        ...contextOptions,
        ignoreHTTPSErrors: true,
        ...(baseURL === undefined ? {} : { baseURL }),
      });
      phones.push(phone);
      return phone.newPage();
    });
    for (const phone of phones) await phone.close();
  },
});
export { expect };

export async function fillIn(page: Page, details: Partial<typeof CUSTOMER> = {}): Promise<void> {
  for (const [field, value] of Object.entries({ ...CUSTOMER, ...details })) {
    await page.getByTestId(`${field}-field`).fill(value);
  }
}

/** One paneer tikka and three naan: ₹340. Gives the order number. */
export async function placeOrder(page: Page): Promise<string> {
  await page.goto('/menu');
  await page.getByTestId('dish-paneer-tikka-plus-button').click();
  for (let count = 0; count < 3; count += 1) {
    await page.getByTestId('dish-butter-naan-plus-button').click();
  }
  await fillIn(page);
  await page.getByTestId('place-order-button').click();
  await expect(page.getByTestId('order-steps')).toBeVisible();
  return new URL(page.url()).pathname.split('/').at(-1) ?? '';
}

export async function signIn(
  page: Page,
  person: { username: string; password: string },
  to = '/staff',
): Promise<void> {
  await page.goto(to);
  await page.getByTestId('username-field').fill(person.username);
  await page.getByTestId('password-field').fill(person.password);
  await page.getByTestId('sign-in-button').click();
  await expect(page.getByTestId('signed-in-as')).toContainText(person.username);
}

/** The kitchen knows, and this rider has the order. */
export async function handToRider(
  administrator: Page,
  orderNumber: string,
  rider: string,
): Promise<void> {
  await administrator.goto(`/staff/orders/${orderNumber}`);
  await administrator.getByTestId('kitchen-told-button').click();
  await expect(administrator.getByTestId('order-step')).toHaveText(/kitchen told/i);
  await administrator.getByTestId('rider-field').selectOption({ label: rider });
  await administrator.getByTestId('assign-rider-button').click();
  await expect(administrator.getByTestId('rider-name')).toHaveText(rider);
}
