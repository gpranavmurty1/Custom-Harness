import pg from 'pg';
import { expect, inject, test } from 'vitest';
import { createTestClock, MINUTE } from './test-clock.ts';

test('the test command reaches a real PostgreSQL 18 and a clock that the test sets', async () => {
  const client = new pg.Client({ connectionString: inject('databaseServer') });
  await client.connect();
  const answer = await client.query<{ server_version_num: string }>('SHOW server_version_num');
  await client.end();
  expect(Math.floor(Number(answer.rows[0]?.server_version_num) / 10_000)).toBe(18);

  const clock = createTestClock('2027-01-04T19:00:00+05:30');
  clock.forward(15 * MINUTE);
  expect(clock.now().toISOString()).toBe('2027-01-04T13:45:00.000Z');
});
