import * as z from 'zod/mini';
import { indiaTime, minutesInSpan } from '../../shared/india-time.ts';
import { mayRing, readOpeningHours } from '../../shared/opening-hours.ts';
import { sendWarning } from '../amazon/amazon.ts';
import { reportShape, type Report } from './daily-check.ts';
import { amazonOf, need, PARAMETERS, real, type On } from './surroundings.ts';

/**
 * Asks every minute, from Singapore and through the real web address, whether a customer could order.
 *
 * Running is not enough: a check that cannot reach PagerDuty helps nobody. So it says "finished" to Amazon
 * only when it has asked, read the backup report, and sent everything it had to send. What could not be
 * sent, and a failed test of the access, is tried again every minute (R-05). Without "finished" for 10
 * minutes, Amazon itself raises the alarm.
 */
const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const FAILURES_FOR_ALERT = 3;
const ANSWER_WITHIN = 10_000;
const NOT_AGAIN_FOR = 6 * HOUR;
const REPORT_UNTIL = '07:30';
const OLDEST_FULL_BACKUP = 48 * HOUR;
const PRACTICE_FROM = '10:00';
const PRACTICE_UNTIL = '12:00';
const MOST_BYTES = 4_000;
const MOST_FAILED_MINUTES = 1_000;
const MOST_WAITING = 8;
const MOST_WORDS = 300;

const messageShape = z.object({
  to: z.enum(['pagerDuty', 'email']),
  kind: z.enum(['ring', 'close', 'words']),
  name: z.string(),
  words: z.string(),
});
type Message = z.infer<typeof messageShape>;

const memoryShape = z.object({
  failures: z._default(z.number(), 0),
  /** Alerts that ring, and since when. */
  alerts: z._default(z.record(z.string(), z.string()), {}),
  warned: z._default(z.record(z.string(), z.string()), {}),
  waiting: z._default(z.array(messageShape), []),
  accessTestedAt: z._default(z.nullable(z.string()), null),
  /** The daily report whose problems were sent already. */
  reportSent: z._default(z.nullable(z.string()), null),
  practised: z._default(z.nullable(z.string()), null),
  /** The failed minutes of this month, as "04T19:42+3": from then on, 3 minutes (R-21). */
  month: z._default(z.nullable(z.string()), null),
  failedMinutes: z._default(z.array(z.string()), []),
});
type Memory = z.infer<typeof memoryShape>;

const parametersShape = z.object({
  Parameters: z.array(z.object({ Name: z.string(), Value: z.string() })),
});

const minuteOf = (at: Date): string => indiaTime(at).slice(0, 16);

