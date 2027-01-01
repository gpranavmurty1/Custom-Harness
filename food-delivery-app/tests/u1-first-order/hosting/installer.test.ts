import { createHash } from 'node:crypto';
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  readlinkSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { createGitHub, createProofCheck, FILES } from '../../../hosting/installer/github.ts';
import {
  createInstaller,
  type Installer,
  type InstallerParts,
} from '../../../hosting/installer/installer.ts';
import type { Place, Places } from '../../../hosting/installer/settings.ts';
import {
  keepMemory,
  type Description,
  type KeptMemory,
  type Memory,
  type Note,
} from '../../../hosting/installer/versions.ts';
import { newKey } from '../../../server/platform/locker.ts';
import { createRecords } from '../../../server/platform/records.ts';
import { createBell, type Bell } from '../../../server/running/bell.ts';
import { readOpeningHours } from '../../../shared/opening-hours.ts';
import { ALWAYS_OPEN, NEVER_OPEN } from '../support/running-app.ts';
import { createTestClock, MINUTE, type TestClock } from '../support/test-clock.ts';

/** 5:50 in India: release time. */
const RELEASE_TIME = '2027-01-05T05:50:00+05:30';
const SHARED = 'a'.repeat(64);

let folder: string;
let clock: TestClock;
let memory: KeptMemory;
let bell: Bell;
let installer: Installer;
let parts: InstallerParts;
/** GitHub's list: the files of each version. */
let released: Map<string, Map<string, Buffer>>;
/** Which file was proven, and as what. */
let proofs: Map<string, string>;
let ran: string[];
let gitHubIsAway: boolean;
/** Versions that start, but in which ordering fails. */
let faulty: Set<string>;
let failing: string | null;

const placeOf = (name: string): Place => ({
  folder: join(folder, name),
  settingsFile: `/made-up/${name}.json`,
  account: `food-${name}`,
  service: `food-${name}-app.service`,
  databaseService: `postgresql@18-${name}.service`,
  address: `http://${name}`,
});
let places: Places;
const running = (name: 'live' | 'staging' = 'live'): string | null => {
  const link = join(folder, name, 'current');
  return existsSync(link) ? readlinkSync(link).replace('versions/', '') : null;
};
const checkOf = (content: Buffer): string => createHash('sha256').update(content).digest('hex');
const ways = (): string[] => bell.current().warnings.map(({ words }) => words);

beforeEach(() => {
  folder = resolve(import.meta.dirname, '../../../.local', `installer-${newKey()}`);
  places = {
    live: placeOf('live'),
    staging: placeOf('staging'),
    openingHoursFile: '',
    senderStateFile: '',
    memoryFolder: join(folder, 'memory'),
  };
  for (const name of ['live', 'staging'])
    mkdirSync(join(folder, name, 'versions'), { recursive: true });
  mkdirSync(places.memoryFolder);
  clock = createTestClock(RELEASE_TIME);
  released = new Map();
  proofs = new Map();
  ran = [];
  gitHubIsAway = false;
  faulty = new Set();
  failing = null;
  startAgain();
});
afterEach(() => {
  rmSync(folder, { recursive: true, force: true });
});

/** As after a restart: everything is read again from the disk. */
function startAgain(change: Partial<InstallerParts> = {}): void {
  memory = keepMemory(places.memoryFolder);
  bell = createBell({
    stateFolder: places.memoryFolder,
    clock,
    version: '0.0.0',
    records: createRecords(join(folder, 'records'), clock),
    sending: null,
  });
  parts = {
    settings: {
      repository: 'example/example',
      hasRealCustomers: false,
      oneApprovalDuringOpeningHours: false,
    },
    places,
    clock,
    memory,
    bell,
    gitHub: createGitHub({ repository: 'example/example', fetchIt: gitHub }),
    async checkProof(file, _proof, origin) {
      if (proofs.get(checkOf(readFileSync(file))) !== origin) throw new Error('No proof fits');
      await Promise.resolve();
    },
    async run(file, given) {
      const words = [file, ...given].join(' ');
      if (file === '/usr/bin/tar') {
        // The made-up package is only its own description.
        const [from = '', to = ''] = [given[given.indexOf('--file') + 1], given.at(-3)];
        writeFileSync(join(to, 'release.json'), readFileSync(from));
        return '';
      }
      ran.push(words.replaceAll(folder, ''));
      if (failing !== null && words.includes(failing)) throw new Error(`${failing} failed`);
      return Promise.resolve('');
    },
    hours: () => readOpeningHours(JSON.stringify(NEVER_OPEN)),
    sender: () => ({
      sentUpTo: null,
      waitingBytes: 0,
      threwAwayAt: null,
      fullBackupAt: '2027-01-05T05:20:00+05:30',
    }),
    practise(address) {
      const version = running(address.endsWith('live') ? 'live' : 'staging') ?? '';
      return Promise.resolve({ answer: faulty.has(version) ? 'no' : 'yes', version });
    },
    stagingMayRun: () => true,
    wait(milliseconds) {
      clock.forward(milliseconds);
      return Promise.resolve();
    },
    ...change,
  };
  installer = createInstaller(parts);
}

