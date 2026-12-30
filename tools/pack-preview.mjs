/** node tools/pack-preview.mjs <built folder>: makes a preview fit into 512 files. The lines of each canto become one file (read by src/audio/sfx/speech.ts), the tables of clips one and the lips one, and the credits beside the assets go, because the page already holds them all. */
import { existsSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'; import { join } from 'node:path';
const out = process.argv[2], dir = join(out, 'assets/sound/voices'), cantos = {};
for (const f of readdirSync(join(out, 'assets'), { recursive: true })) if (/credit\.json$/.test(f)) rmSync(join(out, 'assets', f));
for (const f of readdirSync(dir).filter(f => f.endsWith('.mp3')).sort()) (cantos[f.split('.')[0]] ??= []).push(f);
for (const [canto, files] of Object.entries(cantos)) {
  const at = {}, parts = []; let n = 0; for (const f of files) { const b = readFileSync(join(dir, f)); at[f.slice(0, -4)] = [n, b.length]; n += b.length; parts.push(b); rmSync(join(dir, f)); }
  const head = Buffer.from(JSON.stringify(at)), size = Buffer.alloc(4); size.writeUInt32LE(head.length); writeFileSync(join(dir, `${canto}.bin`), Buffer.concat([size, head, ...parts]));
}
/** Small files that the game asks for one by one with `fetch`, kept in one: a script before the game's own answers for them out of it. */
const PACKS = [['assets/anim', /\.json$/, 'clips.pack'], ['assets/face/lips', /\.bin$/, 'lips.pack']];
const join1 = (dir, files) => { const at = {}, parts = []; let n = 0; for (const f of files) { const b = readFileSync(join(out, dir, f)); at[f] = [n, b.length]; n += b.length; parts.push(b); rmSync(join(out, dir, f)); } const head = Buffer.from(JSON.stringify(at)), size = Buffer.alloc(4); size.writeUInt32LE(head.length); return Buffer.concat([size, head, ...parts]); };
const names = {}; for (const [dir, which, pack] of PACKS) { const files = existsSync(join(out, dir)) ? readdirSync(join(out, dir)).filter(f => which.test(f)).sort() : []; if (!files.length) continue; const b = join1(dir, files); writeFileSync(join(out, dir, pack), b); for (const f of files) names[`${dir}/${f}`] = `${dir}/${pack}`; }
writeFileSync(join(out, 'assets/packs.js'), `(() => { const of = ${JSON.stringify(names)}, base = new URL('.', document.baseURI).href, ask = window.fetch.bind(window), got = {};
const open = p => got[p] ??= ask(base + p).then(r => { if (!r.ok) throw new Error(r.status + ' ' + p); return r.arrayBuffer(); }).then(b => { const n = new DataView(b).getUint32(0, true); return { b, at: JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))), from: 4 + n }; }).catch(e => { delete got[p]; throw e; });
window.fetch = async (q, o) => { const url = new URL(typeof q === 'string' ? q : q.url ?? q.href ?? String(q), document.baseURI).href, name = url.startsWith(base) ? url.slice(base.length).split(/[?#]/)[0] : '', p = of[name]; if (!p) return ask(q, o); const { b, at, from } = await open(p), [s, n] = at[name.slice(name.lastIndexOf('/') + 1)]; return new Response(b.slice(from + s, from + s + n), { headers: { 'content-type': /json$/.test(name) ? 'application/json' : 'application/octet-stream' } }); }; })();`);
const page = join(out, 'index.html'), html = readFileSync(page, 'utf8'); if (!html.includes('assets/packs.js')) writeFileSync(page, html.replace('<script type="module"', '<script src="./assets/packs.js"></script><script type="module"'));
const count = readdirSync(out, { recursive: true, withFileTypes: true }).filter(e => e.isFile()).length; console.log(`${count} files, of 512 allowed`); if (count > 512) process.exit(1);
