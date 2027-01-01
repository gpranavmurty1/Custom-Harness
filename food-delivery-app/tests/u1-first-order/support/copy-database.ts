import { execFileSync } from 'node:child_process';
import { createReadStream, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pipeline } from 'node:stream/promises';
import pg from 'pg';

/**
 * Stands in for `pg_basebackup`, which the PostgreSQL for tests does not include. It does the same with
 * PostgreSQL's own steps: say that a copy begins, copy the files of the running database, say that it
 * ends, and add the label. Gives one tar file through the standard output.
 *
 *   node copy-database.ts <address of the database> <its folder> <folder to work in>
 */
const [address = '', folder = '', work = ''] = process.argv.slice(2);
const own = mkdtempSync(join(work, 'copy-'));
const client = new pg.Client({ connectionString: address });
await client.connect();
try {
  await client.query("SELECT pg_backup_start('test', true)");
  const file = join(own, 'database.tar');
  const without = ['./pg_wal/*', './postmaster.pid', './postmaster.opts'];
  execFileSync('/usr/bin/tar', [
    ...['-c', '-f', file, '-C', folder],
    ...without.flatMap((path) => ['--exclude', path]),
    '.',
  ]);
  const { rows } = await client.query<{ labelfile: string }>(
    'SELECT labelfile FROM pg_backup_stop()',
  );
  writeFileSync(join(own, 'backup_label'), rows[0]?.labelfile ?? '');
  // The folder for changes is there, but empty.
  mkdirSync(join(own, 'pg_wal'), { mode: 0o700 });
  execFileSync('/usr/bin/tar', ['-r', '-f', file, '-C', own, 'backup_label', 'pg_wal']);
  await pipeline(createReadStream(file), process.stdout);
} finally {
  await client.end();
  rmSync(own, { recursive: true, force: true });
}
