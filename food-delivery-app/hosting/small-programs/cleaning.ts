import { AmazonRefused } from '../amazon/amazon.ts';
import { createStorage } from '../amazon/storage.ts';
import { amazonOf, need, real, type On } from './surroundings.ts';

/**
 * Deletes copies whose time is over, every hour. It deletes versions, not names: an ordinary deletion only
 * hides a file, and customers' details would stay for ever. It cannot delete too early, because the lock
 * refuses. A copy that a holder made stay longer is refused too, and the others are still deleted.
 */
const DAY = 86_400_000;

export interface Cleaned {
  deleted: number;
  /** Still locked, so kept on purpose. */
  locked: number;
}

export async function cleaning(on: On): Promise<Cleaned> {
  const { surroundings, now } = on;
  const amazon = amazonOf(surroundings, undefined, on.fetchIt);
  // Each storage has its own time. The security records' time is set together with their lock.
  const places = [
    { address: need(surroundings, 'BACKUPS'), days: Number(need(surroundings, 'BACKUP_DAYS')) },
    { address: need(surroundings, 'RECORDS'), days: Number(need(surroundings, 'RECORD_DAYS')) },
  ];
  const cleaned: Cleaned = { deleted: 0, locked: 0 };
  let fault: unknown;
  for (const { address, days } of places) {
    if (!Number.isInteger(days) || days < 1) throw new Error('A number of days is not valid');
    const storage = createStorage(amazon, address);
    const oldest = now().getTime() - days * DAY;
    const all = await storage.versions();
    // Markers hold nothing. They go last, so that nothing they hid comes back into sight.
    const overdue = [
      ...all.filter(({ isMarker, at }) => !isMarker && at.getTime() <= oldest),
      ...all.filter(({ isMarker }) => isMarker),
    ];
    for (const version of overdue) {
      try {
        await storage.delete(version);
        cleaned.deleted += 1;
      } catch (error) {
        if (error instanceof AmazonRefused && error.status === 403) cleaned.locked += 1;
        // One file that cannot be deleted must not keep the others.
        else fault ??= error;
      }
    }
  }
  if (fault !== undefined) throw new Error('Some versions were not deleted', { cause: fault });
  return cleaned;
}

export const handler = (): Promise<Cleaned> => cleaning(real());
