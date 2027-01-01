import type { AddressInfo } from 'node:net';
import { join } from 'node:path';
import pg from 'pg';
import { readOpeningHours } from '../../shared/opening-hours.ts';
import { createServer } from '../http/server.ts';
import { systemClock, type Clock } from '../platform/clock.ts';
import { createClosedSwitch } from '../platform/closed-switch.ts';
import { checkDiskSettings } from '../platform/database.ts';
import { checkDatabaseFits, readChanges } from '../platform/migrations.ts';
import { codeOf, placeOf } from '../platform/problems.ts';
import { createRequestLimits } from '../platform/request-limits.ts';
import { readSenderState } from '../platform/sender-state.ts';
import { CannotStart, type Secrets, type Settings } from '../platform/settings.ts';
import { readText, writeWhole } from '../platform/small-files.ts';
import { createBell } from './bell.ts';
import { createComputer, type Computer } from './computer.ts';
import { createDailyJobs } from './daily-jobs.ts';
import { developersPage } from './developers-page.ts';
import { createFigures, sharesOf } from './figures.ts';
import { createParts, type AppParts } from './parts.ts';
import { createPracticeOrder } from './practice-order.ts';
import { createTrafficMeter } from './traffic.ts';
import { createWatcher } from './watcher.ts';

export interface RunningApp extends AppParts {
  /** Where it listens, on this computer only. The web server stands in front of it. */
  address: string;
  /** Daily jobs, the watcher and the developers' page. A timer calls this; tests call it themselves. */
  everyMinute(): Promise<void>;
  /** No new requests. Those that have begun get 10 seconds (NFR4.4). */
  stop(): Promise<void>;
}

export interface StartOptions {
  settings: Settings;
  secrets: Secrets;
  version: string;
  clock?: Clock;
  /** Tests look every minute by themselves, and without a real computer to watch. */
  withTimer?: boolean;
  computer?: Computer;
}

const MINUTE = 60_000;
const WEEK = 7 * 24 * 60 * MINUTE;
export const FINISH_WITHIN = 10_000;
export const DEVELOPERS_PAGE = 'developers.html';

/** Refuses a database that is older than this version, before anyone can use it. */
async function checkDatabase(address: string): Promise<void> {
  const client = new pg.Client({ connectionString: address, connectionTimeoutMillis: 5_000 });
  try {
    await client.connect();
  } catch {
    await client.end().catch(() => undefined);
    throw new CannotStart('The database does not answer, or refuses the sign-in');
  }
  try {
    await checkDatabaseFits(client, await readChanges());
  } finally {
    await client.end();
  }
}

