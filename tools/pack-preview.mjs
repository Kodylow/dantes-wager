/** node tools/pack-preview.mjs <built folder> [--store <list>] [--largest]: makes a preview fit into 512 files and 256 MiB. What shrinks by a twentieth or more when zipped is zipped, and unzipped in the browser. The lines of each canto become one file (read by src/audio/sfx/speech.ts), the tables of clips one and the lips one, and the credits beside the assets go, because the page already holds them all. With `--store` the pictures and films come from the page's own store, which is counted apart: see tools/store.mjs. */
import { existsSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'; import { join } from 'node:path'; import { gzipSync } from 'node:zlib'; import { inPage, store } from './store.mjs';
const out = process.argv[2], dir = join(out, 'assets/sound/voices'), cantos = {};
for (const f of readdirSync(join(out, 'assets'), { recursive: true })) if (/credit\.json$/.test(f)) rmSync(join(out, 'assets', f));
for (const f of readdirSync(dir).filter(f => f.endsWith('.mp3')).sort()) (cantos[f.split('.')[0]] ??= []).push(f);
for (const [canto, files] of Object.entries(cantos)) {
  const at = {}, parts = []; let n = 0; for (const f of files) { const b = readFileSync(join(dir, f)); at[f.slice(0, -4)] = [n, b.length]; n += b.length; parts.push(b); rmSync(join(dir, f)); }
  const head = Buffer.from(JSON.stringify(at)), size = Buffer.alloc(4); size.writeUInt32LE(head.length); writeFileSync(join(dir, `${canto}.bin`), Buffer.concat([size, head, ...parts]));
}
/** Only an address we type (`?without=cloth`) asks for this: he wears cloth over hawk-bare2. */
for (const f of ['assets/body/hawk.glb']) rmSync(join(out, f), { force: true });
const files = () => readdirSync(out, { recursive: true, withFileTypes: true }).filter(e => e.isFile()).map(e => join(e.parentPath, e.name).slice(join(out).replace(/\/$/, '').length + 1));
const list = process.argv.indexOf('--store'), made = list > 0 ? store(out, readFileSync(process.argv[list + 1], 'utf8'), files) : {};
/** Small files that the game asks for one by one with `fetch`, kept in one: a script before the game's own answers for them out of it. */
const PACKS = [['assets/spare', /./, 'spare.pack'], ['assets/anim', /\.json$/, 'clips.pack'], ['assets/face/lips', /\.bin$/, 'lips.pack']];
const join1 = (dir, files) => { const at = {}, parts = []; let n = 0; for (const f of files) { const b = readFileSync(join(out, dir, f)); at[f] = [n, b.length]; n += b.length; parts.push(b); rmSync(join(out, dir, f)); } const head = Buffer.from(JSON.stringify(at)), size = Buffer.alloc(4); size.writeUInt32LE(head.length); return Buffer.concat([size, head, ...parts]); };
const names = {}; for (const [dir, which, pack] of PACKS) { const files = existsSync(join(out, dir)) ? readdirSync(join(out, dir)).filter(f => which.test(f)).sort() : []; if (!files.length) continue; const b = join1(dir, files); writeFileSync(join(out, dir, pack), b); for (const f of files) names[`${dir}/${f}`] = `${dir}/${pack}`; }
const zipped = [];
for (const f of files()) if (/\.(glb|bin|pack|json|wasm)$/.test(f) && !f.endsWith('CREDITS.json')) { const raw = readFileSync(join(out, f)); if (raw.length < 8192) continue; const z = gzipSync(raw, { level: 9 }); if (z.length < raw.length * 0.95) { writeFileSync(join(out, f), z); zipped.push(f); } }
writeFileSync(join(out, 'assets/packs.js'), `(() => { const zipped = new Set(${JSON.stringify(zipped)}), plain = async r => { const b = await r.arrayBuffer(), m = new Uint8Array(b, 0, 2), headers = { 'content-type': r.headers.get('content-type') ?? 'application/octet-stream' }; /* a server may have unzipped it on the way */ return new Response(m[0] === 31 && m[1] === 139 ? new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip')) : b, { headers }); };
 const of = ${JSON.stringify(names)}, base = new URL('.', document.baseURI).href, raw = window.fetch.bind(window), got = {}, nameOf = q => { const url = new URL(typeof q === 'string' ? q : q.url ?? q.href ?? String(q), document.baseURI).href; return url.startsWith(base) ? url.slice(base.length).split(/[?#]/)[0] : ''; };
const made = ${JSON.stringify(made)};
const ask = async (q, o) => { const kept = await stored(nameOf(q)); if (kept) return kept; const r = await raw(q, o); return r.ok && zipped.has(nameOf(q)) ? plain(r) : r; };
const open = p => got[p] ??= ask(base + p).then(r => { if (!r.ok) throw new Error(r.status + ' ' + p); return r.arrayBuffer(); }).then(b => { const n = new DataView(b).getUint32(0, true); return { b, at: JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))), from: 4 + n }; }).catch(e => { delete got[p]; throw e; });
const spare = async n => { const { b, at, from } = await open('assets/spare/spare.pack'), [s, k] = at[n.slice(7).replaceAll('/', '_')]; return new Blob([b.slice(from + s, from + s + k)], { type: 'image/webp' }); };
const stored = Object.keys(made).length ? (${inPage})(made, nameOf, raw, spare) : async () => null;
window.fetch = async (q, o) => { const name = nameOf(q), p = of[name]; if (!p) return ask(q, o); const { b, at, from } = await open(p), [s, n] = at[name.slice(name.lastIndexOf('/') + 1)]; return new Response(b.slice(from + s, from + s + n), { headers: { 'content-type': /json$/.test(name) ? 'application/json' : 'application/octet-stream' } }); }; })();`);
const page = join(out, 'index.html'), html = readFileSync(page, 'utf8'); if (!html.includes('assets/packs.js')) writeFileSync(page, html.replace('<script type="module"', '<script src="./assets/packs.js"></script><script type="module"'));
/** What each part may weigh, in MB, so that the whole stays under 256 MiB (268 MB) with room for the next build. Over its share: said here, not refused. */
const SHARE = { 'assets/body': 72, 'assets/sound': 46, 'assets/places': 98, 'assets/anim': 10, 'assets/skins': 10, 'assets/face': 8, 'assets/solved': 8, 'assets/spare': 8, code: 16 }, weigh = {}, all = files().map(f => [f, statSync(join(out, f)).size]);
for (const [f, n] of all) { const part = Object.keys(SHARE).find(p => f.startsWith(p + '/')) ?? (/\.(js|css|html|wasm)$/.test(f) ? 'code' : 'the rest'); weigh[part] = (weigh[part] ?? 0) + n / 1e6; }
const total = all.reduce((a, [, n]) => a + n, 0), MOST = 256 * 1024 * 1024; for (const [p, n] of Object.entries(weigh)) console.log(`${n.toFixed(1).padStart(6)} MB ${p}${SHARE[p] ? ` of ${SHARE[p]}${n > SHARE[p] ? ', OVER ITS SHARE' : ''}` : ''}`);
if (process.argv.includes('--largest') || total > MOST) console.log(all.sort((a, b) => b[1] - a[1]).slice(0, 25).map(([f, n]) => `${(n / 1e6).toFixed(1).padStart(6)} MB ${f}`).join('\n'));
console.log(`${(total / 1e6).toFixed(1)} MB, of ${(MOST / 1e6).toFixed(1)} allowed`); console.log(`${all.length} files, of 512 allowed`); if (all.length > 512 || total > MOST) process.exit(1);
