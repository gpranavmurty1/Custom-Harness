import { showTime } from '../../shared/india-time.ts';
import type { SenderState } from '../platform/sender-state.ts';
import type { Notice } from './bell.ts';
import type { Measures, Shares } from './figures.ts';

/**
 * One page for the developers, written to a file on the computer every minute. It is never on the
 * internet, and shows no order number and nothing about a customer (observability-design.md).
 */
export interface PageContent {
  now: Date;
  version: string;
  isClosed: boolean;
  /** Null when the database did not answer. */
  today: { placed: number; finished: number; open: number } | null;
  lastMonth: Measures | null;
  lastWeek: Shares;
  /** Undefined where no backups are made. */
  sender: SenderState | null | undefined;
  alerts: Notice[];
  warnings: Notice[];
}

const safe = (text: string): string =>
  text.replaceAll(/[&<>"']/g, (sign) => `&#${sign.codePointAt(0) ?? 0};`);

export const percent = (part: number | null): string =>
  // Rounded down, so that a missed target never looks as if it had been met.
  part === null ? 'Nothing measured yet' : `${(Math.floor(part * 10_000) / 100).toFixed(2)}%`;

const table = (rows: [string, string, string][]): string =>
  `<table><tr><th>What</th><th>Now</th><th>Target</th></tr>${rows
    .map((row) => `<tr>${row.map((cell) => `<td>${safe(cell)}</td>`).join('')}</tr>`)
    .join('')}</table>`;

export function developersPage(content: PageContent): string {
  const { now, version, isClosed, today, lastMonth, lastWeek, sender, alerts, warnings } = content;
  const ago = (time: string | null | undefined): string => {
    if (time === null || time === undefined) return 'Never';
    const minutes = Math.floor((now.getTime() - new Date(time).getTime()) / 60_000);
    return minutes < 120 ? `${minutes} minutes ago` : `${Math.floor(minutes / 60)} hours ago`;
  };
  const list = (notices: Notice[]): string =>
    notices.length === 0
      ? '<p>None</p>'
      : `<ul>${notices
          .map(
            ({ words, since }) =>
              `<li>${safe(showTime(new Date(since), now))}: ${safe(words)}</li>`,
          )
          .join('')}</ul>`;
  const backups: [string, string, string][] =
    sender === undefined
      ? [['Backups', 'Not made here', '']]
      : [
          ['Newest sent change', ago(sender?.sentUpTo), 'At most 5 minutes ago'],
          ['Newest full backup that arrived', ago(sender?.fullBackupAt), 'At most 25 hours ago'],
        ];
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>How the app is doing</title>
<style>body{font:16px/1.5 sans-serif;max-width:50rem;margin:2rem auto;padding:0 1rem}td,th{border:1px solid #777;padding:.3rem .6rem;text-align:left}table{border-collapse:collapse}</style>
</head><body>
<h1>How the app is doing</h1>
<p>Written ${safe(showTime(now, now))} in India. Version ${safe(version)}. ${
    isClosed ? '<strong>Closed to visitors.</strong>' : 'Open to visitors.'
  }</p>
<h2>Alerts</h2>${list(alerts)}
<h2>Warnings of the last 6 hours</h2>${list(warnings)}
<h2>Today, since 5 am</h2>
<p>${
    today === null
      ? 'The database did not answer.'
      : `${today.placed} orders placed, ${today.finished} finished, ${today.open} still open`
  }</p>
<h2>Measures</h2>
${table([
  [
    'Ordering works, 30 days, seen from inside only',
    percent(lastMonth?.orderingWorks ?? null),
    '99.5%',
  ],
  ['Fast answers, 7 days', percent(lastWeek.fastAnswers), '95%'],
  ['Fresh pages, 7 days', percent(lastWeek.freshPages), '95%'],
  ['Faults, 7 days', percent(lastWeek.faults), 'Below 1%'],
  ...backups,
])}
</body></html>
`;
}
