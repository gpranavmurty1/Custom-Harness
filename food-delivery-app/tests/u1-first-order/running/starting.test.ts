import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { COMMANDS } from '../../../server/commands/commands.ts';
import { createClosedSwitch } from '../../../server/platform/closed-switch.ts';
import { newKey } from '../../../server/platform/locker.ts';
import { createRecords } from '../../../server/platform/records.ts';
import { createDailyJobs } from '../../../server/running/daily-jobs.ts';
import { ORDER } from '../support/requests.ts';
import { createAppTests, type AppTests } from '../support/running-app.ts';
import { DAY, MINUTE } from '../support/test-clock.ts';

let tests: AppTests;
beforeEach(async () => {
  tests = await createAppTests();
});
afterEach(() => tests.close());

const command = (name: string, ...given: string[]): Promise<string[]> => {
  const { settings, secrets, clock } = tests;
  const found = COMMANDS[name];
  if (found === undefined) throw new Error(`No such command: ${name}`);
  return found.run({ settings, secrets, clock }, given);
};
const after = (lines: string[], word: string): string =>
  lines.find((line) => line.startsWith(word))?.slice(word.length) ?? '';

const jobsRun = async (): Promise<string[]> =>
  (
    await tests.own.look.query<{ day: string }>(
      'SELECT business_day::text AS day FROM daily_job_run ORDER BY 1',
    )
  ).rows.map(({ day }) => day);

test('The tidy-up runs at 5:05 am, once a day, and at the next start when the app was off', async () => {
  const { own, clock } = tests;
  const addOldCount = (): Promise<unknown> =>
    own.look.query(
      `INSERT INTO sign_in_limit (limit_key, kind, wrong_try_times)
       VALUES ('old', 'device', ARRAY[$1::timestamptz])`,
      [new Date(clock.now().getTime() - 3 * DAY)],
    );
  const old = async (): Promise<number> =>
    (await own.look.query("SELECT FROM sign_in_limit WHERE limit_key = 'old'")).rowCount ?? 0;

  clock.set('2027-01-05T05:04:00+05:30');
  const app = await tests.start();
  await addOldCount();
  await app.everyMinute();
  expect(await jobsRun()).toEqual([]);
  expect(await old()).toBe(1);

  clock.forward(MINUTE);
  await app.everyMinute();
  expect(await jobsRun()).toEqual(['2027-01-05']);
  expect(await old()).toBe(0);

  await addOldCount();
  clock.forward(MINUTE);
  await app.everyMinute();
  expect(await old()).toBe(1);
  await app.stop();

  // Off at 5:05 am, and started again in the afternoon.
  clock.set('2027-01-06T15:00:00+05:30');
  const next = await tests.start();
  await next.everyMinute();
  expect(await jobsRun()).toEqual(['2027-01-05', '2027-01-06']);
  expect(await old()).toBe(0);
});

test('A daily job that fails is tried again until it works, and counts as late in the meantime', async () => {
  const { clock, settings } = tests;
  const app = await tests.start();
  let isBroken = true;
  let tries = 0;
  const jobs = createDailyJobs({
    database: app.database,
    clock,
    records: createRecords(settings.recordsFolder, clock),
    jobs: [
      {
        name: 'removal',
        run() {
          tries += 1;
          return isBroken ? Promise.reject(new Error('Broken')) : Promise.resolve();
        },
      },
    ],
  });
  clock.set('2027-01-05T05:05:00+05:30');
  await jobs.runDue();
  expect(await jobs.late()).toEqual([]);
  expect(await jobsRun()).toEqual([]);
  clock.forward(MINUTE);
  await jobs.runDue();
  expect(tries).toBe(1);
  clock.forward(30 * MINUTE);
  expect(await jobs.late()).toEqual(['removal']);
  isBroken = false;
  await jobs.runDue();
  expect(tries).toBe(2);
  expect(await jobs.late()).toEqual([]);
  expect(await jobsRun()).toEqual(['2027-01-05']);
  const results = [
    ...tests.records('requests').matchAll(/"dailyJob","result":"(\w+)".*"job":"removal"/g),
  ].map((found) => found[1]);
  expect(results).toEqual(['fault', 'done']);
});

