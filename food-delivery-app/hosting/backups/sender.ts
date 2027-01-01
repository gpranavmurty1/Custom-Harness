import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { createReadStream, mkdirSync, readdirSync, readFileSync, rmSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import * as z from 'zod/mini';
import { indiaTime } from '../../shared/india-time.ts';
import type { Clock } from '../../server/platform/clock.ts';
import { senderStateShape, type SenderState } from '../../server/platform/sender-state.ts';
import { readJsonFile, readText, writeWhole } from '../../server/platform/small-files.ts';
import type { Storage } from '../amazon/storage.ts';
import { LOCKED, lockTo } from './locking.ts';
import { THROWING_AWAY } from './keep-change.ts';
import type { BackupSettings } from './settings.ts';

/**
 * Sends copies to account 2. It may add files there, and nothing else: not list, read, change or delete.
 * What it cannot send waits on the disk.
 */
export interface Sender {
  /** Several times a minute: sends everything that waits, oldest first. */
  round(): Promise<void>;
  /** The full copy at 5:15, or at once when changes were thrown away. Runs beside the rounds. */
  fullCopyIfDue(): Promise<void>;
  /** Once an hour: sign-in records and visits. Whenever it changed: the installer's memory. */
  copyRecords(): Promise<void>;
}

export interface SenderParts {
  settings: BackupSettings;
  clock: Clock;
  backups: Storage;
  securityRecords: Storage;
  /** Tells the system's own records what went wrong, without anything about a customer. */
  say: (words: string) => void;
}

/** Orders come first: from here on, waiting changes are thrown away (Q2 of the NFR Design). */
export const MOST_WAITING = 5_000_000_000;
export const STATE_FILE = 'state.json';
const FULL_COPY_FROM = '05:15';
const HOUR = 3_600_000;
const TRY_FULL_COPY_AGAIN = 5 * 60_000;
const KEEP_VISITS_DAYS = 180;
const DAY = 24 * HOUR;

/** What the sender remembers for itself. The app reads only `state.json`. */
const notesShape = z.object({
  recordsAt: z.nullable(z.string()),
  visitsUpTo: z.nullable(z.string()),
  /** Check values of what was sent last, so that nothing is sent twice. */
  sent: z.record(z.string(), z.string()),
});

export function createSender(parts: SenderParts): Sender {
  const { settings, clock, backups, securityRecords, say } = parts;
  const changes = join(settings.waitingFolder, 'changes');
  const others = join(settings.waitingFolder, 'others');
  const stateFile = join(settings.stateFolder, STATE_FILE);
  const notesFile = join(settings.stateFolder, 'notes.json');
  const throwingAway = join(settings.stateFolder, THROWING_AWAY);
  for (const folder of [changes, others, settings.stateFolder, settings.visitsFolder]) {
    mkdirSync(folder, { recursive: true });
  }
  // A copy that was being made when the computer stopped is useless.
  for (const name of readdirSync(others)) rmSync(join(others, name), { force: true });

  const readState = senderStateShape.safeParse(readJsonFile(stateFile));
  let state: SenderState = readState.success
    ? readState.data
    : { sentUpTo: null, waitingBytes: 0, fullBackupAt: null, threwAwayAt: null };
  const readNotes = notesShape.safeParse(readJsonFile(notesFile));
  let notes = readNotes.success ? readNotes.data : { recordsAt: null, visitsUpTo: null, sent: {} };
  /** A full copy that has arrived. Its "finished" note follows when every change before it has, too. */
  let arrived: { stamp: string; startedAt: Date } | null = null;
  let isSending = false;
  let isCopying = false;
  let nextFullCopy = 0;

  const now = (): Date => clock.now();
  const stampOf = (at: Date): string => indiaTime(at).slice(0, 19).replaceAll(':', '-');
  const saveState = (change: Partial<SenderState>): void => {
    state = { ...state, ...change };
    // The app reads it with another account.
    writeWhole(stateFile, JSON.stringify(state), 0o644);
  };
  const saveNotes = (change: Partial<typeof notes>): void => {
    notes = { ...notes, ...change };
    writeWhole(notesFile, JSON.stringify(notes));
  };

  /** Oldest first. A file that is still being written has another ending. */
  function waiting(): { path: string; name: string; at: Date; size: number }[] {
    return readdirSync(changes)
      .filter((name) => name.endsWith(LOCKED))
      .map((name) => {
        const path = join(changes, name);
        const { mtime, size } = statSync(path);
        return { path, name, at: mtime, size };
      })
      .sort((a, b) => a.at.getTime() - b.at.getTime() || a.name.localeCompare(b.name));
  }
  const bytesIn = (files: { size: number }[]): number =>
    files.reduce((sum, { size }) => sum + size, 0);

  /** The app goes on taking orders. A new full copy makes the next restore possible again. */
  function throwAway(files: { path: string }[]): void {
    writeWhole(throwingAway, `${indiaTime(now())}\n`, 0o644);
    saveState({ threwAwayAt: now().toISOString() });
    for (const { path } of files) rmSync(path, { force: true });
    arrived = null;
    say('Waiting changes reached 5 GB and were thrown away');
  }

  async function sendChanges(): Promise<void> {
    const files = waiting();
    for (const { path, name, at } of files) {
      const [database = '', file = ''] = name.split('_');
      await backups.add(`changes/${database}/${file}`, path);
      rmSync(path);
      saveState({ sentUpTo: at.toISOString() });
    }
  }

  /** The place answers again. Only now does it make sense to keep changes, and to copy everything. */
  async function tryPlaceAgain(): Promise<void> {
    const probe = join(others, 'answers.txt');
    writeWhole(probe, 'Is anybody there?\n');
    try {
      await backups.add(`answers/${stampOf(now())}.txt`, probe);
    } finally {
      rmSync(probe, { force: true });
    }
    rmSync(throwingAway, { force: true });
    nextFullCopy = 0;
  }

  async function finishFullCopy(): Promise<void> {
    if (arrived === null) return;
    const { stamp, startedAt } = arrived;
    const note = join(others, 'finished.json');
    writeWhole(note, `${JSON.stringify({ startedAt: startedAt.toISOString() })}\n`);
    await backups.add(`full/${stamp}/finished.json`, note);
    rmSync(note);
    arrived = null;
    saveState({ fullBackupAt: startedAt.toISOString() });
  }

  async function add(place: Storage, name: string, source: Readable, waitAs: string) {
    const path = join(others, waitAs + LOCKED);
    try {
      await lockTo(source, path, settings.lockFor);
      await place.add(name + LOCKED, path);
    } finally {
      rmSync(path, { force: true });
    }
  }

  /** What a program says, as a stream that fails when the program fails. */
  async function* saidBy([file = '', ...given]: string[]): AsyncGenerator<Buffer> {
    const program = spawn(file, given, { stdio: ['ignore', 'pipe', 'pipe'] });
    let complaint = '';
    program.stderr.on('data', (part: Buffer) => {
      complaint = (complaint + part.toString()).slice(-300);
    });
    const ended = new Promise<number | null>((done, failed) => {
      program.once('error', failed);
      program.once('close', done);
    });
    ended.catch(() => undefined);
    try {
      for await (const part of program.stdout) yield part as Buffer;
      const result = await ended;
      if (result !== 0) throw new Error(`${file} failed: ${complaint.trim()}`);
    } finally {
      program.kill();
    }
  }

  function isFullCopyDue(): boolean {
    const last = state.fullBackupAt === null ? 0 : new Date(state.fullBackupAt).getTime();
    if (state.threwAwayAt !== null && new Date(state.threwAwayAt).getTime() >= last) return true;
    const today = new Date(`${indiaTime(now()).slice(0, 10)}T${FULL_COPY_FROM}:00+05:30`);
    const due = now() >= today ? today.getTime() : today.getTime() - DAY;
    return last < due;
  }

  /** Files of today and yesterday, whose content is not the one that was sent last. */
  async function copyFolder(kind: string, folder: string, form: RegExp): Promise<void> {
    const oldest = indiaTime(new Date(now().getTime() - DAY)).slice(0, 10);
    for (const file of readdirSync(folder).sort()) {
      const day = form.exec(file)?.[1];
      if (day === undefined || day < oldest) continue;
      const path = join(folder, file);
      const check = createHash('sha256').update(readFileSync(path)).digest('hex');
      if (notes.sent[file] === check) continue;
      const name = `${kind}/${day}/${stampOf(now())}.jsonl`;
      await add(securityRecords, name, createReadStream(path), kind);
      const recent = Object.entries(notes.sent).filter(([known]) => known.includes(oldest));
      saveNotes({ sent: { ...Object.fromEntries(recent), ...todaysOf(), [file]: check } });
    }
  }
  const todaysOf = (): Record<string, string> => {
    const today = indiaTime(now()).slice(0, 10);
    const isKept = ([known]: [string, string]): boolean =>
      known.includes(today) || known === MEMORY_NOTE;
    return Object.fromEntries(Object.entries(notes.sent).filter(isKept));
  };

  /** Visits stand in the system's own records, which are kept for 30 days only. */
  async function noteVisits(): Promise<void> {
    const upTo = now();
    const since = notes.visitsUpTo ?? new Date(upTo.getTime() - HOUR).toISOString();
    const seconds = `@${Math.floor(new Date(since).getTime() / 1000)}`;
    const parts: Buffer[] = [];
    const command = settings.readVisits.map((word) => word.replace('SINCE', seconds));
    for await (const part of saidBy(command)) parts.push(part);
    const lines = Buffer.concat(parts).toString('utf8');
    const file = join(settings.visitsFolder, `visits-${indiaTime(upTo).slice(0, 10)}.jsonl`);
    if (lines !== '') writeWhole(file, (readText(file) ?? '') + lines);
    saveNotes({ visitsUpTo: upTo.toISOString() });
    const oldest = indiaTime(new Date(upTo.getTime() - KEEP_VISITS_DAYS * DAY)).slice(0, 10);
    for (const name of readdirSync(settings.visitsFolder)) {
      const day = VISITS.exec(name)?.[1];
      if (day !== undefined && day < oldest) rmSync(join(settings.visitsFolder, name));
    }
  }

  async function copyInstallerMemory(): Promise<void> {
    const memory = readText(settings.installerMemoryFile);
    if (memory === undefined) return;
    const check = createHash('sha256').update(memory).digest('hex');
    if (notes.sent[MEMORY_NOTE] === check) return;
    await add(backups, `installer/${stampOf(now())}.json`, Readable.from([memory]), 'installer');
    saveNotes({ sent: { ...notes.sent, [MEMORY_NOTE]: check } });
  }

  return {
    async round() {
      if (isSending) return;
      isSending = true;
      try {
        const files = waiting();
        if (bytesIn(files) >= MOST_WAITING) throwAway(files);
        if (readText(throwingAway) !== undefined) await tryPlaceAgain();
        // The note of a full copy may only follow the changes that belong to it.
        const isReady = arrived !== null;
        await sendChanges();
        if (isReady) await finishFullCopy();
      } catch (error) {
        say(`Sending failed: ${error instanceof Error ? error.message : 'unknown'}`);
      } finally {
        saveState({ waitingBytes: bytesIn(waiting()) });
        isSending = false;
      }
    },

    async fullCopyIfDue() {
      if (isCopying || arrived !== null || now().getTime() < nextFullCopy) return;
      if (readText(throwingAway) !== undefined || !isFullCopyDue()) return;
      isCopying = true;
      nextFullCopy = now().getTime() + TRY_FULL_COPY_AGAIN;
      const startedAt = now();
      const stamp = stampOf(startedAt);
      try {
        const copy = Readable.from(saidBy(settings.copyDatabase), { objectMode: false });
        await add(backups, `full/${stamp}/database.tar`, copy, 'database.tar');
        const threwAwayAt = state.threwAwayAt === null ? 0 : new Date(state.threwAwayAt).getTime();
        // Changes from the middle of this copy are missing. It could not be restored.
        if (threwAwayAt < startedAt.getTime()) arrived = { stamp, startedAt };
        // The memory also goes with each full copy, so that an old one is never the only one (R-18).
        saveNotes({ sent: { ...notes.sent, [MEMORY_NOTE]: '' } });
      } catch (error) {
        say(`The full copy failed: ${error instanceof Error ? error.message : 'unknown'}`);
      } finally {
        isCopying = false;
      }
    },

    async copyRecords() {
      const isDue =
        notes.recordsAt === null || now().getTime() - new Date(notes.recordsAt).getTime() >= HOUR;
      const jobs: [string, () => Promise<void>][] = [
        ["The installer's memory", copyInstallerMemory],
      ];
      if (isDue) {
        saveNotes({ recordsAt: now().toISOString() });
        jobs.push(
          ['Visits', noteVisits],
          ['Sign-ins', () => copyFolder('sign-ins', settings.signInsFolder, SIGN_INS)],
          ['Visits', () => copyFolder('visits', settings.visitsFolder, VISITS)],
        );
      }
      for (const [what, job] of jobs) {
        try {
          await job();
        } catch (error) {
          say(`${what} were not copied: ${error instanceof Error ? error.message : 'unknown'}`);
        }
      }
    },
  };
}

const SIGN_INS = /^sign-ins-(\d{4}-\d{2}-\d{2})\.jsonl$/;
const VISITS = /^visits-(\d{4}-\d{2}-\d{2})\.jsonl$/;
const MEMORY_NOTE = 'installer';