export async function minuteCheck(on: On): Promise<{ works: boolean; finished: boolean }> {
  const { surroundings, now, fetchIt = fetch } = on;
  const amazon = amazonOf(surroundings, undefined, on.fetchIt);
  const at = now();
  const time = at.getTime();

  // --- What it remembers ---------------------------------------------------------------------------
  const kept = parametersShape.parse(
    await amazon.json('ssm', 'AmazonSSM.GetParameters', {
      Names: Object.values(PARAMETERS),
      WithDecryption: true,
    }),
  ).Parameters;
  const read = (name: string): string | undefined => kept.find(({ Name }) => Name === name)?.Value;
  const pagerDutyKey = read(PARAMETERS.pagerDutyKey);
  if (pagerDutyKey === undefined) throw new Error('The access to PagerDuty is missing');
  const memory: Memory = memoryShape.parse(JSON.parse(read(PARAMETERS.memory) ?? '{}'));
  const hours = readOpeningHours(read(PARAMETERS.hours) ?? '');
  const report = readReport(read(PARAMETERS.report));

  const send = (message: Message): void => {
    memory.waiting.push(message);
    // An alert is never dropped for an email.
    if (memory.waiting.length > MOST_WAITING) {
      const oldest = memory.waiting.findIndex(({ to }) => to === 'email');
      memory.waiting.splice(oldest === -1 ? 0 : oldest, 1);
    }
  };
  const since = `Since ${indiaTime(at).slice(11, 16)} in India`;
  const warn = (name: string, words: string): void => {
    const last = memory.warned[name];
    if (last !== undefined && time - new Date(last).getTime() < NOT_AGAIN_FOR) return;
    memory.warned[name] = at.toISOString();
    send({ to: 'email', kind: 'words', name, words: `${words}. ${since}` });
  };
  const ring = (name: string, words: string): void => {
    if (memory.alerts[name] !== undefined) return;
    memory.alerts[name] = at.toISOString();
    send({ to: 'pagerDuty', kind: 'ring', name, words: `${words}. ${since}` });
  };
  const over = (name: string, words: string): void => {
    if (memory.alerts[name] === undefined && memory.warned[name] === undefined) return;
    if (memory.alerts[name] !== undefined) {
      send({ to: 'pagerDuty', kind: 'close', name, words: '' });
    }
    memory.alerts = without(memory.alerts, name);
    memory.warned = without(memory.warned, name);
    send({ to: 'email', kind: 'words', name, words: `It works again: ${words}` });
  };

  // --- The practice order --------------------------------------------------------------------------
  const works = await canOrder(need(surroundings, 'APP_ADDRESS'), fetchIt);
  const ordering = 'ordering';
  const words = 'Customers cannot order: 3 checks in a row have failed';
  rememberMinute(memory, at, works, send);
  if (works) {
    memory.failures = 0;
    over(ordering, 'customers can order');
  } else {
    memory.failures += 1;
    if (memory.failures >= FAILURES_FOR_ALERT) {
      if (mayRing(hours, at)) ring(ordering, words);
      else warn(ordering, words);
    }
  }

  // --- The daily report about backups --------------------------------------------------------------
  const today = indiaTime(at).slice(0, 10);
  const isFromToday = report !== null && indiaTime(new Date(report.at)).slice(0, 10) === today;
  if (!isFromToday && indiaTime(at).slice(11, 16) >= REPORT_UNTIL) {
    warn('backupReport', "This morning's report about the backups is missing");
  }
  if (report !== null && report.problems.length > 0 && memory.reportSent !== report.at) {
    const list = report.problems.join('. ').slice(0, MOST_WORDS);
    send({ to: 'email', kind: 'words', name: 'backups', words: `${list}. See docs/repair.md` });
  }
  if (report !== null) {
    memory.reportSent = report.at;
    const newest = report.newestFullBackupAt;
    if (newest === null || time - new Date(newest).getTime() > OLDEST_FULL_BACKUP) {
      ring('fullBackup', 'The newest full backup is more than 48 hours old. 5 days are left');
    } else over('fullBackup', 'a new full backup has arrived');
  }

  // --- The monthly practice alert ------------------------------------------------------------------
  const india = indiaTime(at);
  const isFirstMonday =
    Number(india.slice(8, 10)) <= 7 && new Date(`${today}T00:00:00Z`).getUTCDay() === 1;
  const clock = india.slice(11, 16);
  const isPracticeTime = isFirstMonday && clock >= PRACTICE_FROM && clock < PRACTICE_UNTIL;
  if (isPracticeTime && memory.practised !== today) {
    memory.practised = today;
    ring('practice', 'This is the monthly practice. Everyone: please press the button');
  }
  if (memory.alerts.practice !== undefined && !isPracticeTime) {
    over('practice', 'the monthly practice is over');
  }

  // --- Sending -------------------------------------------------------------------------------------
  const toPagerDuty = async (event: object): Promise<void> => {
    const response = await fetchIt('https://events.pagerduty.com/v2/enqueue', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ routing_key: pagerDutyKey, ...event }),
      signal: AbortSignal.timeout(5_000),
    });
    await response.arrayBuffer();
    if (!response.ok) throw new Error(`PagerDuty answered ${response.status}`);
  };
  const sendOne = (message: Message): Promise<void> => {
    if (message.to === 'email') {
      return sendWarning(amazon, need(surroundings, 'WARNINGS'), message.words);
    }
    const dedup_key = `minute-check-${message.name}`;
    if (message.kind === 'close') return toPagerDuty({ event_action: 'resolve', dedup_key });
    return toPagerDuty({
      event_action: 'trigger',
      dedup_key,
      payload: { summary: message.words, source: 'minute-check', severity: 'critical' },
      links: [{ href: need(surroundings, 'REPAIR_STEPS'), text: 'Repair steps' }],
    });
  };
  const faults: unknown[] = [];
  const left: Message[] = [];
  for (const to of ['pagerDuty', 'email'] as const) {
    for (const message of memory.waiting.filter((one) => one.to === to)) {
      try {
        // After one failure, the rest of the same kind keeps its order and waits.
        if (left.some((one) => one.to === to)) left.push(message);
        else await sendOne(message);
      } catch (error) {
        faults.push(error);
        left.push(message);
      }
    }
  }
  memory.waiting = left;
  const testedAt = memory.accessTestedAt === null ? 0 : new Date(memory.accessTestedAt).getTime();
  if (time - testedAt >= HOUR) {
    try {
      // Closing an alert that does not exist has no effect. A wrong access is still refused.
      await toPagerDuty({ event_action: 'resolve', dedup_key: 'access-test' });
      memory.accessTestedAt = at.toISOString();
    } catch (error) {
      faults.push(error);
    }
  }

  memory.warned = Object.fromEntries(
    Object.entries(memory.warned).filter(([, last]) => time - new Date(last).getTime() < DAY),
  );
  await amazon.json('ssm', 'AmazonSSM.PutParameter', {
    Name: PARAMETERS.memory,
    Value: fitting(memory),
    Type: 'String',
    Overwrite: true,
  });
  if (faults.length > 0) {
    // Not a word about what was sent. The words of the fault name the service and its answer only.
    console.error(faults.map((fault) => (fault instanceof Error ? fault.message : '')).join('. '));
    return { works, finished: false };
  }
  await amazon.form('monitoring', {
    Action: 'PutMetricData',
    Version: '2010-08-01',
    Namespace: 'FoodApp',
    'MetricData.member.1.MetricName': 'MinuteCheckFinished',
    'MetricData.member.1.Value': '1',
    'MetricData.member.1.Unit': 'Count',
  });
  return { works, finished: true };
}