test('NFR4.4: stopping lets an order that has begun finish, and accepts nothing new', async () => {
  const { own } = tests;
  const app = await tests.start();
  const other = await own.look.connect();
  await other.query('BEGIN');
  await other.query('SELECT * FROM order_number_counter FOR UPDATE');
  const order = tests.ask(app, 'placeOrder', { body: { ...ORDER, checkoutKey: newKey() } });
  await expect
    .poll(
      async () =>
        // Only this test's own database: others on the same server have orders that wait as well.
        (
          await own.look.query(
            "SELECT FROM pg_stat_activity WHERE wait_event_type = 'Lock' AND datname = current_database()",
          )
        ).rowCount,
    )
    .toBe(1);

  const stopped = app.stop();
  await expect.poll(() => tests.ask(app, 'menu').catch(() => 'refused')).toBe('refused');
  await other.query('COMMIT');
  other.release();
  expect((await order).status).toBe(201);
  await stopped;
  expect((await own.look.query('SELECT FROM orders')).rowCount).toBe(1);
});

test('BR5.1: the app does not start with an older database, or without one, and says why', async () => {
  await tests.own.look.query('DELETE FROM applied_migration');
  await expect(tests.start()).rejects.toThrow(/Missing changes: 0001/);
  const nowhere = new URL(tests.own.address);
  nowhere.port = '1';
  await expect(
    tests.start({ secrets: { ...tests.secrets, databaseAddress: nowhere.toString() } }),
  ).rejects.toThrow('The database does not answer');
});

test('The real program starts, stops cleanly when it is told to, and never shows a secret', async () => {
  const { settings, secrets, folder } = tests;
  const settingsFile = join(folder, 'settings.json');
  const program = join(import.meta.dirname, '../../../server/main.ts');
  const run = (): { ended: Promise<number | null>; said: () => string; stop: () => void } => {
    const started = spawn(process.execPath, [program, settingsFile]);
    let said = '';
    started.stderr.on('data', (part: Buffer) => (said += part.toString()));
    return {
      ended: new Promise((done) => started.on('exit', done)),
      said: () => said,
      stop: () => started.kill('SIGTERM'),
    };
  };
  writeFileSync(settingsFile, JSON.stringify({ ...settings, alerts: null }));
  writeFileSync(settings.secretsFile, JSON.stringify({ ...secrets, searchKeys: null }), {
    mode: 0o600,
  });
  const refused = run();
  expect(await refused.ended).toBe(1);
  expect(refused.said()).toBe(
    'The app cannot start. Secrets that are missing or wrong: searchKeys\n',
  );

  writeFileSync(settings.secretsFile, JSON.stringify(secrets));
  const program2 = run();
  await expect.poll(program2.said, { timeout: 15_000 }).toMatch(/Started at/);
  program2.stop();
  expect(await program2.ended).toBe(0);
  expect(program2.said()).not.toContain(secrets.detailsKeys.keys.d1);
  expect(tests.records('requests')).toMatch(/"event":"started".*\n[^]*"event":"stopped"/);
});

