import { execFile } from 'node:child_process';
import { resolve } from 'node:path';
import { promisify } from 'node:util';
import pg from 'pg';
import { createLocalDatabase } from '../../../../scripts/local-database.ts';
import { makeDatabaseChanges, readChanges } from '../../../../server/platform/migrations.ts';
import { makeCertificate } from '../../support/certificate.ts';
import { makeBrowserHome, removeBrowserHome } from './browser-home.ts';

/** What the workers need. It is only in memory, and ends with this run. */
export interface Prepared {
  databaseServer: string;
  key: string;
  cert: string;
}
export const PREPARED = 'FOOD_BROWSER_TESTS';
export const PREPARED_DATABASE = 'prepared';

/** Builds the pages as they will be released, and starts one throwaway PostgreSQL for all workers. */
export default async function prepare(): Promise<() => Promise<void>> {
  const folder = resolve(import.meta.dirname, '../../../..');
  await promisify(execFile)('npm', ['run', 'build:pages'], { cwd: folder });
  const certificate = await makeCertificate('localhost', 2);
  const server = await createLocalDatabase({ name: `browser-database-${process.pid}` });
  await server.start();
  try {
    const main = new pg.Client({ connectionString: server.addressOf('postgres') });
    await main.connect();
    await main.query(`CREATE DATABASE ${PREPARED_DATABASE}`);
    await main.end();
    const prepared = new pg.Client({ connectionString: server.addressOf(PREPARED_DATABASE) });
    await prepared.connect();
    await makeDatabaseChanges(prepared, await readChanges(), new Date());
    await prepared.end();
  } catch (error) {
    await server.stop();
    throw error;
  }
  process.env[PREPARED] = JSON.stringify({
    databaseServer: server.addressOf('postgres'),
    ...certificate,
  } satisfies Prepared);
  makeBrowserHome();
  return async () => {
    await server.stop();
    removeBrowserHome();
  };
}
