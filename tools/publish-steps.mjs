/** node tools/publish-steps.mjs <build that is live> <build to put there> <folder for the calls>: from one build of the preview to another, forward or back, in as few calls of publish_files as it takes.
 *  A call takes 256 files and 64 MiB, and every version on the way must itself stay under 256 MiB and 512 files. Lays each call's files in a folder of its own and writes calls.json: for each call its `files` (as, path) and what it is to `remove`.
 *  What the old page does not know comes first, and index.html, the scripts and every file that keeps its name but not its contents come last, so that a page opened between two calls is whole for as long as can be. */
import { createHash } from 'node:crypto'; import { copyFileSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs'; import { dirname, join, resolve } from 'node:path'; import { pathToFileURL } from 'node:url';
const CALL = { files: 250, bytes: 62e6 }, PAGE = { files: 512, bytes: 256 * 2 ** 20 };
/** `old` and `next`: name to { size, sha }. */
export function steps(old, next) {
  const same = f => old[f]?.sha === next[f].sha, fresh = Object.keys(next).filter(f => !old[f]), changed = Object.keys(next).filter(f => old[f] && !same(f)), dead = Object.keys(old).filter(f => !next[f]);
  const last = f => f === 'index.html' ? 2 : old[f] || /\.(js|css|wasm)$/.test(f) ? 1 : 0, todo = [...fresh, ...changed].sort((a, b) => last(a) - last(b) || (a < b ? -1 : 1));
  const live = Object.fromEntries(Object.entries(old).map(([f, v]) => [f, v.size])), calls = [], sum = () => Object.values(live).reduce((a, b) => a + b, 0), rest = [...dead]; let now = null;
  const open = () => { calls.push(now = { files: [], remove: [], bytes: 0 }); };
  for (const f of todo) {
    if (!now || now.files.length >= CALL.files || now.bytes + next[f].size > CALL.bytes) open();
    now.files.push(f); now.bytes += next[f].size; live[f] = next[f].size;
    // No room for old and new side by side: what nobody asks for any more goes now, the largest first.
    if (sum() > PAGE.bytes || Object.keys(live).length > PAGE.files) { rest.sort((a, b) => old[b].size - old[a].size); while (rest.length && (sum() > PAGE.bytes || Object.keys(live).length > PAGE.files)) { const d = rest.shift(); now.remove.push(d); delete live[d]; } }
    if (sum() > PAGE.bytes || Object.keys(live).length > PAGE.files) throw new Error(`no room for ${f}`);
  }
  if (rest.length) { if (!now) open(); now.remove.push(...rest); }
  return calls;
}
const read = dir => Object.fromEntries(readdirSync(dir, { recursive: true, withFileTypes: true }).filter(e => e.isFile()).map(e => { const p = join(e.parentPath, e.name); return [p.slice(resolve(dir).length + 1), { size: statSync(p).size, sha: createHash('sha256').update(readFileSync(p)).digest('hex') }]; }));
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const [from, to, out] = process.argv.slice(2).map(p => resolve(p)); if (!out) throw new Error('give the live build, the next build and a folder');
  const calls = steps(read(from), read(to)); rmSync(out, { recursive: true, force: true });
  const list = calls.map((c, i) => ({ files: c.files.map(f => { const path = join(out, `${i + 1}`, f); mkdirSync(dirname(path), { recursive: true }); copyFileSync(join(to, f), path); return { as: f, path }; }), remove: c.remove }));
  mkdirSync(out, { recursive: true }); writeFileSync(join(out, 'calls.json'), JSON.stringify(list, null, 1));
  calls.forEach((c, i) => console.log(`call ${i + 1}: ${c.files.length} files, ${(c.bytes / 1e6).toFixed(1)} MB, ${c.remove.length} removed`));
}
