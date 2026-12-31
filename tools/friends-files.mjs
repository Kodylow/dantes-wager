import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { join, relative } from 'node:path';

// Vite puts the page entry and its hashed siblings in assets/. Follow JS literals
// too: a lazy chapter, worker, or physics module need never appear in the HTML.
export async function verifyFiles(site, page, original) {
  const entries = await readdir(site, { recursive: true, withFileTypes: true });
  const files = new Set();
  for (const f of entries) {
    const path = relative(site, join(f.parentPath, f.name));
    assert(f.isDirectory() || f.isFile(), 'Unexpected link or special file ' + path);
    // Even an accidental copy under public/assets must not ship a player's export.
    assert(!/^(?:inferno-notes|dantes-wager)-.*\.json$/i.test(f.name), 'Player export in site ' + path);
    if (f.isFile()) files.add(path);
  }
  const expected = new Set(['index.html', ...original]);
  const generated = new Set();
  for (const [, file] of page.matchAll(/(?:src|href)="\.\/assets\/([^"]+)"/g)) {
    const path = join('assets', file);
    assert(files.has(path), 'Missing page asset ' + path);
    if (!expected.has(path)) generated.add(file);
  }
  let physics = false;
  // Set iteration visits new dependencies once, including shared and cyclic imports.
  for (const file of generated) {
    const path = join('assets', file);
    assert(files.has(path), 'Missing generated asset ' + path);
    expected.add(path);
    const data = await readFile(join(site, path));
    assert(data.length, 'Empty generated asset ' + path);
    if (file.endsWith('.js')) {
      for (const [, dep] of data.toString().matchAll(/["'`](?:\.\/)?([\w.-]+-[\w-]{8}\.(?:js|css|wasm))["'`]/g)) generated.add(dep);
    } else if (file.endsWith('.wasm')) {
      assert(WebAssembly.validate(data), 'Invalid WebAssembly module ' + path);
      if (file.startsWith('physics-')) physics = true;
    }
  }
  assert(physics, 'Missing physics module');
  for (const file of files) assert(expected.has(file), 'Unexpected file in site ' + file);
  return [...files];
}
