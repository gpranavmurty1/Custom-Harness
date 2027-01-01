import { resolve } from 'node:path';
import { defineConfig } from 'vite';

const NAMES = ['door', 'cleaning', 'daily-check', 'minute-check'];
const inside = (path: string): string => resolve(import.meta.dirname, path);

/**
 * Builds the four small programs that run at Amazon. The whole folder goes there once, and holds everything
 * they need, so that nothing is installed there. Each template names the file that its program starts with.
 */
export default defineConfig({
  publicDir: false,
  ssr: { noExternal: true },
  build: {
    ssr: true,
    target: 'node24',
    outDir: inside('dist/small-programs'),
    emptyOutDir: true,
    minify: false,
    rolldownOptions: {
      input: Object.fromEntries(
        NAMES.map((name) => [name, inside(`hosting/small-programs/${name}.ts`)]),
      ),
      output: {
        format: 'es',
        entryFileNames: '[name].mjs',
        chunkFileNames: 'shared/[name].mjs',
      },
    },
  },
});
