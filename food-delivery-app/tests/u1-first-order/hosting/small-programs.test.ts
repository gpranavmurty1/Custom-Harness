import { beforeEach, expect, test } from 'vitest';
import { minutesInSpan } from '../../../shared/india-time.ts';
import { cleaning } from '../../../hosting/small-programs/cleaning.ts';
import { dailyCheck } from '../../../hosting/small-programs/daily-check.ts';
import { door } from '../../../hosting/small-programs/door.ts';
import { minuteCheck } from '../../../hosting/small-programs/minute-check.ts';
import { PARAMETERS, type On } from '../../../hosting/small-programs/surroundings.ts';
import { createAmazonStandIn, SURROUNDINGS, type AmazonStandIn } from '../support/amazon.ts';
import { ALWAYS_OPEN, NEVER_OPEN } from '../support/running-app.ts';
import { createTestClock, DAY, HOUR, MINUTE, type TestClock } from '../support/test-clock.ts';

let clock: TestClock;
let amazon: AmazonStandIn;
let on: On;

beforeEach(() => {
  clock = createTestClock();
  amazon = createAmazonStandIn(clock);
  on = { surroundings: SURROUNDINGS, now: () => clock.now(), fetchIt: amazon.fetchIt };
});

// --- The door ---------------------------------------------------------------------------------------

const WEB = [80, 443].map((port) => ({ fromPort: port, toPort: port, state: 'open' }));
const portsSet = () =>
  amazon.lightsail
    .filter(({ what }) => what === 'PutInstancePublicPorts')
    .map(({ body }) => body.portInfos as { fromPort: number; cidrs: string[] }[]);

test('NFR7.6: the door opens port 22 for one address only, and never anything else', async () => {
  await door({ open: '203.0.113.5' }, on);
  expect(portsSet()).toEqual([
    [
      expect.objectContaining({ fromPort: 80, toPort: 80 }),
      expect.objectContaining({ fromPort: 443, toPort: 443 }),
      {
        fromPort: 22,
        toPort: 22,
        protocol: 'tcp',
        cidrs: ['203.0.113.5/32'],
        ipv6Cidrs: [],
      },
    ],
  ]);
  for (const open of ['0.0.0.0/0', '203.0.113.0/24', '::/0', 'example.test', '']) {
    await expect(door({ open }, on)).rejects.toThrow('Give one internet address');
  }
  expect(portsSet()).toHaveLength(1);
});

test('NFR7.6: the door closes after 2 hours, and at once when nobody knows since when it is open', async () => {
  const openedAt = clock.now().getTime() / 1000;
  amazon.answers.lightsail = {
    GetInstancePortStates: {
      portStates: [...WEB, { fromPort: 22, toPort: 22, state: 'open' }],
    },
    GetOperationsForResource: {
      operations: [
        { operationType: 'PutInstancePublicPorts', createdAt: openedAt, status: 'Succeeded' },
        { operationType: 'RebootInstance', createdAt: openedAt + 9_000, status: 'Succeeded' },
      ],
    },
  };
  clock.forward(2 * HOUR - MINUTE);
  await door({}, on);
  expect(portsSet()).toHaveLength(0);
  clock.forward(MINUTE);
  expect(await door({}, on)).toContain('The door is closed');
  expect(
    portsSet()
      .at(-1)
      ?.map(({ fromPort }) => fromPort),
  ).toEqual([80, 443]);

  amazon.answers.lightsail.GetOperationsForResource = {};
  await door({}, on);
  expect(portsSet()).toHaveLength(2);
  expect(amazon.emails).toEqual([]);
});

test('A port that should never be open is closed at once, with a warning', async () => {
  amazon.answers.lightsail = {
    GetInstancePortStates: {
      portStates: [...WEB, { fromPort: 5432, toPort: 5432, state: 'open' }],
    },
    GetOperationsForResource: {
      operations: [
        {
          operationType: 'PutInstancePublicPorts',
          createdAt: clock.now().getTime() / 1000,
          status: 'Succeeded',
        },
      ],
    },
  };
  await door({}, on);
  expect(
    portsSet()
      .at(-1)
      ?.map(({ fromPort }) => fromPort),
  ).toEqual([80, 443]);
  expect(amazon.emails[0]).toContain('A port was open that should never be');
});

test("The door warns once when the processor's savings fall below 40%", async () => {
  const savings = (...values: number[]): void => {
    amazon.answers.lightsail = {
      GetInstancePortStates: { portStates: WEB },
      GetInstanceMetricData: {
        metricData: values.map((average, index) => ({ average, timestamp: index })),
      },
    };
  };
  savings(55, 41);
  await door({}, on);
  expect(amazon.emails).toEqual([]);
  savings(41, 39);
  await door({}, on);
  savings(39, 35);
  await door({}, on);
  expect(amazon.emails).toHaveLength(1);
  expect(amazon.emails[0]).toContain('39%');
});

// --- Cleaning and the daily check -------------------------------------------------------------------

