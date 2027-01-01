import {
  existsSync,
  mkdirSync,
  readdirSync,
  readlinkSync,
  renameSync,
  rmSync,
  symlinkSync,
} from 'node:fs';
import { basename, join } from 'node:path';
import type { OpeningHours } from '../../shared/opening-hours.ts';
import type { Clock } from '../../server/platform/clock.ts';
import type { SenderState } from '../../server/platform/sender-state.ts';
import { readJsonFile, readText, writeWhole } from '../../server/platform/small-files.ts';
import type { Bell } from '../../server/running/bell.ts';
import type { RunProgram } from '../computer/programs.ts';
import { FILES, type CheckProof, type GitHub, type ListedVersion } from './github.ts';
import {
  isReleaseTime,
  whyDatabaseDoesNotFit,
  whyNotNow,
  whyNotThisNote,
  whyNotThisPackage,
  type Situation,
} from './rules.ts';
import type { InstallerSettings, Place, Places } from './settings.ts';
import {
  descriptionShape,
  isNewer,
  noteShape,
  type Description,
  type KeptMemory,
  type Memory,
  type Note,
} from './versions.ts';

/** Something a person asked for is not possible, or a version was refused. The words say why. */
export class NotInstalled extends Error {
  override name = 'NotInstalled';
}

export interface InstallerParts {
  settings: InstallerSettings;
  places: Places;
  clock: Clock;
  memory: KeptMemory;
  gitHub: GitHub;
  checkProof: CheckProof;
  run: RunProgram;
  bell: Bell;
  hours: () => OpeningHours | null;
  sender: () => SenderState | null;
  /** Asks the app whether ordering works. Null when it does not answer. */
  practise: (address: string) => Promise<{ answer: string; version: string } | null>;
  stagingMayRun: () => boolean;
  wait: (milliseconds: number) => Promise<void>;
}

export interface Installer {
  /** Every 5 minutes: finishes what was interrupted, then urgent repairs, normal releases and staging. */
  look(): Promise<string[]>;
  /** Without a version: to the one before. Needs no approval (Q4). */
  goBack(version?: string): Promise<string[]>;
  /** For a new or rebuilt computer: a person chooses the version. Only while releases are off. */
  startVersion(version: string): Promise<string[]>;
  /** The result of the developer's checks on staging, for exactly the package that runs there (R-17). */
  recordPass(packageCheck: string, passed: boolean, by: string): string[];
  switchReleases(on: boolean): string[];
  /** After a restore, before anything else (R-18). */
  loadMemory(memory: Memory): string[];
  status(): string[];
}

const PRACTICE_WITHIN = 2 * 60_000;
const ASK_AGAIN = 5_000;
const KEPT = 2;
/** Beside each unpacked version: the check value of the package it came from. */
const CHECK_FILE = '.package-check';

