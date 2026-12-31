/** A self-contained playtest with normal progression, one voice pack per canto
 *  and a build name in exported notes. No preview asset service is required. */
import assert from 'node:assert/strict';
import { readFile, readdir, stat } from 'node:fs/promises';
import { join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';
import { verifyFiles } from './friends-files.mjs';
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
const source = join(root, 'public'), voices = join('assets', 'sound', 'voices');
const files = await readdir(source, { recursive: true, withFileTypes: true });
const packs = new Map(), expected = new Set();
let count = 0, lines = 0;
for (const f of files) {
  if (!f.isFile()) continue;
  const src = join(f.parentPath, f.name), dst = join(site, relative(source, src));
  if (relative(source, f.parentPath) === voices && f.name.endsWith('.mp3')) {
    const key = f.name.slice(0, -4), canto = key.split('.')[0];
    if (!packs.has(canto)) {
      expected.add(join(voices, canto + '.bin'));
      const bin = await readFile(join(site, voices, canto + '.bin'));
      const start = 4 + bin.readUInt32LE();
      const table = JSON.parse(bin.toString('utf8', 4, start)), data = bin.subarray(start);
      // A valid prefix can still hide stale recordings. Require contiguous slices
      // in packVoices order, then account for every table entry against the sources.
      let offset = 0;
      for (const [line, [from, size]] of Object.entries(table)) {
        assert(from === offset && Number.isSafeInteger(size) && size > 0, 'Invalid spoken line range ' + line);
        offset += size;
      }
      assert.equal(offset, data.length, 'Incorrect voice pack length for canto ' + canto);
      packs.set(canto, { table, data });
    }
    const { table, data } = packs.get(canto);
    assert(key in table, 'Missing spoken line ' + key);
    const [from, size] = table[key];
    assert(data.subarray(from, from + size).equals(await readFile(src)), 'Incorrect spoken line ' + key);
    delete table[key];
    lines++;
  } else {
    expected.add(relative(source, src));
    assert((await readFile(dst)).equals(await readFile(src)), 'Asset mismatch ' + dst);
  }
  count++;
}
for (const [canto, { table }] of packs) assert.equal(Object.keys(table).length, 0, 'Unexpected spoken lines in canto ' + canto);
assert(lines > 0, 'Missing spoken lines');
// Browser upload limits for Cloudflare Pages. Fail here before a partial upload.
const output = await verifyFiles(site, page, expected);
assert(output.length <= 1000, 'More than 1,000 files. Use a folder deploy or reduce file count.');
let largest = 0;
for (const f of output) {
  const path = join(site, f), size = (await stat(path)).size;
  assert(size <= 25 * 1024 ** 2, 'Asset exceeds 25 MiB · ' + path);
  largest = Math.max(largest, size);
}
console.log(id, '·', count, 'original assets verified, including', lines, 'lines in', packs.size, 'packs');
console.log(output.length, 'deployable files · largest', (largest / 1024 ** 2).toFixed(2), 'MiB ·', site);