const ago = (time: number): Date => new Date(clock.now().getTime() - time);
const namesIn = (storage: string): string[] => amazon.files(storage).map(({ name }) => name);

test('NFR9.2: cleaning deletes every overdue version for good, also hidden ones', async () => {
  amazon.put('backups', 'full/old/database.tar.gz.age', 'first', ago(8 * DAY + MINUTE));
  amazon.put('backups', 'full/old/database.tar.gz.age', 'second', ago(8 * DAY + MINUTE));
  amazon.files('backups').push({
    name: 'full/old/database.tar.gz.age',
    version: 'marker',
    at: ago(DAY),
    content: Buffer.alloc(0),
    isMarker: true,
    lockedUntil: null,
  });
  for (let day = 0; day < 7; day += 1) {
    amazon.put('backups', `full/day-${day}/database.tar.gz.age`, 'new', ago(day * DAY));
  }
  amazon.put('records', 'visits/old.jsonl.gz.age', 'old', ago(9 * DAY));
  expect(await cleaning(on)).toEqual({ deleted: 4, locked: 0 });
  expect(namesIn('backups')).toHaveLength(7);
  expect(namesIn('backups').some((name) => name.includes('old'))).toBe(false);
  expect(namesIn('records')).toEqual([]);
});

test('A copy that a holder keeps longer stays, and the others are still deleted', async () => {
  amazon.put('backups', 'full/a/kept', 'kept', ago(10 * DAY), 30);
  amazon.put('backups', 'full/b/over', 'over', ago(10 * DAY));
  expect(await cleaning(on)).toEqual({ deleted: 1, locked: 1 });
  expect(namesIn('backups')).toEqual(['full/a/kept']);
  amazon.broken.add('storage');
  await expect(cleaning(on)).rejects.toThrow('fetch failed');
});

function fullCopy(at: Date, size: number, isFinished = true): void {
  const stamp = at.toISOString();
  amazon.put('backups', `full/${stamp}/database.tar.gz.age`, Buffer.alloc(size), at);
  if (isFinished) amazon.put('backups', `full/${stamp}/finished.json`, '{}', at);
}

test('NFR5.3: the daily check reports the newest finished backup, and reads no contents', async () => {
  clock.set('2027-01-05T06:30:00+05:30');
  fullCopy(new Date('2027-01-04T05:20:00+05:30'), 1000);
  fullCopy(new Date('2027-01-05T05:20:00+05:30'), 900);
  const report = await dailyCheck(on);
  expect(report).toEqual({
    at: clock.now().toISOString(),
    newestFullBackupAt: '2027-01-04T23:50:00.000Z',
    problems: [],
  });
  expect(JSON.parse(amazon.parameters.get(PARAMETERS.report) ?? '')).toEqual(report);
  expect(amazon.emails).toEqual([]);
});

test('The daily check finds a missing, a much smaller and an overdue backup, but not one kept on purpose', async () => {
  clock.set('2027-01-05T06:30:00+05:30');
  fullCopy(new Date('2027-01-03T05:20:00+05:30'), 1000);
  fullCopy(new Date('2027-01-04T05:20:00+05:30'), 400);
  fullCopy(new Date('2027-01-05T05:20:00+05:30'), 1000, false);
  amazon.put('backups', 'changes/1/overdue', 'x', ago(8 * DAY + 13 * HOUR));
  amazon.put('backups', 'changes/1/only-just', 'x', ago(8 * DAY + 11 * HOUR));
  amazon.put('backups', 'changes/1/on-purpose', 'x', ago(20 * DAY), 40);
  const { problems, newestFullBackupAt } = await dailyCheck(on);
  expect(newestFullBackupAt).toBe('2027-01-03T23:50:00.000Z');
  expect(problems).toEqual([
    "Today's full backup has not arrived",
    'The newest full backup is less than half as large as the one before',
    '1 backup files should have been deleted more than 12 hours ago',
  ]);
});

// --- The minute check -------------------------------------------------------------------------------

function prepareMinuteCheck(hours: object = ALWAYS_OPEN): void {
  amazon.parameters.set(PARAMETERS.memory, '{}');
  amazon.parameters.set(PARAMETERS.hours, JSON.stringify(hours));
  amazon.parameters.set(PARAMETERS.pagerDutyKey, 'made-up-key');
  reportToday();
}
function reportToday(problems: string[] = []): void {
  const report = {
    at: clock.now().toISOString(),
    newestFullBackupAt: clock.now().toISOString(),
    problems,
  };
  amazon.parameters.set(PARAMETERS.report, JSON.stringify(report));
}
async function minutes(count: number): Promise<boolean[]> {
  const finished: boolean[] = [];
  for (let minute = 0; minute < count; minute += 1) {
    finished.push((await minuteCheck(on)).finished);
    clock.forward(MINUTE);
  }
  return finished;
}
const rung = (): string[] =>
  amazon.pagerDuty.filter(({ action }) => action === 'trigger').map(({ name }) => name);
