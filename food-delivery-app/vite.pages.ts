import { resolve } from 'node:path';
import react from '@vitejs/plugin-react';
import { defineConfig, type UserConfig } from 'vite';

/**
 * Builds one set of pages. Customers and staff each get their own page and files, so that a customer
 * never downloads staff pages. File names carry their version, so phones may keep them for a year.
 */
export function pagesBuild(who: 'customer' | 'staff'): UserConfig {
  const fileNames = `files/${who}/[name]-[hash]`;
  return defineConfig({
    root: resolve(import.meta.dirname, 'web'),
    base: '/',
    publicDir: false,
    plugins: [react()],
    worker: { format: 'es', rolldownOptions: { output: { entryFileNames: `${fileNames}.js` } } },
    build: {
      outDir: resolve(import.meta.dirname, 'dist/pages'),
      // Customers' pages are built first, and clear away the files of an earlier build.
      emptyOutDir: who === 'customer',
      // Every file is a file of its own: the pages may not contain code or pictures written inside them.
      assetsInlineLimit: 0,
      modulePreload: { polyfill: false },
      rolldownOptions: {
        input: { [who]: resolve(import.meta.dirname, `web/${who}.html`) },
        output: {
          entryFileNames: `${fileNames}.js`,
          chunkFileNames: `${fileNames}.js`,
          assetFileNames: `${fileNames}[extname]`,
        },
      },
    },
  });
}
