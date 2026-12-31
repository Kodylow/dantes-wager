/** A self-contained playtest with normal progression, one voice pack per canto
 *  and a build name in exported notes. No preview asset service is required. */
import assert from 'node:assert/strict';
import { readFile, readdir, stat } from 'node:fs/promises';
import { join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';
import { packVoices } from './pack-voices.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const checkOnly = process.argv[2] === '--verify';
const site = checkOnly && process.argv[3] ? resolve(process.argv[3]) : join(root, 'dist');
if (!checkOnly) {
  // Fresh ID even on a host building from a zip without a Git checkout.
  const name = 'friends-' + new Date().toISOString().replace(/[-:.]/g, '');
  await build({
    root, mode: 'friends',
    define: { 'import.meta.env.VITE_BUILD': JSON.stringify(name), 'import.meta.env.VITE_PREVIEW': 'false' },
    plugins: [{
      name: 'playtest-version',
      transformIndexHtml: () => [{ tag: 'meta', attrs: { name: 'game-build', content: name } }],
    }],
  });
  packVoices(site);
}

const page = await readFile(join(site, 'index.html'), 'utf8');
const id = /name="game-build" content="(friends-[0-9TZ]+)"/.exec(page)?.[1];
assert(id, 'Expected a friends build. Run npm run build:friends.');
const entry = /<script[^>]+type="module"[^>]+src="([^"]+)"/.exec(page)?.[1];
assert(entry?.startsWith('./assets/'), 'Missing relative entry script');
assert((await readFile(join(site, entry), 'utf8')).includes(id), 'Mismatched game and feedback versions');
for (const [, path] of page.matchAll(/(?:src|href)="(\.\/assets\/[^"]+)"/g)) await stat(join(site, path));
const source = join(root, 'public'), voices = join('assets', 'sound', 'voices');
const files = await readdir(source, { recursive: true, withFileTypes: true });
const packs = new Map();
let count = 0, lines = 0;
for (const f of files) {
  if (!f.isFile()) continue;
  const src = join(f.parentPath, f.name), dst = join(site, relative(source, src));
  if (relative(source, f.parentPath) === voices && f.name.endsWith('.mp3')) {
    const key = f.name.slice(0, -4), canto = key.split('.')[0];
    if (!packs.has(canto)) {
      const bin = await readFile(join(site, voices, canto + '.bin'));
      const start = 4 + bin.readUInt32LE();
      packs.set(canto, { table: JSON.parse(bin.toString('utf8', 4, start)), data: bin.subarray(start) });
    }
    const { table, data } = packs.get(canto);
    assert(key in table, 'Missing spoken line ' + key);
    const [from, size] = table[key];
    assert(data.subarray(from, from + size).equals(await readFile(src)), 'Incorrect spoken line ' + key);
    lines++;
  } else {
    assert((await readFile(dst)).equals(await readFile(src)), 'Asset mismatch ' + dst);
  }
  count++;
}
const assets = await readdir(join(site, 'assets'));
const wasm = assets.find(f => /^physics-.*\.wasm$/.test(f));
assert(wasm, 'Missing physics module');
assert.equal((await readFile(join(site, 'assets', wasm))).readUInt32BE(0), 0x0061736d, 'Invalid physics module');
assert(lines > 0, 'Missing spoken lines');
// Browser upload limits for Cloudflare Pages. Fail here before a partial upload.
const output = (await readdir(site, { recursive: true, withFileTypes: true })).filter(f => f.isFile());
assert(output.length <= 1000, 'More than 1,000 files. Use a folder deploy or reduce file count.');
let largest = 0;
for (const f of output) {
  const path = join(f.parentPath, f.name), size = (await stat(path)).size;
  assert(size <= 25 * 1024 ** 2, 'Asset exceeds 25 MiB · ' + path);
  largest = Math.max(largest, size);
}
console.log(id, '·', count, 'original assets verified, including', lines, 'lines in', packs.size, 'packs');
console.log(output.length, 'deployable files · largest', (largest / 1024 ** 2).toFixed(2), 'MiB ·', site);
