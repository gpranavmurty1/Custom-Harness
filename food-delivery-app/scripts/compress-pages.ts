import { readdir, readFile, writeFile } from 'node:fs/promises';
import { extname, join, resolve } from 'node:path';
import { promisify } from 'node:util';
import { brotliCompress, constants, gzip } from 'node:zlib';

/** Writes a compressed copy beside each page file, so that the program never has to compress while it runs. */
const folder = resolve(import.meta.dirname, '../dist/pages');
const worthCompressing = new Set(['.html', '.js', '.css', '.svg', '.json']);

const files = await readdir(folder, { recursive: true, withFileTypes: true });
for (const file of files) {
  if (!file.isFile() || !worthCompressing.has(extname(file.name))) continue;
  const path = join(file.parentPath, file.name);
  const content = await readFile(path);
  const quality = { params: { [constants.BROTLI_PARAM_QUALITY]: constants.BROTLI_MAX_QUALITY } };
  await writeFile(`${path}.br`, await promisify(brotliCompress)(content, quality));
  await writeFile(`${path}.gz`, await promisify(gzip)(content, { level: 9 }));
}