/** Stands in for GitHub. */
const gitHub: typeof fetch = (input) => {
  if (gitHubIsAway) return Promise.reject(new TypeError('fetch failed'));
  const { pathname, searchParams } = new URL(input as string);
  if (pathname.endsWith('/releases')) {
    const page = Number(searchParams.get('page'));
    const all = [...released].map(([version, files]) => ({
      tag_name: `v${version}`,
      draft: false,
      assets: [...files.keys()].map((name) => ({ name })),
    }));
    return Promise.resolve(Response.json(all.slice((page - 1) * 100, page * 100)));
  }
  const [, version = '', name = ''] = /\/v([\d.]+)\/([\w.]+)$/.exec(pathname) ?? [];
  const content = released.get(version)?.get(name);
  return Promise.resolve(
    content === undefined
      ? new Response(null, { status: 404 })
      : new Response(new Uint8Array(content)),
  );
};

/** Builds a version at "GitHub": its package with proof, and a note with proof when it is approved. */
function build(version: string, change: Partial<Description> = {}): string {
  const described: Description = {
    version,
    kind: 'normal',
    basedOn: null,
    databaseChanges: [{ number: '0001', removesOldForm: false, needsLive: null, since: '1.0.1' }],
    sharedSettings: SHARED,
    repairs: [],
    ...change,
  };
  const content = Buffer.from(JSON.stringify(described));
  const check = checkOf(content);
  released.set(
    version,
    new Map([
      [FILES.package, content],
      [FILES.packageProof, Buffer.from('{}')],
    ]),
  );
  proofs.set(check, described.kind === 'urgent' ? 'urgentPackage' : 'normalPackage');
  return check;
}
function approve(version: string, change: Partial<Note> = {}, isProven = true): void {
  const files = released.get(version);
  const content = files?.get(FILES.package);
  if (files === undefined || content === undefined) throw new Error('Build it first');
  const { kind } = JSON.parse(content.toString()) as Description;
  const note = Buffer.from(
    JSON.stringify({
      version,
      package: checkOf(content),
      kind,
      approvals: ['productOwner', 'leadDeveloper'],
      approvedAt: '2027-01-04T18:00:00+05:30',
      ...change,
    }),
  );
  files.set(FILES.note, note);
  files.set(FILES.noteProof, Buffer.from('{}'));
  if (isProven) proofs.set(checkOf(note), 'note');
}
const pass = (check: string): void => {
  memory.change({
    passes: [
      ...memory.get().passes,
      { package: check, passed: true, at: clock.now().toISOString(), by: 'someone' },
    ],
  });
};
/** Built, checked on staging and approved. */
function ready(version: string, change: Partial<Description> = {}): void {
  pass(build(version, change));
  approve(version);
}
/** The first version, put there by a person. Automatic releases are on. */
async function firstVersion(): Promise<void> {
  build('1.0.1');
  approve('1.0.1');
  await installer.startVersion('1.0.1');
  installer.switchReleases(true);
}
const tomorrow = (): void => {
  clock.set(RELEASE_TIME);
};

test('A new version reaches staging first, and goes live only after it passed there', async () => {
  await firstVersion();
  const check = build('1.0.2');
  approve('1.0.2');
  await installer.look();
  expect(running('staging')).toBe('1.0.2');
  expect(running()).toBe('1.0.1');
  expect(ways().join()).toContain('nobody has checked exactly this package on staging');

  // R-17: the result belongs to exactly this package.
  expect(() => installer.recordPass('b'.repeat(64), true, 'dev-1')).toThrow(
    'does not run on staging',
  );
  installer.recordPass(check, true, 'dev-1');
  await installer.look();
  expect(running()).toBe('1.0.2');
  expect(memory.get().older.map(({ version }) => version)).toEqual(['1.0.1']);
  // The database is changed before the program, with the app's own account.
  const steps = ran.filter((step) => step.includes('1.0.2') && step.includes('/live/'));
  expect(steps[0]).toContain('runuser -u food-live');
  expect(steps[0]).toContain('change-database');
});

