import { createAmazon, type Amazon } from '../amazon/amazon.ts';

/** What Amazon gives a small program: short-lived keys with only its own rights, and its settings. */
export type Surroundings = Record<string, string | undefined>;

export function need(from: Surroundings, name: string): string {
  const value = from[name];
  if (value === undefined || value === '') throw new Error(`This setting is missing: ${name}`);
  return value;
}

export const amazonOf = (
  from: Surroundings,
  region = need(from, 'AWS_REGION'),
  fetchIt?: typeof fetch,
): Amazon =>
  createAmazon({
    keys: {
      keyId: need(from, 'AWS_ACCESS_KEY_ID'),
      secretKey: need(from, 'AWS_SECRET_ACCESS_KEY'),
      sessionToken: from.AWS_SESSION_TOKEN,
    },
    region,
    fetchIt,
  });

/** What each small program gets from outside. Tests set the clock and put stand-ins in place of Amazon. */
export interface On {
  surroundings: Surroundings;
  now: () => Date;
  fetchIt?: typeof fetch;
}
export const real = (): On => ({ surroundings: process.env, now: () => new Date() });

/** Names in the minute check's memory. The daily check writes its report there, and nothing else. */
export const PARAMETERS = {
  memory: '/food/minute-check',
  report: '/food/backup-report',
  hours: '/food/opening-hours',
  pagerDutyKey: '/food/pagerduty-key',
} as const;
