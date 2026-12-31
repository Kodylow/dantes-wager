import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { verifyFiles } from '../tools/friends-files.mjs';

const page = '<script type="module" src="./assets/index-12345678.js"></script>';
let site;
const put = (file, data) => writeFile(join(site, 'assets', file), data);
const verify = () => verifyFiles(site, page, [join('assets', 'CREDITS.json')]);
beforeEach(async () => {
  site = await mkdtemp(join(tmpdir(), 'friends-files-'));
  await mkdir(join(site, 'assets'));
  await writeFile(join(site, 'index.html'), page);
  await put('CREDITS.json', '[]');
  await put('index-12345678.js', 'import("./chapter-a_B-1234.js")');
  await put('chapter-a_B-1234.js', 'new Worker(new URL(`worker-ABCDEFGH.js`,import.meta.url))');
  await put('worker-ABCDEFGH.js', 'fetch(new URL("physics-12345678.wasm",import.meta.url))');
  await put('physics-12345678.wasm', Buffer.from('0061736d01000000', 'hex'));
});
afterEach(async () => { await rm(site, { recursive: true, force: true }); });

it('follows lazy imports and worker assets all the way to physics', async () => {
  expect(await verify()).toHaveLength(6);
  await rm(join(site, 'assets', 'worker-ABCDEFGH.js'));
  await expect(verify()).rejects.toThrow(/Missing generated asset .*worker-/);
});
it('rejects damaged physics even if the header still matches', async () => {
  await put('physics-12345678.wasm', Buffer.from('0061736d', 'hex'));
  await expect(verify()).rejects.toThrow(/Invalid WebAssembly/);
});
it.each(['inferno-notes.json', 'worker-OLD00000.js'])('refuses to publish stray %s', async file => {
  await put(file, 'unrelated');
  await expect(verify()).rejects.toThrow(/Unexpected file in site/);
});
it.each(['inferno-notes-20261231-1234.json', 'dantes-wager-wood-2026-12-31.json'])('excludes player exports even if copied from public (%s)', async file => {
  await put(file, '{}');
  await expect(verifyFiles(site, page, [join('assets', file), join('assets', 'CREDITS.json')])).rejects.toThrow(/Player export/);
});
