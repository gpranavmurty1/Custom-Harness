import { ChangeRefused } from './platform/migrations.ts';
import { codeOf, placeOf } from './platform/problems.ts';
import { CannotStart, readSecrets, readSettings } from './platform/settings.ts';
import { appVersion } from './platform/version.ts';
import { startApp } from './running/app.ts';

/** Starts the app: `node server/main.ts <settings file>`. The service manager starts and stops it. */
const say = (words: string): void => {
  process.stderr.write(`${words}\n`);
};

/** Only our own words. Others could contain something that should not be written down (NFR6.7). */
const reasonOf = (error: unknown): string =>
  error instanceof CannotStart || error instanceof ChangeRefused
    ? error.message
    : `Unexpected: ${codeOf(error)} at ${placeOf(error) ?? 'an unknown place'}`;

process.on('uncaughtException', (error) => {
  say(`The app stops. ${reasonOf(error)}`);
  process.exit(1);
});

const settingsFile = process.argv[2];
try {
  if (settingsFile === undefined) throw new CannotStart('Name the settings file');
  const settings = await readSettings(settingsFile);
  const app = await startApp({
    settings,
    secrets: await readSecrets(settings),
    version: appVersion(),
  });
  say(`Started at ${app.address}`);
  const stop = (): void => {
    void app.stop().then(() => process.exit(0));
  };
  process.on('SIGTERM', stop);
  process.on('SIGINT', stop);
} catch (error) {
  say(`The app cannot start. ${reasonOf(error)}`);
  process.exit(1);
}
