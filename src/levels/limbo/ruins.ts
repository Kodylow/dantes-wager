/** What is left of each art along the inner wall of its court. Nothing here is on the way or can be climbed: it is for walking past. Drawn by src/render/props/limbo/ruins.ts. */
import { GLYPH, H, k, pol, R } from './castle.ts';
export type Ruin =
  | { kind: 'glyph'; ring: number; a: number; ch: string; size: number; tilt: number }
  | { kind: 'column'; ring: number; a: number; h: number; drums?: number }
  | { kind: 'trilithon'; ring: number; a: number; state: 'whole' | 'fallen' | 'open' }
  | { kind: 'limb'; ring: number; a: number; long: number }
  | { kind: 'number'; ring: number; a: number; n: number }
  | { kind: 'solid'; ring: number; a: number; what: 'sphere' | 'cone' | 'compasses' }
  | { kind: 'pipes'; ring: number; a: number; n: number };
/** How far from the inner wall their middles stand. */
export const FOOT = 2.3;
export const RUINS: Ruin[] = [
  // Grammar: letters that fell out of their words.
  { kind: 'glyph', ring: 1, a: 358, ch: 'R', size: 0.62, tilt: 0.2 }, { kind: 'glyph', ring: 1, a: 15, ch: 'A', size: 0.66, tilt: 0.24 }, { kind: 'glyph', ring: 1, a: 27, ch: 'T', size: 0.6, tilt: 0.17 }, { kind: 'glyph', ring: 1, a: 49, ch: 'E', size: 0.7, tilt: 0.2 }, { kind: 'glyph', ring: 1, a: 68, ch: 'L', size: 0.6, tilt: 0.26 },
  // Logic: two uprights and what they hold up. One argument stands, one has lost what follows, one never had it.
  { kind: 'limb', ring: 2, a: 67, long: 17 }, { kind: 'trilithon', ring: 2, a: 84, state: 'whole' }, { kind: 'trilithon', ring: 2, a: 102, state: 'fallen' }, { kind: 'trilithon', ring: 2, a: 111, state: 'open' },
  // Rhetoric: the porch where they spoke.
  ...([[144, 7.4], [147.6, 7.4], [151.2, 3.1], [154.8, 5.2], [166, 7.4], [169.6, 1.7], [173.2, 7.4], [186.4, 4.4], [190, 7.4]] as const).map(([a, h], i): Ruin => ({ kind: 'column', ring: 3, a, h, drums: h < 6 ? 2 + i % 3 : 0 })),
  // Arithmetic: one, three, six, ten: the triangles by which the first of them counted.
  { kind: 'number', ring: 4, a: 203, n: 2 }, { kind: 'number', ring: 4, a: 217, n: 3 }, { kind: 'number', ring: 4, a: 230, n: 4 }, { kind: 'number', ring: 4, a: 256, n: 4 }, { kind: 'number', ring: 4, a: 269, n: 3 },
  // Geometry: the sphere in its cylinder, the cone, and what drew them.
  { kind: 'solid', ring: 5, a: 296, what: 'sphere' }, { kind: 'solid', ring: 5, a: 305, what: 'cone' }, { kind: 'solid', ring: 5, a: 317, what: 'compasses' },
  // Music: pipes that will not sound again.
  { kind: 'pipes', ring: 6, a: 4, n: 5 }, { kind: 'pipes', ring: 6, a: 21, n: 4 },
];
/** Size of each in the hand: width along the wall, depth, height. */
export const bulk = (q: Ruin): [number, number, number] => {
  switch (q.kind) {
    case 'glyph': { const g = GLYPH[q.ch]; return [Math.max(...g.map(s => s[1])) * q.size, 2, Math.max(...g.map(s => s[3])) * q.size]; }
    case 'column': return [1.5, 1.5, q.h]; case 'trilithon': return [6, 1.4, 5.6]; case 'limb': return [q.long, 1.6, 1.9]; case 'number': return [q.n * 1.5, 1.4, q.n * 1.3]; case 'pipes': return [7, 1.8, 1.1];
    case 'solid': return q.what === 'compasses' ? [3.6, 1.6, 7] : [3, 3, q.what === 'cone' ? 3.6 : 4.6];
  }
};
for (const q of RUINS) {
  const [w, d, h] = bulk(q), yaw = q.a * Math.PI / 180, put = (t: number, w: number, h: number) => { const e = pol(q.a, R[q.ring + 1] + FOOT, t); k.slab(e.x, H[q.ring] + h, e.z, w, d, h, { yaw, skin: q.kind === 'limb' ? 'bark' : q.kind === 'pipes' ? 'iron' : 'masonry' }).hidden = true; };
  if (q.kind === 'trilithon') { put(-2.2, 1.5, 5.6); put(2.2, 1.5, 5.6); } else put(0, w, h);
}
