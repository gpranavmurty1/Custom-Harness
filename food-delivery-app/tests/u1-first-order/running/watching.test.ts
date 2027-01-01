import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:https';
import type { AddressInfo } from 'node:net';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { refusal } from '../../../shared/refusals.ts';
import { COMMANDS } from '../../../server/commands/commands.ts';
import type { HandledRequest } from '../../../server/http/door.ts';
import { createClosedSwitch } from '../../../server/platform/closed-switch.ts';
import { newKey } from '../../../server/platform/locker.ts';
import { createRecords } from '../../../server/platform/records.ts';
import type { SenderState } from '../../../server/platform/sender-state.ts';
import type { RunningApp } from '../../../server/running/app.ts';
import type { Bell } from '../../../server/running/bell.ts';
import {
  askCertificate,
  createComputer,
  type ComputerNow,
} from '../../../server/running/computer.ts';
import { createFigures, measure, type Minute } from '../../../server/running/figures.ts';
import { createTrafficMeter } from '../../../server/running/traffic.ts';
import { createWatcher, type Watcher } from '../../../server/running/watcher.ts';
import { ASHA } from '../support/blocks.ts';
import { makeCertificate } from '../support/certificate.ts';
import { ORDER } from '../support/requests.ts';
import { ALWAYS_OPEN, createAppTests, NEVER_OPEN, type AppTests } from '../support/running-app.ts';
import { DAY, HOUR, MINUTE, SECOND } from '../support/test-clock.ts';

let tests: AppTests;
beforeEach(async () => {
  tests = await createAppTests();
});
afterEach(() => tests.close());

const place = (app: RunningApp, checkoutKey = newKey()): Promise<Response> =>
  tests.ask(app, 'placeOrder', { body: { ...ORDER, checkoutKey } });
const practise = async (app: RunningApp): Promise<unknown> => {
  const answer = await tests.ask(app, 'practiceOrder');
  return ((await answer.json()) as { answer: unknown }).answer;
};
const rung = (): { event_action: string; dedup_key: string; payload?: { summary: string } }[] =>
  tests.pagerDuty.received.map(({ body }) => JSON.parse(body) as never);
const emails = (): string[] =>
  tests.email.received.map(({ body }) => new URLSearchParams(body).get('Message') ?? '');

/** Breaks one saving step in the real database, or repairs it. */
const breakSaving = (table: string): Promise<unknown> =>
  tests.own.look.query(`
    CREATE OR REPLACE FUNCTION break_it() RETURNS trigger LANGUAGE plpgsql
      AS $$ BEGIN RAISE EXCEPTION 'Broken for ${ASHA.name}'; END $$;
    CREATE TRIGGER broken BEFORE INSERT ON ${table} FOR EACH ROW EXECUTE FUNCTION break_it()`);
const repairSaving = (table: string): Promise<unknown> =>
  tests.own.look.query(`DROP TRIGGER broken ON ${table}`);

test('NFR6.1: 60 practice orders use no order number, and nobody can see them', async () => {
  const app = await tests.start();
  for (let count = 0; count < 60; count += 1) {
    tests.clock.forward(30 * SECOND);
    if (count % 5 === 0) await app.everyMinute();
    expect(await practise(app)).toBe('yes');
  }
  const { rows } = await tests.own.look.query<{ last_at: Date; orders: number }>(
    'SELECT last_at, (SELECT count(*)::int FROM orders) AS orders FROM practice_order_mark',
  );
  expect(rows).toEqual([{ last_at: tests.clock.now(), orders: 0 }]);
  expect(await (await place(app)).json()).toMatchObject({ orderNumber: '1001' });
});