export async function startApp(options: StartOptions): Promise<RunningApp> {
  const { settings, secrets, version, clock = systemClock, withTimer = true } = options;
  await checkDatabase(secrets.databaseAddress);

  // A limit can only be reached after the start, when the watcher is there.
  const parts = createParts({
    settings,
    secrets,
    clock,
    onLimitReached: (limit) => {
      watcher.noteLimit(limit);
    },
  });
  const { database, records, staff, ordering } = parts;
  const closedSwitch = createClosedSwitch(settings.stateFolder);
  const bell = createBell({
    stateFolder: settings.stateFolder,
    clock,
    version,
    records,
    sending:
      settings.alerts === null || secrets.alerts === null
        ? null
        : { settings: settings.alerts, secrets: secrets.alerts },
  });
  const figures = createFigures(join(settings.recordsFolder, 'figures'), clock.now(), () => {
    records.write({ event: 'fault', code: 'FIGURES_NOT_SAVED' });
  });
  const dailyJobs = createDailyJobs({
    database,
    clock,
    records,
    // U6 adds the daily removal of customers' details here, and the rewriting right after it.
    jobs: [
      {
        name: 'tidyUp',
        async run() {
          await database.change(async (change) => {
            await staff.tidy(change);
            await ordering.tidyReceipts(change);
          });
          records.tidy();
          figures.tidy(clock.now());
        },
      },
    ],
  });
  const { openingHoursFile, senderStateFile } = settings;
  const firstAddress = settings.addresses[0] ?? '';
  const computer = settings.watchComputer
    ? (options.computer ?? createComputer(firstAddress))
    : null;
  const watcher = createWatcher({
    clock,
    records,
    bell,
    figures,
    hours: () =>
      openingHoursFile === null ? undefined : readOpeningHours(readText(openingHoursFile) ?? ''),
    sender: () => (senderStateFile === null ? undefined : readSenderState(senderStateFile)),
    lateJobs: () => dailyJobs.late(),
    computer,
    traffic:
      computer === null ? null : createTrafficMeter(settings.stateFolder, clock, closedSwitch),
  });
  const practiceOrder = createPracticeOrder({
    database,
    ordering,
    clock,
    records,
    isWatched: () => watcher.isAlive() && !bell.hasUnsentAlert(),
    onAnswer: (answer) => {
      watcher.notePractice(answer);
    },
  });

  /** Nobody but the developers may use the app while temporary staff can sign in (R-20). */
  async function keepClosedForTemporaryStaff(): Promise<void> {
    if (closedSwitch.isClosed()) return;
    if (await database.oneReading((reading) => staff.temporaryStaffExist(reading))) {
      closedSwitch.close();
      records.write({ event: 'closedToVisitors' });
    }
  }

  async function writeDevelopersPage(): Promise<void> {
    const now = clock.now();
    const today = await database
      .oneReading((reading) => ordering.countsToday(reading))
      .catch(() => null);
    const page = developersPage({
      now,
      version,
      isClosed: closedSwitch.isClosed(),
      today,
      lastMonth: watcher.lastMonth(),
      lastWeek: sharesOf(figures.since(new Date(now.getTime() - WEEK))),
      sender: senderStateFile === null ? undefined : readSenderState(senderStateFile),
      ...bell.current(),
    });
    writeWhole(join(settings.stateFolder, DEVELOPERS_PAGE), page);
  }

  async function everyMinute(): Promise<void> {
    for (const work of [
      () => dailyJobs.runDue(),
      () => watcher.look(),
      keepClosedForTemporaryStaff,
      writeDevelopersPage,
    ]) {
      try {
        await work();
      } catch (error) {
        records.write({
          event: 'fault',
          job: 'everyMinute',
          code: codeOf(error),
          place: placeOf(error),
        });
      }
    }
  }

  let server;
  try {
    await checkDiskSettings(database);
    await keepClosedForTemporaryStaff();
    server = await createServer({
      ...parts,
      limits: createRequestLimits(),
      version,
      addresses: settings.addresses,
      behindWebServer: settings.behindWebServer,
      pagesFolder: settings.pagesFolder,
      practise: () => practiceOrder.ask(),
      onHandled: (request) => {
        watcher.noteRequest(request);
      },
    });
    await server.listen({ host: '127.0.0.1', port: settings.port });
  } catch (error) {
    await server?.close();
    await database.close();
    throw error;
  }
  const running = server;
  records.write({ event: 'started', version });

  let atWork: Promise<void> = Promise.resolve();
  const work = (): void => {
    atWork = everyMinute();
  };
  const timer = withTimer ? setInterval(work, MINUTE) : undefined;
  // A job that was missed while the app was off runs now.
  if (withTimer) work();

  let stopping: Promise<void> | undefined;
  async function finish(): Promise<void> {
    clearInterval(timer);
    let late: NodeJS.Timeout | undefined;
    const timeIsUp = new Promise<'late'>((done) => {
      late = setTimeout(done, FINISH_WITHIN, 'late');
    });
    const ended = (async () => {
      await running.close();
      await atWork;
      await database.close();
    })();
    const result = await Promise.race([ended, timeIsUp]);
    clearTimeout(late);
    if (result === 'late') running.server.closeAllConnections();
    records.write({ event: 'stopped', version });
  }

  const { port } = running.server.address() as AddressInfo;
  return {
    ...parts,
    address: `http://127.0.0.1:${port}`,
    everyMinute,
    stop: () => (stopping ??= finish()),
  };
}