test('A version that failed on staging does not go live, whoever approved it', async () => {
  await firstVersion();
  const check = build('1.0.2');
  approve('1.0.2');
  await installer.look();
  installer.recordPass(check, false, 'dev-1');
  await installer.look();
  expect(running()).toBe('1.0.1');
});

test('A normal version needs both approvals', async () => {
  await firstVersion();
  pass(build('1.0.2'));
  for (const approvals of [['productOwner'], ['leadDeveloper']] as Note['approvals'][]) {
    approve('1.0.2', { approvals });
    await installer.look();
    expect(running()).toBe('1.0.1');
  }
  expect(ways().join()).toContain('both approvers have to agree');
  approve('1.0.2');
  await installer.look();
  expect(running()).toBe('1.0.2');
});

test('One approval is enough for an urgent repair only in opening hours, and only when switched on', async () => {
  const open = readOpeningHours(JSON.stringify(ALWAYS_OPEN));
  const closed = readOpeningHours(JSON.stringify(NEVER_OPEN));
  await firstVersion();
  build('1.0.2', { kind: 'urgent', basedOn: '1.0.1' });
  approve('1.0.2', { approvals: ['leadDeveloper'] });
  for (const [isOn, hours] of [
    [false, open],
    [true, closed],
    [true, null],
  ] as const) {
    startAgain({
      settings: { ...parts.settings, oneApprovalDuringOpeningHours: isOn },
      hours: () => hours,
    });
    await installer.look();
    expect(running(), `${isOn}`).toBe('1.0.1');
  }
  startAgain({
    settings: { ...parts.settings, oneApprovalDuringOpeningHours: true },
    hours: () => open,
  });
  // An urgent repair does not wait for the release time.
  clock.set('2027-01-05T19:42:00+05:30');
  await installer.look();
  expect(running()).toBe('1.0.2');
});

test('Without proof from GitHub, neither a note nor a package is believed', async () => {
  await firstVersion();
  ready('1.0.2');
  approve('1.0.2', { approvedAt: '2027-01-04T18:01:00+05:30' }, false);
  await installer.look();
  expect(running()).toBe('1.0.1');

  approve('1.0.2');
  const content = released.get('1.0.2')?.get(FILES.package) ?? Buffer.alloc(0);
  proofs.delete(checkOf(content));
  await installer.look();
  expect(running()).toBe('1.0.1');

  // A package that was exchanged after the approval, even with a proof of its own.
  proofs.set(checkOf(content), 'normalPackage');
  const other = Buffer.from(`${content.toString()} `);
  proofs.set(checkOf(other), 'normalPackage');
  released.get('1.0.2')?.set(FILES.package, other);
  await installer.look();
  expect(running()).toBe('1.0.1');
  expect(readdirSync(join(folder, 'live/versions'))).toEqual(['1.0.1']);
});

test('A normal version waits for the release time and for the full backup of the day', async () => {
  await firstVersion();
  ready('1.0.2');
  for (const time of ['05:44', '06:31', '19:42']) {
    clock.set(`2027-01-05T${time}:00+05:30`);
    await installer.look();
    expect(running(), time).toBe('1.0.1');
  }
  tomorrow();
  startAgain({
    sender: () => ({
      sentUpTo: null,
      waitingBytes: 0,
      threwAwayAt: null,
      fullBackupAt: '2027-01-04T05:20:00+05:30',
    }),
  });
  await installer.look();
  startAgain({ sender: () => null });
  await installer.look();
  expect(running()).toBe('1.0.1');
  // Waiting is not a fault. Nobody gets an email for it.
  expect(ways()).toEqual([]);
  startAgain();
  await installer.look();
  expect(running()).toBe('1.0.2');
});

