import pg from 'pg';
import type { TestProject } from 'vitest/node';
import { createLocalDatabase } from '../../../scripts/local-database.ts';
import { makeDatabaseChanges, readChanges } from '../../../server/platform/migrations.ts';

declare module 'vitest' {
  export interface ProvidedContext {
    databaseServer: string;
  }
}

/** The copy from which each test file gets its own database. */
export const PREPARED_DATABASE = 'prepared';

/** Starts one throwaway PostgreSQL for the whole run, in a folder and on a port of its own. */
export default async function startDatabase(project: TestProject): Promise<() => Promise<void>> {
  const server = await createLocalDatabase({ name: `test-database-${process.pid}` });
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
  project.provide('databaseServer', server.addressOf('postgres'));
  return () => server.stop();
}
