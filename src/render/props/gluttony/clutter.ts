import type { Solid } from '../../../sim/types.ts';
import { Object3D } from 'three/webgpu';
import type { FireMark } from '../../elements/index.ts';
import { add, fbm, Soup, type P3 } from './mesh.ts';
type Rand = () => number;
const arc = (n: number, f: (t: number) => P3) => Array.from({ length: n + 1 }, (_, i) => f(i / n));

/** What was left on the table: cups on their sides, platters, jugs, gnawed bones, candles that will not light. */
export function leavings(s: Solid, r: Rand, metal: Soup, bones: Soup) {
  const y = s.c.y + s.h.y + 0.02, c = Math.cos(s.yaw), k = Math.sin(s.yaw), n = Math.round(s.h.z * 3);
  for (let i = 0; i < n; i++) {
    const lx = (r() < 0.5 ? -1 : 1) * (s.h.x - 0.25 - r() * 0.45), lz = (r() * 2 - 1) * (s.h.z - 0.4), p: P3 = [s.c.x + lx * c + lz * k, y, s.c.z - lx * k + lz * c], a = r() * 6.28, d: P3 = [Math.cos(a), 0, Math.sin(a)], t = r(), q = 0.8 + r() * 0.4;
    if (t < 0.25) metal.lathe(add(p, [0, 1, 0], 0.07), [d[0], 0.12, d[2]], [[0, 0], [0.07, 0], [0.015, 0.03], [0.015, 0.12], [0.06, 0.15], [0.075, 0.24], [0.066, 0.24], [0.03, 0.16]], 9, q);
    else if (t < 0.5) metal.lathe(p, [d[0] * 0.08, 1, d[2] * 0.08], [[0, 0.01], [0.18, 0], [0.3, 0.05], [0.31, 0.06], [0.18, 0.02], [0, 0.02]], 14, q);
    else if (t < 0.62) metal.lathe(p, [0, 1, 0], [[0, 0], [0.1, 0], [0.16, 0.12], [0.13, 0.26], [0.06, 0.32], [0.08, 0.38], [0.06, 0.37]], 11, q);
    else if (t < 0.9) { const l = 0.18 + r() * 0.3; bones.tube(arc(5, u => [p[0] + d[0] * l * (u - 0.5), p[1] + 0.03 + 0.03 * Math.sin(u * 3), p[2] + d[2] * l * (u - 0.5)]), u => 0.018 + 0.03 * Math.pow(Math.abs(u - 0.5) * 2, 4), 6, q); }
    else bones.tube([p, add(p, [0, 1, 0], 0.08 + r() * 0.2)], () => 0.035, 7, 1.2);
  }
}
/** The ribs of something that was served whole. */
export function carcass(out: Soup, x: number, y: number, z: number, yaw: number, size: number, r: Rand) {
  const c = Math.cos(yaw), k = Math.sin(yaw), w = (a: number, b: number, d: number): P3 => [x + a * c + d * k, y + b, z - a * k + d * c];
  out.tube(arc(14, t => w(Math.sin(t * 5) * 0.12 * size, size * (0.16 + 0.1 * Math.sin(t * 3.1)), (t - 0.5) * size * 2.4)), t => size * 0.075 * (0.55 + Math.sin(t * Math.PI) * 0.6), 7);
  for (let i = 0; i < 9; i++) for (const s of [-1, 1]) { if (r() < 0.16) continue; const d = (i / 8 - 0.5) * size * 1.7, h = size * (0.75 + 0.35 * Math.sin(i / 8 * Math.PI)), cut = r() < 0.3 ? 0.45 + r() * 0.3 : 1, lean = (r() - 0.5) * 0.12; out.tube(arc(9, t => { const u = t * cut * 2.5; return w(s * Math.sin(u) * h * 0.62, size * 0.2 + (1 - Math.cos(u)) * h * 0.55, d + lean * size * t); }), t => size * 0.034 * (1.1 - t * 0.6), 6, 0.85 + r() * 0.3); }
}
/** A jar taller than a man, sunk where it fell. */
export function jar(out: Soup, x: number, y: number, z: number, tilt: number, yaw: number, s: number) {
  const d: P3 = [Math.sin(tilt) * Math.cos(yaw), Math.cos(tilt), Math.sin(tilt) * Math.sin(yaw)], prof: [number, number][] = [[0.15, 0], [0.5, 0.5], [0.85, 1.2], [0.95, 1.8], [0.8, 2.5], [0.42, 3], [0.34, 3.3], [0.46, 3.5], [0.4, 3.52], [0.27, 3.2]].map(([a, b]) => [a * s, b * s]);
  out.lathe([x, y, z], d, prof, 18); out.lathe(add([x, y, z], d, 2.62 * s), d, [[0.77 * s, 0], [0.81 * s, 0.05 * s], [0.75 * s, 0.1 * s]], 18, 0.6);
}
/** A chain from the dark, and the hook on it. */
export function hook(out: Soup, x: number, top: number, z: number, len: number, r: Rand) {
  const y = top - len, n = Math.floor(len / 0.34); for (let i = 0; i < n; i++) { const c = top - i * 0.34 - 0.17, e = i % 2 ? 1 : 0; out.tube(arc(8, t => { const a = t * 6.283; return [x + (e ? Math.cos(a) * 0.075 : 0), c + Math.sin(a) * 0.2, z + (e ? 0 : Math.cos(a) * 0.075)]; }), () => 0.022, 4, 1, false); }
  const a0 = r() * 6.28; out.tube(arc(12, t => { const a = -t * 4.1 + 1.6, q = 0.27 * Math.cos(a); return [x + q * Math.cos(a0), y - 0.35 + 0.27 * Math.sin(a), z + q * Math.sin(a0)]; }), t => 0.05 * (1 - t * 0.85), 6);
}
/** Dead roots through the wall of the world. */
export function root(out: Soup, a: P3, b: P3, rad: number, r: Rand, depth = 0) {
  const s = r() * 50, w = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) * 0.16, p = arc(depth ? 7 : 14, t => [a[0] + (b[0] - a[0]) * t + (fbm(t * 4, s, 0) - 0.5) * w * 2, a[1] + (b[1] - a[1]) * Math.pow(t, 1.5) + (fbm(t * 4, s, 7) - 0.5) * w, a[2] + (b[2] - a[2]) * t + (fbm(t * 4, s, 13) - 0.5) * w * 2]);
  out.tube(p, t => rad * (1.05 - t), depth ? 5 : 8, 0.8 + r() * 0.3, false);
  if (depth < 2) for (let i = 0; i < (depth ? 2 : 5); i++) { const q = p[2 + Math.floor(r() * (p.length - 4))], l = w * (3.2 - depth); root(out, q, [q[0] + (r() - 0.5) * l, q[1] - l * (0.2 + r() * 0.5), q[2] + (r() - 0.5) * l], rad * 0.45, r, depth + 1); }
}
/** Spill of broken blocks at the foot of a wall. */
export function rubble(out: Soup, x: number, y: number, z: number, w: number, n: number, r: Rand) { for (let i = 0; i < n; i++) { const s = 0.12 + Math.pow(r(), 2.5) * 0.5; out.box([x + (r() - 0.5) * w, y + s * 0.35, z + (r() - 0.5) * w], s, s * (0.5 + r() * 0.3), s * (0.6 + r() * 0.5), r() * 6.28, 0.7 + r() * 0.5); } }
/** Heaped earth, dug at. */
export function heap(out: Soup, x: number, y: number, z: number, rad: number, h: number) {
  const N = 26, M = 8, at = (i: number, j: number): P3 => { const a = i / N * 6.283, t = j / M, q = rad * t * (0.85 + 0.3 * fbm(Math.cos(a) * 2 + x, Math.sin(a) * 2, z)); return [x + Math.cos(a) * q, y - 0.05 + h * Math.pow(Math.cos(Math.min(1, t) * 1.5707), 1.3) * (0.75 + 0.5 * fbm(q * 2 + x, a * 2, 5)), z + Math.sin(a) * q]; };
  for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) out.quad(at(i + 1, j), at(i, j), at(i, j + 1), at(i + 1, j + 1), 0.7 + 0.5 * fbm(i, j, x));
}

/** A tongue of burning tallow: the same filmed fire as every other in the game, no larger than a hand. The lamps beside it are ours. */
export const wick = (x: number, y: number, z: number): Object3D => { const o = new Object3D(); o.position.set(x, y, z); o.userData.fire = { size: 0.34, power: 0.85, unlit: true } satisfies FireMark; return o; };
