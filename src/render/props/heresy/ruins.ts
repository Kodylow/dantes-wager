import { BufferAttribute, BufferGeometry, Group, Object3D } from 'three/webgpu';
import { rng } from '../../../sim/math.ts';
import { Bag, block, boulder, noise } from './geo.ts';
import { MATTER } from './matter.ts';
import { ashAt } from './plain.ts';

/*
 * The old outer walls of Dis. They ran across the plain before the tombs did: drum towers like those of the court, split and burnt out,
 * with stretches of wall between them. None can be reached. Each breach is cut through, and the gap in its crown is what you see of it.
 */
/** Which of the drawings a stone belongs to: north or south of the city. */
const lot = (_x: number, z: number) => z > -250 ? 'north' : 'south';
/** Where the wall ran, and how much of each tower is left. */
const TOWERS: [x: number, z: number, r: number, h: number][] = [
  [-62, 58, 9, 30], [-118, 44, 12, 46], [-176, 18, 11, 34], [-226, -22, 14, 58], [-268, -72, 12, 40], [-296, -130, 15, 64], [-322, -186, 12, 44],
  [-104, -34, 8.5, 22], [-150, -78, 11, 40], [-196, -128, 9, 28], [-118, -128, 9, 33],
  [-330, -370, 14, 52], [-270, -410, 12, 38], [-190, -424, 15, 60], [-110, -412, 12, 42], [-30, -392, 14, 54], [40, -372, 12, 40], [88, -330, 14, 56],
];
const WALLS: [number, number][] = [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [7, 8], [8, 9], [11, 12], [12, 13], [13, 14], [14, 15], [15, 16], [16, 17]];
const make = (P: number[], I: number[]) => { const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3)); g.setIndex(I); g.computeVertexNormals(); return g; };
/** How high the shell still stands at an angle, 0 to 1: one great breach, and a crown that has come down course by course. */
const left = (a: number, seed: number, breach: number) => { const d = Math.abs(Math.atan2(Math.sin(a - breach), Math.cos(a - breach))), torn = noise(Math.cos(a) * 1.9 + seed, Math.sin(a) * 1.9, seed) * 0.3 + noise(Math.cos(a) * 6 + seed, Math.sin(a) * 6, 4) * 0.1; return Math.min(1, Math.max(0.12, 0.2 + Math.max(0, d - 0.3) * 0.75 + torn)); };
function drum(r: number, h: number, seed: number, breach: number): BufferGeometry {
  const P: number[] = [], I: number[] = [], N = 56, rows = 13, thick = r * 0.2;
  for (const s of [0, 1]) for (let j = 0; j <= rows; j++) for (let i = 0; i <= N; i++) { const a = i / N * Math.PI * 2, step = Math.floor(left(a, seed, breach) * h / 1.1) * 1.1, y = Math.min(j / rows * h * 1.02, step), batter = r * (0.16 * Math.exp(-y / (h * 0.16)) + 0.02 * Math.cos(y * 0.5 + seed)), q = (s ? r - thick : r + batter) + noise(Math.cos(a) * r * 0.5 + seed, y * 0.4, Math.sin(a) * r * 0.5) * 0.35; P.push(Math.cos(a) * q, y, Math.sin(a) * q); }
  const W = N + 1, at = (s: number, j: number, i: number) => (s * (rows + 1) + j) * W + i;
  for (let i = 0; i < N; i++) { for (let j = 0; j < rows; j++) { const a = at(0, j, i), b = at(0, j, i + 1), c = at(0, j + 1, i), d = at(0, j + 1, i + 1); I.push(a, c, b, b, c, d); const e = at(1, j, i), f = at(1, j, i + 1), g = at(1, j + 1, i), k = at(1, j + 1, i + 1); I.push(e, f, g, f, k, g); } }
  const g = make(P, I), top: number[] = [], K: number[] = [], p = g.getAttribute('position');
  // The broken top is a face of its own, so that its edge stays sharp.
  for (let i = 0; i < N; i++) { const n = top.length / 3; for (const v of [at(0, rows, i), at(0, rows, i + 1), at(1, rows, i), at(1, rows, i + 1)]) top.push(p.getX(v), p.getY(v), p.getZ(v)); K.push(n, n + 2, n + 1, n + 1, n + 2, n + 3); }
  const whole = g.toNonIndexed(); const cap = make(top, K).toNonIndexed(); cap.computeVertexNormals(); const A = whole.getAttribute('position'), B = cap.getAttribute('position'), NA = whole.getAttribute('normal'), NB = cap.getAttribute('normal'), out = new BufferGeometry(), all = new Float32Array((A.count + B.count) * 3), nor = new Float32Array(all.length); all.set(A.array as Float32Array); all.set(B.array as Float32Array, A.count * 3); nor.set(NA.array as Float32Array); nor.set(NB.array as Float32Array, A.count * 3); out.setAttribute('position', new BufferAttribute(all, 3)); out.setAttribute('normal', new BufferAttribute(nor, 3)); out.setIndex([...Array(A.count + B.count).keys()]); return out;
}
export function ruins(): Object3D {
  const bag = new Bag(), M = MATTER.iron; // one stuff and few lots, since every lot is a drawing
  TOWERS.forEach(([x, z, r, h], i) => {
    const q = rng(i * 53 + 9), y = ashAt(x, z) - 2, breach = q() * Math.PI * 2; bag.add(M, drum(r, h, i * 7.3, breach), x, y, z, 0, false, lot(x, z));
    // Corbels and battlements where the crown still stands.
    const n = Math.round(r * 2.3); for (let k = 0; k < n; k++) { const a = k / n * Math.PI * 2, top = Math.floor(left(a, i * 7.3, breach) * h / 1.1) * 1.1; if (top < h * 0.86) continue; bag.add(M, block(1.5, 2 + q() * 0.5, r * 0.17, 0.12), x + Math.cos(a) * (r + 0.2), y + top + 0.7, z + Math.sin(a) * (r + 0.2), -a, false, lot(x, z)); bag.add(M, block(1.3, 1.1, 0.6, 0.1), x + Math.cos(a) * (r + 0.4), y + top - 2.2, z + Math.sin(a) * (r + 0.4), -a, false, lot(x, z)); }
    for (let k = 0; k < 7; k++) { const a = breach + (q() - 0.5) * 1.7, d = r * (1.1 + q() * 0.7), s = 0.8 + q() * 2.2; bag.add(M, k % 2 ? boulder(s, i * 9 + k, 2) : block(s * 1.5, s, s * 1.2, 0.2), x + Math.cos(a) * d, ashAt(x + Math.cos(a) * d, z + Math.sin(a) * d) + s * 0.2, z + Math.sin(a) * d, q() * 6, false, lot(x, z)); }
  });
  WALLS.forEach(([a, b], i) => {
    const [x0, z0, r0, h0] = TOWERS[a], [x1, z1, r1, h1] = TOWERS[b], len = Math.hypot(x1 - x0, z1 - z0), ux = (x1 - x0) / len, uz = (z1 - z0) / len, ry = Math.atan2(-uz, ux), q = rng(i + 400), H = Math.min(h0, h1) * 0.5, step = 3.4;
    for (let d = r0; d < len - r1; d += step) { const u = d / len, keep = 0.75 + noise(u * 5 + i * 3.1, 1, 0) * 1.1 + noise(u * 17 + i, 2, 0) * 0.35, h = Math.floor(H * Math.min(1, keep) / 1.1) * 1.1; if (h < 1.2) continue; const x = x0 + ux * d, z = z0 + uz * d, y = ashAt(x, z) - 1.5; bag.add(M, block(step + 0.05, h, 2.8 + q() * 0.2, 0.15), x, y + h / 2, z, ry, false, lot(x, z)); if (keep >= 1 && q() < 0.8) bag.add(M, block(1.9, 1.7, 1.1, 0.12), x, y + h + 0.8, z, ry, false, lot(x, z)); }
  });
  const g = new Group(); bag.into(g); return g;
}
