import { chmod, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { copyOf, createLocker, newKey, type LockedPlace } from '../../../server/platform/locker.ts';
import { checkSettings, readSecrets } from '../../../server/platform/settings.ts';
import { newNamedKeys } from '../support/keys.ts';

const root = resolve(import.meta.dirname, '../../..');
const folder = join(root, '.local', `settings-test-${process.pid}`);
const secretsFile = join(folder, 'secrets.json');

beforeAll(() => mkdir(folder, { recursive: true }));
afterAll(() => rm(folder, { recursive: true }));

const example = async (): Promise<Record<string, unknown>> =>
  JSON.parse(await readFile(join(root, 'settings.example.json'), 'utf8')) as Record<
    string,
    unknown
  >;

const secrets = {
  databaseAddress: 'postgres://made-up:made-up-word@127.0.0.1/none',
  detailsKeys: newNamedKeys('d1'),
  searchKeys: newNamedKeys('s1'),
  alerts: { pagerDutyKey: 'a', warningsTopic: 'b', amazonKeyId: 'c', amazonSecretKey: 'd' },
};

const readWith = async (content: unknown, mode = 0o600): Promise<unknown> => {
  await writeFile(secretsFile, JSON.stringify(content));
  await chmod(secretsFile, mode);
  return readSecrets(checkSettings({ ...(await example()), secretsFile }));
};

test('BR5.1: the app does not start when a secret is missing, and names it without showing any', async () => {
  await expect(readWith(secrets)).resolves.toMatchObject({ searchKeys: { current: 's1' } });
  const without: Partial<typeof secrets> = { ...secrets };
  delete without.searchKeys;
  await expect(readWith(without)).rejects.toThrow('Secrets that are missing or wrong: searchKeys');
  const wrongAddress = { ...secrets, databaseAddress: 'made-up-word' };
  await expect(readWith(wrongAddress)).rejects.toThrow(/^(?!.*made-up-word).*databaseAddress/);
  const noCurrent = { ...secrets, detailsKeys: { ...secrets.detailsKeys, current: 'd2' } };
  await expect(readWith(noCurrent)).rejects.toThrow(/detailsKeys/);
  await expect(readWith({ ...secrets, alerts: null })).rejects.toThrow(/alerts/);
});

test('NFR8.4: a secrets file that other accounts can read is refused', async () => {
  await expect(readWith(secrets, 0o640)).rejects.toThrow(/Other accounts can read/);
  await expect(readWith(secrets, 0o604)).rejects.toThrow(/Other accounts can read/);
});

test('settings: no open address, no weaker passwords and no silent live app', async () => {
  const settings = await example();
  expect(checkSettings(settings).environment).toBe('staging');
  expect(() => checkSettings({ ...settings, addresses: ['http://order.example'] })).toThrow(
    /https/,
  );
  expect(() => checkSettings({ ...settings, addresses: ['http://localhost:4200'] })).toThrow(
    /https/,
  );
  expect(() => checkSettings({ ...settings, addresses: ['https://a.example/x'] })).toThrow(/plain/);
  const passwordWork = { memoryKiB: 8, rounds: 1 };
  expect(() => checkSettings({ ...settings, passwordWork })).toThrow(/tests only/);
  expect(() => checkSettings({ ...settings, environment: 'live', alerts: null })).toThrow(/alerts/);
  expect(() => checkSettings({ ...settings, port: undefined })).toThrow(/port/);
});

const place: LockedPlace = { orderNumber: 1001, field: 'address' };

test('NFR8.2: a locked value shows nothing, and opens only at its own order and field', () => {
  const locker = createLocker(newNamedKeys('d1'), newNamedKeys('s1'));
  const locked = locker.lock(place, '12 Example Lane');
  expect(locked).toMatch(/^d1\.v1\./);
  expect(Buffer.from(locked.split('.')[2] ?? '', 'base64url').toString()).not.toContain('Example');
  expect(locker.lock(place, '12 Example Lane')).not.toBe(locked);
  expect(locker.open(place, locked)).toBe('12 Example Lane');
  expect(() => locker.open({ ...place, orderNumber: 1002 }, locked)).toThrow('DETAILS_DO_NOT_OPEN');
  expect(() => locker.open({ ...place, field: 'landmark' }, locked)).toThrow('DETAILS_DO_NOT_OPEN');
});

test('NFR8.2: a stored value that was changed does not open', () => {
  const locker = createLocker(newNamedKeys('d1'), newNamedKeys('s1'));
  const [name = '', format = '', packed = ''] = locker.lock(place, '12 Example Lane').split('.');
  const bytes = Buffer.from(packed, 'base64url');
  for (const position of [0, 12, bytes.length - 1]) {
    const changed = Buffer.from(bytes);
    changed.writeUInt8(changed.readUInt8(position) ^ 1, position);
    const stored = `${name}.${format}.${changed.toString('base64url')}`;
    expect(() => locker.open(place, stored)).toThrow('DETAILS_DO_NOT_OPEN');
  }
  expect(() => locker.open(place, `${name}.${format}.AAAA`)).toThrow('DETAILS_DO_NOT_OPEN');
});

test('a key can be replaced: old values still open, and are known as old', () => {
  const details = newNamedKeys('d1', 'd2');
  const search = newNamedKeys('s1', 's2');
  const before = createLocker({ ...details, current: 'd1' }, { ...search, current: 's1' });
  const after = createLocker(details, search);
  const locked = before.lock(place, '12 Example Lane');
  expect(after.open(place, locked)).toBe('12 Example Lane');
  expect(after.hasOldKey(locked)).toBe(true);
  expect(after.hasOldKey(after.lock(place, 'x'))).toBe(false);

  const copy = before.scramble('mobileNumber', '9800000001');
  expect(after.hasOldKey(copy)).toBe(true);
  expect(after.scramble('mobileNumber', '9800000001')).not.toBe(copy);
  expect(after.scrambleWithEveryKey('mobileNumber', '9800000001')).toContain(copy);
  expect(after.scramble('username', '9800000001')).not.toBe(
    after.scramble('mobileNumber', '9800000001'),
  );

  const { d2 = '' } = details.keys;
  const withoutOld = createLocker({ current: 'd2', keys: { d2 } }, search);
  expect(() => withoutOld.open(place, locked)).toThrow('KEY_MISSING');
});

test('check values show whether two holders have the same keys, and nothing of the keys', () => {
  const details = newNamedKeys('d1');
  const search = newNamedKeys('s1');
  const values = createLocker(details, search).checkValues();
  expect(createLocker(details, search).checkValues()).toEqual(values);
  expect(createLocker(newNamedKeys('d1'), search).checkValues()).not.toEqual(values);
  expect(Object.keys(values)).toEqual(['details d1', 'search s1']);
  for (const value of Object.values(values)) expect(value).toMatch(/^[0-9a-f]{8}$/);
});

test('NFR7.4: keys are 256 random bits, and only a scrambled copy is stored', () => {
  const keys = new Set(Array.from({ length: 200 }, newKey));
  expect(keys.size).toBe(200);
  for (const key of keys) expect(Buffer.from(key, 'base64url')).toHaveLength(32);
  const key = newKey();
  expect(copyOf(key)).toHaveLength(32);
  expect(copyOf(key).equals(copyOf(key))).toBe(true);
  expect(copyOf(key).toString('base64url')).not.toBe(key);
});
