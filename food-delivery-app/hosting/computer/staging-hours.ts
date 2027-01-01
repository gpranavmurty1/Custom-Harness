import { existsSync } from 'node:fs';
import { isOpen, readOpeningHours, type OpeningHours } from '../../shared/opening-hours.ts';
import { readText } from '../../server/platform/small-files.ts';
import { PLACES, readInstallerSettings } from '../installer/settings.ts';
import { runProgram, type RunProgram } from './programs.ts';

/** Staging and customers do not fit into the memory together (scalability-design.md). */
const AROUND = 30 * 60_000;
const STEP = 5 * 60_000;

export function stagingMayRun(on: {
  hours: OpeningHours | null;
  hasRealCustomers: boolean;
  at: Date;
}): boolean {
  if (!on.hasRealCustomers) return true;
  // Without valid hours nobody knows when customers order. Then the live app comes first.
  if (on.hours === null) return false;
  for (let away = -AROUND; away <= AROUND; away += STEP) {
    if (isOpen(on.hours, new Date(on.at.getTime() + away))) return false;
  }
  return true;
}

/** Starts staging, or stops its program and its database. Does nothing when it is already so. */
export async function setStaging(mayRun: boolean, run: RunProgram): Promise<void> {
  if (mayRun) await run('/usr/bin/systemctl', ['start', PLACES.staging.service]);
  else {
    await run('/usr/bin/systemctl', [
      'stop',
      PLACES.staging.service,
      PLACES.staging.databaseService,
    ]);
  }
}

if (import.meta.main) {
  const { hasRealCustomers } = await readInstallerSettings(process.argv[2] ?? '');
  const hours = readOpeningHours(readText(PLACES.openingHoursFile) ?? '');
  const mayRun = stagingMayRun({ hours, hasRealCustomers, at: new Date() });
  // Before the first version has reached staging, there is nothing to start.
  if (!mayRun || existsSync(`${PLACES.staging.folder}/current`)) {
    await setStaging(mayRun, runProgram);
  }
}
