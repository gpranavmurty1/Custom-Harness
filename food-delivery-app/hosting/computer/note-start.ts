import { join } from 'node:path';
import * as z from 'zod/mini';
import { mayRing, readOpeningHours } from '../../shared/opening-hours.ts';
import { systemClock, type Clock } from '../../server/platform/clock.ts';
import { createRecords } from '../../server/platform/records.ts';
import {
  readSecrets,
  readSettings,
  type Secrets,
  type Settings,
} from '../../server/platform/settings.ts';
import { readJsonFile, readText, writeWhole } from '../../server/platform/small-files.ts';
import { appVersion } from '../../server/platform/version.ts';
import { createBell } from '../../server/running/bell.ts';

/**
 * An app that keeps crashing cannot say so itself. So the service manager starts this small program before
 * every start of the app. At the fifth start in 10 minutes it sends the alert, without the app.
 */
const WITHIN = 10 * 60_000;
const TOO_MANY = 5;
const PAUSE = 60_000;
const NAME = 'keepsCrashing';

export interface NoteStart {
  settings: Pick<Settings, 'stateFolder' | 'recordsFolder' | 'openingHoursFile' | 'alerts'>;
  secrets: Pick<Secrets, 'alerts'>;
  clock: Clock;
  version: string;
  fetchIt?: typeof fetch;
}

const folderOf = (on: NoteStart): string => join(on.settings.stateFolder, 'starts');
const bellOf = ({ settings, secrets, ...on }: NoteStart, stateFolder: string) =>
  createBell({
    ...on,
    stateFolder,
    records: createRecords(settings.recordsFolder, on.clock),
    sending:
      settings.alerts === null || secrets.alerts === null
        ? null
        : { settings: settings.alerts, secrets: secrets.alerts },
  });

function recentStarts(on: NoteStart): number[] {
  const read = z.array(z.number()).safeParse(readJsonFile(join(folderOf(on), 'starts.json')));
  const oldest = on.clock.now().getTime() - WITHIN;
  return read.success ? read.data.filter((at) => at > oldest) : [];
}

/** Gives how long to wait before the app may start. */
export async function noteStart(on: NoteStart): Promise<number> {
  const starts = [...recentStarts(on), on.clock.now().getTime()];
  writeWhole(join(folderOf(on), 'starts.json'), JSON.stringify(starts));
  if (starts.length < TOO_MANY) return 0;
  const { openingHoursFile } = on.settings;
  const hours =
    openingHoursFile === null ? null : readOpeningHours(readText(openingHoursFile) ?? '');
  const bell = bellOf(on, folderOf(on));
  const words = 'The app keeps crashing: 5 starts within 10 minutes';
  if (mayRing(hours, on.clock.now())) bell.ring(NAME, words);
  else bell.warn(NAME, words);
  await bell.send();
  return starts.length > TOO_MANY ? PAUSE : 0;
}

/** Closes the alert when the app has been running for 10 minutes, and sends what could not be sent. */
export async function noteQuiet(on: NoteStart): Promise<void> {
  const bell = bellOf(on, folderOf(on));
  if (recentStarts(on).length === 0) bell.over(NAME);
  await bell.send();
}

if (import.meta.main) {
  const [settingsFile = '', what] = process.argv.slice(2);
  const settings = await readSettings(settingsFile);
  const on = {
    settings,
    secrets: await readSecrets(settings),
    clock: systemClock,
    version: appVersion(),
  };
  if (what === 'quiet') await noteQuiet(on);
  else {
    const pause = await noteStart(on);
    await new Promise((done) => setTimeout(done, pause));
  }
}
