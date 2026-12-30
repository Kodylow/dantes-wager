import { Group, Matrix4, Mesh, type Material } from 'three/webgpu';
import level from '../../../levels/styx.ts';
import type { Solid } from '../../../sim/types.ts';
import { fbm, ID, noise, Soup, V } from './build.ts';
import { flank, mast } from './hulls.ts';
import { clad, plated, rocky } from './sculpt.ts';
import { hotMat, ironMat, stoneMat, woodMat } from './mats.ts';

/** Draws every solid of the level from the kind in its id, merged by material and by stretch of road. */
type Bank = { stone: Soup; wood: Soup; iron: Soup; hot: Soup };
const bank = (): Bank => ({ stone: new Soup(), wood: new Soup(), iron: new Soup(), hot: new Soup() });
const pale = 0xd8c39c, FLOOR = -1.4;

export function rock(b: Soup, lo: [number, number, number], hi: [number, number, number], cell: number, bulge: number, col = 0x8b838c, climb = false) {
  b.lump(V(...lo), V(...hi), cell, (p, out) => {
    const deep = hi[1] - p.y, rib = Math.pow(Math.abs(noise(p.x * 0.32, p.y * 0.05, p.z * 0.32) * 2 - 1), 0.7), n = fbm(p.x * 0.5, p.y * 0.3, p.z * 0.5);
    const a = Math.min(climb ? 0.26 : bulge, 0.04 + deep * 0.22) * (rib * 0.75 + n * 0.6);
    p.x += out.x * a; p.z += out.z * a; if (deep < 0.01) p.y += (n - 0.62) * 0.09;
  }, p => { const n = fbm(p.x * 0.7 + 9, p.y * 0.4, p.z * 0.7); return [col, 0.55 + n * 0.8]; });
  // Pale broken ledges mark a rock that can be climbed.
  if (climb) for (const [ax, az] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) { const w = (ax ? hi[2] - lo[2] : hi[0] - lo[0]) / 2, cx = (lo[0] + hi[0]) / 2, cz = (lo[2] + hi[2]) / 2, d = (ax ? hi[0] - lo[0] : hi[2] - lo[2]) / 2; for (let y = Math.max(0.6, lo[1]); y < hi[1] - 0.3; y += 0.62) for (let u = -w + 0.5; u < w - 0.4; u += 1.25) { const q = noise(u * 3 + ax * 9, y * 2, az * 7 + 1), m = noise(u * 5, y * 3.3, ax * 5 + 2); if (q < 0.42) continue; const t = u + (m - 0.5) * 0.9, l = 0.2 + q * 0.34, x = cx + ax * (d + 0.12) + (ax ? 0 : t), z = cz + az * (d + 0.12) + (ax ? t : 0); b.box(ID, x, y + m * 0.4, z, ax ? 0.17 : l, 0.045 + m * 0.05, ax ? l : 0.17, pale, 0.7 + m * 0.35, ax ? 0 : (q - 0.65) * 0.3); } }
}
function mud(b: Soup, s: Solid) {
  const top = s.c.y + s.h.y, w = 2.4;
  b.lump(V(s.c.x - s.h.x, -1.6, s.c.z - s.h.z), V(s.c.x + s.h.x, top, s.c.z + s.h.z), 0.8, (p, out) => {
    const deep = top - p.y, n = fbm(p.x * 0.45, 3, p.z * 0.45), a = Math.min(1, deep / 1.5) * w * (0.45 + n);
    p.x += out.x * a; p.z += out.z * a; if (deep < 0.01) p.y += (n - 0.55) * 0.14 + (noise(p.x * 2, 1, p.z * 2) - 0.6) * 0.07;
  }, p => [0x74655a, 0.55 + fbm(p.x, 5, p.z) * 0.75]);
}
/** Frames for the four sides of a solid: x along the face, y up, z out. */
function sides(s: Solid): { m: Matrix4; w: number }[] {
  const base = new Matrix4().makeRotationY(s.yaw).setPosition(s.c.x, 0, s.c.z);
  return [[0, s.h.z, s.h.x], [Math.PI, s.h.z, s.h.x], [Math.PI / 2, s.h.x, s.h.z], [-Math.PI / 2, s.h.x, s.h.z]].map(([a, d, w]) => ({ m: base.clone().multiply(new Matrix4().makeRotationY(a)).multiply(new Matrix4().makeTranslation(0, 0, d)), w }));
}
const frame = (s: Solid) => new Matrix4().makeRotationY(s.yaw).setPosition(s.c.x, s.c.y, s.c.z);

