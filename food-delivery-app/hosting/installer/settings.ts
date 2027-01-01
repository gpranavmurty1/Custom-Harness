import { readFile } from 'node:fs/promises';
import * as z from 'zod/mini';

/** What the holders decide about releases. The file is on the computer, not in the repository. */
const settingsShape = z.strictObject({
  /** Owner and name of the repository, such as "example/example". */
  repository: z.string().check(z.regex(/^[\w.-]{1,100}\/[\w.-]{1,100}$/)),
  /** From then on, staging is off while customers may order. */
  hasRealCustomers: z.boolean(),
  /** Q4: stays off until the lead developer has agreed in writing. */
  oneApprovalDuringOpeningHours: z.boolean(),
});
export type InstallerSettings = z.infer<typeof settingsShape>;

export async function readInstallerSettings(path: string): Promise<InstallerSettings> {
  const read = settingsShape.safeParse(JSON.parse(await readFile(path, 'utf8')));
  if (!read.success) {
    const fields = read.error.issues.map((issue) => issue.path.map(String).join('.') || 'the file');
    throw new Error(`Settings of the installer that are missing or wrong: ${fields.join(', ')}`);
  }
  return read.data;
}

export interface Place {
  /** Holds `versions/<number>` and the link `current`. */
  folder: string;
  settingsFile: string;
  /** The app's own account. */
  account: string;
  service: string;
  databaseService: string;
  /** Where the app answers on this computer. */
  address: string;
}
export interface Places {
  live: Place;
  staging: Place;
  openingHoursFile: string;
  senderStateFile: string;
  /** The installer's memory, and its warnings that wait. */
  memoryFolder: string;
}

/** Fixed by hosting/shared/setup.sh. */
export const PLACES: Places = {
  live: {
    folder: '/opt/food/live',
    settingsFile: '/etc/food/live/settings.json',
    account: 'food-live',
    service: 'food-live-app.service',
    databaseService: 'postgresql@18-live.service',
    address: 'http://127.0.0.1:4100',
  },
  staging: {
    folder: '/srv/food-staging',
    settingsFile: '/etc/food/staging/settings.json',
    account: 'food-staging',
    service: 'food-staging-app.service',
    databaseService: 'postgresql@18-staging.service',
    address: 'http://127.0.0.1:4200',
  },
  openingHoursFile: '/etc/food/opening-hours.json',
  senderStateFile: '/var/lib/food/sender/state.json',
  memoryFolder: '/var/lib/food/installer',
};
