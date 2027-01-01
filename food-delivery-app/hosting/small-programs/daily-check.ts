import * as z from 'zod/mini';
import { indiaTime } from '../../shared/india-time.ts';
import { createStorage, oldestOfEach, type Storage } from '../amazon/storage.ts';
import { amazonOf, need, PARAMETERS, real, type On } from './surroundings.ts';

/**
 * Looks at the backups from the other side, every day at 6:30 in India. It sees names, sizes and dates,
 * never what is inside. It writes its report into the memory of the minute check, which sends the warnings.
 */
export const reportShape = z.object({
  at: z.iso.datetime({ offset: true }),
  newestFullBackupAt: z.nullable(z.iso.datetime({ offset: true })),
  problems: z.array(z.string()),
});
export type Report = z.infer<typeof reportShape>;

const DAY = 86_400_000;
const OVERDUE_AFTER = 12 * 3_600_000;
/** A lock that ends this much later than usual was set by a person. */
const A_LITTLE = 3_600_000;
/** A backup half as large as the one before is a reason to look. */
const MUCH_SMALLER = 0.5;
const COPY = /^full\/([^/]+)\/database\.tar\.gz\.age$/;

export async function dailyCheck(on: On): Promise<Report> {
  const { surroundings, now } = on;
  const amazon = amazonOf(surroundings, undefined, on.fetchIt);
  const backups = createStorage(amazon, need(surroundings, 'BACKUPS'));
  const problems: string[] = [];

  const files = oldestOfEach(await backups.versions('full/'));
  const copies = [...files.values()]
    .flatMap((file) => {
      const stamp = COPY.exec(file.name)?.[1];
      const isFinished = stamp !== undefined && files.has(`full/${stamp}/finished.json`);
      return isFinished ? [file] : [];
    })
    .sort((a, b) => b.at.getTime() - a.at.getTime());
  const [newest, before] = copies;
  const today = indiaTime(now()).slice(0, 10);
  if (newest === undefined || indiaTime(newest.at).slice(0, 10) !== today) {
    problems.push("Today's full backup has not arrived");
  }
  if (newest !== undefined && before !== undefined && newest.size < before.size * MUCH_SMALLER) {
    problems.push('The newest full backup is less than half as large as the one before');
  }

  const places: [string, Storage, number][] = [
    ['backup', backups, Number(need(surroundings, 'BACKUP_DAYS'))],
    [
      'security record',
      createStorage(amazon, need(surroundings, 'RECORDS')),
      Number(need(surroundings, 'RECORD_DAYS')),
    ],
  ];
  for (const [what, storage, days] of places) {
    let count = 0;
    // Hidden versions too: they still hold what they held.
    for (const version of await storage.versions()) {
      const ends = version.at.getTime() + days * DAY;
      if (version.isMarker || now().getTime() < ends + OVERDUE_AFTER) continue;
      const lock = await storage.lockedUntil(version);
      const isKeptOnPurpose = lock !== null && lock.getTime() > ends + A_LITTLE;
      if (!isKeptOnPurpose) count += 1;
    }
    if (count > 0) {
      problems.push(`${count} ${what} files should have been deleted more than 12 hours ago`);
    }
  }

  const report: Report = {
    at: now().toISOString(),
    newestFullBackupAt: newest?.at.toISOString() ?? null,
    problems,
  };
  const memory = amazonOf(surroundings, need(surroundings, 'MEMORY_REGION'), on.fetchIt);
  await memory.json('ssm', 'AmazonSSM.PutParameter', {
    Name: PARAMETERS.report,
    Value: JSON.stringify(report),
    Type: 'String',
    Overwrite: true,
  });
  return report;
}

export const handler = (): Promise<Report> => dailyCheck(real());
