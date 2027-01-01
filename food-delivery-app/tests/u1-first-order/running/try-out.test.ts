import { mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { expect, test } from 'vitest';
import { startTryOut } from '../../../scripts/try-out.ts';
import { newKey } from '../../../server/platform/locker.ts';
import { HEADERS, PAGE_VERSION } from '../../../shared/protocol.ts';

const local = resolve(import.meta.dirname, '../../../.local');

test('The try-out starts everything, its shown passwords work, and nothing stays behind', async () => {
  const name = `pages-${newKey()}`;
  const pages = join(local, name);
  mkdirSync(join(pages, 'files'), { recursive: true });
  for (const page of ['customer', 'staff']) writeFileSync(join(pages, `${page}.html`), page);
  const before = readdirSync(local).filter((one) => one.startsWith('try-'));
  const tryOut = await startTryOut(pages);
  try {
    // "*.localhost" always means this computer in browsers. Node.js needs the plain name.
    const { port } = new URL(tryOut.customer);
    const page = await fetch(`http://127.0.0.1:${port}/menu`);
    expect(await page.text()).toBe('customer');

    const words = tryOut.staff.map((line) => line.split(': ')[1] ?? '');
    expect(words).toHaveLength(4);
    for (const [index, address] of [tryOut.administrator, tryOut.rider].entries()) {
      const [username, password] = words.slice(index * 2);
      const response = await fetch(`http://127.0.0.1:${port}/api/staff/sign-in`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          origin: new URL(address).origin,
          [HEADERS.pageVersion]: String(PAGE_VERSION),
        },
        body: JSON.stringify({ username, password }),
      });
      expect(response.status).toBe(200);
      expect(await response.json()).toMatchObject({ username });
    }
  } finally {
    await tryOut.stop();
    rmSync(pages, { recursive: true, force: true });
  }
  expect(readdirSync(local).filter((one) => one.startsWith('try-'))).toEqual(before);
});