test('The practice order runs at most once in 30 seconds, and notices what is broken', async () => {
  const app = await tests.start();
  const mark = async (): Promise<unknown> =>
    (await tests.own.look.query<{ last_at: Date }>('SELECT last_at FROM practice_order_mark'))
      .rows[0]?.last_at;
  expect(await practise(app)).toBe('yes');
  const first = await mark();
  await breakSaving('customer_details');
  tests.clock.forward(29 * SECOND);
  expect(await practise(app)).toBe('yes');
  expect(await mark()).toEqual(first);
  tests.clock.forward(SECOND);
  expect(await practise(app)).toBe('no');
  await repairSaving('customer_details');
  tests.clock.forward(30 * SECOND);
  expect(await practise(app)).toBe('yes');

  // A disk that is full is noticed too, although the practice order itself is never saved.
  await breakSaving('practice_order_mark');
  tests.clock.forward(30 * SECOND);
  expect(await practise(app)).toBe('no');
  await repairSaving('practice_order_mark');
});

test('A check that says no is working, and a check that breaks is a fault', async () => {
  const app = await tests.start();
  let isBroken = false;
  app.ordering.addOrderCheck({
    name: 'openingHours',
    check() {
      if (isBroken) throw new Error('Broken');
      return [refusal('NOT_ALLOWED', 'We are closed.')];
    },
  });
  expect(await practise(app)).toBe('yes');
  for (let count = 0; count < 3; count += 1) expect((await place(app)).status).toBe(403);
  isBroken = true;
  tests.clock.forward(30 * SECOND);
  expect(await practise(app)).toBe('no');
  await app.everyMinute();
  expect(rung()).toEqual([]);
});

test('Two real faults ring once, a repeat with the same key does not count, and the end is told', async () => {
  const app = await tests.start();
  await breakSaving('customer_details');
  const sameKey = newKey();
  expect((await place(app, sameKey)).status).toBe(500);
  expect((await place(app, sameKey)).status).toBe(500);
  await expect.poll(emails).toHaveLength(1);
  expect(emails()[0]).toMatch(
    /^One order or staff action failed\. Since 7:00 pm in India\. Version 1\.2\.3/,
  );
  expect(rung()).toEqual([]);

  tests.clock.forward(9 * MINUTE);
  await place(app);
  await expect.poll(rung).toHaveLength(1);
  await place(app);
  await app.everyMinute();
  expect(rung()).toMatchObject([
    {
      event_action: 'trigger',
      dedup_key: 'app-realFaults',
      payload: { summary: expect.stringContaining('2 orders or staff actions failed') as string },
      links: [{ href: 'https://example.test/repair' }],
    },
  ]);
  await repairSaving('customer_details');
  tests.clock.forward(10 * MINUTE);
  await app.everyMinute();
  expect(rung().map((message) => message.event_action)).toEqual(['trigger', 'resolve']);
  expect(emails().at(-1)).toMatch(/^It works again/);

  // NFR6.7: what was being saved is in no record, alert or email.
  const written = JSON.stringify([tests.pagerDuty.received, tests.email.received, tests.records()]);
  for (const detail of Object.values(ASHA)) expect(written).not.toContain(detail);
  expect(tests.email.received[0]?.headers.authorization).toMatch(
    /^AWS4-HMAC-SHA256 Credential=made-up-id\/\d+\/ap-south-1\/sns\//,
  );
});

test('While an alert cannot be sent, the practice order answers no, so that someone else rings', async () => {
  const app = await tests.start();
  tests.pagerDuty.answerWith(500);
  await breakSaving('order_event');
  await place(app);
  await place(app);
  await expect.poll(() => tests.pagerDuty.received.length).toBeGreaterThan(0);
  await repairSaving('order_event');
  tests.clock.forward(30 * SECOND);
  expect(await practise(app)).toBe('no');

  // The alert is still waiting after a restart.
  await app.stop();
  const next = await tests.start();
  expect(await practise(next)).toBe('no');
  tests.pagerDuty.answerWith(202);
  await next.everyMinute();
  expect(await practise(next)).toBe('yes');
});

test('When the watcher has not looked for 5 minutes, the practice order answers no', async () => {
  const app = await tests.start();
  await app.everyMinute();
  tests.clock.forward(5 * MINUTE);
  expect(await practise(app)).toBe('yes');
  tests.clock.forward(MINUTE);
  expect(await practise(app)).toBe('no');
  await app.everyMinute();
  expect(await practise(app)).toBe('yes');
});