export function createInstaller(parts: InstallerParts): Installer {
  const { places, clock, memory, gitHub, checkProof, run, bell, wait } = parts;
  const { live } = places;

  const situation = (): Situation => ({
    memory: memory.get(),
    settings: parts.settings,
    hours: parts.hours(),
    sender: parts.sender(),
    now: clock.now(),
  });
  const folderOf = (place: Place, version: string): string =>
    join(place.folder, 'versions', version);

  // --- Fetching ------------------------------------------------------------------------------------

  /** A folder for downloads that nobody has checked yet. Always emptied afterwards. */
  async function withDownloads<T>(place: Place, work: (folder: string) => Promise<T>): Promise<T> {
    const folder = join(place.folder, 'versions', '.fetched');
    rmSync(folder, { recursive: true, force: true });
    mkdirSync(folder, { recursive: true, mode: 0o700 });
    try {
      return await work(folder);
    } finally {
      rmSync(folder, { recursive: true, force: true });
    }
  }

  /**
   * The release note, if GitHub's release steps really wrote it. Null when nobody wants it now: then its
   * proof is not looked at either, and nothing it says is used.
   */
  async function fetchNote(
    version: string,
    isWanted: (unproven: Note) => boolean = () => true,
  ): Promise<Note | null> {
    return withDownloads(live, async (folder) => {
      const [file, proof] = [join(folder, FILES.note), join(folder, FILES.noteProof)];
      await gitHub.fetchFile(version, 'note', file);
      const note = noteShape.safeParse(readJsonFile(file));
      if (!note.success || note.data.version !== version) {
        throw new NotInstalled(`The release note of version ${version} cannot be understood`);
      }
      if (!isWanted(note.data)) return null;
      await gitHub.fetchFile(version, 'noteProof', proof);
      await checkProof(file, proof, 'note');
      return note.data;
    });
  }

  /** A package that was fetched and proven before, and not installed. It is not fetched twice. */
  function keptPackage(version: string, expected: string): Description | null {
    const inside = folderOf(live, version);
    if (readText(join(inside, CHECK_FILE)) !== expected) return null;
    const read = descriptionShape.safeParse(readJsonFile(join(inside, 'release.json')));
    return read.success ? read.data : null;
  }

  /** Fetches and unpacks a package, after its check value and its proof were found right. */
  async function fetchPackage(
    place: Place,
    version: string,
    expected: string | null,
    kinds: Description['kind'][],
  ): Promise<{ described: Description; check: string }> {
    return withDownloads(place, async (folder) => {
      const [file, proof] = [join(folder, FILES.package), join(folder, FILES.packageProof)];
      const check = await gitHub.fetchFile(version, 'package', file);
      if (expected !== null && check !== expected) {
        throw new NotInstalled(
          `The package of version ${version} is not the one that was approved`,
        );
      }
      await gitHub.fetchFile(version, 'packageProof', proof);
      let proven: Description['kind'] | undefined;
      let refused: unknown;
      for (const kind of kinds) {
        try {
          await checkProof(file, proof, kind === 'urgent' ? 'urgentPackage' : 'normalPackage');
          proven = kind;
          break;
        } catch (error) {
          refused = error;
        }
      }
      if (proven === undefined) throw refused;
      const unpacked = join(folder, 'unpacked');
      mkdirSync(unpacked);
      await run('/usr/bin/tar', [
        ...['--extract', '--gzip', '--file', file, '--directory', unpacked],
        ...['--no-same-owner', '--no-same-permissions'],
      ]);
      const read = descriptionShape.safeParse(readJsonFile(join(unpacked, 'release.json')));
      if (!read.success) {
        throw new NotInstalled(`Version ${version} does not describe itself correctly`);
      }
      const described = read.data;
      if (described.version !== version || described.kind !== proven) {
        throw new NotInstalled(`The package of version ${version} was not built as it says`);
      }
      writeWhole(join(unpacked, CHECK_FILE), check);
      const to = folderOf(place, version);
      rmSync(to, { recursive: true, force: true });
      renameSync(unpacked, to);
      return { described, check };
    });
  }

  // --- Changing what runs --------------------------------------------------------------------------

  /** At one moment the old version, at the next the new one. Never something in between. */
  function pointTo(place: Place, version: string): void {
    const beside = join(place.folder, 'current.new');
    rmSync(beside, { force: true });
    symlinkSync(join('versions', version), beside);
    renameSync(beside, join(place.folder, 'current'));
  }
  const pointsTo = (place: Place): string | null => {
    const link = join(place.folder, 'current');
    return existsSync(link) ? basename(readlinkSync(link)) : null;
  };

  /** Also refuses when the new version needs a secret that is not there yet. Nothing has changed then. */
  const changeDatabase = (place: Place, version: string): Promise<string> =>
    run(
      '/usr/sbin/runuser',
      [
        ...['-u', place.account, '--'],
        join(folderOf(place, version), 'node/bin/node'),
        join(folderOf(place, version), 'dist/program/server/commands/run.js'),
        ...[place.settingsFile, 'change-database'],
      ],
      { within: 10 * 60_000 },
    );
  const applyShared = (version: string): Promise<string> =>
    run('/usr/bin/bash', [join(folderOf(live, version), 'hosting/shared/setup.sh'), 'update'], {
      within: 10 * 60_000,
    });
  const restart = (place: Place): Promise<string> =>
    run('/usr/bin/systemctl', ['restart', place.service]);

  /** The practice order says "yes", with this version's number, within 2 minutes. */
  async function works(place: Place, version: string): Promise<boolean> {
    for (let waited = 0; waited < PRACTICE_WITHIN; waited += ASK_AGAIN) {
      const said = await parts.practise(place.address);
      if (said?.answer === 'yes' && said.version === version) return true;
      await wait(ASK_AGAIN);
    }
    return false;
  }

  /** Every version newer than this one, whether it was the faulty one or not (R-15). */
  async function blockNewerThan(version: string): Promise<boolean> {
    memory.change({ blockNewerThan: version });
    let existing: ListedVersion[];
    try {
      existing = await gitHub.versions();
    } catch {
      return false;
    }
    block(existing, version);
    return true;
  }
  function block(existing: ListedVersion[], version: string): void {
    const newer = existing.map((one) => one.version).filter((one) => isNewer(one, version));
    memory.change({
      blocked: [...new Set([...memory.get().blocked, ...newer])],
      blockNewerThan: null,
    });
  }

  /** Back to a version whose files are still here. Its shared settings come back with it. */
  async function returnTo(target: Description): Promise<string[]> {
    const before = memory.get();
    const from = before.live;
    memory.change({
      live: target,
      older: before.older.filter(({ version }) => isNewer(target.version, version)),
      repairs: before.repairs.filter((repair) => !isNewer(repair, target.version)),
      blocked: [...new Set([...before.blocked, ...(from === null ? [] : [from.version])])],
      // If the computer stops now, the next look carries on from here.
      inProgress: true,
    });
    pointTo(live, target.version);
    const lines = [`Version ${target.version} is running again`];
    if (from?.sharedSettings !== target.sharedSettings) {
      try {
        await applyShared(target.version);
      } catch (error) {
        // The app itself matters more. It is started again in any case.
        lines.push(`But its shared settings could not be put back: ${wordsOf(error)}`);
      }
    }
    await restart(live);
    const allBlocked = await blockNewerThan(target.version);
    if (!(await works(live, target.version))) {
      lines.push('But the practice order does not succeed. See docs/repair.md');
    }
    memory.change({ inProgress: false });
    if (!allBlocked) {
      lines.push('GitHub cannot be asked. Automatic releases wait until it can');
    }
    return lines;
  }

  /** Installs an approved version that is already unpacked, and judges it. */
  async function release(described: Description): Promise<string[]> {
    const { version } = described;
    const before = memory.get();
    // Run first. If one fails, it is undone, and the old version keeps running.
    await changeDatabase(live, version);
    memory.change({
      live: described,
      older: before.live === null ? before.older : [before.live, ...before.older],
      inProgress: true,
    });
    pointTo(live, version);
    let fault = 'the practice order did not succeed within 2 minutes';
    try {
      if (before.live?.sharedSettings !== described.sharedSettings) await applyShared(version);
      await restart(live);
      if (await works(live, version)) {
        accept();
        return [`Version ${version} is live`];
      }
    } catch (error) {
      fault = wordsOf(error);
    }
    return takeBack(fault);
  }

  function accept(): void {
    const { live: now, repairs, older } = memory.get();
    if (now === null) return;
    memory.change({
      inProgress: false,
      older: older.slice(0, KEPT),
      repairs:
        now.kind === 'urgent'
          ? [...new Set([...repairs, now.version])]
          : repairs.filter((repair) => !now.repairs.includes(repair)),
    });
    tidy(live, [now.version, ...memory.get().older.map(({ version }) => version)]);
    bell.over('release');
  }

  async function takeBack(fault: string): Promise<string[]> {
    const { live: faulty, older } = memory.get();
    const [previous] = older;
    if (
      faulty === null ||
      previous === undefined ||
      whyDatabaseDoesNotFit(previous, faulty) !== null
    ) {
      memory.change({ inProgress: false });
      const words = `Version ${faulty?.version ?? ''} does not work, and cannot be taken back: ${fault}`;
      bell.warn('release', words, { everyTime: true });
      return [words];
    }
    const lines = await returnTo(previous);
    bell.warn('release', `Version ${faulty.version} was taken back: ${fault}`, {
      everyTime: true,
    });
    return lines;
  }

  function tidy(place: Place, keep: string[]): void {
    for (const name of readdirSync(join(place.folder, 'versions'))) {
      if (!keep.includes(name) && name !== pointsTo(place)) {
        rmSync(join(place.folder, 'versions', name), { recursive: true, force: true });
      }
    }
  }

  // --- The steps of one look -----------------------------------------------------------------------

  /** The computer stopped in the middle of a release. */
  async function finishInterrupted(): Promise<string[]> {
    const { inProgress, live: now } = memory.get();
    if (!inProgress || now === null) return [];
    try {
      pointTo(live, now.version);
      await applyShared(now.version);
      await restart(live);
      if (await works(live, now.version)) {
        accept();
        return [`Version ${now.version} is live`];
      }
    } catch (error) {
      return takeBack(wordsOf(error));
    }
    return takeBack('the practice order did not succeed within 2 minutes');
  }

  async function installLive(existing: ListedVersion[]): Promise<string[]> {
    const { live: running, blocked } = memory.get();
    if (running === null) return [];
    const approved = existing.filter(
      ({ version, has }) =>
        has.has(FILES.note) && isNewer(version, running.version) && !blocked.includes(version),
    );
    const refusals: string[] = [];
    for (const { version } of approved) {
      try {
        // Outside the release time, nobody needs to hear about a version that is simply waiting.
        const note = await fetchNote(version, (said) => whyNotNow(said, situation()) === null);
        if (note === null) continue;
        const never = whyNotThisNote(note, situation());
        if (never !== null) throw new NotInstalled(`Version ${version} is not installed: ${never}`);
        const described =
          keptPackage(version, note.package) ??
          (await fetchPackage(live, version, note.package, [note.kind])).described;
        const wrong = whyNotThisPackage(described, note, situation());
        if (wrong !== null) {
          throw new NotInstalled(`Version ${version} is not installed: ${wrong}`);
        }
        return [...refusals, ...(await release(described))];
      } catch (error) {
        const words = wordsOf(error);
        bell.warn(`release${version.replaceAll('.', 'x')}`, words);
        refusals.push(words);
      }
    }
    return refusals;
  }

  async function installStaging(existing: ListedVersion[]): Promise<string[]> {
    const { staging } = places;
    const { staging: running, stagingFailed, blocked } = memory.get();
    const newest = existing.find(
      ({ has }) => has.has(FILES.package) && has.has(FILES.packageProof),
    );
    if (
      newest === undefined ||
      !parts.stagingMayRun() ||
      (running !== null && !isNewer(newest.version, running.version)) ||
      stagingFailed.includes(newest.version) ||
      blocked.includes(newest.version)
    ) {
      return [];
    }
    const { version } = newest;
    const failed = (fault: string): string[] => {
      memory.change({ stagingFailed: [...memory.get().stagingFailed, version].slice(-20) });
      const words = `Version ${version} does not work on staging: ${fault}`;
      bell.warn('staging', words, { everyTime: true });
      return [words];
    };
    const { check } = await fetchPackage(staging, version, null, ['normal', 'urgent']);
    const inside = folderOf(staging, version);
    try {
      // Staging's own part runs with staging's own account. It cannot reach anything of the live app.
      await run('/usr/sbin/runuser', [
        ...['-u', staging.account, '--', '/usr/bin/bash'],
        join(inside, 'hosting/staging/apply.sh'),
      ]);
      await run('/usr/bin/systemctl', ['restart', staging.databaseService]);
      await changeDatabase(staging, version);
      pointTo(staging, version);
      await restart(staging);
      if (await works(staging, version)) {
        memory.change({ staging: { version, package: check } });
        tidy(staging, [version, ...(running === null ? [] : [running.version])]);
        return [`Version ${version} is on staging. Its check value is ${check}`];
      }
    } catch (error) {
      if (running !== null) pointTo(staging, running.version);
      return failed(wordsOf(error));
    }
    if (running !== null) {
      pointTo(staging, running.version);
      await restart(staging);
    }
    return failed('the practice order did not succeed within 2 minutes');
  }

  return {
    async look() {
      const lines = await finishInterrupted();
      let existing: ListedVersion[];
      try {
        existing = await gitHub.versions();
      } catch (error) {
        bell.warn('gitHub', `The installer cannot ask GitHub: ${wordsOf(error)}`);
        await bell.send();
        return [...lines, 'GitHub cannot be asked'];
      }
      const { blockNewerThan: waiting } = memory.get();
      if (waiting !== null) block(existing, waiting);
      if (memory.get().releasesOn) lines.push(...(await installLive(existing)));
      try {
        lines.push(...(await installStaging(existing)));
      } catch (error) {
        const words = `Staging was not brought up to date: ${wordsOf(error)}`;
        bell.warn('staging', words);
        lines.push(words);
      }
      await bell.send();
      return lines;
    },

    async goBack(version) {
      const { live: now, older } = memory.get();
      const target =
        version === undefined ? older[0] : older.find((one) => one.version === version);
      if (now === null || target === undefined) {
        const here = older.map((one) => one.version).join(', ');
        throw new NotInstalled(
          `There is no such version to go back to. On this computer: ${here === '' ? 'none' : here}`,
        );
      }
      const wrong = whyDatabaseDoesNotFit(target, now);
      if (wrong !== null) {
        throw new NotInstalled(`Going back to version ${target.version} is not possible: ${wrong}`);
      }
      const lines = await returnTo(target);
      await bell.send();
      return lines;
    },

    async startVersion(version) {
      const { releasesOn, blocked } = memory.get();
      if (releasesOn) throw new NotInstalled('Switch automatic releases off first');
      if (blocked.includes(version)) throw new NotInstalled(`Version ${version} was taken back`);
      const note = await fetchNote(version);
      if (note === null) throw new NotInstalled(`Version ${version} has no release note`);
      const { described } = await fetchPackage(live, version, note.package, [note.kind]);
      const wrong = whyNotThisPackage(described, note, situation());
      if (wrong !== null) throw new NotInstalled(`Version ${version} is not installed: ${wrong}`);
      return release(described);
    },

    recordPass(packageCheck, passed, by) {
      const { staging, passes } = memory.get();
      if (staging?.package !== packageCheck) {
        throw new NotInstalled(
          `This package does not run on staging. There runs ${staging?.package ?? 'none'}`,
        );
      }
      const at = clock.now().toISOString();
      memory.change({ passes: [...passes, { package: packageCheck, passed, at, by }] });
      return [`Version ${staging.version}: ${passed ? 'passed' : 'failed'}, noted for ${by}`];
    },

    switchReleases(on) {
      if (on && memory.get().live === null) {
        throw new NotInstalled('Choose the first version yourself: start-version <version>');
      }
      memory.change({ releasesOn: on });
      return [`Automatic releases are ${on ? 'on' : 'off'}`];
    },

    loadMemory(loaded) {
      if (memory.get().live !== null) {
        throw new NotInstalled('A version runs already. Load the memory before the first version');
      }
      // What ran on the old computer is not on this one. What was taken back stays taken back.
      memory.change({
        ...loaded,
        releasesOn: false,
        live: null,
        older: [],
        inProgress: false,
        staging: null,
      });
      return [
        `On the old computer ran version ${loaded.live?.version ?? 'none'}`,
        `Taken back, and never to be used again: ${loaded.blocked.join(', ') || 'none'}`,
        'Automatic releases are off',
      ];
    },

    status() {
      const now = memory.get();
      return [
        `Live: ${now.live?.version ?? 'none'}`,
        `Before: ${now.older.map(({ version }) => version).join(', ') || 'none'}`,
        `Staging: ${now.staging === null ? 'none' : `${now.staging.version}, package ${now.staging.package}`}`,
        `Automatic releases: ${now.releasesOn ? 'on' : 'off'}${isReleaseTime(clock.now()) ? ', and it is release time' : ''}`,
        `Taken back: ${now.blocked.join(', ') || 'none'}`,
        ...(now.repairs.length === 0
          ? []
          : [`The next version has to contain the repair of ${now.repairs.join(', ')}`]),
      ];
    },
  };
}

const wordsOf = (error: unknown): string =>
  error instanceof Error ? error.message : 'something unknown went wrong';