export function stone(b: Bank, s: Solid, r: () => number) {
  const top = s.c.y + s.h.y, bot = Math.max(FLOOR, s.c.y - s.h.y), big = s.h.x * s.h.z > 30 ? 1.35 : 1, base = 0xa89c90;
  const done = clad(s), inn = done ? 0.45 : 0.16; b.stone.box(frame(s), 0, -0.12, 0, s.h.x - inn, s.h.y - 0.12, s.h.z - inn, 0x17141a);
  for (const { m, w } of sides(s)) {
    let y = top - 0.24, row = 0;
    while (y > bot) {
      const ch = Math.min(y - bot + 0.05, (0.5 + r() * 0.2) * big), cap = row === 0 && top > 3 ? 0.13 : 0;
      for (let x = -w - (row % 2 ? 0.4 * r() : 0); x < w - 0.05;) {
        const l = Math.min(w - x, (0.7 + r() * 0.8) * big), x0 = Math.max(-w, x), x1 = x + l; x = x1;
        if (x1 - x0 < 0.08 || !cap && r() < 0.035) continue;
        const grip = s.climb && r() < (done && !cap ? 0.24 : 0.13); if (done && !cap) { /* The same pale broken ledges as on rock: here a hand holds. */ if (grip) b.stone.box(m, (x0 + x1) / 2, y - ch / 2, 0.12, Math.min(0.42, (x1 - x0) / 2), 0.05 + r() * 0.03, 0.15, 0xc6bba6, 0.9, (r() - 0.5) * 0.16); continue; } const out = cap || (grip ? 0.24 : r() * 0.09), k = 0.6 + r() * 0.45;
        b.stone.box(m, (x0 + x1) / 2, y - ch / 2, out / 2 - 0.14, (x1 - x0) / 2 - 0.018, ch / 2 - 0.018, 0.14 + out / 2, grip ? 0xc6bba6 : base, grip ? 1 : k, (r() - 0.5) * 0.012);
      }
      y -= ch; row++;
    }
  }
  // paving
  const f = frame(s), nx = Math.max(1, Math.round(s.h.x * 2 / 1.25)), nz = Math.max(1, Math.round(s.h.z * 2 / 1.05)), wx = s.h.x / nx, wz = s.h.z / nz;
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) b.stone.box(f, -s.h.x + (2 * i + 1) * wx, s.h.y - 0.12 - r() * 0.03, -s.h.z + (2 * j + 1) * wz, wx - 0.018, 0.12, wz - 0.018, base, 0.62 + r() * 0.45, (r() - 0.5) * 0.02);
}
export function wood(b: Bank, s: Solid, r: () => number) {
  if (s.climb && s.h.x < 1.4 && s.h.z < 1.4) return mast(b.wood, s, r);
  const f = frame(s), top = s.h.y, col = 0x94785f, thin = s.h.y < 0.7, alongX = s.h.x >= s.h.z, L = alongX ? s.h.x : s.h.z, W = alongX ? s.h.z : s.h.x, bot = Math.max(FLOOR - 4, s.c.y - s.h.y) - s.c.y;
  const put = (l: number, y: number, w: number, hl: number, hy: number, hw: number, c: number, k: number, tw = 0) => alongX ? b.wood.box(f, l, y, w, hl, hy, hw, c, k, tw) : b.wood.box(f, w, y, l, hw, hy, hl, c, k, tw);
  const planks = Math.max(1, Math.round(W * 2 / 0.38)), pw = W / planks;
  for (let i = 0; i < planks; i++) { const w = -W + (2 * i + 1) * pw; for (let l = -L; l < L - 0.05;) { const n = Math.min(L - l, 2.4 + r() * 3), end = l + n >= L - 0.05 && !thin ? r() * r() * 0.7 : 0; put(l + (n + end) / 2, top - 0.06 - r() * 0.025, w, (n + end) / 2 - 0.012, 0.06, pw - 0.014, col, 0.5 + r() * 0.6); l += n; } }
  if (thin) { put(0, 0, 0, L - 0.05, s.h.y - 0.13, Math.min(W, 0.34) * 0.8, 0x5f4d40, 0.8); return; }
  b.wood.box(f, 0, (top - 0.14 + bot) / 2, 0, s.h.x - 0.14, (top - 0.14 - bot) / 2, s.h.z - 0.14, 0x120e10);
  /* A mooring block is only a block; whatever is as big as a ship is a ship. The two long walls of the drowned hull swell outward alone, for he walks between them. */
  const wall = Math.min(s.h.x, s.h.z) < 0.8, ship = Math.max(s.h.x, s.h.z) >= 3.5 && !wall;
  for (const { m, w } of sides(s)) {
    const e = m.elements, outside = !wall || w > 3 && e[8]! * (s.c.x - 30) > 0, out = outside && !s.climb ? wall ? 1.5 : ship ? 0.85 : 0.18 : ship ? 0.2 : 0.06;
    flank(b.wood, m, w, s.c.y + bot, s.c.y + top - 0.02, out, r, { torn: outside ? ship || wall ? 0.05 : 0.02 : 0.012, ladder: s.climb, windows: s.climb && ship });
  }
}
export function iron(b: Bank, s: Solid, r: () => number) {
  const f = frame(s), top = s.c.y + s.h.y, bot = Math.max(FLOOR, s.c.y - s.h.y), tall = top - Math.max(bot, 0) > 5 && !(s.h.y < 0.7), core = tall ? b.hot : b.iron, col = 0x8a858f;
  core.box(f, 0, -0.1, 0, s.h.x - 0.13, s.h.y - 0.1, s.h.z - 0.13, 0x101014);
  for (const { m, w } of sides(s)) {
    const nx = Math.max(1, Math.round(w * 2 / 1.15)), px = w / nx, ny = Math.max(1, Math.round((top - bot) / 2.7)), py = (top - bot) / ny / 2;
    if (!plated(s)) for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
      const x = -w + (2 * i + 1) * px, y = bot + (2 * j + 1) * py, gap = tall ? 0.03 + r() * 0.05 : 0.012, o = r() * 0.05; b.iron.box(m, x, y, -0.05 + o, px - gap, py - gap, 0.055, col, 0.5 + r() * 0.45, (r() - 0.5) * 0.02);
      for (const [a, c] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) if (y > -1) b.iron.stud(m, x + a * (px - 0.18), y + c * (py - 0.18), 0.03 + o, 0.045, 0.045, 0.035, 0x7b7780, 0.9);
    }
    // Iron staples, one above another, wherever a face can be climbed.
    if (s.climb) for (const x of w > 2.4 ? [-w * 0.55, w * 0.45] : [0]) for (let y = Math.max(bot, 0) + 0.3; y < top - 0.3; y += 0.46) { if (r() < 0.05) continue; b.iron.box(m, x, y, 0.17, 0.27, 0.03, 0.03, pale, 0.9, (r() - 0.5) * 0.08); for (const q of [-0.25, 0.25]) b.iron.box(m, x + q, y, 0.08, 0.025, 0.03, 0.09, 0x7b7780, 0.8); }
    if (tall) { for (const q of [-1, 1]) b.iron.box(m, q * (w - 0.13), (top + bot) / 2, 0.03, 0.17, (top - bot) / 2, 0.09, col, 0.95); for (let y = Math.max(bot, 0) + 2.1; y < top - 1; y += 2.7) b.iron.box(m, 0, y, 0.045, w, 0.11, 0.07, col, 0.85); for (let i = 0; i <= Math.round(w); i++) { const x = -w + w * 2 * i / Math.max(1, Math.round(w)), A = V(x, top - 0.12, 0.05).applyMatrix4(m), T = V(x, top + 0.02, 0.5).applyMatrix4(m), B = V(x, top - 1.3, 0.04).applyMatrix4(m); b.iron.bar(A, T, 0.09, 0.03, col, 0.8, 4); b.iron.bar(B, T, 0.07, 0.03, col, 0.7, 4); } }
    if (tall) for (let i = 0; i <= Math.round(w / 0.8); i++) { const x = -w + w * 2 * i / Math.round(w / 0.8); b.iron.box(m, x, top - 0.34, 0.12, 0.07, 0.3, 0.1, col, 0.75); }
  }
  const nx = Math.max(1, Math.round(s.h.x * 2 / 1.9)), nz = Math.max(1, Math.round(s.h.z * 2 / 1.9)), wx = s.h.x / nx, wz = s.h.z / nz;
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) b.iron.box(f, -s.h.x + (2 * i + 1) * wx, s.h.y - 0.05 - r() * 0.02, -s.h.z + (2 * j + 1) * wz, wx - (tall ? 0.03 : 0.014), 0.05, wz - (tall ? 0.03 : 0.014), 0x7d7882, 0.55 + r() * 0.5, (r() - 0.5) * 0.008);
  const lid = f.clone().multiply(new Matrix4().makeRotationX(-Math.PI / 2)); if (s.h.y >= 0.7) for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) for (const [a, c] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) b.iron.stud(lid, -s.h.x + (2 * i + 1) * wx + a * (wx - 0.16), -(-s.h.z + (2 * j + 1) * wz) + c * (wz - 0.16), s.h.y - 0.01, 0.045, 0.045, 0.02, 0x8d8078, 0.8);
}
export function boat(b: Bank, r: () => number, stem: Soup) {
  // The antique prow (8.29). Origin at the middle of the deck, prow towards -Z.
  const col = 0x7d6550, hull = (t: number, h: number): [number, number] => { const taper = t > 0.62 ? 1 - ((t - 0.62) / 0.38) ** 2 : 1, back = t < 0.1 ? 0.82 + t * 1.8 : 1; return [(4.95 * taper * back) * (0.72 + 0.28 * h) + 0.05, -2.2 + h * (2.95 + (t > 0.55 ? ((t - 0.55) / 0.45) ** 2 * 1.7 : 0) + (t < 0.2 ? ((0.2 - t) / 0.2) ** 2 * 2.2 : 0))]; };
  const at = (t: number, h: number, sd: number) => { const [x, y] = hull(t, h); return V(sd * x, y, 12.5 - t * 28); };
  for (const sd of [-1, 1]) for (let j = 0; j < 9; j++) for (let i = 0; i < 26; i++) { const a = at(i / 26, j / 9, sd), c = at((i + 1) / 26, (j + 1) / 9, sd), p = at((i + 1) / 26, j / 9, sd), q = at(i / 26, (j + 1) / 9, sd), k = 0.45 + r() * 0.4, lap = V(sd * 0.05, 0, 0); q.add(lap); c.add(lap); if (sd > 0) { b.wood.tri(a, p, c, col, k); b.wood.tri(a, c, q, col, k); b.wood.tri(c, p, a, col, k * 0.6); b.wood.tri(q, c, a, col, k * 0.6); } else { b.wood.tri(c, p, a, col, k); b.wood.tri(q, c, a, col, k); b.wood.tri(a, p, c, col, k * 0.6); b.wood.tri(a, c, q, col, k * 0.6); } }
  for (const sd of [-1, 1]) for (let j = 2; j < 9; j++) for (let i = 0; i < 26; i++) { const o = V(sd * 0.05, 0, 0); b.wood.bar(at(i / 26, j / 9, sd).add(o), at((i + 1) / 26, j / 9, sd).add(o), 0.04, 0.04, 0x5f4d40, 0.7, 4); }
  for (const sd of [-1, 1]) for (let i = 0; i < 26; i++) b.wood.bar(at(i / 26, 1, sd), at((i + 1) / 26, 1, sd), 0.13, 0.13, 0x9a7f65, 0.9);
  for (let w = -4.4; w < 4.4; w += 0.4) for (let l = -9; l < 8.9; l += 3) b.wood.box(ID, w + 0.2, -0.06 - r() * 0.03, l + 1.5, 0.185, 0.06, 1.48, col, 0.6 + r() * 0.55);
  for (let w = -4; w < 3.9; w += 0.4) b.wood.box(ID, w + 0.2, 0.64 - r() * 0.03, 11, 0.185, 0.06, 2, col, 0.6 + r() * 0.5);           // Phlegyas's stand
  for (let w = -3.6; w < 3.5; w += 0.4) b.wood.box(ID, w + 0.2, 0.7 - 0.06 - r() * 0.03, -10.4, 0.185, 0.06, 1.42, col, 0.6 + r() * 0.5); b.wood.box(ID, 0, 0.15, -8.7, 3.6, 0.2, 0.36, col, 0.7); b.wood.box(ID, 0, 0.3, -9.06, 3.6, 0.34, 0.06, col, 0.5); b.wood.box(ID, 0, 0.15, 9, 4.5, 0.2, 0.36, col, 0.7); b.wood.box(ID, 0, 0.3, 9.3, 4.4, 0.34, 0.06, col, 0.5);
  for (let j = 0; j < 5; j++) b.wood.box(ID, 0, -1.7 + j * 0.62, 12.6, 3 + j * 0.28, 0.3, 0.09, col, 0.45 + r() * 0.4, (r() - 0.5) * 0.02);   // her stern
  /* Her stem stands by itself, so that it can give way to an eye that comes too near. */ stem.bar(V(0, -0.5, -14.6), V(0, 2.7, -16.6), 0.42, 0.3, 0x5f4d40, 0.9, 7); stem.bar(V(0, 2.7, -16.6), V(0, 3.9, -16.5), 0.3, 0.2, 0x5f4d40, 0.9, 7); stem.bar(V(0, 3.9, -16.5), V(0, 4.1, -15.7), 0.2, 0.06, 0x5f4d40, 0.9, 7);
  for (const z of [-6, 0, 6]) for (const sd of [-1, 1]) b.wood.box(ID, sd * 4.45, 0.38, z, 0.1, 0.38, 0.12, 0x5f4d40, 0.9);
}

