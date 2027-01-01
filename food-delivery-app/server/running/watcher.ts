import type { WorkingAnswer } from '../../shared/answers.ts';
import { showTime } from '../../shared/india-time.ts';
import {
  isOpen,
  mayRing,
  openMinutesInAWeek,
  type OpeningHours,
} from '../../shared/opening-hours.ts';
import { FRESH_GAP } from './figures.ts';
import type { LimitReached } from '../blocks/staff/index.ts';
import type { HandledRequest } from '../http/door.ts';
import type { Clock } from '../platform/clock.ts';
import { codeOf, placeOf } from '../platform/problems.ts';
import type { Records } from '../platform/records.ts';
import type { SenderState } from '../platform/sender-state.ts';
import type { Bell } from './bell.ts';
import type { Computer } from './computer.ts';
import {
  beginningOf,
  measure,
  minuteOf,
  sumUp,
  type Figures,
  type Measures,
  type Minute,
} from './figures.ts';
import type { TrafficMeter } from './traffic.ts';

/**
 * Looks every minute at how the app is doing, and speaks up before a target is missed
 * (observability-design.md and monitoring-design.md).
 */
export interface Watcher {
  noteRequest(request: HandledRequest): void;
  noteLimit(limit: LimitReached): void;
  notePractice(answer: WorkingAnswer['answer']): void;
  /** Once a minute. */
  look(): Promise<void>;
  /** The last complete look was at most 5 minutes ago. */
  isAlive(): boolean;
  /** Ordering in the last 30 days. Worked out once an hour, because it goes through every minute. */
  lastMonth(): Measures | null;
}

export interface WatcherParts {
  clock: Clock;
  records: Records;
  bell: Bell;
  figures: Figures;
  /** Undefined: there is no file, so nobody has set hours yet. Null: the file cannot be understood. */
  hours: () => OpeningHours | null | undefined;
  /** Undefined where no backups are made. Null: the sender has not said anything that can be read. */
  sender: () => SenderState | null | undefined;
  lateJobs: () => Promise<string[]>;
  /** Only where the computer is the app's own. */
  computer: Computer | null;
  traffic: TrafficMeter | null;
}

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const GIGABYTE = 1_000_000_000;

/** Where a warning or an alert begins. */
export const LINES = {
  faultsForAlert: 2,
  faultsWithin: 10 * MINUTE,
  faultShare: 0.005,
  faultsInHour: 5,
  slowShare: 0.03,
  slowRequests: 20,
  slowWithin: 15 * MINUTE,
  gapShare: 0.03,
  gaps: 500,
  refusedTries: 5,
  refusedDevices: 2,
  refusedWithin: 30 * MINUTE,
  sentWarn: 3 * MINUTE,
  sentAlert: 5 * MINUTE,
  waiting: GIGABYTE,
  waitingFull: 5 * GIGABYTE,
  memory: 0.75,
  processor: 0.6,
  disk: 0.6,
  emergencyMinutes: 10,
  blockedDevices: 10,
  certificate: 21 * DAY,
  /** Half of the 0.5% that may fail (NFR4.1). */
  failedShare: 0.0025,
  watcherAlive: 5 * MINUTE,
} as const;

const SLOW_AFTER = 1_000;
const LONGEST_GAP_TO_FILL = 3;
const MOST_TRIES = 1_000;

type Count = Omit<Minute, 'minute' | 'open'>;
const nothing = (): Count => ({
  failed: false,
  requests: 0,
  slow: 0,
  faults: 0,
  gaps: 0,
  lateGaps: 0,
});

