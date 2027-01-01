import { execFile } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { promisify } from 'node:util';
import { COMMANDS } from '../server/commands/commands.ts';
import { systemClock } from '../server/platform/clock.ts';
import { newKey } from '../server/platform/locker.ts';
import { checkSettings, type NamedKeys, type Secrets } from '../server/platform/settings.ts';
import { startApp } from '../server/running/app.ts';
import { createLocalDatabase, freePort } from './local-database.ts';

/**
 * `npm run try` starts everything on this computer, to look at it and to show it: a database, the program
 * and the pages, with two made-up staff members. Everything is new at each start, and gone at the end.
 * Nothing is sent anywhere.
 */
export interface TryOut {
  customer: string;
  administrator: string;
  rider: string;
  /** What to show once: the usernames with their passwords. */
  staff: string[];
  stop(): Promise<void>;
}

const app = resolve(import.meta.dirname, '..');
const freshKeys = (): NamedKeys => ({
  current: 'k1',
  keys: { k1: randomBytes(32).toString('base64') },
});

export async function startTryOut(pagesFolder: string, wantedPort?: number): Promise<TryOut> {
  const name = `try-${newKey()}`;
  const folder = join(app, '.local', name);
  const port = wantedPort ?? (await freePort());
  // A name of its own for each person, so that one browser can be signed in as both at the same time.
  const addressOf = (person: string): string => `http://${person}localhost:${port}`;
  const [customer, administrator, rider] = ['', 'admin.', 'rider.'].map(addressOf) as [
    string,
    string,
    string,
  ];

  const database = await createLocalDatabase({ name: `${name}/database` });
  const cleanUp = async (): Promise<void> => {
    await database.stop();
    rmSync(folder, { recursive: true, force: true });
  };
  try {
    await database.start();
    const secrets: Secrets = {
      databaseAddress: database.addressOf('postgres'),
      detailsKeys: freshKeys(),
      searchKeys: freshKeys(),
      alerts: null,
    };
    const settings = checkSettings({
      environment: 'local',
      addresses: [customer, administrator, rider],
      port,
      behindWebServer: false,
      pagesFolder,
      recordsFolder: join(folder, 'records'),
      stateFolder: join(folder, 'state'),
      secretsFile: join(folder, 'nowhere.json'),
      openingHoursFile: null,
      senderStateFile: null,
      watchComputer: false,
      alerts: null,
    });
    const command = async (what: string, ...given: string[]): Promise<string[]> =>
      (await COMMANDS[what]?.run({ settings, secrets, clock: systemClock }, given)) ?? [];
    await command('change-database');
    const staff = [
      ...(await command('create-staff', 'admin', 'administrator')).slice(0, 2),
      ...(await command('create-staff', 'rider', 'rider')).slice(0, 2),
    ];
    const running = await startApp({ settings, secrets, version: '0.0.0-try' });
    return {
      customer,
      administrator: `${administrator}/staff`,
      rider: `${rider}/staff`,
      staff,
      async stop() {
        await running.stop();
        await cleanUp();
      },
    };
  } catch (error) {
    await cleanUp();
    throw error;
  }
}

if (import.meta.main) {
  console.log('Building the pages and starting the database. This takes a few seconds.');
  await promisify(execFile)('npm', ['run', 'build:pages'], { cwd: app });
  const tryOut = await startTryOut(join(app, 'dist/pages'));
  console.log(`
Ready. Open these in Chrome, Edge or Firefox (Safari does not keep a sign-in without https):

  Customer        ${tryOut.customer}
  Administrator   ${tryOut.administrator}
  Rider           ${tryOut.rider}

These passwords are made up, and shown only now:

  ${tryOut.staff.join('\n  ')}

Everything is gone when you stop. To stop: Ctrl+C`);
  let isStopping = false;
  const stop = (): void => {
    if (isStopping) return;
    isStopping = true;
    tryOut.stop().then(
      () => process.exit(0),
      (error: unknown) => {
        console.error(error instanceof Error ? error.message : 'It did not stop cleanly');
        process.exit(1);
      },
    );
  };
  for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) {
    // The database's own package would end this program before everything is tidied up.
    process.removeAllListeners(signal);
    process.on(signal, stop);
  }
}
