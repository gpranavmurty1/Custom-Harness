import { setTimeout as wait } from 'node:timers/promises';
import { systemClock } from '../../server/platform/clock.ts';
import { createAmazon } from '../amazon/amazon.ts';
import { createStorage } from '../amazon/storage.ts';
import { createSender } from './sender.ts';
import { readBackupSecrets, readBackupSettings } from './settings.ts';

/** The backup sender as a service: `node hosting/backups/send.ts <settings file> <secrets file>`. */
const EVERY = 15_000;

const [settingsFile = '', secretsFile = ''] = process.argv.slice(2);
const settings = await readBackupSettings(settingsFile);
const secrets = await readBackupSecrets(secretsFile);
const amazon = createAmazon({
  keys: { keyId: secrets.amazonKeyId, secretKey: secrets.amazonSecretKey },
  region: settings.region,
});
const sender = createSender({
  settings,
  clock: systemClock,
  backups: createStorage(amazon, settings.backups),
  securityRecords: createStorage(amazon, settings.securityRecords),
  say: (words) => {
    console.error(words);
  },
});

const stopping = new AbortController();
for (const signal of ['SIGTERM', 'SIGINT'] as const) {
  process.once(signal, () => {
    stopping.abort();
  });
}
while (!stopping.signal.aborted) {
  await sender.round();
  // Beside the rounds: while a large copy is on its way, changes still leave every few seconds.
  void sender.fullCopyIfDue();
  await sender.copyRecords();
  await wait(EVERY, undefined, { signal: stopping.signal }).catch(() => undefined);
}
// A full copy that is still being made is dropped. It starts again at the next start.
process.exit(0);