export function solids(r: () => number): Group {
  const g = new Group(), chunks = new Map<string, Bank>();
  for (const s of level.solids) { if (s.id.startsWith('stand-')) continue;
    const kind = s.id.split(':')[0]; if (['wall', 'door', 'boat', 'ghost', 'bars', 'hulk', 'rise'].includes(kind)) continue;
    const key = `${Math.floor(s.c.z / 65)},${s.c.x < -30 ? 0 : s.c.x > 45 ? 2 : 1}`, b = chunks.get(key) ?? bank(); chunks.set(key, b);
    if (kind === 'mud') mud(b.stone, s);
    else if (kind === 'rock') rock(b.stone, [s.c.x - s.h.x, Math.max(FLOOR, s.c.y - s.h.y), s.c.z - s.h.z], [s.c.x + s.h.x, s.c.y + s.h.y, s.c.z + s.h.z], 0.8, rocky() && !s.climb ? 0.2 : 1.3, 0x85807f, s.climb);
    else if (kind === 'wood') wood(b, s, r); else if (kind === 'iron') iron(b, s, r); else stone(b, s, r);
  }
  for (const b of chunks.values()) g.add(...meshes(b));
  return g;
}
export function meshes(b: Bank, shadow = true, iron: Material = ironMat): Mesh[] {
  return ([[b.stone, stoneMat], [b.wood, woodMat], [b.iron, iron], [b.hot, hotMat]] as [Soup, Material][]).filter(([s]) => !s.empty).map(([s, m]) => { const o = new Mesh(s.geometry(), m); o.castShadow = shadow && m !== hotMat; o.receiveShadow = m !== hotMat; return o; });
}
export { bank, type Bank };
