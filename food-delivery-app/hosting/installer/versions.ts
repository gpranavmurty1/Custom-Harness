import { existsSync } from 'node:fs';
import { join } from 'node:path';
import * as z from 'zod/mini';
import { readJsonFile, writeWhole } from '../../server/platform/small-files.ts';

/** Every build gets the next number, also an urgent one. So a higher number is always a later build. */
const versionShape = z.string().check(z.regex(/^\d{1,6}\.\d{1,6}\.\d{1,6}$/));
const checkShape = z.string().check(z.regex(/^[0-9a-f]{64}$/));
const kindShape = z.enum(['normal', 'urgent']);

export function compareVersions(a: string, b: string): number {
  const [left, right] = [a.split('.').map(Number), b.split('.').map(Number)];
  for (const [index, part] of left.entries()) {
    const difference = part - (right[index] ?? 0);
    if (difference !== 0) return difference;
  }
  return 0;
}
export const isNewer = (a: string, b: string): boolean => compareVersions(a, b) > 0;

/** `release.json` inside each package. The build writes it, and the proof covers it. */
export const descriptionShape = z.strictObject({
  version: versionShape,
  kind: kindShape,
  /** An urgent version is the live version plus only the repair (R-14). This names that live version. */
  basedOn: z.nullable(versionShape),
  databaseChanges: z.array(
    z.strictObject({
      number: z.string().check(z.regex(/^\d{4}$/)),
      removesOldForm: z.boolean(),
      needsLive: z.nullable(z.string()),
      /** The first version that had this change. */
      since: versionShape,
    }),
  ),
  /** One check value over everything in hosting/shared. */
  sharedSettings: checkShape,
  /** Urgent versions whose repair is also in this one. */
  repairs: z.array(versionShape),
});
export type Description = z.infer<typeof descriptionShape>;

/** The release note. GitHub's release steps write it after the approvals, and prove it. */
export const noteShape = z.strictObject({
  version: versionShape,
  package: checkShape,
  kind: kindShape,
  approvals: z.array(z.enum(['productOwner', 'leadDeveloper'])).check(z.minLength(1)),
  approvedAt: z.iso.datetime({ offset: true }),
});
export type Note = z.infer<typeof noteShape>;

const passShape = z.strictObject({
  package: checkShape,
  passed: z.boolean(),
  at: z.iso.datetime({ offset: true }),
  by: z.string(),
});

/** What the installer must not forget. A copy leaves the computer whenever it changes (R-18). */
const memoryShape = z.strictObject({
  releasesOn: z.boolean(),
  live: z.nullable(descriptionShape),
  /** The two versions before, newest first. Their files stay on the computer. */
  older: z.array(descriptionShape),
  /** Versions that were taken back. They never return. */
  blocked: z.array(versionShape),
  /** Everything newer than this has to be blocked, as soon as GitHub says what exists (R-15). */
  blockNewerThan: z.nullable(versionShape),
  /** Urgent repairs that the next normal version has to contain (R-14). */
  repairs: z.array(versionShape),
  /** A release began and has not been judged yet. After a sudden stop, the next look judges it. */
  inProgress: z.boolean(),
  staging: z.nullable(z.strictObject({ version: versionShape, package: checkShape })),
  stagingFailed: z.array(versionShape),
  passes: z.array(passShape),
});
export type Memory = z.infer<typeof memoryShape>;

/** Automatic releases begin switched off. A person switches them on (cicd-pipeline.md). */
export const EMPTY_MEMORY: Memory = {
  releasesOn: false,
  live: null,
  older: [],
  blocked: [],
  blockNewerThan: null,
  repairs: [],
  inProgress: false,
  staging: null,
  stagingFailed: [],
  passes: [],
};

export const MEMORY_FILE = 'memory.json';
const MOST_PASSES = 50;

export interface KeptMemory {
  get(): Memory;
  change(change: Partial<Memory>): void;
}

export const checkMemory = (value: unknown): Memory | null => {
  const read = memoryShape.safeParse(value);
  return read.success ? read.data : null;
};

/** A memory that cannot be read must not look like an empty one: blocked versions would come back. */
export function keepMemory(folder: string): KeptMemory {
  const file = join(folder, MEMORY_FILE);
  const content = readJsonFile(file);
  const isNew = content === undefined && !existsSync(file);
  const read = isNew ? EMPTY_MEMORY : checkMemory(content);
  if (read === null) throw new Error(`The installer's memory cannot be understood: ${file}`);
  let memory = read;
  return {
    get: () => memory,
    change(change) {
      memory = { ...memory, ...change };
      memory.passes = memory.passes.slice(-MOST_PASSES);
      writeWhole(file, `${JSON.stringify(memory, null, 2)}\n`, 0o644);
    },
  };
}
