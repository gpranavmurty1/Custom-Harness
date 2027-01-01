import { join } from 'node:path';
import * as z from 'zod/mini';
import { readOpeningHours } from '../../shared/opening-hours.ts';
import { systemClock } from '../../server/platform/clock.ts';
import { createRecords } from '../../server/platform/records.ts';
import { readSenderState } from '../../server/platform/sender-state.ts';
import { readSecrets, readSettings } from '../../server/platform/settings.ts';
import { readJsonFile, readText } from '../../server/platform/small-files.ts';
import { appVersion } from '../../server/platform/version.ts';
import { createBell } from '../../server/running/bell.ts';
import { runProgram } from '../computer/programs.ts';
import { stagingMayRun } from '../computer/staging-hours.ts';
import { createGitHub, createProofCheck } from './github.ts';
import { createInstaller, type Installer } from './installer.ts';
import { PLACES, readInstallerSettings } from './settings.ts';
import { checkMemory, keepMemory } from './versions.ts';

/**
 * On the computer: `sudo food-installer <command>`. The timer uses `look`. That small script lets only one
 * run at a time (hosting/shared/commands).
 */
const COMMANDS: Record<
  string,
  { usage: string; run: (on: Installer, given: string[]) => string[] | Promise<string[]> }
> = {
  look: { usage: 'look', run: (on) => on.look() },
  status: { usage: 'status', run: (on) => on.status() },
  'go-back': { usage: 'go-back [version]', run: (on, [version]) => on.goBack(version) },
  'start-version': {
    usage: 'start-version <version>      on a new computer only',
    run: (on, [version = '']) => on.startVersion(version),
  },
  'staging-pass': {
    usage: 'staging-pass <check value of the package> passed|failed',
    run(on, [check = '', result]) {
      if (result !== 'passed' && result !== 'failed') throw new Error('Say "passed" or "failed"');
      // Everyone has an account of their own, so this says who it was.
      return on.recordPass(check, result === 'passed', process.env.SUDO_USER ?? 'root');
    },
  },
  releases: {
    usage: 'releases on|off',
    run(on, [state]) {
      if (state !== 'on' && state !== 'off') throw new Error('Say "on" or "off"');
      return on.switchReleases(state === 'on');
    },
  },
  'load-memory': {
    usage: 'load-memory <file>           after a restore',
    run(on, [file = '']) {
      const memory = checkMemory(readJsonFile(file));
      if (memory === null) throw new Error('This file is not a copy of the memory');
      return on.loadMemory(memory);
    },
  },
};

const working = z.object({ answer: z.string(), version: z.string() });

async function practise(address: string): Promise<{ answer: string; version: string } | null> {
  try {
    const response = await fetch(`${address}/api/working`, { signal: AbortSignal.timeout(10_000) });
    const read = working.safeParse(await response.json());
    return read.success ? read.data : null;
  } catch {
    // Not up yet. The caller asks again.
    return null;
  }
}

async function main(settingsFile: string, name: string, given: string[]): Promise<string[]> {
  const command = COMMANDS[name];
  if (command === undefined) {
    throw new Error(
      `Commands:\n${Object.values(COMMANDS)
        .map(({ usage }) => `  ${usage}`)
        .join('\n')}`,
    );
  }
  const { memoryFolder } = PLACES;
  const settings = await readInstallerSettings(settingsFile);
  const app = await readSettings(PLACES.live.settingsFile);
  const secrets = await readSecrets(app);
  const hours = () => readOpeningHours(readText(PLACES.openingHoursFile) ?? '');
  const installer = createInstaller({
    settings,
    places: PLACES,
    clock: systemClock,
    memory: keepMemory(memoryFolder),
    gitHub: createGitHub({ repository: settings.repository }),
    checkProof: createProofCheck(settings.repository, memoryFolder),
    run: runProgram,
    bell: createBell({
      stateFolder: memoryFolder,
      clock: systemClock,
      version: appVersion(),
      records: createRecords(join(memoryFolder, 'records'), systemClock),
      sending:
        app.alerts === null || secrets.alerts === null
          ? null
          : { settings: app.alerts, secrets: secrets.alerts },
    }),
    hours,
    sender: () => readSenderState(PLACES.senderStateFile),
    practise,
    stagingMayRun: () =>
      stagingMayRun({
        hours: hours(),
        hasRealCustomers: settings.hasRealCustomers,
        at: new Date(),
      }),
    wait: (milliseconds) => new Promise((done) => setTimeout(done, milliseconds)),
  });
  return command.run(installer, given);
}

if (import.meta.main) {
  const [settingsFile = '', name = '', ...given] = process.argv.slice(2);
  try {
    for (const line of await main(settingsFile, name, given)) console.log(line);
  } catch (error) {
    console.error(error instanceof Error ? error.message : 'Something unknown went wrong');
    process.exitCode = 1;
  }
}
