import { globSync, existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { expect, test } from 'vitest';
import { COMMANDS } from '../../../server/commands/commands.ts';

const app = resolve(import.meta.dirname, '../../..');
const tests = join(app, 'tests/u1-first-order');
const read = (path: string): string => readFileSync(join(app, path), 'utf8');
const pages = globSync('docs/*.md', { cwd: app }).sort();

const upTo = (kind: string, counts: Record<number, number>): string[] =>
  Object.entries(counts).flatMap(([group, count]) =>
    Array.from({ length: count }, (_, index) => `${kind}${group}.${index + 1}`),
  );

test('NFR12.1: the table links every requirement of U1 to code, and every path in it exists', () => {
  const rows = read('docs/requirements.md')
    .split('\n')
    .filter((line) => /^\| (US|BR|NFR|R-)\d/.test(line))
    .map((line) => line.split('|').map((cell) => cell.trim()));
  const found = rows.map(([, name = '']) => name.split(' ')[0]);
  const wanted = [
    ...['US5.6', 'US1.8', 'US2.1', 'US3.4', 'US4.1', 'US4.2', 'US4.3'],
    ...upTo('BR', { 1: 11, 2: 9, 3: 15, 4: 15, 5: 3 }),
    ...upTo('NFR', { 1: 4, 2: 3, 3: 5, 4: 6, 5: 6, 6: 9, 7: 6 }),
    ...upTo('NFR', { 8: 9, 9: 4, 10: 2, 11: 1, 12: 4, 13: 3 }),
    ...['R-05', 'R-14', 'R-15', 'R-16', 'R-17', 'R-18', 'R-19', 'R-20', 'R-21'],
  ];
  expect([...found].sort()).toEqual([...wanted].sort());

  const missing: string[] = [];
  for (const [, name = '', code = '', checks = ''] of rows) {
    const pathsIn = (cell: string): string[] =>
      [...cell.matchAll(/`([^`]+)`/g)].map(([, path = '']) => path);
    expect(pathsIn(code), name).not.toEqual([]);
    expect(pathsIn(checks).length > 0 || /by hand|CI Pipeline/i.test(checks), name).toBe(true);
    missing.push(...pathsIn(code).filter((path) => !existsSync(join(app, path))));
    missing.push(...pathsIn(checks).filter((path) => !existsSync(join(tests, path))));
  }
  expect(missing).toEqual([]);
});

test('Every test file has a place in the table', () => {
  const table = read('docs/requirements.md');
  const files = globSync('**/*.{test,spec}.{ts,tsx}', { cwd: tests });
  expect(files.length).toBeGreaterThan(20);
  expect(files.filter((file) => !table.includes(`\`${file}\``))).toEqual([]);
});

test('Links between the pages lead somewhere, and every command that they name exists', () => {
  const anchors = (page: string): string[] =>
    [...read(page).matchAll(/^#+ (.+)$/gm)].map(([, heading = '']) =>
      heading
        .toLowerCase()
        .replaceAll(/[^\w\s-]/g, '')
        .replaceAll(' ', '-'),
    );
  const wrong: string[] = [];
  for (const page of pages) {
    const text = read(page);
    for (const [, target = ''] of text.matchAll(/\]\(([^)]+)\)/g)) {
      const [file = '', anchor] = target.split('#');
      const to = file === '' ? page : join(dirname(page), file);
      if (!existsSync(join(app, to))) wrong.push(`${page}: ${target}`);
      else if (anchor !== undefined && !anchors(to).includes(anchor)) {
        wrong.push(`${page}: ${target}`);
      }
    }
    for (const [, command = ''] of text.matchAll(/food-app (?:live|staging) ([a-z-]+)/g)) {
      if (COMMANDS[command] === undefined) wrong.push(`${page}: food-app ${command}`);
    }
    const installer = read('hosting/installer/run.ts');
    for (const [, command = ''] of text.matchAll(/sudo food-installer ([a-z-]+)/g)) {
      if (!installer.includes(`usage: '${command}`)) wrong.push(`${page}: ${command}`);
    }
  }
  expect(pages).toHaveLength(6);
  expect(wrong).toEqual([]);
});

test('Files outside that send people to a page or a heading name one that exists', () => {
  const setup = read('hosting/shared/setup.sh');
  const heading = /docs\/hosting\.md, \\"([^\\]+)\\"/.exec(setup)?.[1];
  expect(read('docs/hosting.md')).toContain(`## ${heading ?? 'not named'}\n`);
  for (const file of globSync('{hosting,server,scripts}/**/*.{ts,sh,json}', { cwd: app })) {
    for (const [path] of read(file).matchAll(/docs\/[\w-]+\.md/g)) {
      expect(existsSync(join(app, path)), `${file}: ${path}`).toBe(true);
    }
  }
});