test('A faulty version is taken back within 5 minutes, and never comes back', async () => {
  await firstVersion();
  ready('1.0.2');
  faulty.add('1.0.2');
  const before = clock.now().getTime();
  await installer.look();
  expect(clock.now().getTime() - before).toBeLessThanOrEqual(5 * MINUTE);
  expect(running()).toBe('1.0.1');
  expect(memory.get()).toMatchObject({ blocked: ['1.0.2'], inProgress: false });
  expect(ways().join()).toContain('Version 1.0.2 was taken back');

  faulty.clear();
  tomorrow();
  await installer.look();
  expect(running()).toBe('1.0.1');
  await expect(installer.goBack('1.0.2')).rejects.toThrow('no such version');
});

test('R-15: going back also blocks every version in between, even while GitHub is away', async () => {
  await firstVersion();
  ready('1.0.2');
  await installer.look();
  ready('1.0.3');
  await installer.look();
  build('1.0.4');
  gitHubIsAway = true;
  expect((await installer.goBack('1.0.1')).join()).toContain('Automatic releases wait');
  expect(running()).toBe('1.0.1');
  expect(memory.get()).toMatchObject({ blocked: ['1.0.3'], blockNewerThan: '1.0.1' });

  gitHubIsAway = false;
  approve('1.0.4');
  await installer.look();
  expect(running()).toBe('1.0.1');
  expect([...memory.get().blocked].sort()).toEqual(['1.0.2', '1.0.3', '1.0.4']);
  ready('1.0.5');
  await installer.look();
  expect(running()).toBe('1.0.5');
});

test('R-14: an urgent repair is the live version plus the repair, and the next version contains it', async () => {
  await firstVersion();
  const wrong: [string, Partial<Description>][] = [
    ['has to be built on version 1.0.1', { basedOn: '1.0.0' }],
    [
      'may not change the database',
      {
        basedOn: '1.0.1',
        databaseChanges: [
          { number: '0001', removesOldForm: false, needsLive: null, since: '1.0.1' },
          { number: '0002', removesOldForm: false, needsLive: null, since: '1.0.2' },
        ],
      },
    ],
    ['may not change the shared settings', { basedOn: '1.0.1', sharedSettings: 'b'.repeat(64) }],
  ];
  for (const [index, [words, change]] of wrong.entries()) {
    const version = `1.0.${index + 2}`;
    build(version, { kind: 'urgent', ...change });
    approve(version);
    expect((await installer.look()).join()).toContain(words);
    expect(running()).toBe('1.0.1');
  }
  build('1.0.8', { kind: 'urgent', basedOn: '1.0.1' });
  approve('1.0.8');
  await installer.look();
  expect(running()).toBe('1.0.8');

  ready('1.0.9');
  expect((await installer.look()).join()).toContain(
    'the urgent repair of version 1.0.8 is not in it',
  );
  ready('1.0.10', { repairs: ['1.0.8'] });
  await installer.look();
  expect(running()).toBe('1.0.10');
  expect(memory.get().repairs).toEqual([]);
});

test('R-16: a change that removes an old form waits until the version before it is live', async () => {
  const first = { number: '0001', removesOldForm: false, needsLive: null, since: '1.0.1' };
  const adds = { number: '0002', removesOldForm: false, needsLive: null, since: '1.0.2' };
  const removes = { number: '0003', removesOldForm: true, needsLive: '0002', since: '1.0.3' };
  await firstVersion();
  build('1.0.2', { databaseChanges: [first, adds] });
  ready('1.0.3', { databaseChanges: [first, adds, removes] });
  expect((await installer.look()).join()).toContain('Version 1.0.2 has to go live first');
  expect(running()).toBe('1.0.1');

  ready('1.0.2', { databaseChanges: [first, adds] });
  await installer.look();
  expect(running()).toBe('1.0.2');
  await installer.look();
  expect(running()).toBe('1.0.3');
  // One step back is possible. Two are not: version 1.0.1 still uses the old form.
  await expect(installer.goBack('1.0.1')).rejects.toThrow('still uses');
  expect(running()).toBe('1.0.3');
  await installer.goBack();
  expect(running()).toBe('1.0.2');
});

