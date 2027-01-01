import { readFile, stat } from 'node:fs/promises';
import * as z from 'zod/mini';

/** What differs between the live app, staging, tests and trying out. Holds no secrets. */
const text = z.string().check(z.minLength(1));

const settingsShape = z.strictObject({
  environment: z.enum(['live', 'staging', 'test', 'local']),
  /** The app's own addresses. Every request that changes something has to come from one of them. */
  addresses: z.array(z.url()).check(z.minLength(1)),
  port: z.int().check(z.gte(0), z.lte(65_535)),
  /** The app's own web server stands in front, and says which internet address a visitor has. */
  behindWebServer: z.boolean(),
  pagesFolder: text,
  recordsFolder: text,
  /** Small files for the installer and the web server, such as "closed to visitors". */
  stateFolder: text,
  secretsFile: text,
  /** One file for the app and the installer (R-19). Without it, the app counts as always open. */
  openingHoursFile: z.nullable(text),
  /** Where the backup sender writes what was sent last. Null where no backups are made. */
  senderStateFile: z.nullable(text),
  /** Watch memory, processor and disk. Only where the computer is the app's own. */
  watchComputer: z.boolean(),
  /** Where alerts and warnings go. Null: they only appear on the developers' page. */
  alerts: z.nullable(
    z.strictObject({
      pagerDutyAddress: z.url(),
      warningsAddress: z.url(),
      warningsRegion: text,
      repairSteps: z.url(),
    }),
  ),
  /** Weaker password protection, to save time in tests. Refused everywhere else (NFR8.3). */
  passwordWork: z.optional(z.strictObject({ memoryKiB: z.int(), rounds: z.int() })),
});
export type Settings = z.infer<typeof settingsShape>;

const key = z.string().check(z.regex(/^[A-Za-z0-9+/]{43}=$/));
const keyName = z.string().check(z.regex(/^[a-z0-9]{1,12}$/));
const namedKeys = z
  .strictObject({ current: keyName, keys: z.record(keyName, key) })
  .check(
    z.refine((named) => named.keys[named.current] !== undefined, 'The current key is missing'),
  );

const secretsShape = z.strictObject({
  databaseAddress: z.string().check(z.regex(/^postgres(ql)?:\/\//)),
  /** Locks customers' details and viewing keys. Old keys stay until nothing needs them. */
  detailsKeys: namedKeys,
  /** Makes scrambled copies that can be searched. */
  searchKeys: namedKeys,
  alerts: z.nullable(
    z.strictObject({
      pagerDutyKey: text,
      warningsTopic: text,
      amazonKeyId: text,
      amazonSecretKey: text,
    }),
  ),
});
export type Secrets = z.infer<typeof secretsShape>;
export type NamedKeys = z.infer<typeof namedKeys>;

/** The app does not start, and says why (BR5.1). The words never contain a secret. */
export class CannotStart extends Error {
  override name = 'CannotStart';
}

/** Names the fields that are wrong, never their values. */
function problemsIn(error: z.core.$ZodError): string {
  return error.issues
    .map((issue) => {
      const field = issue.path.map(String).join('.') || 'the file';
      return issue.code === 'unrecognized_keys' ? `${field}: unknown field` : field;
    })
    .join(', ');
}

async function readJson(what: string, path: string): Promise<unknown> {
  let content: string;
  try {
    content = await readFile(path, 'utf8');
  } catch {
    throw new CannotStart(`The ${what} file cannot be read: ${path}`);
  }
  try {
    return JSON.parse(content) as unknown;
  } catch {
    throw new CannotStart(`The ${what} file is not valid JSON: ${path}`);
  }
}

const isThisComputer = (host: string): boolean =>
  host === 'localhost' || host.endsWith('.localhost') || host === '127.0.0.1';

export function checkSettings(value: unknown): Settings {
  const read = settingsShape.safeParse(value);
  if (!read.success)
    throw new CannotStart(`Settings that are missing or wrong: ${problemsIn(read.error)}`);
  const settings = read.data;
  for (const address of settings.addresses) {
    const { protocol, hostname, origin } = new URL(address);
    if (address !== origin) throw new CannotStart(`Not a plain web address: ${address}`);
    const mayBeOpen =
      isThisComputer(hostname) &&
      (settings.environment === 'local' || settings.environment === 'test');
    if (protocol !== 'https:' && !mayBeOpen) {
      throw new CannotStart(`The address must be encrypted (https): ${address}`);
    }
  }
  if (settings.passwordWork !== undefined && settings.environment !== 'test') {
    throw new CannotStart('Weaker password protection is allowed in tests only');
  }
  if (settings.environment === 'live' && settings.alerts === null) {
    throw new CannotStart('The live app needs somewhere to send its alerts');
  }
  return settings;
}

export const readSettings = async (path: string): Promise<Settings> =>
  checkSettings(await readJson('settings', path));

/** Reads the secrets. Refuses a file that other accounts on the computer can read (NFR8.4). */
export async function readSecrets(settings: Settings): Promise<Secrets> {
  const content = await readJson('secrets', settings.secretsFile);
  const { mode } = await stat(settings.secretsFile);
  if ((mode & 0o077) !== 0) {
    throw new CannotStart(
      'Other accounts can read the secrets file. Allow only the app (chmod 600)',
    );
  }
  const read = secretsShape.safeParse(content);
  if (!read.success)
    throw new CannotStart(`Secrets that are missing or wrong: ${problemsIn(read.error)}`);
  if (settings.alerts !== null && read.data.alerts === null) {
    throw new CannotStart('Secrets that are missing or wrong: alerts');
  }
  return read.data;
}