const without = (from: Record<string, string>, name: string): Record<string, string> =>
  Object.fromEntries(Object.entries(from).filter(([known]) => known !== name));

function readReport(value: string | undefined): Report | null {
  if (value === undefined) return null;
  try {
    const read = reportShape.safeParse(JSON.parse(value));
    return read.success ? read.data : null;
  } catch {
    return null;
  }
}

async function canOrder(address: string, fetchIt: typeof fetch): Promise<boolean> {
  try {
    const response = await fetchIt(`${address}/api/working`, {
      signal: AbortSignal.timeout(ANSWER_WITHIN),
      redirect: 'error',
    });
    const body = (await response.json()) as { answer?: unknown };
    return response.ok && body.answer === 'yes';
  } catch {
    // No connection, no answer in time, or the plain page: customers cannot order.
    return false;
  }
}

/** Keeps the failed minutes, and emails them when the month is over, or earlier if there are many (R-21). */
function rememberMinute(
  memory: Memory,
  at: Date,
  works: boolean,
  send: (message: Message) => void,
): void {
  const minute = minuteOf(at);
  const month = minute.slice(0, 7);
  const email = (of: string, words: string): void => {
    const lines = memory.failedMinutes.map((span) => `${of}-${span}`).join('\n');
    send({ to: 'email', kind: 'words', name: 'failedMinutes', words: `${words}\n\n${lines}` });
    memory.failedMinutes = [];
  };
  memory.month ??= month;
  if (memory.month !== month) {
    if (memory.failedMinutes.length === 0) {
      email(memory.month, `No more minutes failed in ${memory.month}, seen from outside`);
    } else email(memory.month, `Failed minutes in ${memory.month}, for monthly-figures:`);
    memory.month = month;
  }
  if (works) return;
  const last = memory.failedMinutes.at(-1);
  const known = last === undefined ? [] : (minutesInSpan(`${month}-${last}`) ?? []);
  if (known.includes(minute)) return;
  if (last !== undefined && known.at(-1) === minuteOf(new Date(at.getTime() - 60_000))) {
    memory.failedMinutes[memory.failedMinutes.length - 1] =
      `${last.split('+')[0] ?? ''}+${known.length + 1}`;
  } else memory.failedMinutes.push(`${minute.slice(8)}+1`);
  if (memory.failedMinutes.join().length > MOST_FAILED_MINUTES) {
    email(month, `Many outages in ${month}. Keep these failed minutes for monthly-figures:`);
  }
}

/** Amazon keeps at most 4 KB. An alert is never left out for it, and neither are the counts. */
function fitting(memory: Memory): string {
  const small = { ...memory, waiting: [...memory.waiting] };
  let value = JSON.stringify(small);
  while (Buffer.byteLength(value) > MOST_BYTES) {
    const email = small.waiting.findIndex(({ to }) => to === 'email');
    if (email === -1) break;
    small.waiting.splice(email, 1);
    value = JSON.stringify(small);
  }
  return value;
}

export const handler = (): Promise<{ works: boolean; finished: boolean }> => minuteCheck(real());