test('The developers’ page shows counts and measures, and nothing about a customer', async () => {
  const app = await tests.start();
  await place(app);
  await place(app);
  tests.clock.forward(MINUTE);
  await app.everyMinute();
  const page = readFileSync(join(tests.settings.stateFolder, 'developers.html'), 'utf8');
  expect(page).toContain('2 orders placed, 0 finished, 2 still open');
  expect(page).toContain('Version 1.2.3');
  expect(page).toContain('Fast answers, 7 days');
  for (const detail of ['1001', ...Object.values(ASHA)]) expect(page).not.toContain(detail);
});

/** The watcher alone, with a bell that only notes what it hears. */
interface Watching {
  watcher: Watcher;
  heard: string[];
  sender: SenderState;
  computer: ComputerNow;
  certificate: { endsAt: Date | null };
  late: string[];
  hours: { now: typeof NEVER_OPEN | null | undefined };
  request: (more?: Partial<HandledRequest>, times?: number) => void;
  minutes: (count: number) => Promise<void>;
}

function watch(): Watching {
  const { clock, settings } = tests;
  const heard: string[] = [];
  const open = new Set<string>();
  const bell: Bell = {
    ring(name) {
      if (!open.has(name)) heard.push(`ring ${name}`);
      open.add(name);
    },
    over(name) {
      if (open.delete(name)) heard.push(`over ${name}`);
    },
    warn(name) {
      if (!heard.includes(name)) heard.push(name);
    },
    send: () => Promise.resolve(),
    hasUnsentAlert: () => false,
    current: () => ({ alerts: [], warnings: [] }),
  };
  const sender: SenderState = {
    sentUpTo: null,
    waitingBytes: 0,
    fullBackupAt: clock.now().toISOString(),
    threwAwayAt: null,
  };
  const computer: ComputerNow = {
    memory: 0.5,
    processor: 0.1,
    disk: 0.3,
    emergencyMemoryUsed: false,
    stagingRuns: false,
    traffic: 0,
  };
  const certificate = { endsAt: new Date(clock.now().getTime() + 80 * DAY) as Date | null };
  const late: string[] = [];
  const hours: Watching['hours'] = { now: ALWAYS_OPEN as never };
  const records = createRecords(settings.recordsFolder, clock);
  const watcher = createWatcher({
    clock,
    records,
    bell,
    figures: createFigures(join(tests.folder, newKey()), clock.now(), () => undefined),
    hours: () => hours.now,
    sender: () => ({ ...sender, sentUpTo: sender.sentUpTo ?? clock.now().toISOString() }),
    lateJobs: () => Promise.resolve(late),
    computer: {
      look: () => Promise.resolve(computer),
      certificateEndsAt: () => Promise.resolve(certificate.endsAt),
    },
    traffic: null,
  });
  return {
    watcher,
    heard,
    sender,
    computer,
    certificate,
    late,
    hours,
    request(more = {}, times = 1) {
      for (let count = 0; count < times; count += 1) {
        watcher.noteRequest({
          kind: 'menu',
          result: 'done',
          milliseconds: 20,
          matters: false,
          device: 'one',
          ...more,
        });
      }
    },
    async minutes(count) {
      for (let minute = 0; minute < count; minute += 1) {
        clock.forward(MINUTE);
        await watcher.look();
      }
    },
  };
}