export function createWatcher(parts: WatcherParts): Watcher {
  const { clock, records, bell, figures, computer, traffic } = parts;
  const now = (): number => clock.now().getTime();

  let count = nothing();
  /** The start of the first minute that has no line yet. The minute of the start itself never gets one. */
  let nextMinute = Math.floor(now() / MINUTE) * MINUTE + MINUTE;
  let realFaults: { at: number; key: string | undefined }[] = [];
  let orderTries: { at: number; device: string; accepted: boolean }[] = [];
  let blockedDevices: number[] = [];
  let lastLook = now();
  let isLooking = false;
  let month: { at: number; measures: Measures } | null = null;
  let nextCertificateCheck = 0;
  /** The last looks at the computer, newest last. */
  const memory: number[] = [];
  const processor: number[] = [];
  const disk: number[] = [];
  let emergencyMinutes = 0;

  const hours = (): OpeningHours | null => parts.hours() ?? null;

  /** Rings while the restaurant is open or opens within the hour. Otherwise it is a warning. */
  function alert(name: string, isTrue: boolean, words: string, anyHour = false): void {
    if (!isTrue) bell.over(name);
    else if (anyHour || mayRing(hours(), clock.now())) bell.ring(name, words);
    else bell.warn(name, words);
  }
  function warn(name: string, isTrue: boolean, words: string): void {
    if (isTrue) bell.warn(name, words);
  }

  function lookAtFaults(): void {
    const oldest = now() - LINES.faultsWithin;
    realFaults = realFaults.filter(({ at }) => at > oldest);
    alert(
      'realFaults',
      realFaults.length >= LINES.faultsForAlert,
      `${LINES.faultsForAlert} orders or staff actions failed within 10 minutes`,
    );
  }

  /** One line for each minute that has ended. Also when the timer came a little late. */
  function writeMinutes(): void {
    const current = Math.floor(now() / MINUTE) * MINUTE;
    const missing = (current - nextMinute) / MINUTE;
    if (missing < 1) return;
    // After a longer pause, such as a sleeping computer, the minutes in between stay missing.
    if (missing > LONGEST_GAP_TO_FILL) nextMinute = current - MINUTE;
    const last = current - MINUTE;
    for (let at = nextMinute; at <= last; at += MINUTE) {
      const start = new Date(at);
      figures.add({
        minute: minuteOf(start),
        open: isOpen(hours(), start),
        ...(at === last ? count : { ...nothing(), failed: count.failed }),
      });
    }
    count = nothing();
    nextMinute = current;
  }

  function lookAtRequests(): void {
    const since = (span: number): ReturnType<typeof sumUp> =>
      sumUp(figures.since(new Date(now() - span)));
    const hour = since(HOUR);
    warn(
      'manyFaults',
      hour.faults >= LINES.faultsInHour && hour.faults > hour.requests * LINES.faultShare,
      `${hour.faults} of ${hour.requests} requests failed within an hour`,
    );
    const quarter = since(LINES.slowWithin);
    warn(
      'slowAnswers',
      quarter.requests >= LINES.slowRequests && quarter.slow > quarter.requests * LINES.slowShare,
      `${quarter.slow} of ${quarter.requests} requests took over 1 second within 15 minutes`,
    );
    const day = since(DAY);
    warn(
      'latePages',
      day.gaps >= LINES.gaps && day.lateGaps > day.gaps * LINES.gapShare,
      `${day.lateGaps} of ${day.gaps} page refreshes in a day came more than ${FRESH_GAP} seconds after the last one`,
    );
  }

  function lookAtOrderTries(): void {
    const oldest = now() - LINES.refusedWithin;
    orderTries = orderTries.filter(({ at }) => at > oldest);
    const devices = new Set(orderTries.map(({ device }) => device));
    warn(
      'ordersOnlyRefused',
      orderTries.length >= LINES.refusedTries &&
        devices.size >= LINES.refusedDevices &&
        !orderTries.some(({ accepted }) => accepted),
      `${orderTries.length} tries to order were refused within 30 minutes, and none was accepted`,
    );
  }

  function lookAtBackups(): void {
    const sender = parts.sender();
    if (sender === undefined) return;
    const time = (value: string | null | undefined): number =>
      value === null || value === undefined ? 0 : new Date(value).getTime();
    const age = now() - time(sender?.sentUpTo);
    const isStopped = age > LINES.sentAlert;
    alert('changesNotSent', isStopped, 'The newest change was sent more than 5 minutes ago');
    warn(
      'changesSentLate',
      age > LINES.sentWarn && !isStopped,
      'The newest change was sent more than 3 minutes ago',
    );
    if (sender === null) return;
    alert(
      'manyChangesWaiting',
      sender.waitingBytes >= LINES.waiting,
      'More than 1 GB of changes is waiting to be sent',
      true,
    );
    alert(
      'changesThrownAway',
      sender.waitingBytes >= LINES.waitingFull ||
        time(sender.threwAwayAt) > time(sender.fullBackupAt),
      'Waiting changes reached 5 GB and are thrown away. Only a new full backup makes a restore safe again',
      true,
    );
  }

  async function lookAtComputer(): Promise<void> {
    if (computer === null) return;
    const seen = await computer.look();
    const forAnHour = (values: number[], value: number, line: number): boolean => {
      values.push(value);
      if (values.length > 60) values.shift();
      return values.length === 60 && values.reduce((sum, one) => sum + one, 0) / 60 > line;
    };
    if (seen.stagingRuns) memory.length = 0;
    else {
      warn(
        'memory',
        forAnHour(memory, seen.memory, LINES.memory),
        'Memory was above 75% for 1 hour',
      );
    }
    warn(
      'processor',
      forAnHour(processor, seen.processor, LINES.processor),
      'The processor was above 60% for 1 hour',
    );
    warn('disk', forAnHour(disk, seen.disk, LINES.disk), 'The disk was above 60% for 1 hour');
    emergencyMinutes = seen.emergencyMemoryUsed ? emergencyMinutes + 1 : 0;
    warn(
      'emergencyMemory',
      emergencyMinutes > LINES.emergencyMinutes,
      'Emergency memory was used for more than 10 minutes',
    );
    if (traffic !== null) {
      const { used, justClosed } = traffic.note(seen.traffic);
      warn('traffic', used >= 0.5, "Half of the month's traffic is used");
      if (justClosed) {
        bell.ring(
          'trafficClosed',
          "90% of the month's traffic is used. Visitors now see only the plain page, until someone decides",
        );
      } else if (!traffic.isClosed()) bell.over('trafficClosed');
    }
    if (now() >= nextCertificateCheck) {
      nextCertificateCheck = now() + HOUR;
      const endsAt = await computer.certificateEndsAt();
      warn('certificateUnknown', endsAt === null, 'The certificate could not be checked');
      warn(
        'certificate',
        endsAt !== null && endsAt.getTime() - now() < LINES.certificate,
        `The certificate ends on ${endsAt === null ? '' : showTime(endsAt, clock.now())}`,
      );
    }
  }

  function lookAtMonth(): void {
    if (month !== null && now() - month.at < HOUR) return;
    const from = new Date(now() - 30 * DAY);
    const minutes = figures.since(from);
    const beginning = beginningOf(minutes);
    if (beginning === undefined) return;
    const measures = measure({ minutes, from: beginning, to: clock.now(), hours: hours() });
    month = { at: now(), measures };
    const usual = (openMinutesInAWeek(hours()) / 7) * 30;
    warn(
      'halfOfFailureTime',
      measures.failedMinutes > 0 && measures.failedMinutes > usual * LINES.failedShare,
      `Half of the failure time allowed for a month is used: ${measures.failedMinutes} minutes`,
    );
  }

  async function lookAtTheRest(): Promise<void> {
    warn(
      'openingHours',
      parts.hours() === null,
      'The file with the opening hours cannot be understood. The app counts as always open',
    );
    const hourAgo = now() - HOUR;
    blockedDevices = blockedDevices.filter((at) => at > hourAgo);
    warn(
      'blockedDevices',
      blockedDevices.length > LINES.blockedDevices,
      'More than 10 devices reached their limit of wrong passwords within an hour',
    );
    const notWritten = records.takeFailures();
    warn('recordsNotWritten', notWritten > 0, `${notWritten} records could not be written`);
    for (const job of await parts.lateJobs()) {
      warn(`late${job}`, true, `The daily job "${job}" has not finished today`);
    }
  }

  return {
    noteRequest({ kind, result, milliseconds, matters, key, device, answerGap }) {
      // Our own check is not a visitor.
      if (kind === 'practiceOrder') return;
      count.requests += 1;
      if (milliseconds > SLOW_AFTER) count.slow += 1;
      if (answerGap !== undefined) {
        count.gaps += 1;
        if (answerGap > FRESH_GAP) count.lateGaps += 1;
      }
      const isTry = result === 'done' || result === 'refused' || result === 'notUnderstood';
      if (kind === 'placeOrder' && isTry) {
        orderTries.push({ at: now(), device, accepted: result === 'done' });
        if (orderTries.length > MOST_TRIES) orderTries.shift();
      }
      if (result !== 'fault') return;
      count.faults += 1;
      if (!matters) return;
      count.failed = true;
      // A repeat with the same key is the same fault (R-17).
      const oldest = now() - LINES.faultsWithin;
      if (key !== undefined && realFaults.some((one) => one.key === key && one.at > oldest)) return;
      realFaults.push({ at: now(), key });
      lookAtFaults();
      if (realFaults.length === 1) bell.warn('oneFault', 'One order or staff action failed');
      void bell.send();
    },

    noteLimit(limit) {
      if (limit.kind === 'device') {
        blockedDevices.push(now());
        return;
      }
      bell.warn(
        'blockedUsername',
        `The username of staff member ${limit.staffNumber} reached its limit of wrong passwords`,
        { everyTime: true },
      );
    },

    notePractice(answer) {
      if (answer === 'no') count.failed = true;
    },

    async look() {
      if (isLooking) return;
      isLooking = true;
      let isComplete = true;
      try {
        // One part that breaks must not hide the others. The look then does not count as complete.
        const looks: (() => unknown)[] = [
          writeMinutes,
          lookAtFaults,
          lookAtRequests,
          lookAtOrderTries,
          lookAtBackups,
          lookAtComputer,
          lookAtMonth,
          lookAtTheRest,
        ];
        for (const part of looks) {
          try {
            await part();
          } catch (error) {
            isComplete = false;
            records.write({
              event: 'fault',
              job: 'watcher',
              code: codeOf(error),
              place: placeOf(error),
            });
          }
        }
        if (isComplete) lastLook = now();
      } finally {
        isLooking = false;
      }
      await bell.send();
    },

    isAlive: () => now() - lastLook <= LINES.watcherAlive,
    lastMonth: () => month?.measures ?? null,
  };
}
