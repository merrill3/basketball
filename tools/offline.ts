import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Plugin } from 'vite';

const WORKER = fileURLToPath(new URL('./offline-worker.js', import.meta.url));

/** Not needed to play: the phone fetches the icons itself when it installs the game. */
const LEFT_OUT = /^(sw\.js|licenses\/.*|.*\.png|.*\.map)$/;

const sha256 = (data: string | Buffer) => createHash('sha256').update(data);

/** The path of each file the game needs, with its checksum. The page itself goes by the address of its folder. */
export function filesToKeep(folder: string): [path: string, integrity: string][] {
  return readdirSync(folder, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => join(entry.parentPath, entry.name).slice(folder.length + 1).split(sep).join('/'))
    .filter((path) => !LEFT_OUT.test(path))
    .sort()
    .map((path) => [
      path === 'index.html' ? './' : path,
      `sha256-${sha256(readFileSync(join(folder, path))).digest('base64')}`,
    ]);
}

/** The worker for the game in a folder. Any change to the game or to the worker gives a new version. */
export function writeWorker(folder: string): string {
  const files = filesToKeep(folder);
  const worker = readFileSync(WORKER, 'utf8');
  const version = sha256(JSON.stringify(files) + worker).digest('hex').slice(0, 12);
  return `const BUILD = ${JSON.stringify({ version, files }, null, 1)};\n\n${worker}`;
}

/** Makes the built game work without a connection: adds sw.js once all other files are there. */
export function offline(): Plugin {
  let folder = '';
  return {
    name: 'eleven-floors:offline',
    apply: 'build',
    configResolved(config) {
      folder = resolve(config.root, config.build.outDir);
    },
    writeBundle() {
      writeFileSync(join(folder, 'sw.js'), writeWorker(folder));
    },
  };
}
