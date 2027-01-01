import { systemClock } from '../platform/clock.ts';
import { ChangeRefused } from '../platform/migrations.ts';
import { codeOf, placeOf } from '../platform/problems.ts';
import { CannotStart, readSecrets, readSettings } from '../platform/settings.ts';
import { CommandRefused, COMMANDS, PersonNotChanged } from './commands.ts';

/** For developers on the computer: `node server/commands/run.ts <settings file> <command> ...` */
const [settingsFile, name, ...given] = process.argv.slice(2);
const command = name === undefined ? undefined : COMMANDS[name];

if (settingsFile === undefined || command === undefined) {
  console.error('Use it like this: node server/commands/run.ts <settings file> <command>\n');
  for (const { usage, what } of Object.values(COMMANDS)) console.error(`  ${usage}\n      ${what}`);
  process.exitCode = 1;
} else {
  try {
    const settings = await readSettings(settingsFile);
    const secrets = await readSecrets(settings);
    for (const line of await command.run({ settings, secrets, clock: systemClock }, given)) {
      console.log(line);
    }
  } catch (error) {
    const isExpected = [CannotStart, ChangeRefused, CommandRefused, PersonNotChanged].some(
      (kind) => error instanceof kind,
    );
    console.error(
      isExpected && error instanceof Error
        ? error.message
        : `Something went wrong: ${codeOf(error)} at ${placeOf(error) ?? 'an unknown place'}`,
    );
    process.exitCode = 1;
  }
}