test('Each warning about requests comes at its line, and not before', async () => {
  const slow = watch();
  await slow.minutes(1);
  slow.request({}, 96);
  slow.request({ milliseconds: 1_200 }, 2);
  await slow.minutes(1);
  expect(slow.heard).toEqual([]);
  slow.request({ milliseconds: 1_200 }, 2);
  await slow.minutes(1);
  expect(slow.heard).toEqual(['slowAnswers']);

  const faults = watch();
  await faults.minutes(1);
  faults.request({ result: 'fault' }, 4);
  await faults.minutes(1);
  expect(faults.heard).toEqual([]);
  faults.request({ result: 'fault' });
  await faults.minutes(1);
  expect(faults.heard).toEqual(['manyFaults']);

  const late = watch();
  await late.minutes(1);
  late.request({ answerGap: 12 }, 480);
  late.request({ answerGap: 12.4 }, 15);
  await late.minutes(1);
  expect(late.heard).toEqual([]);
  late.request({ answerGap: 12.4 }, 5);
  await late.minutes(1);
  expect(late.heard).toEqual(['latePages']);

  const refused = watch();
  const no = { kind: 'placeOrder', result: 'refused', matters: true } as const;
  refused.request(no, 5);
  await refused.minutes(1);
  expect(refused.heard).toEqual([]);
  refused.request({ ...no, device: 'two' });
  refused.request({ ...no, result: 'done' });
  await refused.minutes(1);
  expect(refused.heard).toEqual([]);
  await refused.minutes(30);
  refused.request(no, 4);
  refused.request({ ...no, device: 'two' });
  await refused.minutes(1);
  expect(refused.heard).toEqual(['ordersOnlyRefused']);
});

test('Each warning about the computer, jobs and wrong passwords comes at its line', async () => {
  const { watcher, heard, computer, certificate, late, hours, minutes } = watch();
  Object.assign(computer, { memory: 0.76, processor: 0.61, disk: 0.61 });
  await minutes(59);
  expect(heard).toEqual([]);
  await minutes(1);
  expect(heard).toEqual(['memory', 'processor', 'disk']);

  heard.length = 0;
  Object.assign(computer, { processor: 0, disk: 0, memory: 0.9, stagingRuns: true });
  await minutes(61);
  expect(heard).toEqual([]);

  computer.emergencyMemoryUsed = true;
  await minutes(10);
  expect(heard).toEqual([]);
  await minutes(1);
  expect(heard).toEqual(['emergencyMemory']);

  heard.length = 0;
  Object.assign(computer, { emergencyMemoryUsed: false });
  certificate.endsAt = new Date(tests.clock.now().getTime() + 20 * DAY);
  await minutes(60);
  expect(heard).toEqual(['certificate']);

  heard.length = 0;
  late.push('tidyUp');
  hours.now = null;
  for (let count = 0; count < 10; count += 1) watcher.noteLimit({ kind: 'device' });
  await minutes(1);
  expect(heard).toEqual(['openingHours', 'latetidyUp']);
  watcher.noteLimit({ kind: 'device' });
  watcher.noteLimit({ kind: 'username', staffNumber: 3 });
  await minutes(1);
  expect(heard.slice(2)).toEqual(['blockedUsername', 'blockedDevices']);
});

test('Backups that stop ring, at any hour when too much is waiting', async () => {
  const { heard, sender, hours, minutes } = watch();
  await minutes(1);
  sender.sentUpTo = tests.clock.now().toISOString();
  await minutes(3);
  expect(heard).toEqual([]);
  await minutes(1);
  expect(heard).toEqual(['changesSentLate']);
  await minutes(2);
  expect(heard).toEqual(['changesSentLate', 'ring changesNotSent']);
  sender.sentUpTo = null;
  await minutes(1);
  expect(heard.at(-1)).toBe('over changesNotSent');

  hours.now = NEVER_OPEN;
  heard.length = 0;
  sender.sentUpTo = '2027-01-01T00:00:00Z';
  await minutes(1);
  expect(heard).toEqual(['changesNotSent']);
  sender.waitingBytes = 1_000_000_000;
  await minutes(1);
  sender.waitingBytes = 5_000_000_000;
  await minutes(1);
  expect(heard.slice(1)).toEqual(['ring manyChangesWaiting', 'ring changesThrownAway']);
  // Throwing them away empties the disk, but only a new full backup ends this.
  Object.assign(sender, { waitingBytes: 0, threwAwayAt: tests.clock.now().toISOString() });
  await minutes(1);
  expect(heard.at(-1)).toBe('over manyChangesWaiting');
  sender.fullBackupAt = new Date(tests.clock.now().getTime() + SECOND).toISOString();
  await minutes(1);
  expect(heard.at(-1)).toBe('over changesThrownAway');
});

