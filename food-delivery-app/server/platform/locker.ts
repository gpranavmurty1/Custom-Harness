import {
  createCipheriv,
  createDecipheriv,
  createHash,
  createHmac,
  hkdfSync,
  randomBytes,
  timingSafeEqual,
} from 'node:crypto';
import { Fault } from './problems.ts';
import type { NamedKeys } from './settings.ts';

/**
 * Locks customers' details before they reach the database, and makes scrambled copies (NFR8.2).
 *
 * Every stored value starts with the name of its key, so a key can be replaced while the app runs.
 * A locked value is tied to its order and field: copied to another order, it does not open.
 */
export interface Locker {
  lock(place: LockedPlace, text: string): string;
  open(place: LockedPlace, locked: string): string;
  /** A scrambled copy with the search key. The same text always gives the same copy. */
  scramble(purpose: ScramblePurpose, text: string): string;
  /** The copy under every key that is still known, for comparing with older ones. */
  scrambleWithEveryKey(purpose: ScramblePurpose, text: string): string[];
  /** Was this value locked or scrambled with a key that has been replaced? */
  hasOldKey(stored: string): boolean;
  readonly currentKeyNames: { details: string; search: string };
  /** Short values that show whether two people hold the same keys. They say nothing about the keys. */
  checkValues(): Record<string, string>;
  /** Signs the device mark, which holds nothing but a random number. */
  signMark(mark: string): string;
}

export interface LockedPlace {
  orderNumber: number;
  field:
    | 'viewingKey'
    | 'name'
    | 'mobileNumber'
    | 'address'
    | 'pinCode'
    | 'landmark'
    | 'cancellationReason';
}

export type ScramblePurpose = 'mobileNumber' | 'staffRequest' | 'username' | 'internetAddress';

const FORMAT = 'v1';
const IV_LENGTH = 12;
const TAG_LENGTH = 16;

interface Key {
  name: string;
  bytes: Buffer;
}

function readKeys(named: NamedKeys): { current: Key; byName: Map<string, Buffer> } {
  const byName = new Map(
    Object.entries(named.keys).map(([name, key]) => [name, Buffer.from(key, 'base64')]),
  );
  const bytes = byName.get(named.current);
  if (bytes?.length !== 32) throw new Fault('KEY_MISSING');
  return { current: { name: named.current, bytes }, byName };
}

const tiedTo = (place: LockedPlace, keyName: string): Buffer =>
  Buffer.from(`${FORMAT}|${keyName}|order ${place.orderNumber}|${place.field}`);

export function createLocker(details: NamedKeys, search: NamedKeys): Locker {
  const detailsKeys = readKeys(details);
  const searchKeys = readKeys(search);
  const markKey = Buffer.from(
    hkdfSync('sha256', searchKeys.current.bytes, Buffer.alloc(0), 'device mark', 32),
  );

  const scrambled = (key: Key, purpose: ScramblePurpose, text: string): string =>
    `${key.name}.${createHmac('sha256', key.bytes).update(`${purpose}|${text}`).digest('base64url')}`;

  return {
    currentKeyNames: { details: detailsKeys.current.name, search: searchKeys.current.name },

    lock(place, text) {
      const { name, bytes } = detailsKeys.current;
      const iv = randomBytes(IV_LENGTH);
      const cipher = createCipheriv('aes-256-gcm', bytes, iv);
      cipher.setAAD(tiedTo(place, name));
      const content = Buffer.concat([cipher.update(text, 'utf8'), cipher.final()]);
      const packed = Buffer.concat([iv, cipher.getAuthTag(), content]).toString('base64url');
      return `${name}.${FORMAT}.${packed}`;
    },

    open(place, locked) {
      const [name, format, packed] = locked.split('.');
      const key = name === undefined ? undefined : detailsKeys.byName.get(name);
      if (name === undefined || key === undefined) throw new Fault('KEY_MISSING');
      if (format !== FORMAT || packed === undefined) throw new Fault('DETAILS_DO_NOT_OPEN');
      const bytes = Buffer.from(packed, 'base64url');
      if (bytes.length < IV_LENGTH + TAG_LENGTH) throw new Fault('DETAILS_DO_NOT_OPEN');
      const decipher = createDecipheriv('aes-256-gcm', key, bytes.subarray(0, IV_LENGTH), {
        authTagLength: TAG_LENGTH,
      });
      decipher.setAAD(tiedTo(place, name));
      decipher.setAuthTag(bytes.subarray(IV_LENGTH, IV_LENGTH + TAG_LENGTH));
      try {
        const start = decipher.update(bytes.subarray(IV_LENGTH + TAG_LENGTH));
        return Buffer.concat([start, decipher.final()]).toString('utf8');
      } catch (error) {
        throw new Fault('DETAILS_DO_NOT_OPEN', error);
      }
    },

    scramble: (purpose, text) => scrambled(searchKeys.current, purpose, text),

    scrambleWithEveryKey: (purpose, text) =>
      Array.from(searchKeys.byName, ([name, bytes]) => scrambled({ name, bytes }, purpose, text)),

    hasOldKey(stored) {
      const [name, second] = stored.split('.');
      const current = second === FORMAT ? detailsKeys.current.name : searchKeys.current.name;
      return name !== current;
    },

    checkValues() {
      const values: Record<string, string> = {};
      const add = (kind: string, keys: Map<string, Buffer>): void => {
        for (const [name, bytes] of keys) {
          const value = createHmac('sha256', bytes).update('check value').digest('hex');
          values[`${kind} ${name}`] = value.slice(0, 8);
        }
      };
      add('details', detailsKeys.byName);
      add('search', searchKeys.byName);
      return values;
    },

    signMark: (mark) => createHmac('sha256', markKey).update(mark).digest('base64url'),
  };
}

/** 256 random bits from the operating system's secure source (NFR7.4). */
export const newKey = (): string => randomBytes(32).toString('base64url');

/** The only form in which checkout keys, sign-ins and device numbers are stored. They cannot be guessed. */
export const copyOf = (key: string): Buffer => createHash('sha256').update(key).digest();

/** Compares without telling, by the time it takes, how much was right. */
export const sameText = (a: string, b: string): boolean => timingSafeEqual(copyOf(a), copyOf(b));

/** A short value worked out from the whole content, used to see whether anything changed. */
export const fingerprintOf = (content: unknown): string =>
  createHash('sha256').update(JSON.stringify(content)).digest('base64url').slice(0, 22);
