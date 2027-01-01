import { indiaTime } from '../../shared/india-time.ts';
import { isOpen, type OpeningHours } from '../../shared/opening-hours.ts';
import type { SenderState } from '../../server/platform/sender-state.ts';
import type { InstallerSettings } from './settings.ts';
import { isNewer, type Description, type Memory, type Note } from './versions.ts';

/**
 * Every rule about what may be installed. Each function gives the reason why not, in words for the
 * developers, or null when nothing speaks against it.
 */
export interface Situation {
  memory: Memory;
  settings: InstallerSettings;
  /** Null: there is no valid file with the opening hours. */
  hours: OpeningHours | null;
  sender: SenderState | null;
  now: Date;
}

const RELEASES_FROM = '05:45';
const RELEASES_UNTIL = '06:30';
const FULL_BACKUP_FROM = '05:15';

/** "05:47" in India. */
const timeOf = (at: Date): string => indiaTime(at).slice(11, 16);

export const isReleaseTime = (now: Date): boolean =>
  timeOf(now) >= RELEASES_FROM && timeOf(now) <= RELEASES_UNTIL;

function hasTodaysFullBackup({ sender, now }: Situation): boolean {
  if (sender?.fullBackupAt === null || sender?.fullBackupAt === undefined) return false;
  const today = indiaTime(now).slice(0, 10);
  return new Date(sender.fullBackupAt) >= new Date(`${today}T${FULL_BACKUP_FROM}:00+05:30`);
}

const hasBoth = (note: Note): boolean =>
  note.approvals.includes('productOwner') && note.approvals.includes('leadDeveloper');

/** What can already be said before the package itself is fetched. */
export function whyNotThisNote(note: Note, on: Situation): string | null {
  const { memory, settings, hours, now } = on;
  if (memory.blocked.includes(note.version)) return 'it was taken back, and never returns';
  if (memory.blockNewerThan !== null)
    return 'GitHub has to say first which versions are taken back';
  if (memory.live !== null && !isNewer(note.version, memory.live.version)) {
    return `it is not newer than version ${memory.live.version}, which is running`;
  }
  if (note.kind === 'urgent') {
    // Without valid opening hours, both have to agree (R-19).
    const oneIsEnough =
      settings.oneApprovalDuringOpeningHours && hours !== null && isOpen(hours, now);
    if (!oneIsEnough && !hasBoth(note)) return 'both approvers have to agree';
    return null;
  }
  if (!hasBoth(note)) return 'both approvers have to agree';
  const pass = memory.passes.findLast((one) => one.package === note.package);
  if (pass === undefined) return 'nobody has checked exactly this package on staging';
  if (!pass.passed) return 'exactly this package failed its checks on staging';
  return null;
}

/** The time and the backup are not faults of a version. The next look asks again. */
export function whyNotNow(note: Note, on: Situation): string | null {
  if (note.kind === 'urgent') return null;
  if (!isReleaseTime(on.now)) return `releases happen from ${RELEASES_FROM} to ${RELEASES_UNTIL}`;
  if (!hasTodaysFullBackup(on)) return "today's full backup has not been sent yet";
  return null;
}

/**
 * May a computer with the database of `from` run `to`, and come back? A change that removes an old form
 * is safe only when the version that stopped using it is one of the two (R-16).
 */
export function whyDatabaseDoesNotFit(older: Description, newer: Description): string | null {
  const known = new Set(older.databaseChanges.map(({ number }) => number));
  for (const change of newer.databaseChanges) {
    if (known.has(change.number) || !change.removesOldForm) continue;
    if (change.needsLive !== null && known.has(change.needsLive)) continue;
    const first = newer.databaseChanges.find(({ number }) => number === change.needsLive);
    return `database change ${change.number} removes an old form that version ${older.version} still uses. Version ${first?.since ?? 'with the change before it'} has to go live first`;
  }
  return null;
}

/** What only the package itself can say. The proof covers these words. */
export function whyNotThisPackage(
  described: Description,
  note: Note,
  { memory }: Situation,
): string | null {
  if (described.version !== note.version || described.kind !== note.kind) {
    return 'the package is not the one that the release note names';
  }
  const { live } = memory;
  if (live === null) return null;
  if (described.kind === 'urgent') {
    if (described.basedOn !== live.version) {
      return `an urgent repair has to be built on version ${live.version}, which is running`;
    }
    const numbers = ({ databaseChanges }: Description): string =>
      databaseChanges.map(({ number }) => number).join();
    if (numbers(described) !== numbers(live)) return 'an urgent repair may not change the database';
    if (described.sharedSettings !== live.sharedSettings) {
      return 'an urgent repair may not change the shared settings of the computer';
    }
    return null;
  }
  const missing = memory.repairs.filter((repair) => !described.repairs.includes(repair));
  if (missing.length > 0) return `the urgent repair of version ${missing.join(', ')} is not in it`;
  return whyDatabaseDoesNotFit(live, described);
}