test('Outside opening hours an alert is a warning, until 1 hour before opening', async () => {
  const { heard, hours, request, minutes } = watch();
  // Monday, 7 pm. It opens at 9 pm, and closes at 1 am on Tuesday.
  hours.now = { ...NEVER_OPEN, monday: [{ opens: '21:00', closes: '01:00' }] as never };
  const fault = { kind: 'placeOrder', result: 'fault', matters: true } as const;
  const twoFaults = (): void => {
    request({ ...fault, key: newKey() }, 1);
    request({ ...fault, key: newKey() }, 1);
  };
  twoFaults();
  expect(heard).toEqual(['oneFault', 'realFaults']);
  await minutes(55);
  twoFaults();
  expect(heard).toHaveLength(2);
  // It goes on, and opening is now less than an hour away.
  await minutes(5);
  expect(heard.at(-1)).toBe('ring realFaults');
  await minutes(6);
  expect(heard.at(-1)).toBe('over realFaults');
  tests.clock.set('2027-01-05T00:59:00+05:30');
  twoFaults();
  expect(heard.at(-1)).toBe('ring realFaults');
});

test('The same warning is not sent again for 6 hours, except for a blocked username', async () => {
  const app = await tests.start();
  await app.stop();
  const { createBell } = await import('../../../server/running/bell.ts');
  const { clock, settings, secrets } = tests;
  const bell = createBell({
    stateFolder: join(tests.folder, 'another'),
    clock,
    version: '1.2.3',
    records: createRecords(settings.recordsFolder, clock),
    sending:
      settings.alerts === null || secrets.alerts === null
        ? null
        : { settings: settings.alerts, secrets: secrets.alerts },
  });
  const both = async (): Promise<number> => {
    bell.warn('disk', 'The disk is filling up');
    bell.warn('blockedUsername', 'Staff member 3', { everyTime: true });
    await bell.send();
    return emails().length;
  };
  expect(await both()).toBe(2);
  clock.forward(6 * HOUR - MINUTE);
  expect(await both()).toBe(3);
  clock.forward(MINUTE);
  expect(await both()).toBe(5);
});

test('NFR4.1: figures count failed minutes, minutes without the app, and no minute twice', async () => {
  const at = (time: string): Date => new Date(`2027-01-04T${time}:00+05:30`);
  const minute = (time: string, more: Partial<Minute> = {}): Minute => ({
    minute: `2027-01-04T${time}`,
    open: true,
    failed: false,
    requests: 10,
    slow: 1,
    faults: 0,
    gaps: 4,
    lateGaps: 1,
    ...more,
  });
  // 19:02 is missing: the app was off. 19:05 failed while the restaurant was closed.
  const minutes = [
    minute('19:00'),
    minute('19:01', { failed: true }),
    minute('19:03'),
    minute('19:04'),
    minute('19:05', { open: false, failed: true }),
  ];
  const span = { minutes, from: at('19:00'), to: at('19:06'), hours: ALWAYS_OPEN };
  expect(measure(span)).toEqual({ openMinutes: 5, failedMinutes: 2, orderingWorks: 0.6 });
  const failedOutside = new Set(['2027-01-04T19:01', '2027-01-04T19:03', '2027-01-04T19:05']);
  expect(measure({ ...span, failedOutside }).failedMinutes).toBe(3);

  const { settings, secrets, clock, folder } = tests;
  const figures = createFigures(join(settings.recordsFolder, 'figures'), clock.now(), () => {
    throw new Error('Not saved');
  });
  for (const one of minutes) figures.add(one);
  clock.set('2027-02-03T10:00:00+05:30');
  const list = join(folder, 'failed-minutes.txt');
  writeFileSync(list, [...failedOutside].join('\n'));
  const command = COMMANDS['monthly-figures'];
  const lines = (await command?.run({ settings, secrets, clock }, ['2027-01', list])) ?? [];
  // January has 44,640 minutes. Only four of them went well: 19:00 and 19:04, and none twice.
  expect(lines[1]).toContain('44637 of 44639 open minutes failed');
  expect(lines[1]).not.toContain('inside only');
  expect(lines.slice(2, 5)).toEqual([
    'Fast answers: 90.00% (target 95%)',
    'Fresh pages: 75.00% (target 95%)',
    'Faults: 0.00% (target below 1%)',
  ]);
  await expect(
    Promise.resolve().then(() => command?.run({ settings, secrets, clock }, ['January'])),
  ).rejects.toThrow(/like this: 2027-01/);
});

