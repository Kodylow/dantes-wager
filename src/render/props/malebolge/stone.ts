import { Box3, BufferAttribute, BufferGeometry, Group, LOD, Mesh, Vector3, type Material, type Object3D } from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Solid } from '../../../sim/types.ts';
import type { PropSet, Tick } from '../types.ts';
import { CLIFFS, ENDS, MOVED, PENDENT, PLAIN, RISES, STONES } from '../../../levels/malebolge/dress-stone.ts';
import { DIKE, DITCH, ditch, FILTH_Y, FIRST, lieId, LIES, STOLEN, PITCH_Y } from '../../../levels/malebolge/layout.ts';
import { clamp, hash, noise, smooth, Soup } from './stone-geo.ts';
import { cragMaterial, DANTE, FATE, lieMaterial, SENSE, sinkMaterial, stoneMaterial } from './stone-mat.ts';
import { cliff, crags, face, pendent } from './stone-cliff.ts';
import { CORE, courses } from './stone-climb.ts';
import { bend, vista } from './stone-vista.ts';
import { airAmong, type Air } from './stone-air.ts';

/** Iron, not brown: "wholly of stone and of an iron colour" (18.2). */
const TINT: Record<string, readonly number[]> = { rock: [0.125, 0.128, 0.142], masonry: [0.165, 0.16, 0.158], marble: [0.33, 0.325, 0.315], earth: [0.078, 0.074, 0.072], iron: [0.09, 0.095, 0.105] };
/** Grid lines across a side of half-length h: tight at the edges, coarse between. */
function lines(h: number, cell: number, far = false) {
  if (far) { const n = Math.max(1, Math.round(2 * h / 7)); return Array.from({ length: n + 1 }, (_, i) => -h + 2 * h * i / n); }
  const e = h > 0.8 ? [0, 0.13, 0.42] : [0, Math.min(0.13, h * 0.4)], a = e.map(x => -h + x), b = e.map(x => h - x).reverse(), i = a[a.length - 1], j = b[0], n = Math.max(1, Math.round((j - i) / cell)), m: number[] = [];
  for (let k = 1; k < n; k++) m.push(i + (j - i) * k / n); return [...a, ...m, ...b];
}
const inside = (s: Solid, x: number, y: number, z: number, m = 0) => { if (Math.abs(y - s.c.y) > s.h.y + m) return false; const dx = x - s.c.x, dz = z - s.c.z, c = Math.cos(s.yaw), n = Math.sin(s.yaw); return Math.abs(dx * c - dz * n) <= s.h.x + m && Math.abs(dx * n + dz * c) <= s.h.z + m; };

