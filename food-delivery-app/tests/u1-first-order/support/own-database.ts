import { randomBytes } from 'node:crypto';
import pg from 'pg';
import { inject } from 'vitest';

export interface OwnDatabase {
  address: string;
  /** A direct look at what was saved, past the program. */
  look: pg.Pool;
  drop(): Promise<void>;
}

const addressOf = (name: string): string => {
  const address = new URL(inject('databaseServer'));
  address.pathname = `/${name}`;
  return address.toString();
};

async function onServer(instruction: string): Promise<void> {
  const client = new pg.Client({ connectionString: inject('databaseServer') });
  await client.connect();
  try {
    await client.query(instruction);
  } finally {
    await client.end();
  }
}

/** A database for one test file, made from the prepared copy or empty. */
export async function createOwnDatabase(
  from: 'prepared' | 'template0' = 'prepared',
): Promise<OwnDatabase> {
  const name = `test_${randomBytes(6).toString('hex')}`;
  await onServer(`CREATE DATABASE ${name} TEMPLATE ${from}`);
  const look = new pg.Pool({ connectionString: addressOf(name), max: 4 });
  // Dropping a database cuts its connections. That is expected here.
  look.on('error', () => undefined);
  return {
    address: addressOf(name),
    look,
    async drop() {
      await look.end();
      await onServer(`DROP DATABASE ${name} WITH (FORCE)`);
    },
  };
}