test('When the computer stops in the middle of a release, the next look judges it', async () => {
  await firstVersion();
  ready('1.0.2');
  const file = join(places.memoryFolder, 'memory.json');
  let atPowerOff = '';
  const { run } = parts;
  startAgain({
    run(program, given) {
      // What is on the disk at the moment when the new version is started.
      if (given.includes(places.live.service)) atPowerOff = readFileSync(file, 'utf8');
      return run(program, given);
    },
  });
  await installer.look();
  expect(running()).toBe('1.0.2');
  for (const [isFaulty, expected] of [
    [false, '1.0.2'],
    [true, '1.0.1'],
  ] as const) {
    writeFileSync(file, atPowerOff);
    startAgain();
    expect(memory.get()).toMatchObject({ inProgress: true, live: { version: '1.0.2' } });
    if (isFaulty) faulty.add('1.0.2');
    await installer.look();
    expect(running()).toBe(expected);
    expect(memory.get()).toMatchObject({ inProgress: false, live: { version: expected } });
  }
});

test('A database change that fails leaves the old version running', async () => {
  await firstVersion();
  ready('1.0.2');
  failing = 'change-database';
  await installer.look();
  expect(running()).toBe('1.0.1');
  expect(memory.get()).toMatchObject({ inProgress: false, live: { version: '1.0.1' } });
  expect(ways().join()).toContain('change-database failed');
});

test('Shared settings are applied only when they changed, and go back with the version', async () => {
  await firstVersion();
  ready('1.0.2');
  ran = [];
  await installer.look();
  expect(ran.some((step) => step.includes('setup.sh'))).toBe(false);
  ready('1.0.3', { sharedSettings: 'b'.repeat(64) });
  faulty.add('1.0.3');
  await installer.look();
  expect(ran.filter((step) => step.includes('/live/') && step.includes('setup.sh'))).toEqual([
    '/usr/bin/bash /live/versions/1.0.3/hosting/shared/setup.sh update',
    '/usr/bin/bash /live/versions/1.0.2/hosting/shared/setup.sh update',
  ]);
});

test('A version that fails on staging leaves the old one there, and is tried only once', async () => {
  await firstVersion();
  build('1.0.2');
  await installer.look();
  build('1.0.3');
  faulty.add('1.0.3');
  await installer.look();
  expect(running('staging')).toBe('1.0.2');
  expect(ways().join()).toContain('Version 1.0.3 does not work on staging');
  ran = [];
  await installer.look();
  expect(ran).toEqual([]);
  // Its own settings are applied with its own account, never with full rights.
  build('1.0.4');
  await installer.look();
  expect(ran.find((step) => step.includes('apply.sh'))).toContain('runuser -u food-staging');
});

test('R-18: a new computer keeps what was taken back, and a person chooses the version', async () => {
  await firstVersion();
  ready('1.0.2');
  faulty.add('1.0.2');
  await installer.look();
  const copy: Memory = memory.get();

  rmSync(join(folder, 'live'), { recursive: true });
  rmSync(places.memoryFolder, { recursive: true });
  mkdirSync(join(folder, 'live/versions'), { recursive: true });
  startAgain();
  expect(() => installer.switchReleases(true)).toThrow('Choose the first version yourself');
  expect(installer.loadMemory(copy).join()).toContain('version 1.0.1');
  tomorrow();
  await installer.look();
  expect(running()).toBeNull();
  await expect(installer.startVersion('1.0.2')).rejects.toThrow('was taken back');
  await installer.startVersion('1.0.1');
  expect(running()).toBe('1.0.1');
  expect(memory.get().releasesOn).toBe(false);
  expect(() => installer.loadMemory(copy)).toThrow('A version runs already');
});

test('A memory that cannot be read stops the installer, instead of looking empty', () => {
  writeFileSync(join(places.memoryFolder, 'memory.json'), '{"blocked":');
  expect(() => keepMemory(places.memoryFolder)).toThrow('cannot be understood');
});

test("GitHub's own program is asked about exactly our steps and branches", async () => {
  const asked: string[][] = [];
  const checkProof = createProofCheck('example/example', '/made-up', (_file, given) => {
    asked.push(given);
    return Promise.resolve('');
  });
  await checkProof('a.tar.gz', 'a.json', 'urgentPackage');
  await checkProof('note.json', 'note.proof.json', 'note');
  expect(asked[0]?.join(' ')).toBe(
    'attestation verify a.tar.gz --bundle a.json --repo example/example --signer-workflow example/example/.github/workflows/build.yml --source-ref refs/heads/urgent --deny-self-hosted-runners',
  );
  expect(asked[1]?.join(' ')).toContain('release.yml --source-ref refs/heads/main');
});
