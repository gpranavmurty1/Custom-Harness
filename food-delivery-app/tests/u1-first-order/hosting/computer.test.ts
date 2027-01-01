import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { noteQuiet, noteStart, type NoteStart } from '../../../hosting/computer/note-start.ts';
import { ProgramFailed, runProgram } from '../../../hosting/computer/programs.ts';
import { setStaging, stagingMayRun } from '../../../hosting/computer/staging-hours.ts';
import { newKey } from '../../../server/platform/locker.ts';
import { readOpeningHours } from '../../../shared/opening-hours.ts';
import { createAmazonStandIn, type AmazonStandIn } from '../support/amazon.ts';
import { ALWAYS_OPEN, NEVER_OPEN } from '../support/running-app.ts';
import { createTestClock, MINUTE, SECOND, type TestClock } from '../support/test-clock.ts';

let folder: string;
let clock: TestClock;
let amazon: AmazonStandIn;
let on: NoteStart;

beforeEach(() => {
  folder = resolve(import.meta.dirname, '../../../.local', `computer-${newKey()}`);
  mkdirSync(folder, { recursive: true });
  clock = createTestClock();
  amazon = createAmazonStandIn(clock);
  const openingHoursFile = join(folder, 'hours.json');
  writeFileSync(openingHoursFile, JSON.stringify(ALWAYS_OPEN));
  on = {
    settings: {
      stateFolder: join(folder, 'state'),
      recordsFolder: join(folder, 'records'),
      openingHoursFile,
      alerts: {
        pagerDutyAddress: 'https://events.pagerduty.com/v2/enqueue',
        warningsAddress: 'https://sns.ap-south-1.amazonaws.com/',
        warningsRegion: 'ap-south-1',
        repairSteps: 'https://example.test/repair',
      },
    },
    secrets: {
      alerts: {
        pagerDutyKey: 'made-up',
        warningsTopic: 'made-up',
        amazonKeyId: 'made-up',
        amazonSecretKey: 'made-up',
      },
    },
    clock,
    version: '1.0.1',
    fetchIt: amazon.fetchIt,
  };
});
afterEach(() => {
  rmSync(folder, { recursive: true, force: true });
});

test('R-19: the fifth start in 10 minutes rings once, then the app waits before each try', async () => {
  const pauses: number[] = [];
  for (let start = 0; start < 7; start += 1) {
    pauses.push(await noteStart(on));
    clock.forward(30 * SECOND);
  }
  expect(pauses).toEqual([0, 0, 0, 0, 0, MINUTE, MINUTE]);
  expect(amazon.pagerDuty).toHaveLength(1);
  expect(amazon.pagerDuty[0]?.summary).toContain('The app keeps crashing');

  await noteQuiet(on);
  expect(amazon.pagerDuty).toHaveLength(1);
  clock.forward(10 * MINUTE);
  await noteQuiet(on);
  expect(amazon.pagerDuty.at(-1)?.action).toBe('resolve');
});

test('Ordinary restarts say nothing, and crashes while the restaurant is closed send an email', async () => {
  for (let start = 0; start < 8; start += 1) {
    expect(await noteStart(on)).toBe(0);
    clock.forward(3 * MINUTE);
  }
  expect(amazon.asked.concat(amazon.emails)).toEqual([]);
  writeFileSync(join(folder, 'hours.json'), JSON.stringify(NEVER_OPEN));
  for (let start = 0; start < 5; start += 1) await noteStart(on);
  expect(amazon.pagerDuty).toEqual([]);
  expect(amazon.emails[0]).toContain('The app keeps crashing');
});

test('With real customers, staging runs only while nobody can order', () => {
  const evening = readOpeningHours(
    JSON.stringify({ ...NEVER_OPEN, monday: [{ opens: '18:00', closes: '23:00' }] }),
  );
  const at = (time: string): Date => new Date(`2027-01-04T${time}:00+05:30`);
  for (const [time, mayRun] of [
    ['17:25', true],
    ['17:35', false],
    ['20:00', false],
    ['23:25', false],
    ['23:35', true],
  ] as const) {
    expect(stagingMayRun({ hours: evening, hasRealCustomers: true, at: at(time) }), time).toBe(
      mayRun,
    );
  }
  expect(stagingMayRun({ hours: null, hasRealCustomers: true, at: at('12:00') })).toBe(false);
  expect(stagingMayRun({ hours: null, hasRealCustomers: false, at: at('20:00') })).toBe(true);
});

test('Staging is started, or stopped together with its database, and never the live app', async () => {
  const ran: string[] = [];
  const run = (file: string, given: string[]): Promise<string> => {
    ran.push([file, ...given].join(' '));
    return Promise.resolve('');
  };
  await setStaging(true, run);
  await setStaging(false, run);
  expect(ran).toEqual([
    '/usr/bin/systemctl start food-staging-app.service',
    '/usr/bin/systemctl stop food-staging-app.service postgresql@18-staging.service',
  ]);
});

test('A program that fails, takes too long or does not exist is a fault with its last words', async () => {
  expect(await runProgram('/bin/echo', ['done'])).toBe('done\n');
  await expect(runProgram('/bin/sh', ['-c', 'echo why >&2; exit 3'])).rejects.toThrow('why');
  await expect(runProgram('/bin/sleep', ['5'], { within: 50 })).rejects.toThrow(ProgramFailed);
  await expect(runProgram('/not/there', [])).rejects.toThrow(ProgramFailed);
});
