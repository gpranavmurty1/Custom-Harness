import { join } from 'node:path';
import { AwsClient } from 'aws4fetch';
import * as z from 'zod/mini';
import { indiaTime, showTime } from '../../shared/india-time.ts';
import type { Clock } from '../platform/clock.ts';
import type { Records } from '../platform/records.ts';
import type { Secrets, Settings } from '../platform/settings.ts';
import { readJsonFile, writeWhole } from '../platform/small-files.ts';

/**
 * Alerts ring phones through PagerDuty. Warnings are emails to the developers through Amazon SNS
 * (monitoring-design.md). Neither ever holds an order number or anything about a customer.
 */
export interface Bell {
  /** Rings, unless this alert is already open. */
  ring(name: string, words: string): void;
  /** Closes the alert, and says by email that it works again. Does nothing when it is not open. */
  over(name: string): void;
  /** At most once in 6 hours for each name, unless `everyTime`. */
  warn(name: string, words: string, how?: { everyTime?: boolean }): void;
  /** Sends what is waiting, oldest first. What fails waits for the next minute. */
  send(): Promise<void>;
  /** An alert did not reach PagerDuty. The practice order then answers "no", so that someone rings. */
  hasUnsentAlert(): boolean;
  /** For the developers' page: open alerts, and the warnings of the last 6 hours. */
  current(): { alerts: Notice[]; warnings: Notice[] };
}

export interface Notice {
  name: string;
  words: string;
  since: string;
}

export interface BellParts {
  stateFolder: string;
  clock: Clock;
  version: string;
  records: Records;
  /** Null: nothing is sent anywhere. Everything still shows on the developers' page. */
  sending: {
    settings: NonNullable<Settings['alerts']>;
    secrets: NonNullable<Secrets['alerts']>;
  } | null;
  fetchIt?: typeof fetch;
}

const NOT_AGAIN_FOR = 6 * 3_600_000;
const SEND_WITHIN = 10_000;
const MOST_WAITING = 100;

const notice = z.object({ name: z.string(), words: z.string(), since: z.string() });
const message = z.object({
  to: z.enum(['pagerDuty', 'email']),
  kind: z.enum(['ring', 'close', 'words']),
  name: z.string(),
  words: z.string(),
});
type Message = z.infer<typeof message>;
const stateShape = z.object({
  alerts: z.array(notice),
  warnings: z.array(notice),
  waiting: z.array(message),
});

export function createBell(parts: BellParts): Bell {
  const { clock, version, records, sending, fetchIt = fetch } = parts;
  const file = join(parts.stateFolder, 'bell.json');
  // An alert stays open over a restart, and is closed when the reason is gone.
  const read = stateShape.safeParse(readJsonFile(file));
  let { alerts, warnings, waiting } = read.success
    ? read.data
    : { alerts: [], warnings: [], waiting: [] };
  let isSending = false;

  const save = (): void => {
    try {
      writeWhole(file, JSON.stringify({ alerts, warnings, waiting }));
    } catch {
      // A full disk must not keep an alert from being sent. Only a restart would forget it.
      records.write({ event: 'fault', code: 'BELL_NOT_SAVED' });
    }
  };
  const wait = (next: Message): void => {
    if (sending === null) return;
    waiting.push(next);
    // If too many wait, the oldest emails go first. An alert is never dropped.
    const tooMany = waiting.length - MOST_WAITING;
    if (tooMany > 0) {
      const emails = waiting.filter(({ to }) => to === 'email').slice(0, tooMany);
      waiting = waiting.filter((one) => !emails.includes(one));
    }
  };

  async function request(address: string | URL, init: RequestInit): Promise<void> {
    const response = await fetchIt(address, { ...init, signal: AbortSignal.timeout(SEND_WITHIN) });
    await response.arrayBuffer();
    if (!response.ok) throw new Error('Refused');
  }

  async function sendOne({ to, kind, name, words }: Message): Promise<void> {
    if (sending === null) return;
    const { settings, secrets } = sending;
    if (to === 'pagerDuty') {
      await request(settings.pagerDutyAddress, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          routing_key: secrets.pagerDutyKey,
          event_action: kind === 'ring' ? 'trigger' : 'resolve',
          dedup_key: `app-${name}`,
          ...(kind === 'ring'
            ? {
                payload: { summary: words, source: 'food-delivery-app', severity: 'critical' },
                links: [{ href: settings.repairSteps, text: 'Repair steps' }],
              }
            : {}),
        }),
      });
      return;
    }
    const amazon = new AwsClient({
      accessKeyId: secrets.amazonKeyId,
      secretAccessKey: secrets.amazonSecretKey,
      region: settings.warningsRegion,
      service: 'sns',
      retries: 0,
    });
    const signed = await amazon.sign(settings.warningsAddress, {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        Action: 'Publish',
        Version: '2010-03-31',
        TopicArn: secrets.warningsTopic,
        Subject: 'Food delivery app',
        Message: `${words}\n\nRepair steps: ${settings.repairSteps}`,
      }).toString(),
    });
    await request(signed.url, {
      method: 'POST',
      headers: signed.headers,
      body: await signed.text(),
    });
  }

  const now = (): string => indiaTime(clock.now());
  const inFull = (words: string): string =>
    `${words}. Since ${showTime(clock.now(), clock.now())} in India. Version ${version}`;

  return {
    ring(name, words) {
      if (alerts.some((alert) => alert.name === name)) return;
      alerts.push({ name, words, since: now() });
      records.write({ event: 'alert', job: name });
      wait({ to: 'pagerDuty', kind: 'ring', name, words: inFull(words) });
      save();
    },

    over(name) {
      const alert = alerts.find((one) => one.name === name);
      if (alert === undefined) return;
      alerts = alerts.filter((one) => one !== alert);
      records.write({ event: 'alertOver', job: name });
      wait({ to: 'pagerDuty', kind: 'close', name, words: '' });
      wait({ to: 'email', kind: 'words', name, words: `It works again: ${alert.words}` });
      save();
    },

    warn(name, words, { everyTime = false } = {}) {
      const oldest = clock.now().getTime() - NOT_AGAIN_FOR;
      warnings = warnings.filter(({ since }) => new Date(since).getTime() > oldest);
      if (!everyTime && warnings.some((warning) => warning.name === name)) return;
      warnings.push({ name, words, since: now() });
      records.write({ event: 'warning', job: name });
      wait({ to: 'email', kind: 'words', name, words: inFull(words) });
      save();
    },

    async send() {
      if (isSending || waiting.length === 0) return;
      isSending = true;
      try {
        // Alerts first. Each kind keeps its own order, so that "over" never overtakes "ring".
        for (const to of ['pagerDuty', 'email'] as const) {
          for (const next of waiting.filter((one) => one.to === to)) {
            try {
              await sendOne(next);
            } catch {
              records.write({
                event: 'fault',
                code: to === 'pagerDuty' ? 'ALERT_NOT_SENT' : 'WARNING_NOT_SENT',
              });
              break;
            }
            waiting = waiting.filter((one) => one !== next);
          }
        }
        save();
      } finally {
        isSending = false;
      }
    },

    hasUnsentAlert: () => waiting.some(({ kind }) => kind === 'ring'),
    current() {
      const oldest = clock.now().getTime() - NOT_AGAIN_FOR;
      return {
        alerts: [...alerts],
        warnings: warnings.filter(({ since }) => new Date(since).getTime() > oldest),
      };
    },
  };
}