/** In the last ditch the rule turns over: the fair stone is the solid one. */
const fair = (s: Solid) => s.skin === 'marble' && s.c.z < ditch(10).za;
/** One solid. `far` gives the same rock in a tenth of the triangles, without holds or rubble. */
function carve(o: Soup, fine: Soup, s: Solid, id: number, near: Solid[], far = false) {
  const { x: hx, y: hy, z: hz } = s.h, H = hy * 2, top = s.c.y + hy, bot = s.c.y - hy, cos = Math.cos(s.yaw), sin = Math.sin(s.yaw), small = Math.min(hx, hz);
  const skin = s.skin ?? 'rock', tint = TINT[skin] ?? TINT.rock, climb = s.climb && !far ? 1 : 0, cut = !far && (climb || skin === 'masonry' && H >= 0.6 && small >= 0.55 || skin === 'rock' && H >= 0.5 && H < 4.5 && small >= 0.55), course = skin === 'masonry' || skin === 'marble' ? 1 : 0, rough = small < 1 && H < 4 ? 0.12 : climb ? 0.35 : course ? 0.55 : 1;
  const held = near.some(q => q !== s && Math.abs(q.c.y + q.h.y - bot) < 0.7 && inside(q, s.c.x, q.c.y, s.c.z, 0.3)), keel = !cut && H < 4 && !held && small >= 1 && skin !== 'earth' ? Math.min(3, small * 1.1) : 0;
  const cell = small > 20 ? 4 : small > 6 ? 2.1 : small > 2.2 ? 1.3 : 0.95, dike = H > 20 && small > 5 && !climb && skin === 'rock' && hx > 5, living = skin === 'rock' && !climb && H > 5, gx = lines(hx, dike ? 1.05 : cell, far), gz = dike && !far ? lines(hz, cell).flatMap((v, i, l) => i === 2 ? [v, -hz + 0.9] : i === l.length - 3 ? [hz - 0.9, v] : [v]) : lines(hz, cell, far);
  const gy: number[] = [0]; for (let d = far ? 0.5 : 0.13, st = far ? 3 : 0.24; d < H; d += st, st = Math.min(st * 1.6, far ? 7 : small > 20 ? 4 : small > 6 ? 2.8 : 2.2)) gy.push(d); if (H - gy[gy.length - 1] < 0.1) gy.pop(); gy.push(H);
  // How far a point is pushed in from the box: lips are chipped, beds jut and recede, and old piers are gnawed thin far below.
  const blocked = (x: number, z: number, y: number) => near.some(q => q !== s && inside(q, x, y, z, 0.5));
  const inset = (x: number, d: number, z: number) => {
    const y = top - d, lip = smooth(0.5, 0, d), chip = Math.max(0, noise(x * 1.7, y * 0.8 + 9, z * 1.7) - 0.42) * 0.62, bed = Math.floor((y + noise(x * 0.3, 0, z * 0.3) * 1.1) * 1.6);
    const jut = (hash(bed, H < 6 ? 0 : id, 5) - 0.55) * 0.34 + (noise(x * 0.8, y * 0.7, z * 0.8) - 0.5) * 0.3, big = climb || H < 6 ? 0 : smooth(2.2, 9, d) * Math.pow(noise(x * 0.21, y * 0.09, z * 0.21), 1.5) * Math.min(2.6, small * 0.42);
    return clamp((lip * (0.02 + chip) + (1 - lip) * jut) * rough, -0.2, 0.32) + big + (cut && d > 0.01 ? CORE : 0);
  };
  /** A dike's long edge is no ruled line: bitten in at the lip, and under it shoulders of rock stand out. Living rock has clefts and beds, as the cliffs have. */
  const shape = (u: number, d: number, side: number, out: boolean) => {
    let i = living ? smooth(0.8, 3.4, d) * Math.min(1.1, face(u, top - d, id + side, 0.28) * 0.36) : 0; if (!dike || side > 1 || !out) return i;
    const q = noise(u * 0.23, id, side + 3), k = noise(u * 0.9, id, side); i += smooth(1.5, 0, d) * (smooth(0.42, 0.8, k) * 0.42 + smooth(0.6, 0.8, noise(u * 2.3, side, id)) * 0.12);
    return i - smooth(0.2, 0.55, d) * smooth(4.5, 1.3, d) * smooth(0.45, 0.66, q) * (0.35 + k * 1.1);
  };
  const put = (lx: number, d: number, lz: number, wear: number) => {
    const bx = s.c.x + lx * cos + lz * sin, bz = s.c.z - lx * sin + lz * cos; let y = top - d, k = 1;
    if (d > H) { const t = (d - H) / keel; k = 1 - 0.78 * Math.pow(t, 1.4); y -= t * noise(bx * 0.6, 3, bz * 0.6) * keel * 0.5; }
    const ex = hx - Math.abs(lx) < 1e-4, ez = hz - Math.abs(lz) < 1e-4, i0 = ex || ez ? inset(bx, Math.min(d, H + 1), bz) : 0, py = Math.min(y, top) - 0.5, meet = (ax: number, az: number) => H < 6 && near.some(q => q !== s && inside(q, bx + (ax * cos + az * sin) * 0.12, py, bz + (-ax * sin + az * cos) * 0.12)), i = i0 + (ex !== ez ? shape(ex ? bz : bx, d, ez ? (lz > 0 ? 0 : 1) : lx > 0 ? 2 : 3, ez && !blocked(bx, bz + Math.sign(lz) * 0.9, top - Math.min(d, 2))) : 0);
    // Corners of living rock have fallen away below the lip.
    const bite = (from: number, sx: number, sz: number) => H > 5 && small > 1.2 && !cut && skin === 'rock' ? smooth(1, 3.2, d) * smooth(0.42, 0.75, noise(s.c.x + sx * 7.3, y * 0.24, s.c.z + sz * 5.1)) * smooth(2.4, 0, from) * Math.min(2, small * 0.45) : 0, by = ex || ez ? bite(ex && ez ? 0 : ex ? hz - Math.abs(lz) : hx - Math.abs(lx), Math.sign(lx), Math.sign(lz)) : 0; if (by) { if (ex) lx -= Math.sign(lx) * by; if (ez) lz -= Math.sign(lz) * by; }
    if (ex && !meet(Math.sign(lx), 0)) lx -= Math.sign(lx) * i; if (ez && !meet(0, Math.sign(lz))) lz -= Math.sign(lz) * i;
    if (d === 0) y += ex || ez ? -0.045 * noise(bx * 1.3, 1, bz * 1.3) : (noise(bx * 0.9, 2, bz * 0.9) - 0.55) * 0.075;
    // Pieces of the lip have broken off, a hand deep at the very edge and nothing a stride in from it.
    if (dike && d < 0.5 && !ex) { const from = hz - Math.abs(lz); if (from < 0.95 && !blocked(bx, bz + Math.sign(lz) * 0.9, top - 1)) y -= smooth(1, 0, from) * (smooth(0.46, 0.7, noise(bx * 0.42, id, lz > 0 ? 7 : 8)) * 0.42 + smooth(0.5, 0.8, noise(bx * 1.6, id, lz > 0 ? 4 : 5)) * 0.14); }
    // Deep faces lose their grid, so the facets break like stone and not like tiles.
    if (d > 1 && d < H - 0.5 && !climb && ex !== ez) { const j = (hash(Math.round(bx * 9), Math.round(d * 9), Math.round(bz * 9)) - 0.5) * cell * 0.75; if (ez) lx += j; else lz += j; y += (hash(Math.round(bz * 9), Math.round(d * 9), Math.round(bx * 9)) - 0.5) * Math.min(1.5, d * 0.45); }
    lx *= k; lz *= k; return o.vert(s.c.x + lx * cos + lz * sin, y, s.c.z - lx * sin + lz * cos, tint, wear, climb, course, Math.max(0, d - 1) * (skin === 'earth' ? 0 : 1));
  };
  const free = (x: number, y: number, z: number) => !near.some(q => q !== s && inside(q, x, y, z, -0.02));
  if (!fair(s)) {
  o.grid(gx.length - 1, gz.length - 1, (i, j) => put(gx[i], 0, gz[j], Math.max(smooth(0.6, 0, hx - Math.abs(gx[i])), smooth(0.6, 0, hz - Math.abs(gz[j]))) * 0.8), true);
  const dn = [...gy]; if (keel) for (const t of [0.25, 0.55, 1]) dn.push(H + keel * t); const nv = dn.length - 1, wear = (d: number) => smooth(0.45, 0, d);
  if (skin !== 'earth') {
    for (const sg of [1, -1]) { o.grid(gx.length - 1, nv, (i, j) => put(gx[i], dn[j], sg * hz, wear(dn[j])), sg > 0); o.grid(gz.length - 1, nv, (i, j) => put(sg * hx, dn[j], gz[i], wear(dn[j])), sg < 0); }
    if (H < 12) o.grid(1, 1, (i, j) => put(i ? hx : -hx, dn[nv], j ? hz : -hz, 0));
  }
  }
  if (H > 20 && small > 5 && !climb && skin === 'rock' && hx > 5) crumble(o, fine, s, id, near, far);
  if (far) return;
  if (cut) courses(o, s, id, tint, free, !climb);
  // Rubble. True stone sheds; the lies do not.
  if (small > 0.5 && !fair(s)) { const area = hx * hz * 4, n = Math.min(skin === 'earth' ? 260 : 260, Math.round(area * 0.7)); for (let i = 0; i < n; i++) {
    const a = hash(i, id, 11), b = hash(i, id, 12), e = hash(i, id, 13); let lx = (a * 2 - 1) * (hx - 0.12), lz = (b * 2 - 1) * (hz - 0.12); if (i % 3) { if (hash(i, id, 14) * (hx + hz) < hz) lx = Math.sign(lx) * (hx - 0.12 - e * e * 0.7); else lz = Math.sign(lz) * (hz - 0.12 - e * e * 0.7); }
    const x = s.c.x + lx * cos + lz * sin, z = s.c.z - lx * sin + lz * cos; if (!free(x, top + 0.08, z)) continue;
    const rim = i % 3 && small > 5 ? 0.2 : 0.11, r = 0.04 + e * e * (skin === 'earth' ? 0.3 : rim), h = r * (0.32 + a * 0.45), at = (t: number, q: number, y: number) => [x + Math.cos(t + a * 6) * r * q, top + y, z + Math.sin(t + a * 6) * r * q], tone = tint.map(q => q * (0.9 + b * 0.35));
    // Split stones, each face its own, so that the flat tops take the light.
    const p = [at(0, 1.1, -0.05), at(1.7, 0.9, -0.05), at(3.2, 1.2, -0.05), at(4.8, 0.8, -0.05), at(0.4, 0.8, h), at(2.6, 0.75, h * 0.7), at(4.4, 0.6, h * 0.95)];
    for (const f of [[0, 4, 5, 1], [1, 5, 2], [2, 5, 6, 3], [3, 6, 4, 0], [4, 6, 5]]) { const k = f.map(n => fine.vert(p[n][0], p[n][1], p[n][2], tone, 0.35, 0, 0, 0)); fine.idx.push(k[0], k[1], k[2]); if (k.length > 3) fine.idx.push(k[0], k[2], k[3]); }
  } }
}
/** What has a tick is never cut into lumps. A piece this light is dearer to call for twice than to draw whole. */
const whole: Tick = () => {};
const mesh = (g: BufferGeometry, cast = true, laid = false) => { const m = new Mesh(g, stoneMaterial(false, laid)); if (g.index!.count < 90000) m.userData.tick = whole; m.castShadow = cast; m.receiveShadow = true; return m; };
/** Convex shard from loose points: every face is turned outward from the middle. */
function shard(o: Soup, v: number[][], faces: number[][], wear: number[], deep: number) {
  const m = [0, 1, 2].map(i => v.reduce((a, p) => a + p[i], 0) / v.length), k = v.map((p, i) => o.vert(p[0], p[1], p[2], TINT.rock, wear[i], 0, 0, deep));
  for (const f of faces) for (let i = 1; i + 1 < f.length; i++) { const a = v[f[0]], b = v[f[i]], c = v[f[i + 1]], u = [0, 1, 2].map(j => b[j] - a[j]), w = [0, 1, 2].map(j => c[j] - a[j]); const n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], out = n[0] * (a[0] - m[0]) + n[1] * (a[1] - m[1]) + n[2] * (a[2] - m[2]) > 0; o.idx.push(k[f[0]], out ? k[f[i]] : k[f[i + 1]], out ? k[f[i + 1]] : k[f[i]]); }
}
/** Its flanks stay shallow, or the low sun would pick them out like paper. A blunt pier of the dike's own rock, bulging from its face: beds jut and recede down it, its head slopes too steeply to stand on. */
function buttress(o: Soup, x: number, w: number, z: number, e: number, out: number, top: number, tall: number, id: number, far: boolean) {
  const nu = far ? 3 : Math.max(4, Math.round(w / 0.9)), nv = far ? 4 : 11;
  o.grid(nu, nv, (i, j) => {
    const u = i / nu, v = Math.pow(j / nv, 1.35), ends = i === 0 || i === nu, bed = Math.floor(v * tall / 1.15), y = v * tall + (j && j < nv ? (hash(i, j, id) - 0.5) * 0.45 : hash(i, 3, id) * 0.8);
    const body = smooth(0, 2.6 + hash(i, 5, id), y) * (1 - 0.75 * v * v), side = smooth(0, 0.42, Math.min(u, 1 - u)), jut = ((hash(bed, id, 2) - 0.5) * 0.4 + (hash(i, j, id + 7) - 0.5) * 0.16) * side;
    const go = ends || j === 0 || j === nv ? -0.2 : Math.max(-0.1, Math.min(out, w * 0.2) * body * side + jut);
    return o.vert(x + u * w + (hash(bed, id, i > nu / 2 ? 8 : 9) - 0.5) * 0.6, top - y, z + e * go, TINT.rock, 0, 0, 0, 1 + y);
  }, e > 0);
}
/** A dike's long edges, broken: blunt buttresses under the lip, and stumps of an old kerb along it. Neither changes where a foot can stand. */
function crumble(o: Soup, fine: Soup, s: Solid, id: number, near: Solid[], far: boolean) {
  const top = s.c.y + s.h.y, clear = (x: number, z: number, m: number) => !near.some(q => q !== s && q.c.y + q.h.y > top - 6 && q.c.y - q.h.y < top + 1 && inside(q, x, q.c.y, z, m));
  for (const e of [-1, 1]) for (let x = s.c.x - s.h.x + 1.5, i = 0; x < s.c.x + s.h.x - 3; i++) {
    const a = hash(i, id, 21 + e), b = hash(i, id, 25 + e), c = hash(i, id, 31 + e), w = 3 + a * a * 11, z = s.c.z + e * s.h.z, m = x + w * (0.12 + b * 0.76), out = (0.35 + c * 1.3) * Math.min(1.15, 0.5 + w / 9), d = 0.35 + b * 1.1, foot = 7 + a * 8 + b * 5;
    if (clear(m, z + e * out, 1.3) && c > 0.18) buttress(o, x, w, z, e, out, top - d, foot, hash(i, id, 41 + e) * 900 | 0, far);
    if (!far && a > 0.35) { const l = 0.9 + b * 2.6, h = 0.09 + c * 0.13 + (b > 0.6 ? 0.22 * a : 0), z1 = z - e * (0.1 + c * 0.12), z2 = z - e * (0.6 + a * 0.6), x1 = x + b * 0.8; if (clear(x1 + l / 2, z, 0.8)) shard(fine, [[x1, top - 0.1, z1], [x1 + l, top - 0.1, z1], [x1 + l * 0.94, top - 0.1, z2], [x1 + 0.15, top - 0.1, z2], [x1 + 0.12, top + h, z1 - e * 0.05], [x1 + l * 0.9, top + h * 0.75, z1 - e * 0.05], [x1 + l * 0.86, top + h * 0.8, z2 + e * 0.07], [x1 + 0.25, top + h * 0.9, z2 + e * 0.07]], [[4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]], [0, 0, 0, 0, 0.9, 0.9, 0.6, 0.6], 0); }
    x += w * (0.45 + c * 1.3);
  }
}
/** Near: everything. Far: the coarse cut, which throws the shadow of a middle distance. Beyond the fog: nothing. */
function chunk(near: Cut, far: Cut, air: Air) {
  const g = near.map(q => q.build(air)), l = new LOD(), box = new Box3(); for (const q of g) if (q.index!.count) { q.computeBoundingBox(); box.union(q.boundingBox!); }
  const c = box.getCenter(new Vector3()), r = box.getSize(new Vector3()).length() / 2; l.position.copy(c);
  const set = (gs: BufferGeometry[], cast: boolean) => { const all = new Group(); gs.forEach((q, i) => { if (q.index!.count) all.add(mesh(q, cast, i === 1)); }); return all; };
  const all = set(g, true), f = far.map(q => q.build(air));
  for (const [m, d] of [[all, 0], [set(f, true), r + 4], [mesh(f.length > 1 && f.every(q => q.index!.count) ? mergeGeometries(f)! : f.find(q => q.index!.count) ?? f[0], false), r + 34]] as const) { m.position.copy(c).negate(); l.addLevel(m, d); } l.addLevel(new Group(), r + 330); return l;
}
/** Living rock, and laid blocks. */
type Cut = [Soup, Soup]; const cut = (): Cut => [new Soup(), new Soup()];
export const stone: PropSet = {
  'malebolge:stone': () => {
    const g = new Group(), chunks = new Map<string, [Solid, number][]>(), air = airAmong([...STONES, ...ENDS]), open = airAmong(STONES);                 // the cliffs lean back into the boxes that stand for them
    STONES.forEach((s, i) => { const key = `${Math.floor((s.c.x + 24) / 48)}:${Math.floor((s.c.z - FIRST + DITCH + DIKE) / (DITCH + DIKE))}`, l = chunks.get(key) ?? []; l.push([s, i]); chunks.set(key, l); });
    for (const l of chunks.values()) { const o = cut(), f = cut(); for (const [s, i] of l) { const r = Math.hypot(s.h.x, s.h.z) + 2, by = STONES.filter(q => Math.hypot(q.c.x - s.c.x, q.c.z - s.c.z) < r + Math.hypot(q.h.x, q.h.z)); const k = s.skin === 'masonry' || s.skin === 'marble' ? 1 : 0; carve(o[k], o[k], s, i, by); carve(f[k], f[k], s, i, by, true); if (s.c.z > PENDENT.z - 3 && s.c.z < PENDENT.z && Math.abs(s.c.x - PENDENT.x) < 0.1 && s.h.x === 3) { pendent(o[0]); pendent(f[0], true); } } g.add(chunk(o, f, air)); }
    for (const west of [false, true]) { const o = new Soup(); for (const c of CLIFFS) if (c.x < -200 === west) cliff(o, c); if (o.n) g.add(mesh(o.build(open))); }
    const lies = LIES.filter(l => !PLAIN.has(`${l[0]},${l[2]}`)), dull = LIES.filter(l => PLAIN.has(`${l[0]},${l[2]}`)), sure = STONES.filter(fair);
    if (lies.length) { const m = new Mesh(even(lies.map(l => [...l, 2.3]), true), lieMaterial()); m.userData.tick = watch; g.add(m); }           // it casts no shadow, which is the other tell
    if (dull.length) g.add(plain(dull));
    // Stones the thieves move: cut like the lie that shares their place, so that nothing changes to the eye.
    for (const [id, x, top, z, w, d] of STOLEN) { const m = plain([[x, top, z, w, d]], false); m.userData.tick = (_t: number, _dt: number, sim: Parameters<Tick>[2]) => { m.visible = !sim.hidden.has(id); }; g.add(m); }
    g.add(moved());
    if (sure.length) { const m = new Mesh(even(sure.map(s => [s.c.x, s.c.y + s.h.y, s.c.z, s.h.x * 2, s.h.z * 2, s.h.y * 2])), lieMaterial(true)); m.castShadow = m.receiveShadow = true; g.add(m); }
        return g;
  },
  // The stone prop draws every lie from the shared list; the marker itself has no shape.
  'malebolge:lie': () => new Group(), 'malebolge:lie-plain': () => new Group(),
  'malebolge:vista': () => { const g = new Group(); for (const o of vista([...STONES, ...ENDS])) if (o.n) g.add(mesh(o.build(), false));
    const far = new Mesh(crags().build(), cragMaterial()); far.name = 'malebolge:crags'; g.add(far);
    return g; },
  'malebolge:sinks': () => {
    const g = new Group();
    for (const [n, y, m] of [[5, PITCH_Y, sinkMaterial({ base: 0x060505, hi: 0x3a3430, glow: 0x401406, size: 2.1, rate: 0.35 })], [2, FILTH_Y, sinkMaterial({ base: 0x1d1b0c, hi: 0x5a5430, glow: 0x3c3a0a, size: 1.3, rate: 0.16 })]] as [number, number, Material][]) {
      const a = strip(n, y); const q = new Mesh(a, m); q.receiveShadow = true; g.add(q);
    } return g;
  },
};
function strip(n: number, y: number) {
  const z = FIRST - (n - 1) * (DITCH + DIKE), o: number[] = [], ix: number[] = []; let i = 0;
  for (let x = -700; x <= 400; x += 20, i++) { const b = bend(x); o.push(x, y, z + 1 - b, x, y, z - DITCH - 1 - b); if (i) { const k = i * 2; ix.push(k - 2, k, k + 1, k - 2, k + 1, k - 1); } }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(o), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(o.map((_, k) => k % 3 === 1 ? 1 : 0)), 3)); g.setIndex(ix); return g;
}
const watch: Tick = (_t, dt, sim) => {
  DANTE.value.set(sim.player.p.x, sim.player.p.y, sim.player.p.z); SENSE.value += ((sim.sensing ? 1 : 0) - SENSE.value) * Math.min(1, dt * 6);
  LIES.forEach(([x, , z], i) => { const id = lieId(x, z), f = FATE[i]; if (!sim.isOn(id)) { f.set(0, 0, 0, 0); return; } f.x = sim.crumbling.get(id) ?? (sim.hidden.has(id) ? 1 : 0); if (sim.hidden.has(id)) { f.y += dt / 0.9; f.z = Math.max(0, 1 - Math.max(0, f.y - 0.45) / 0.55); } else { f.y = 0; f.z = Math.min(1, f.z + dt * 2.5); } });
};
/** Slabs that move are carried by the game, which cuts them plainly. They are given the same broken stone as all the rest, once, as the level is first drawn. */
function moved() {
  const cuts = MOVED.map((s, i) => { const o = new Soup(); carve(o, o, s, 500 + i, []); return { id: s.id, c: s.c, top: s.c.y + s.h.y, g: o.build() }; }), m = new Group(); let done = false;
  const kept: { k: Mesh; id: string; c: { x: number; y: number; z: number } }[] = [];
  m.userData.tick = (_t: number, _dt: number, sim: Parameters<Tick>[2]) => {
    // Those of the ditches behind and ahead are out of sight, and so are the stones that have not come up out of the mist yet.
    const p = sim.player.p; for (const { k, id, c } of kept) { const m = sim.movers.find(q => q.solid === id), y = m?.c.y ?? c.y; k.visible = Math.hypot(c.x - p.x, c.z - p.z) < 105 && !(m && !m.on && y <= c.y + 0.1 && RISES.has(id) && p.y > y + 12); }
    if (done) return; done = true; let top: Object3D = m; while (top.parent) top = top.parent;
    top.traverse(q => { const k = q as Mesh; if (!k.isMesh || !k.name.startsWith('solids:')) return; k.geometry.computeBoundingBox(); const b = k.geometry.boundingBox!, at = b.getCenter(new Vector3()), c = cuts.find(e => Math.hypot(e.c.x - at.x, e.c.z - at.z) < 0.5 && Math.abs(e.top - b.max.y) < 0.5); if (c) { k.geometry = c.g; k.material = stoneMaterial(false, true); kept.push({ k, id: c.id, c: c.c }); } });
  }; return m;
}
/** Tags every vertex with its lie: where it stands, and which it is. */
function tag(g: BufferGeometry, at: number[][]) {
  g.setAttribute('mid', new BufferAttribute(new Float32Array(at.flatMap(l => [l[0], l[1], l[2]])), 3)); g.setAttribute('lie', new BufferAttribute(new Float32Array(at.map(l => LIES.findIndex(q => q[0] === l[0] && q[2] === l[2]))), 1)); g.computeBoundingSphere(); g.boundingSphere!.radius += 14; return g;
}
/** False stone cut exactly like the true, chips and rubble and all. */
function plain(list: number[][], lie = true) {
  const o = new Soup(), at: number[][] = [];
  list.forEach(([x, top, z, w, d], i) => { carve(o, o, { id: 'lie', c: { x, y: top - 7, z }, h: { x: w / 2, y: 7, z: d / 2 }, yaw: 0, skin: 'rock' }, 700 + Math.round(Math.abs(x * 7 + z)), []); while (at.length < o.n) at.push([x, top, z]); });
  const g = lie ? tag(o.build(), at) : o.build(), m = new Mesh(g, stoneMaterial(lie)); m.receiveShadow = true; if (lie) m.userData.tick = watch; return m;
}
/** Chamfered, seamless, symmetrical blocks: [x, top, z, width, depth, height]. */
function even(list: number[][], lie = false) {
  const pos: number[] = [], at: number[][] = [], nor: number[] = [], ix: number[] = [];
  for (const [x, top, z, w, d, h0] of list) {
    const a = w / 2, b = d / 2, c = 0.12, ring = [[a - c, 0, b - c], [a, c, b], [a, h0 * 0.65, b], h0 < 4 ? [a * 0.72, h0, b * 0.72] : [a, h0, b]] as const;
    const face = (v: number[][], n: number[]) => { const k = pos.length / 3; for (const q of v) { pos.push(x + q[0], top - q[1], z + q[2]); at.push([x, top, z]); nor.push(...n); } ix.push(k, k + 1, k + 2, k, k + 2, k + 3); };
    const [t, , , u] = ring; face([[-t[0], 0, t[2]], [t[0], 0, t[2]], [t[0], 0, -t[2]], [-t[0], 0, -t[2]]], [0, 1, 0]); face([[-u[0], u[1], -u[2]], [u[0], u[1], -u[2]], [u[0], u[1], u[2]], [-u[0], u[1], u[2]]], [0, -1, 0]);
    for (let r = 0; r < 3; r++) { const p = ring[r], q = ring[r + 1], ny = r === 0 ? 0.7 : r === 1 ? 0 : -0.5, h = r === 1 ? 1 : 0.75;
      face([[-q[0], q[1], q[2]], [q[0], q[1], q[2]], [p[0], p[1], p[2]], [-p[0], p[1], p[2]]], [0, ny, h]); face([[q[0], q[1], -q[2]], [-q[0], q[1], -q[2]], [-p[0], p[1], -p[2]], [p[0], p[1], -p[2]]], [0, ny, -h]);
      face([[q[0], q[1], q[2]], [q[0], q[1], -q[2]], [p[0], p[1], -p[2]], [p[0], p[1], p[2]]], [h, ny, 0]); face([[-q[0], q[1], -q[2]], [-q[0], q[1], q[2]], [-p[0], p[1], p[2]], [-p[0], p[1], -p[2]]], [-h, ny, 0]); }
  }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3)); g.setIndex(ix);
  return lie ? tag(g, at) : g;
}