test('BR1.11: developers create the first staff, and a new password ends the old sign-in', async () => {
  const app = await tests.start();
  const created = await command('create-staff', ' Meena ', 'administrator');
  const [username, password] = ['meena', after(created, 'Password: ')];
  expect(password).toMatch(/^([a-z2-9]{4}-){4}[a-z2-9]{4}$/);
  const signIn = (secret: string): Promise<Response> =>
    tests.ask(app, 'signIn', { body: { username, password: secret } });
  const first = await signIn(password);
  expect(first.status).toBe(200);
  const cookie = /__Host-sign-in=([^;]+)/.exec(first.headers.getSetCookie().join())?.[1];
  expect((await tests.ask(app, 'staffMe', { signIn: cookie })).status).toBe(200);

  const next = after(await command('reset-password', 'meena'), 'Password: ');
  expect((await tests.ask(app, 'staffMe', { signIn: cookie })).status).toBe(401);
  expect((await signIn(password)).status).not.toBe(200);
  expect((await signIn(next)).status).toBe(200);

  await expect(command('create-staff', 'meena', 'rider')).rejects.toThrow(/is or was used/);
  await expect(command('create-staff', 'ravi', 'owner')).rejects.toThrow(/administrator or rider/);
  await expect(command('reset-password', 'nobody')).rejects.toThrow(/Nobody can sign in/);
  const everything =
    tests.records() + JSON.stringify(await tests.own.look.query('TABLE staff_member'));
  expect(everything).not.toContain(password);
  expect(everything).not.toContain(next);
});

test('R-20: visitors stay out while temporary staff exist, even after a restart', async () => {
  const closed = createClosedSwitch(tests.settings.stateFolder);
  const lines = await command('create-temporary-staff');
  expect(lines.filter((line) => line.startsWith('Password: '))).toHaveLength(2);
  expect(closed.isClosed()).toBe(true);
  await expect(command('open-to-visitors')).rejects.toThrow(/Temporary staff still exist/);
  await expect(command('create-temporary-staff')).rejects.toThrow(/already/);

  closed.open();
  const app = await tests.start();
  expect(closed.isClosed()).toBe(true);
  closed.open();
  await app.everyMinute();
  expect(closed.isClosed()).toBe(true);

  const username = after(lines, 'Username: ');
  const body = { username, password: after(lines, 'Password: ') };
  expect((await tests.ask(app, 'signIn', { body })).status).toBe(200);
  expect(await command('remove-temporary-staff')).toEqual(['2 temporary staff removed']);
  expect((await tests.ask(app, 'signIn', { body })).status).not.toBe(200);
  await command('open-to-visitors');
  await app.everyMinute();
  expect(closed.isClosed()).toBe(false);
});

test('The other commands change what they say, and refuse what is wrong', async () => {
  const app = await tests.start();
  await command('set-restaurant', 'Sample Kitchen', '0000000001');
  expect(await (await tests.ask(app, 'restaurant')).json()).toMatchObject({
    name: 'Sample Kitchen',
    phoneNumber: '0000000001',
  });
  await expect(command('set-restaurant', 'Sample Kitchen', 'call us')).rejects.toThrow(/digits/);

  expect(await command('move-numbers-forward', '50')).toEqual([
    'The next order gets the number 1051',
  ]);
  await expect(command('move-numbers-forward', '-5')).rejects.toThrow(/whole number/);
  const placed = await tests.ask(app, 'placeOrder', { body: { ...ORDER, checkoutKey: newKey() } });
  expect(await placed.json()).toMatchObject({ orderNumber: '1051' });

  // A new key for details: afterwards the old one is not needed any more.
  const { detailsKeys } = tests.secrets;
  const values = await command('check-values');
  expect(values).toHaveLength(2);
  for (const value of values) expect(value).toMatch(/^(details|search) \w+: [0-9a-f]{8}$/);
  const newer = { ...detailsKeys.keys, d2: Buffer.alloc(32, 7).toString('base64') };
  tests.secrets.detailsKeys = { current: 'd2', keys: newer };
  expect(await command('lock-again')).toEqual([
    '2 values locked again. The old key can be removed from the secrets file',
  ]);
  const left = await tests.own.look.query<{ name: string }>('SELECT name FROM customer_details');
  expect(left.rows.map(({ name }) => name.split('.')[0])).toEqual(['d2']);
  expect(await command('change-database')).toEqual(['Nothing to change']);
});
