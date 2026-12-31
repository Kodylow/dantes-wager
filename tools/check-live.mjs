/** Check a static deployment against the exact extracted release.
 * node tools/check-live.mjs https://example.com/game/ path/to/site [--all]
 * With --all this reads the entire game over the network. */
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { extname, join } from 'node:path';

const [address, site = 'dist', mode] = process.argv.slice(2);
assert(address && (!mode || mode === '--all'), 'Expected site URL, local directory and optional --all');
const base = new URL(address);
assert(base.protocol === 'https:' || ['localhost', '127.0.0.1', '[::1]'].includes(base.hostname), 'Use the public HTTPS address');
assert(!base.search && !base.hash && base.pathname.endsWith('/'), 'Use the site root ending in /');
const html = await readFile(join(site, 'index.html'), 'utf8');
const build = html.match(/name="game-build" content="(friends-[0-9TZ]+)"/)?.[1];
assert(build, 'Missing release identifier');
const mime = {
  '.js': /^(text|application)\/(java|ecma)script$/,
  '.css': /^text\/css$/, '.html': /^text\/html$/, '.wasm': /^application\/wasm$/,
  '.mp4': /^video\/mp4$/, '.vtt': /^text\/vtt$/, '.jpg': /^image\/jpeg$/,
};
let verified = 0, bytes = 0;
async function check(path) {
  const url = new URL(path === 'index.html' ? './' : path, base);
  const response = await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(90000) });
  assert.equal(response.status, 200, path + ' HTTP ' + response.status);
  const type = response.headers.get('content-type')?.split(';')[0].trim() ?? '';
  const expected = mime[extname(path)];
  if (expected) assert.match(type, expected, path + ' served as ' + type);
  const data = Buffer.from(await response.arrayBuffer());
  assert(data.equals(await readFile(join(site, path))), 'Different or stale file at ' + path);
  verified++; bytes += data.length;
}
await check('index.html');
const files = await readdir(join(site, 'assets'), { recursive: true, withFileTypes: true });
const queue = files.filter(f => f.isFile()).map(f => join(f.parentPath, f.name).slice(join(site, 'assets').length + 1).replaceAll('\\', '/'))
  .filter(path => mode === '--all' || /^[^/]+\.(js|css|wasm)$/.test(path) ||
    ['home/reel.jpg', 'home/trailer.vtt', 'sound/voices/1.bin', 'CREDITS.json'].includes(path));
await Promise.all(Array.from({ length: 4 }, async () => {
  while (queue.length) await check('assets/' + queue.pop());
}));
console.log(build, verified, 'files matched,', bytes, 'bytes checked at', base.href);
