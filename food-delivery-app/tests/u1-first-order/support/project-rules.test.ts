import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { ESLint } from 'eslint';
import { expect, test } from 'vitest';

const root = resolve(import.meta.dirname, '../../..');

test('a block, a page or a shared piece that reaches where it may not is refused', async () => {
  // Only the import rule is asked, so that the files do not have to exist.
  const eslint = new ESLint({
    cwd: root,
    ruleFilter: ({ ruleId }) => ruleId === '@typescript-eslint/no-restricted-imports',
    overrideConfig: { languageOptions: { parserOptions: { project: null } } },
  });
  const refused = async (file: string, from: string): Promise<boolean> => {
    const [result] = await eslint.lintText(`import { a } from '${from}';\nexport const b = a;\n`, {
      filePath: join(root, file),
    });
    if (result?.fatalErrorCount !== 0) throw new Error(JSON.stringify(result?.messages));
    return result.errorCount > 0;
  };
  expect(await refused('server/blocks/delivery/x.ts', '../ordering/moves.ts')).toBe(true);
  expect(await refused('server/blocks/delivery/x.ts', '../ordering/index.ts')).toBe(false);
  expect(await refused('server/blocks/delivery/x.ts', './actions.ts')).toBe(false);
  expect(await refused('server/blocks/delivery/x.ts', '../../platform/clock.ts')).toBe(false);
  expect(await refused('server/http/x.ts', '../blocks/ordering/moves.ts')).toBe(true);
  expect(await refused('server/platform/x.ts', '../blocks/staff/index.ts')).toBe(true);
  expect(await refused('web/customer/x.ts', '../staff/orders.tsx')).toBe(true);
  expect(await refused('web/customer/x.ts', '../../server/platform/clock.ts')).toBe(true);
  expect(await refused('web/customer/x.ts', '../parts/button.tsx')).toBe(false);
  expect(await refused('shared/x.ts', '../server/platform/clock.ts')).toBe(true);
});

/** Licences that allow free business use. Creative Commons ones are for data and texts. */
const FREE = new Set([
  'MIT',
  'MIT-0',
  'ISC',
  '0BSD',
  'BSD-2-Clause',
  'BSD-3-Clause',
  'Apache-2.0',
  'MPL-2.0',
  'BlueOak-1.0.0',
  'CC0-1.0',
  'CC-BY-4.0',
  'CC-BY-3.0',
  'Python-2.0',
  'Unlicense',
  'PostgreSQL',
]);

test('every package has a licence that allows free business use, and a fixed version (NFR13.4)', async () => {
  const lock = JSON.parse(await readFile(join(root, 'package-lock.json'), 'utf8')) as {
    packages: Record<string, { version?: string; license?: string }>;
  };
  const allows = (licence: string): boolean =>
    licence
      .replaceAll(/[()]/g, '')
      .split(' OR ')
      .some((choice) => choice.split(' AND ').every((part) => FREE.has(part.trim())));
  const notFree: string[] = [];
  let count = 0;
  for (const [path, entry] of Object.entries(lock.packages)) {
    if (path === '') continue;
    count += 1;
    let licence = entry.license;
    const own = join(root, path, 'package.json');
    if (licence === undefined && existsSync(own)) {
      const text = JSON.parse(await readFile(own, 'utf8')) as { license?: string };
      licence = text.license;
    }
    if (licence === undefined || !allows(licence)) notFree.push(`${path}: ${licence ?? 'none'}`);
  }
  expect(count).toBeGreaterThan(100);
  expect(notFree).toEqual([]);

  const own = JSON.parse(await readFile(join(root, 'package.json'), 'utf8')) as Record<
    'dependencies' | 'devDependencies',
    Record<string, string>
  >;
  for (const version of Object.values({ ...own.dependencies, ...own.devDependencies })) {
    expect(version).toMatch(/^\d+\.\d+\.\d+(-[\w.]+)?$/);
  }
});
