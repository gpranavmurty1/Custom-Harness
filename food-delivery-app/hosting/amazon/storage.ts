import { createHash } from 'node:crypto';
import { openAsBlob } from 'node:fs';
import { open } from 'node:fs/promises';
import type { Amazon } from './amazon.ts';

/**
 * One storage at Amazon (S3). It keeps every version of a file: a second file with an old name does not
 * replace the first one, and an ordinary deletion only hides it.
 */
export interface StoredVersion {
  name: string;
  version: string;
  at: Date;
  size: number;
  /** Only says that the file was "deleted". The versions behind it are still there. */
  isMarker: boolean;
}

export interface Storage {
  /** Adds a file. Done only when Amazon has confirmed its check value. */
  add(name: string, path: string): Promise<void>;
  /** Every version of every file whose name begins like this, hidden ones too. */
  versions(beginning?: string): Promise<StoredVersion[]>;
  read(version: Pick<StoredVersion, 'name' | 'version'>): Promise<ReadableStream<Uint8Array>>;
  /** Deletes one version for good. The lock refuses this when it is too early. */
  delete(version: Pick<StoredVersion, 'name' | 'version'>): Promise<void>;
  /** Until when nobody can delete this version. Null when it has no lock. */
  lockedUntil(version: Pick<StoredVersion, 'name' | 'version'>): Promise<Date | null>;
}

const HOUR = 3_600_000;

const WORDS: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
const plain = (text: string): string =>
  text.replaceAll(/&(amp|lt|gt|quot|apos);/g, (all, name: string) => WORDS[name] ?? all);
const field = (xml: string, name: string): string | undefined => {
  const found = new RegExp(`<${name}>([^<]*)</${name}>`).exec(xml)?.[1];
  return found === undefined ? undefined : plain(found);
};
/** Names were asked for in the form that addresses use, so that any sign can stand in them. */
const nameIn = (xml: string, name: string): string | undefined => {
  const found = field(xml, name);
  return found === undefined ? undefined : decodeURIComponent(found.replaceAll('+', '%20'));
};
const inAddress = (name: string): string => name.split('/').map(encodeURIComponent).join('/');

/** Reads the file in pieces: a full copy is larger than the memory of the computer. */
async function checkValueOf(path: string): Promise<Buffer> {
  const hash = createHash('sha256');
  const file = await open(path);
  try {
    for await (const part of file.createReadStream()) hash.update(part as Buffer);
  } finally {
    await file.close();
  }
  return hash.digest();
}

export function createStorage(amazon: Amazon, address: string): Storage {
  const addressOf = ({ name, version }: Pick<StoredVersion, 'name' | 'version'>): string =>
    `${address}/${inAddress(name)}?versionId=${encodeURIComponent(version)}`;

  return {
    async add(name, path) {
      const check = await checkValueOf(path);
      const response = await amazon.send('s3', `${address}/${inAddress(name)}`, {
        what: 'Adding a file',
        method: 'PUT',
        headers: {
          'x-amz-content-sha256': check.toString('hex'),
          'x-amz-checksum-sha256': check.toString('base64'),
        },
        body: await openAsBlob(path),
        within: HOUR,
      });
      await response.arrayBuffer();
      if (response.headers.get('x-amz-checksum-sha256') !== check.toString('base64')) {
        throw new Error('Amazon did not confirm the check value of the file');
      }
    },

    async versions(beginning = '') {
      const found: StoredVersion[] = [];
      let next: { key: string; version: string } | null = { key: '', version: '' };
      while (next !== null) {
        const asked: Record<string, string> = {
          versions: '',
          'encoding-type': 'url',
          prefix: beginning,
          ...(next.key === '' ? {} : { 'key-marker': next.key }),
          ...(next.version === '' ? {} : { 'version-id-marker': next.version }),
        };
        const response = await amazon.send(
          's3',
          `${address}/?${new URLSearchParams(asked).toString().replaceAll('+', '%20')}`,
          { what: 'Listing files', method: 'GET' },
        );
        const page = await response.text();
        if (!page.includes('<ListVersionsResult')) throw new Error('This is not a list of files');
        for (const [, kind, entry = ''] of page.matchAll(
          /<(Version|DeleteMarker)>([\s\S]*?)<\/\1>/g,
        )) {
          const name = nameIn(entry, 'Key');
          const version = field(entry, 'VersionId');
          const at = new Date(field(entry, 'LastModified') ?? '');
          if (name === undefined || version === undefined || Number.isNaN(at.getTime())) {
            throw new Error('A file in the list cannot be understood');
          }
          const size = Number(field(entry, 'Size') ?? 0);
          found.push({ name, version, at, size, isMarker: kind === 'DeleteMarker' });
        }
        const goesOn = field(page, 'IsTruncated') === 'true';
        const key = nameIn(page, 'NextKeyMarker');
        if (goesOn && key === undefined) throw new Error('The rest of the list cannot be found');
        next = goesOn
          ? { key: key ?? '', version: field(page, 'NextVersionIdMarker') ?? '' }
          : null;
      }
      return found;
    },

    async read(version) {
      const response = await amazon.send('s3', addressOf(version), {
        what: 'Reading a file',
        method: 'GET',
        within: HOUR,
      });
      if (response.body === null) throw new Error('The file came without its content');
      return response.body;
    },

    async delete(version) {
      const response = await amazon.send('s3', addressOf(version), {
        what: 'Deleting a version',
        method: 'DELETE',
      });
      await response.arrayBuffer();
    },

    async lockedUntil({ name, version }) {
      const response = await amazon.send(
        's3',
        `${address}/${inAddress(name)}?retention=&versionId=${encodeURIComponent(version)}`,
        { what: 'Reading a lock', method: 'GET' },
      );
      const until = field(await response.text(), 'RetainUntilDate');
      return until === undefined ? null : new Date(until);
    },
  };
}

/**
 * The first version of each name. Someone who broke into the computer can add a second file with an old
 * name, but never change the first one.
 */
export function oldestOfEach(versions: StoredVersion[]): Map<string, StoredVersion> {
  const oldest = new Map<string, StoredVersion>();
  for (const one of versions) {
    if (one.isMarker) continue;
    const known = oldest.get(one.name);
    if (known === undefined || one.at < known.at) oldest.set(one.name, one);
  }
  return oldest;
}
