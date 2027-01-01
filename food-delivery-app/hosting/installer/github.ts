import { createHash } from 'node:crypto';
import { createReadStream, createWriteStream } from 'node:fs';
import { Readable, Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import * as z from 'zod/mini';
import { runProgram, type RunProgram } from '../computer/programs.ts';
import { compareVersions } from './versions.ts';

/** The files of one version at GitHub. They are public, and are never deleted (R-18). */
export const FILES = {
  package: 'package.tar.gz',
  packageProof: 'package.proof.json',
  /** Added by GitHub's release steps, only after the approvals. */
  note: 'note.json',
  noteProof: 'note.proof.json',
} as const;
export type FileKind = keyof typeof FILES;

export interface ListedVersion {
  version: string;
  has: ReadonlySet<string>;
}

export interface GitHub {
  /** Every version that exists, newest first. */
  versions(): Promise<ListedVersion[]>;
  /** Fetches one file, and gives its check value. */
  fetchFile(version: string, file: FileKind, to: string): Promise<string>;
}

const releasesShape = z.array(
  z.object({
    tag_name: z.string(),
    draft: z.boolean(),
    assets: z.array(z.object({ name: z.string() })),
  }),
);
const TAG = /^v(\d{1,6}\.\d{1,6}\.\d{1,6})$/;
const ON_ONE_PAGE = 100;
const MOST_PAGES = 50;
const MOST_BYTES: Record<FileKind, number> = {
  package: 500 * 1024 * 1024,
  packageProof: 1024 * 1024,
  note: 64 * 1024,
  noteProof: 1024 * 1024,
};

export function createGitHub(on: {
  repository: string;
  fetchIt?: typeof fetch;
  api?: string;
  downloads?: string;
}): GitHub {
  const {
    repository,
    fetchIt = fetch,
    api = 'https://api.github.com',
    downloads = 'https://github.com',
  } = on;

  return {
    async versions() {
      const found: ListedVersion[] = [];
      for (let page = 1; ; page += 1) {
        // Stopping early would leave versions out, and "block everything newer" has to see them all.
        if (page > MOST_PAGES) throw new Error('GitHub lists more versions than expected');
        const response = await fetchIt(
          `${api}/repos/${repository}/releases?per_page=${ON_ONE_PAGE}&page=${page}`,
          {
            headers: { accept: 'application/vnd.github+json', 'user-agent': 'installer' },
            signal: AbortSignal.timeout(20_000),
          },
        );
        if (!response.ok) throw new Error(`GitHub answered ${response.status} for the versions`);
        const read = releasesShape.safeParse(await response.json());
        if (!read.success) throw new Error("GitHub's list of versions cannot be understood");
        for (const { tag_name: tag, draft, assets } of read.data) {
          const version = TAG.exec(tag)?.[1];
          if (version === undefined || draft) continue;
          found.push({ version, has: new Set(assets.map(({ name }) => name)) });
        }
        if (read.data.length < ON_ONE_PAGE) break;
      }
      return found.sort((a, b) => compareVersions(b.version, a.version));
    },

    async fetchFile(version, file, to) {
      const response = await fetchIt(
        `${downloads}/${repository}/releases/download/v${version}/${FILES[file]}`,
        { headers: { 'user-agent': 'installer' }, signal: AbortSignal.timeout(5 * 60_000) },
      );
      if (!response.ok || response.body === null) {
        throw new Error(`GitHub answered ${response.status} for a file of version ${version}`);
      }
      let bytes = 0;
      const limit = new Transform({
        transform(part: Buffer, _encoding, done) {
          bytes += part.length;
          if (bytes > MOST_BYTES[file])
            done(new Error(`A file of version ${version} is too large`));
          else done(null, part);
        },
      });
      await pipeline(Readable.fromWeb(response.body as never), limit, createWriteStream(to));
      return checkValueOf(to);
    },
  };
}

async function checkValueOf(path: string): Promise<string> {
  const hash = createHash('sha256');
  await pipeline(createReadStream(path), hash);
  return hash.digest('hex');
}

/** Which of our own steps at GitHub have to have made a file, and from which branch. */
export type Origin = 'normalPackage' | 'urgentPackage' | 'note';

const ORIGINS: Record<Origin, { workflow: string; branch: string }> = {
  normalPackage: { workflow: 'build.yml', branch: 'main' },
  /** Only packages. Its branch is protected like `main` (R-14). */
  urgentPackage: { workflow: 'build.yml', branch: 'urgent' },
  /** Release steps always run from `main`, after the approvals. */
  note: { workflow: 'release.yml', branch: 'main' },
};

/** Throws when the proof does not show that our own steps at GitHub made exactly this file. */
export type CheckProof = (file: string, proof: string, origin: Origin) => Promise<void>;

/**
 * GitHub's own program checks its proofs: who signed, when, from which steps and which branch. We do not
 * do this ourselves, because a mistake there would let a harmful version in.
 */
export const createProofCheck =
  (repository: string, homeFolder: string, run: RunProgram = runProgram): CheckProof =>
  async (file, proof, origin) => {
    const { workflow, branch } = ORIGINS[origin];
    await run(
      '/usr/bin/gh',
      [
        ...['attestation', 'verify', file],
        ...['--bundle', proof],
        ...['--repo', repository],
        ...['--signer-workflow', `${repository}/.github/workflows/${workflow}`],
        ...['--source-ref', `refs/heads/${branch}`],
        '--deny-self-hosted-runners',
      ],
      { within: 2 * 60_000, environment: { HOME: homeFolder, GH_NO_UPDATE_NOTIFIER: '1' } },
    );
  };
