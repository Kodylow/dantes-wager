/** The preview's second place. A page of the preview may hold 256 MiB, but beside it stands a store for its uploaded pictures and films: 1 GiB, 5,000 files, 32 MiB a file, served at `/_blob/<id>`. Pictures go there as they are, every byte, so nothing has to be shrunk to make room.
 *  Used by tools/pack-preview.mjs when it is given `--store <list>`: any text that holds what the store answered (each file's `opaque_id` and `sha256`), such as the saved answer of list_assets. What is in the store leaves the page; what is not yet is copied to <built folder>-to-store/ for uploading, and the pack is run again. Without `--store` nothing of this happens: `npm run play` (Replit) and development keep their own files.
 *  RULE: never delete a file from the store. An older page that somebody still has open asks for it. */
import { createHash } from 'node:crypto'; import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'; import { dirname, join, relative } from 'node:path'; import { spawnSync } from 'node:child_process';
export const hash = b => createHash('sha256').update(b).digest('hex');
/** sha256 to id, out of any text that names both. */
export const listed = text => { const m = {}; for (const part of text.replace(/\\+"/g, '"').split('"opaque_id"').slice(1)) { const id = /^\s*:\s*"([0-9a-f]{32})"/.exec(part)?.[1], sha = /"sha256"\s*:\s*"([0-9a-f]{64})"/.exec(part)?.[1]; if (id && sha) m[sha] = id; } return m; };
/** Takes the pictures out of a .glb: gives the .glb that points to them by `name(bytes, type)`, or null if it holds none worth it. */
export function unpicture(glb, name, least = LEAST) {
  if (glb.readUInt32LE(0) !== 0x46546c67) return null; const n = glb.readUInt32LE(12), g = JSON.parse(glb.subarray(20, 20 + n)), at = 20 + n, bin = at < glb.length ? glb.subarray(at + 8, at + 8 + glb.readUInt32LE(at)) : Buffer.alloc(0), views = g.bufferViews ?? [], gone = new Set();
  for (const im of g.images ?? []) { const v = views[im.bufferView]; if (!v || v.byteLength < least) continue; const b = bin.subarray(v.byteOffset ?? 0, (v.byteOffset ?? 0) + v.byteLength); gone.add(im.bufferView); im.uri = name(b, im.mimeType); delete im.bufferView; }
  if (!gone.size) return null;
  // What is left moves together. A packed view lies in the file where its extension says; its own place is only a promise of size.
  const parts = []; let end = 0; const put = q => { const b = bin.subarray(q.byteOffset ?? 0, (q.byteOffset ?? 0) + q.byteLength), pad = -end & 15; parts.push(Buffer.alloc(pad), b); end += pad; q.byteOffset = end; end += b.length; }, inFile = q => !g.buffers[q.buffer].uri && !g.buffers[q.buffer].extensions?.EXT_meshopt_compression?.fallback;
  const to = views.map((v, i) => { if (gone.has(i)) return -1; const m = v.extensions?.EXT_meshopt_compression; if (m) put(m); if (inFile(v)) put(v); return i; }); let k = 0; const now = to.map(i => i < 0 ? -1 : k++);
  g.bufferViews = views.filter((_, i) => !gone.has(i)); if (!g.bufferViews.length) delete g.bufferViews; g.buffers.find(b => !b.uri && !b.extensions?.EXT_meshopt_compression?.fallback).byteLength = end;
  const move = o => { if (o && typeof o === 'object') for (const [key, v] of Object.entries(o)) { if (key === 'bufferView' && typeof v === 'number') o[key] = now[v]; else move(v); } }; for (const key of ['accessors', 'images', 'extensions', 'meshes']) move(g[key]);
  let head = Buffer.from(JSON.stringify(g)); head = Buffer.concat([head, Buffer.alloc(-head.length & 3, 32)]); const body = Buffer.concat([...parts, Buffer.alloc(-end & 3)]), u = (...x) => { const b = Buffer.alloc(4 * x.length); x.forEach((v, i) => b.writeUInt32LE(v, 4 * i)); return b; };
  return Buffer.concat([u(0x46546c67, 2, 28 + head.length + body.length, head.length, 0x4e4f534a), head, u(body.length, 0x004e4942), body]);
}
/** What may move: pictures that three.js loads, and films. What the game reads as a table of numbers, by its size, stays. */
/* Below LEAST a picture stays: nine tenths of the weight is in the large ones, and each file moved is one more to upload and to ask for. Lower it if the page runs out of its 512 files. */
/* the close-up scan and the ash are read off a canvas at their own size; the first picture of a film is named by `poster`, which nothing here watches */
const MOVES = /^assets\/(places|skins|body|weapon|horde|face|sets|home|in)\/.*\.(webp|jpe?g|png|mp4|webm)$/, STAYS = /(skins\/close|heresy\/tombs-ash)\.webp$|^assets\/home\/.*\.(webp|jpe?g|png)$/, LEAST = 128 * 1024, MOST = 32 * 2 ** 20;
/** Does it to a built folder. Gives name to [id, type]. */
export function store(out, list, files) {
  const ids = listed(list), made = {}, wait = `${out.replace(/\/$/, '')}-to-store`; rmSync(wait, { recursive: true, force: true });
  for (const f of files().filter(f => f.endsWith('.glb'))) { const glb = unpicture(readFileSync(join(out, f)), (b, type) => { const p = `assets/in/${hash(b).slice(0, 16)}.${(type ?? 'image/webp').split('/')[1]}`; mkdirSync(join(out, 'assets/in'), { recursive: true }); if (!existsSync(join(out, p))) writeFileSync(join(out, p), b); return relative(dirname(f), p); }); if (glb) writeFileSync(join(out, f), glb); }
  const spare = join(out, 'assets/spare'); mkdirSync(spare, { recursive: true }); let n = 0, bytes = 0, k = 0, load = 0, box = 0;
  for (const f of files().filter(f => MOVES.test(f) && !STAYS.test(f))) { const b = readFileSync(join(out, f)); if (b.length < LEAST || b.length > MOST) continue; const id = ids[hash(b)], film = /mp4|webm$/.test(f);
    if (!id) { if (++k > 25 || load + b.length > 60e6) { box++; k = 1; load = 0; } load += b.length; const to = join(wait, `${box}`); mkdirSync(to, { recursive: true }); copyFileSync(join(out, f), join(to, f.replaceAll('/', '_'))); continue; }
    if (!film) { const small = join(spare, `${f.slice(7).replaceAll('/', '_')}`), r = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', join(out, f), '-vf', "scale='min(256,iw)':-1", '-c:v', 'libwebp', '-quality', '70', '-f', 'webp', small]); if (r.status) throw new Error(`no spare of ${f}: ${r.stderr}`); }
    made[f] = id; n++; bytes += b.length; rmSync(join(out, f)); }
  console.log(`${(bytes / 1e6).toFixed(1).padStart(6)} MB in ${n} files taken from the page's store`); if (existsSync(wait)) { const left = readdirSync(wait, { recursive: true, withFileTypes: true }).filter(e => e.isFile()); console.log(`${left.length} files are not in the store yet: upload ${wait}/* (one call a folder), then pack a fresh build with the new list`); }
  return made;
}
/** Runs in the page before the game, as part of assets/packs.js (so it may use nothing from here). `made`: name to id. `spare(name)`: a small picture kept in the page itself.
 *  Whatever asks for a picture gets it from the store. One that fails is asked for again three times; then the small one stands in, so that nothing is ever black for want of a file. */
export function inPage(made, nameOf, raw, spare) {
  const wait = ms => new Promise(ok => setTimeout(ok, ms)), under = {}, lost = window.__lost = [];
  const once = async id => { const r = await raw('/_blob/' + id, { signal: AbortSignal.timeout(60000) }); if (!r.ok) throw new Error(String(r.status)); const b = await r.blob(); if (!b.size) throw new Error('empty'); return b; };
  const get = name => under[name] ??= (async () => { for (const ms of [0, 400, 1500, 4000]) { if (ms) await wait(ms); try { return await once(made[name]); } catch (e) { console.warn('the store did not give', name, String(e)); } } lost.push(name); return spare(name); })().finally(() => { delete under[name]; });
  // A picture asked for by an element: `src` is all that three.js and the pages of the game set. A film streams from its place.
  const film = n => /\.(mp4|webm)$/.test(n);
  const wrap = (proto, give) => { const d = Object.getOwnPropertyDescriptor(proto, 'src'), attr = proto.setAttribute; const set = (el, v) => { const n = v && nameOf(v); el.__want = n; if (n && made[n]) give(el, n, x => { if (el.__want === n) d.set.call(el, x); }); else d.set.call(el, v); };
    Object.defineProperty(proto, 'src', { ...d, set(v) { set(this, v); } }); proto.setAttribute = function (k, v) { if (k === 'src') set(this, v); else attr.call(this, k, v); }; };
  wrap(HTMLImageElement.prototype, (el, n, put) => { get(n).then(b => { const u = URL.createObjectURL(b), done = () => URL.revokeObjectURL(u); el.addEventListener('load', done, { once: true }); el.addEventListener('error', done, { once: true }); put(u); }, () => put('data:,')); });
  wrap(HTMLMediaElement.prototype, (el, n, put) => put('/_blob/' + made[n]));
  return async name => { if (!made[name]) return null; if (film(name)) return raw('/_blob/' + made[name]); return new Response(await get(name)); };
}
