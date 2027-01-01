import { createHash } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import type pg from 'pg';

/**
 * Database changes: numbered files in `database/`, made once and in order.
 *
 * Every file starts with `-- kind: adds` or `-- kind: removes`. A change that removes an old form must
 * also say `-- needs-live: 0003`: the change whose version has to have been live first. Without this
 * rule, going back to the previous version could meet a database that it no longer understands (R-16).
 */
export interface DatabaseChange {
  number: string;
  name: string;
  removesOldForm: boolean;
  needsLive: string | null;
  fileCheck: string;
  instructions: string;
}

/** What a version tells the installer about its database changes. */
export type ChangeSummary = Pick<DatabaseChange, 'number' | 'removesOldForm' | 'needsLive'>;

export const DATABASE_FOLDER = resolve(
  import.meta.dirname,
  import.meta.dirname.includes(join('dist', 'program')) ? '../../../../database' : '../../database',
);

const FILE_NAME = /^(\d{4})-[a-z0-9-]+\.sql$/;
const REMOVES =
  /\b(DROP\s+(TABLE|COLUMN|VIEW|TYPE|FUNCTION|SCHEMA)|RENAME\s+(TO|COLUMN)|ALTER\s+COLUMN\s+\w+\s+(SET\s+(DATA\s+)?(TYPE|NOT\s+NULL)|TYPE|DROP\s+DEFAULT)|TRUNCATE)\b/i;

export class ChangeRefused extends Error {
  override name = 'ChangeRefused';
}

const headerValue = (text: string, header: string): string | null =>
  new RegExp(`^-- ${header}: *(\\S+) *$`, 'm').exec(text)?.[1] ?? null;

const withoutComments = (text: string): string => text.replaceAll(/--.*$/gm, '');

export function readChange(fileName: string, text: string): DatabaseChange {
  const number = FILE_NAME.exec(fileName)?.[1];
  if (number === undefined)
    throw new ChangeRefused(`"${fileName}" is not named like 0002-name.sql`);
  const kind = headerValue(text, 'kind');
  if (kind !== 'adds' && kind !== 'removes') {
    throw new ChangeRefused(
      `Change ${number} must start with "-- kind: adds" or "-- kind: removes"`,
    );
  }
  const needsLive = headerValue(text, 'needs-live');
  if (kind === 'adds' && REMOVES.test(withoutComments(text))) {
    throw new ChangeRefused(`Change ${number} removes an old form, but says "-- kind: adds"`);
  }
  if (kind === 'removes' && needsLive === null) {
    throw new ChangeRefused(
      `Change ${number} removes an old form. Name the change that has to be live first: "-- needs-live: 0001"`,
    );
  }
  if (needsLive !== null && (!/^\d{4}$/.test(needsLive) || needsLive >= number)) {
    throw new ChangeRefused(`Change ${number} must name an earlier change after "needs-live"`);
  }
  return {
    number,
    name: fileName,
    removesOldForm: kind === 'removes',
    needsLive,
    fileCheck: createHash('sha256').update(text).digest('hex'),
    instructions: text,
  };
}

export async function readChanges(folder: string = DATABASE_FOLDER): Promise<DatabaseChange[]> {
  const names = (await readdir(folder)).filter((name) => name.endsWith('.sql')).sort();
  const changes: DatabaseChange[] = [];
  for (const name of names) {
    const change = readChange(name, await readFile(join(folder, name), 'utf8'));
    const expected = String(changes.length + 1).padStart(4, '0');
    if (change.number !== expected) {
      throw new ChangeRefused(`Change ${expected} is missing or used twice (found ${name})`);
    }
    changes.push(change);
  }
  if (changes.length === 0) throw new ChangeRefused(`No database changes were found in ${folder}`);
  return changes;
}

export const summaryOf = (changes: DatabaseChange[]): ChangeSummary[] =>
  changes.map(({ number, removesOldForm, needsLive }) => ({ number, removesOldForm, needsLive }));

type Reader = Pick<pg.ClientBase, 'query'>;

async function appliedChanges(client: Reader): Promise<Map<string, string>> {
  const table = await client.query<{ found: string | null }>(
    `SELECT to_regclass('applied_migration')::text AS found`,
  );
  if ((table.rows[0]?.found ?? null) === null) return new Map();
  const rows = await client.query<{ number: string; file_check: string }>(
    'SELECT number, file_check FROM applied_migration ORDER BY number',
  );
  return new Map(rows.rows.map((row) => [row.number, row.file_check]));
}

function pendingChanges(changes: DatabaseChange[], applied: Map<string, string>): DatabaseChange[] {
  for (const change of changes) {
    const check = applied.get(change.number);
    if (check !== undefined && check !== change.fileCheck) {
      throw new ChangeRefused(
        `Change ${change.number} was edited after it had been made. Undo the edit, and add a new change instead`,
      );
    }
  }
  return changes.filter((change) => !applied.has(change.number));
}

/** Makes every change that is still missing, all together or none. Gives the numbers of the new ones. */
export async function makeDatabaseChanges(
  client: pg.ClientBase,
  changes: DatabaseChange[],
  now: Date,
): Promise<string[]> {
  await client.query('BEGIN');
  try {
    // Only one runner at a time. The lock goes when this change is saved or dropped.
    await client.query(`SELECT pg_advisory_xact_lock(hashtextextended('database changes', 0))`);
    await client.query(`
      CREATE TABLE IF NOT EXISTS applied_migration (
        number     text PRIMARY KEY,
        file_check text NOT NULL,
        applied_at timestamptz NOT NULL
      )`);
    const pending = pendingChanges(changes, await appliedChanges(client));
    for (const change of pending) {
      await client.query(change.instructions);
      await client.query(
        'INSERT INTO applied_migration (number, file_check, applied_at) VALUES ($1, $2, $3)',
        [change.number, change.fileCheck, now],
      );
    }
    await client.query('COMMIT');
    return pending.map((change) => change.number);
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  }
}

/**
 * Does the database fit this version? Changes that only a newer version knows are fine, because every
 * change also works with the version before it. A missing or edited change is not.
 */
export async function checkDatabaseFits(client: Reader, changes: DatabaseChange[]): Promise<void> {
  const missing = pendingChanges(changes, await appliedChanges(client));
  if (missing.length > 0) {
    throw new ChangeRefused(
      `The database is older than this version. Missing changes: ${missing.map((change) => change.number).join(', ')}`,
    );
  }
}
