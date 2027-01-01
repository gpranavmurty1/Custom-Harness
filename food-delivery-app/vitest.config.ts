import { configDefaults, defineConfig } from 'vitest/config';

const TESTS = 'tests/u1-first-order';

/**
 * Two groups: pages run in a pretend browser, everything else in Node.js with a real PostgreSQL.
 * The folder `browser` belongs to Playwright.
 */
export default defineConfig({
  test: {
    exclude: [...configDefaults.exclude, `${TESTS}/browser/**`],
    projects: [
      {
        extends: true,
        test: {
          name: 'program',
          environment: 'node',
          include: [`${TESTS}/**/*.test.ts`],
          exclude: [`${TESTS}/browser/**`, `${TESTS}/pages/**`],
          globalSetup: [`./${TESTS}/support/start-database.ts`],
          testTimeout: 30_000,
          hookTimeout: 60_000,
        },
      },
      {
        extends: true,
        test: {
          name: 'pages',
          environment: 'jsdom',
          include: [`${TESTS}/pages/**/*.test.{ts,tsx}`],
          testTimeout: 15_000,
        },
      },
    ],
    coverage: {
      provider: 'v8',
      reportsDirectory: 'coverage',
      reporter: ['text', 'json-summary'],
      // The team's floor. Only settings files and test helpers are left out (see unit-test-instructions.md).
      include: ['shared/**/*.ts', 'server/**/*.ts', 'web/**/*.{ts,tsx}', 'hosting/**/*.ts'],
      exclude: ['**/*.d.ts'],
      thresholds: { lines: 80 },
    },
  },
});
