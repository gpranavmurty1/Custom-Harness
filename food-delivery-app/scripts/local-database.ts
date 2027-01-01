import { randomBytes } from 'node:crypto';
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:net';
import { join, resolve } from 'node:path';
import EmbeddedPostgres from 'embedded-postgres';

/**
 * A real PostgreSQL 18 for tests and for trying the app out. It is never used for live orders.
 * Its files stay in `.local/`, inside this folder.
 */
export interface LocalDatabase {
  readonly port: number;
  readonly folder: string;
  readonly user: string;
  readonly password: string;
  addressOf(databaseName: string): string;
  /** The process that runs the database, so that a test can stop it without warning. */
  processId(): Promise<number>;
  start(): Promise<void>;
  stop(): Promise<void>;
}

export interface LocalDatabaseOptions {
  /** A name for the folder below `.local/`. */
  name: string;
  /** Keep the files after stopping. */
  keep?: boolean;
  password?: string;
}

const LOCAL_FOLDER = resolve(import.meta.dirname, '../.local');
const USER = 'food';

export async function freePort(): Promise<number> {
  const server = createServer();
  await new Promise<void>((done, failed) => {
    server.once('error', failed);
    server.listen(0, '127.0.0.1', done);
  });
  const address = server.address();
  await new Promise<void>((done) => {
    server.close(() => {
      done();
    });
  });
  if (address === null || typeof address === 'string') throw new Error('No free port was found');
  return address.port;
}

export async function createLocalDatabase(options: LocalDatabaseOptions): Promise<LocalDatabase> {
  const folder = join(LOCAL_FOLDER, options.name);
  const password = options.password ?? randomBytes(24).toString('hex');
  const port = await freePort();
  const messages: string[] = [];
  const keepMessage = (message: unknown): void => {
    messages.push(String(message));
    if (messages.length > 50) messages.shift();
  };
  const postgres = new EmbeddedPostgres({
    databaseDir: folder,
    user: USER,
    password,
    port,
    persistent: options.keep ?? false,
    authMethod: 'scram-sha-256',
    initdbFlags: ['--encoding=UTF8', '--locale=C'],
    postgresFlags: ['-c', 'listen_addresses=127.0.0.1', '-c', 'max_connections=200'],
    onLog: keepMessage,
    onError: keepMessage,
  });
  const withMessages = async (what: string, work: () => Promise<void>): Promise<void> => {
    try {
      await work();
    } catch (cause) {
      throw new Error(`The local database could not ${what}:\n${messages.join('\n')}`, { cause });
    }
  };

  if (!existsSync(join(folder, 'PG_VERSION'))) {
    await withMessages('be created', () => postgres.initialise());
  }
  return {
    port,
    folder,
    user: USER,
    password,
    addressOf: (name) => `postgres://${USER}:${password}@127.0.0.1:${port}/${name}`,
    async processId() {
      const firstLine = (await readFile(join(folder, 'postmaster.pid'), 'utf8')).split('\n')[0];
      const id = Number(firstLine);
      if (!Number.isInteger(id) || id <= 1) throw new Error('The database process was not found');
      return id;
    },
    start: () => withMessages('start', () => postgres.start()),
    stop: () => postgres.stop(),
  };
}