test('NFR13.3: traffic is added up over restarts, and visitors are kept out at 90%, once', () => {
  const { clock, settings } = tests;
  const closed = createClosedSwitch(settings.stateFolder);
  const GB = 1_000_000_000;
  const first = createTrafficMeter(settings.stateFolder, clock, closed);
  expect(first.note(400 * GB)).toEqual({ used: 0.4, justClosed: false });
  // The computer started again, and counts from the beginning.
  const second = createTrafficMeter(settings.stateFolder, clock, closed);
  expect(second.note(100 * GB)).toEqual({ used: 0.5, justClosed: false });
  expect(second.note(500 * GB)).toEqual({ used: 0.9, justClosed: true });
  expect(closed.isClosed()).toBe(true);
  // Someone decided to open again.
  closed.open();
  expect(second.note(510 * GB).justClosed).toBe(false);
  expect(closed.isClosed()).toBe(false);
  clock.set('2027-02-01T12:00:00+05:30');
  expect(second.note(520 * GB)).toEqual({ used: 0.01, justClosed: false });
});

test('The computer is read from the files of its system, and the certificate from the web server', async () => {
  const root = join(tests.folder, 'computer');
  const write = (path: string, text: string): void => {
    mkdirSync(join(root, path, '..'), { recursive: true });
    writeFileSync(join(root, path), text);
  };
  write(
    'proc/meminfo',
    'MemTotal: 1000000 kB\nMemAvailable: 250000 kB\nSwapTotal: 500000 kB\nSwapFree: 400000 kB\n',
  );
  write('proc/stat', 'cpu  100 0 100 700 100 0 0 0 0 0\ncpu0 1 1 1 1\n');
  write(
    'proc/net/dev',
    'Inter-| Receive | Transmit\n face |bytes\n    lo: 999 1 0 0 0 0 0 0 999 1 0 0 0 0 0 0\n  ens5: 1000 1 0 0 0 0 0 0 5000 1 0 0 0 0 0 0\n',
  );
  const computer = createComputer('https://order.example.test', root);
  expect(await computer.look()).toMatchObject({
    memory: 0.75,
    processor: 0.2,
    emergencyMemoryUsed: true,
    stagingRuns: false,
    traffic: 6000,
  });
  write('proc/stat', 'cpu  180 0 100 720 100 0 0 0 0 0\n');
  mkdirSync(join(root, 'sys/fs/cgroup/food.slice/food-staging.slice/food-staging-app.service'), {
    recursive: true,
  });
  expect(await computer.look()).toMatchObject({ processor: 0.8, stagingRuns: true });
  rmSync(root, { recursive: true });
  await expect(computer.look()).rejects.toThrow();

  const web = createServer(await makeCertificate('order.example.test', 10));
  await new Promise<void>((ready) => web.listen(0, '127.0.0.1', ready));
  const address = new URL(`https://order.example.test:${(web.address() as AddressInfo).port}`);
  const endsAt = await askCertificate(address);
  expect((endsAt?.getTime() ?? 0) - Date.now()).toBeGreaterThan(9 * DAY);
  expect((endsAt?.getTime() ?? 0) - Date.now()).toBeLessThan(11 * DAY);
  await new Promise((done) => web.close(done));
  expect(await askCertificate(address)).toBeNull();
});
