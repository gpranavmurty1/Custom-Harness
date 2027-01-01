import { readdir, readFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { expect, test } from 'vitest';

const root = resolve(import.meta.dirname, '../../..');

/** "What Is Stored" in the plan: which block owns which table. */
const OWNERS: Record<string, string[]> = {
  menu: ['dish_group', 'dish'],
  'restaurant-settings': ['restaurant_profile'],
  ordering: [
    'orders',
    'order_line',
    'customer_details',
    'order_event',
    'change_receipt',
    'order_number_counter',
  ],
  delivery: ['delivery_assignment'],
  staff: ['staff_member', 'sign_in', 'sign_in_limit', 'rider_hold', 'known_device'],
};
const PLATFORM = ['practice_order_mark', 'daily_job_run', 'applied_migration'];

test('a block reads and changes only its own part of the database', async () => {
  const asked = /\b(?:FROM|JOIN|INTO|UPDATE|FULL\))\s+([a-z_]+)/g;
  const wrong: string[] = [];
  const used = new Set<string>();
  for (const [block, own] of Object.entries(OWNERS)) {
    const folder = join(root, 'server/blocks', block);
    const others = Object.entries(OWNERS)
      .filter(([other]) => other !== block)
      .flatMap(([, tables]) => tables)
      .concat(PLATFORM);
    for (const name of await readdir(folder)) {
      const text = await readFile(join(folder, name), 'utf8');
      for (const [, table = ''] of text.matchAll(asked)) {
        if (own.includes(table)) used.add(table);
        if (others.includes(table)) wrong.push(`${block}/${name} uses ${table}`);
      }
    }
  }
  expect(wrong).toEqual([]);
  // The search really finds tables: every one that a block owns is used by it.
  expect([...used].sort()).toEqual(Object.values(OWNERS).flat().sort());
});

test('the database has exactly the tables that the plan names', async () => {
  const text = await readFile(join(root, 'database/0001-first-order.sql'), 'utf8');
  const created = Array.from(text.matchAll(/CREATE TABLE (\w+)/g), ([, table]) => table);
  const planned = [...Object.values(OWNERS).flat(), ...PLATFORM].filter(
    (table) => table !== 'applied_migration',
  );
  expect(created.sort()).toEqual(planned.sort());
});