const appIsDown = (): void => {
  amazon.answers.works = () => new Response('<h1>Please call us</h1>', { status: 503 });
};
const appWorks = (): void => {
  amazon.answers.works = () => Response.json({ answer: 'yes', version: '1.0.1' });
};

test('NFR6.1: three failed checks in a row ring once, and it is over when ordering works again', async () => {
  prepareMinuteCheck();
  appIsDown();
  await minutes(2);
  appWorks();
  await minutes(1);
  appIsDown();
  await minutes(2);
  expect(rung()).toEqual([]);
  await minutes(4);
  expect(rung()).toEqual(['minute-check-ordering']);
  appWorks();
  await minutes(2);
  expect(amazon.pagerDuty.at(-1)).toMatchObject({
    action: 'resolve',
    name: 'minute-check-ordering',
  });
  expect(amazon.emails.filter((words) => words.startsWith('It works again'))).toHaveLength(1);
});

test('While the restaurant is closed, a fault is a warning by email', async () => {
  prepareMinuteCheck(NEVER_OPEN);
  appIsDown();
  await minutes(10);
  expect(rung()).toEqual([]);
  expect(amazon.emails).toHaveLength(1);
  // Hours that cannot be understood must not keep an alert from ringing.
  amazon.parameters.set(PARAMETERS.hours, 'soon');
  await minutes(1);
  expect(rung()).toEqual(['minute-check-ordering']);
});

test('R-05: without PagerDuty the check does not say "finished", keeps the alert, and sends it later', async () => {
  prepareMinuteCheck();
  expect(await minutes(1)).toEqual([true]);
  amazon.broken.add('pagerDuty');
  // Nothing has to be sent, and the access was tested less than an hour ago.
  expect(await minutes(59)).toEqual(Array(59).fill(true));
  expect(await minutes(3)).toEqual([false, false, false]);
  appIsDown();
  expect(await minutes(4)).toEqual([false, false, false, false]);
  expect(amazon.metrics).toHaveLength(60);
  amazon.broken.clear();
  expect(await minutes(1)).toEqual([true]);
  expect(rung()).toEqual(['minute-check-ordering']);
  amazon.broken.add('emails');
  appWorks();
  expect(await minutes(1)).toEqual([false]);
});

test('A missing backup report is a warning at 7:30, and 48 hours without a full backup ring', async () => {
  clock.set('2027-01-05T06:30:00+05:30');
  prepareMinuteCheck(NEVER_OPEN);
  reportToday(['The newest full backup is less than half as large as the one before']);
  await minutes(3);
  expect(amazon.emails).toHaveLength(1);
  expect(amazon.emails[0]).toContain('half as large');
  clock.set('2027-01-06T07:28:00+05:30');
  await minutes(2);
  expect(amazon.emails).toHaveLength(1);
  await minutes(1);
  expect(amazon.emails[1]).toContain("This morning's report about the backups is missing");
  clock.set('2027-01-07T06:31:00+05:30');
  await minutes(1);
  expect(rung()).toEqual(['minute-check-fullBackup']);
});

test('R-21: failed minutes are emailed when the month is over, as the monthly figures need them', async () => {
  prepareMinuteCheck(NEVER_OPEN);
  appIsDown();
  await minutes(3);
  appWorks();
  await minutes(1);
  appIsDown();
  await minutes(1);
  appWorks();
  clock.set('2027-02-01T00:00:00+05:30');
  await minutes(1);
  const [words = '', lines = ''] =
    amazon.emails.find((one) => one.startsWith('Failed minutes'))?.split('\n\n') ?? [];
  expect(words).toContain('2027-01');
  expect(lines.split('\n').flatMap((span) => minutesInSpan(span))).toEqual([
    '2027-01-04T19:00',
    '2027-01-04T19:01',
    '2027-01-04T19:02',
    '2027-01-04T19:04',
  ]);
});

test('The practice alert rings on the first Monday at 10:00 in India, once', async () => {
  clock.set('2027-01-04T09:59:00+05:30');
  prepareMinuteCheck();
  await minutes(1);
  expect(rung()).toEqual([]);
  await minutes(3);
  expect(rung()).toEqual(['minute-check-practice']);
  clock.set('2027-01-04T12:00:00+05:30');
  await minutes(2);
  clock.set('2027-01-11T10:00:00+05:30');
  reportToday();
  await minutes(2);
  expect(rung()).toEqual(['minute-check-practice']);
  expect(amazon.pagerDuty.filter(({ name }) => name === 'minute-check-practice')).toHaveLength(2);
});

test('What the minute check remembers always fits into 4 KB, however bad the month is', async () => {
  prepareMinuteCheck();
  amazon.broken.add('emails');
  amazon.broken.add('pagerDuty');
  for (let round = 0; round < 250; round += 1) {
    appIsDown();
    await minutes(1);
    appWorks();
    await minutes(1);
  }
  expect(Buffer.byteLength(amazon.parameters.get(PARAMETERS.memory) ?? '')).toBeLessThan(4096);
});
