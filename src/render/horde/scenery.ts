import { BoxGeometry, BufferGeometry, Euler, Float32BufferAttribute, InstancedBufferAttribute, InstancedMesh, Matrix4, Mesh, MeshBasicNodeMaterial, MeshStandardNodeMaterial, Quaternion, ShapeUtils, SRGBColorSpace, TextureLoader, Vector2, Vector3, type MeshStandardMaterial, type Object3D, type Scene, type Texture } from 'three/webgpu';
import { grain } from './grain.ts';
import { SUN } from '../body/shade.ts';
import * as TSL from 'three/tsl';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { DT } from '../../sim/math.ts';
import { HORDE, lean, type Prop, type PropKind } from '../../sim/horde/horde.ts';
import type { V3 } from '../../sim/types.ts';
import { readScan, type Scanned } from '../skins/scans.ts';
import type { Piece, Tumbler } from './limp.ts';
// TSL's published types do not follow long chains; see post/nodes.ts.
type N = any; const { attribute, color, float, max, mix, positionLocal, select, smoothstep, texture, uv, vec3 } = TSL as unknown as Record<keyof typeof TSL, N>, TBN = (TSL as unknown as { TBNViewMatrix: N }).TBNViewMatrix;

/** Things that stand in an arena until somebody goes through them. Every one is built of the pieces it breaks into, fitted along the cracks, so that nothing is swapped when it goes. */
export type Kind = PropKind;
/** `y` is the ground, but for a cage: there it is the hook its chain hangs from, and the floor is found below. */
export type Place = Prop;
/** One thing that has just burst: for dust, sound and shaking. */
export interface Burst extends V3 { kind: Kind; speed: number; v: V3 }

const TAU = Math.PI * 2, rng = (seed: number) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

// ---- the moulds: one draw call each ----
type P3 = [number, number, number]; type P2 = [number, number];
/** Gathers triangles. Colour: how light the surface is against its material, 1 as weathered. */
class Clay {
  p: number[] = []; n: number[] = []; t: number[] = []; c: number[] = []; w: number[] = [];
  tri(a: P3, b: P3, c: P3, uvs: [P2, P2, P2], tint: P3, nrm?: [P3, P3, P3], which = 0): void {
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]] as P3, v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]] as P3, f: P3 = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...f); if (l < 1e-10) return;
    this.p.push(...a, ...b, ...c); for (let i = 0; i < 3; i++) { this.n.push(...(nrm ? nrm[i]! : [f[0] / l, f[1] / l, f[2] / l] as P3)); this.t.push(...uvs[i]!); this.c.push(...tint); this.w.push(which); }
  }
  quad(a: P3, b: P3, c: P3, d: P3, uvs: [P2, P2, P2, P2], tint: P3, nrm?: [P3, P3, P3, P3], which = 0): void { this.tri(a, b, c, [uvs[0], uvs[1], uvs[2]], tint, nrm && [nrm[0], nrm[1], nrm[2]], which); this.tri(a, c, d, [uvs[0], uvs[2], uvs[3]], tint, nrm && [nrm[0], nrm[2], nrm[3]], which); }
  done(): BufferGeometry { const g = new BufferGeometry(); for (const [k, a, n] of [['position', this.p, 3], ['normal', this.n, 3], ['uv', this.t, 2], ['tone', this.c, 3], ['which', this.w, 1]] as [string, number[], number][]) g.setAttribute(k, new Float32BufferAttribute(a, n)); return g; }
}
const OLD: P3 = [1, 1, 1], EDGE: P3 = [1.25, 1.2, 1.12], RAW: P3 = [2.7, 2.15, 1.5], END: P3 = [0.7, 0.66, 0.62];
/** The far half of a length of wood, lying along x, broken at the middle. `ring`: its outline, (y, z), counter-clockwise from +x, and even about z = 0. `crack`: how far each point of the outline reaches past the middle; odd about z = 0, so that the same half turned about y fits it splinter for splinter. */
function half(o: Clay, ring: P2[], crack: (y: number, z: number) => number, k: { sharp?: boolean; round?: boolean; which?: number; grip?: number }): void {
  const n = ring.length, which = k.which ?? 0, rows = k.sharp ? 3 : 2;
  const slim = k.sharp ? [0.04, 0.1, 1] : [0.94, 1], xs = k.sharp ? [-0.5, -0.485, -0.32] : [-0.5, -0.492], at = (r: number, i: number): P3 => { const [y, z] = ring[i % n]!; return r === rows ? [crack(y, z), y, z] : [xs[r]!, y * slim[r]!, z * slim[r]!]; };
  // The pattern is odd about the middle too, so the grain runs on over the crack.
  const u = (i: number, side: number): number => { const [y, z] = ring[i % n]!; if (k.round) { const a = Math.atan2(z, y); return (i === n && a < 0 ? a + TAU : a) * Math.hypot(y, z); } const e = Math.abs(ring[side]![1] - ring[(side + 1) % n]![1]) < 0.004; return e ? z + Math.sign(z) * (y + 0.02) : z; };
  const nrm = (i: number, side: number): P3 => { const j = (i + n) % n; if (k.round) { const [y, z] = ring[j]!, l = Math.hypot(y, z); return [0, y / l, z / l]; } const a = ring[side]!, b = ring[(side + 1) % n]!, y = b[1] - a[1], z = -(b[0] - a[0]), l = Math.hypot(y, z); return [0, y / l, z / l]; };
  for (let r = 0; r < rows; r++) for (let i = 0; i < n; i++) { const a = at(r, i), b = at(r + 1, i), c = at(r + 1, i + 1), d = at(r, i + 1), ua = u(i, i), ub = u(i + 1, i), wrap = k.round && Math.abs(ub - ua) > 0.05 ? ub + Math.sign(ua) * TAU * 0.025 : ub, long = Math.hypot(ring[i]![0] - ring[(i + 1) % n]![0], ring[i]![1] - ring[(i + 1) % n]![1]), tint = k.sharp && r < 2 ? (r ? [1.9, 1.5, 1.1] as P3 : [0.6, 0.2, 0.15] as P3) : !k.round && long < 0.008 ? EDGE : OLD; o.quad(a, d, c, b, [[ua, a[0]], [wrap, d[0]], [wrap, c[0]], [ua, b[0]]], tint, [nrm(i, i), nrm(i + 1, i), nrm(i + 1, i), nrm(i, i)], which); }
  for (let i = 1; i < n - 1; i++) { const a = at(0, 0), b = at(0, i), c = at(0, i + 1), q = (p: P3): P2 => [p[2], p[1] + 0.2]; o.tri(a, c, b, [q(a), q(c), q(b)], END, undefined, which); }
  // The break. A second row of teeth runs down its middle, so that it is torn and not cut.
  const mid = ring.map(([y, z]): P3 => [crack(y * 0.35, z * 0.72), y * 0.35, z * 0.72]), O: P3 = [0, 0, 0], q = (p: P3): P2 => [p[2] * 0.8 + 0.3, p[0] + p[1] * 2]; for (let i = 0; i < n; i++) { const j = (i + 1) % n, a = at(rows, i), b = at(rows, j); o.quad(a, b, mid[j]!, mid[i]!, [q(a), q(b), q(mid[j]!), q(mid[i]!)], RAW, undefined, which); o.tri(mid[i]!, mid[j]!, O, [q(mid[i]!), q(mid[j]!), q(O)], [2.1, 1.6, 1.1], undefined, which); }
}
/** Teeth of a break across the grain, odd in z. */
const teeth = (seed: number, long: number, wide: number, thick: number) => { const r = rng(seed), k = 9, a = Array.from({ length: k + 1 }, (_, i) => i === 0 ? 0 : (i % 2 ? 1 : -0.55) * (0.35 + r() * 0.65)), b = Array.from({ length: k + 1 }, (_, i) => i === 0 ? 0 : (r() - 0.5) * 1.1); return (y: number, z: number) => { const s = Math.sign(z), t = Math.min(Math.abs(z) / wide * k, k - 1e-6), i = Math.floor(t), f = t - i, m = (v: number[]) => v[i]! + (v[i + 1]! - v[i]!) * f; return s * long * (m(a) + m(b) * y / thick); }; };
/** Nominal: 1 m long, 3 cm thick, 16 cm wide. */
function plankMould(): BufferGeometry { const o = new Clay(), t = 0.015, w = 0.08, b = 0.0035, across = [-1, -0.62, -0.28, 0, 0.28, 0.62, 1].map(x => x * (w - b)), warp = (z: number) => 0.0014 * Math.cos(z * 60) - 0.001, ring: P2[] = [...across.map((z): P2 => [t + warp(z), z]), [t - b, w], [-t + b, w], ...[...across].reverse().map((z): P2 => [-t - warp(z), z]), [-t + b, -w], [t - b, -w]]; half(o, ring, teeth(17, 0.075, w, t), {}); return o.done(); }
/** Nominal: 1 m long, 5 cm thick. 0 is blunt, 1 is sharpened. */
function poleMould(): BufferGeometry { const o = new Clay(); for (const which of [0, 1]) { const m = 6, ring: P2[] = Array.from({ length: m }, (_, i) => { const a = (i + 0.5) / m * TAU, r = 0.025; return [Math.cos(a) * r, Math.sin(a) * r]; }); half(o, ring, teeth(41 + which, 0.05, 0.026, 0.025), { which, round: true, sharp: which === 1 }); } return o.done(); }
const STAVES = 14, BARREL = { r: 0.36, end: 0.285, t: 0.022 };
/** The upper half of a stave of a barrel 1 m tall that stands on y = 0 as its middle. Turned about z it is the lower half. */
function staveMould(): BufferGeometry {
  const o = new Clay(), ys = [0, 0.14, 0.28, 0.41, 0.5], A = TAU / STAVES / 2 - 0.006, as = [-1, -0.5, 0, 0.5, 1], tooth = [0.05, -0.035, 0, 0.035, -0.05], R = (y: number) => BARREL.end + (BARREL.r - BARREL.end) * (1 - (y * 2) ** 2) - (y > 0.49 ? 0.003 : 0), pt = (yi: number, ai: number, inner: number): P3 => { const y = yi === 0 ? tooth[ai]! * (inner ? 0.6 : 1) : ys[yi]!, r = R(ys[yi]!) - inner * BARREL.t, a = as[ai]! * A; return [Math.sin(a) * r, y, Math.cos(a) * r]; }, nn = (ai: number, s: number): P3 => [Math.sin(as[ai]! * A) * s, 0.1 * s, Math.cos(as[ai]! * A) * s], u = (ai: number, y: number): P2 => [as[ai]! * 0.08, y];
  for (let y = 0; y < 4; y++) for (let a = 0; a < 4; a++) for (const inner of [0, 1]) { const q = [pt(y, a, inner), pt(y, a + 1, inner), pt(y + 1, a + 1, inner), pt(y + 1, a, inner)] as const, tint: P3 = inner ? [0.75, 0.6, 0.5] : a === 0 || a === 3 ? [0.86, 0.84, 0.82] : OLD; if (inner) o.quad(q[1], q[0], q[3], q[2], [u(a + 1, q[1][1]), u(a, q[0][1]), u(a, q[3][1]), u(a + 1, q[2][1])], tint, [nn(a + 1, -1), nn(a, -1), nn(a, -1), nn(a + 1, -1)]); else o.quad(q[0], q[1], q[2], q[3], [u(a, q[0][1]), u(a + 1, q[1][1]), u(a + 1, q[2][1]), u(a, q[3][1])], tint, [nn(a, 1), nn(a + 1, 1), nn(a + 1, 1), nn(a, 1)]); }
  for (let y = 0; y < 4; y++) for (const a of [0, 4]) { const q = [pt(y, a, 0), pt(y, a, 1), pt(y + 1, a, 1), pt(y + 1, a, 0)] as const, uvs = q.map((p, i): P2 => [i === 1 || i === 2 ? 0.02 : 0, p[1]]) as [P2, P2, P2, P2]; if (a) o.quad(q[0], q[1], q[2], q[3], uvs, [1.3, 1.1, 0.85]); else o.quad(q[1], q[0], q[3], q[2], uvs, [1.3, 1.1, 0.85]); }
  for (let a = 0; a < 4; a++) { const t = [pt(4, a, 0), pt(4, a + 1, 0), pt(4, a + 1, 1), pt(4, a, 1)] as const, b = [pt(0, a, 0), pt(0, a, 1), pt(0, a + 1, 1), pt(0, a + 1, 0)] as const, uvs: [P2, P2, P2, P2] = [[0, 0], [0.03, 0], [0.03, 0.02], [0, 0.02]]; o.quad(t[0], t[1], t[2], t[3], uvs, END); o.quad(b[0], b[1], b[2], b[3], uvs, RAW); }
  return o.done();
}
/** A band of iron: 1 m from its middle, 1 m wide and 1 m thick to be scaled, but here 4 % of each. */
function hoopMould(): BufferGeometry { const o = new Clay(), k = 28, r = [1, 1.022], h = [-0.5, 0.5]; for (let i = 0; i < k; i++) { const a = i / k * TAU, b = (i + 1) / k * TAU, P = (t: number, R: number, y: number): P3 => [Math.sin(t) * R * (1 + 0.006 * Math.sin(t * 3)), y, Math.cos(t) * R], n = (t: number, s: number): P3 => [Math.sin(t) * s, 0, Math.cos(t) * s], u = (t: number, y: number): P2 => [t * 0.35, y * 0.05]; o.quad(P(a, r[1]!, h[0]!), P(b, r[1]!, h[0]!), P(b, r[1]!, h[1]!), P(a, r[1]!, h[1]!), [u(a, 0), u(b, 0), u(b, 1), u(a, 1)], OLD, [n(a, 1), n(b, 1), n(b, 1), n(a, 1)]); o.quad(P(b, r[0]!, h[0]!), P(a, r[0]!, h[0]!), P(a, r[0]!, h[1]!), P(b, r[0]!, h[1]!), [u(b, 0), u(a, 0), u(a, 1), u(b, 1)], [0.6, 0.55, 0.5], [n(b, -1), n(a, -1), n(a, -1), n(b, -1)]); o.quad(P(a, r[1]!, h[1]!), P(b, r[1]!, h[1]!), P(b, r[0]!, h[1]!), P(a, r[0]!, h[1]!), [u(a, 0), u(b, 0), u(b, 0.1), u(a, 0.1)], [1.5, 1.4, 1.3]); o.quad(P(b, r[1]!, h[0]!), P(a, r[1]!, h[0]!), P(a, r[0]!, h[0]!), P(b, r[0]!, h[0]!), [u(b, 0), u(a, 0), u(a, 0.1), u(b, 0.1)], [1.5, 1.4, 1.3]); } return o.done(); }
/** A strap swept along a line in the x-y plane, wide in z. */
function strap(o: Clay, line: P2[], w: number, t: number, which = 0): void {
  let run = 0; const nor = line.map((_, i): P2 => { const a = line[Math.max(i - 1, 0)]!, b = line[Math.min(i + 1, line.length - 1)]!, l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[1] - a[1]) / l, -(b[0] - a[0]) / l]; });
  const c = (i: number, s: number, z: number): P3 => [line[i]![0] + nor[i]![0] * s * t / 2, line[i]![1] + nor[i]![1] * s * t / 2, z * w / 2];
  for (let i = 0; i + 1 < line.length; i++) { const l = Math.hypot(line[i + 1]![0] - line[i]![0], line[i + 1]![1] - line[i]![1]), n0: P3 = [nor[i]![0], nor[i]![1], 0], n1: P3 = [nor[i + 1]![0], nor[i + 1]![1], 0], neg = (n: P3): P3 => [-n[0], -n[1], 0], u: [P2, P2, P2, P2] = [[0, run], [w, run], [w, run + l], [0, run + l]]; o.quad(c(i, 1, 1), c(i, 1, -1), c(i + 1, 1, -1), c(i + 1, 1, 1), u, OLD, [n0, n0, n1, n1], which); o.quad(c(i, -1, -1), c(i, -1, 1), c(i + 1, -1, 1), c(i + 1, -1, -1), u, [0.75, 0.7, 0.66], [neg(n0), neg(n0), neg(n1), neg(n1)], which); o.quad(c(i, -1, 1), c(i, 1, 1), c(i + 1, 1, 1), c(i + 1, -1, 1), u, [1.4, 1.3, 1.2], undefined, which); o.quad(c(i, 1, -1), c(i, -1, -1), c(i + 1, -1, -1), c(i + 1, 1, -1), u, [1.4, 1.3, 1.2], undefined, which); run += l; }
}
const CAGE = { r: 0.44, h: 2.05 };
/** One rib of a hanging cage, 2.05 m from foot to crown. */
function ribMould(): BufferGeometry { const o = new Clay(), l: P2[] = [[0.05, 0.02], [0.24, 0.03], [0.38, 0.1], [0.435, 0.24], [0.44, 0.7], [0.44, 1.3], [0.42, 1.55], [0.34, 1.78], [0.2, 1.93], [0.07, 2.0], [0.05, 2.05]]; strap(o, l, 0.032, 0.011); return o.done(); }
function linkMould(): BufferGeometry { const o = new Clay(), k = 12, m = 5, r = 0.0075, C = (i: number): [P3, P3] => { const a = i / k * TAU, s = Math.sin(a), c = Math.cos(a); return [[s * 0.024, c * 0.024 + Math.sign(Math.round(c * 1e6)) * 0.02, 0], [s, c, 0]]; }, at = (i: number, j: number): [P3, P3] => { const [p, n] = C(i % k), b = j / m * TAU, x = Math.cos(b), z = Math.sin(b), v: P3 = [n[0] * x, n[1] * x, z]; return [[p[0] + v[0] * r, p[1] + v[1] * r, v[2] * r], v]; }; for (let i = 0; i < k; i++) for (let j = 0; j < m; j++) { const a = at(i, j), b = at(i + 1, j), c = at(i + 1, j + 1), d = at(i, j + 1), u = (x: number, y: number): P2 => [x * 0.02, y * 0.01]; o.quad(a[0], b[0], c[0], d[0], [u(i, j), u(i + 1, j), u(i + 1, j + 1), u(i, j + 1)], OLD, [a[1], b[1], c[1], d[1]]); } return o.done(); }
/** Two moulds in one draw: the second is `which` 1. */
function beside(a: BufferGeometry, b: BufferGeometry): BufferGeometry { const g = new BufferGeometry(); for (const k of ['position', 'normal', 'uv', 'tone', 'which']) { const x = a.getAttribute(k), y = b.getAttribute(k); g.setAttribute(k, new Float32BufferAttribute([...x.array, ...(k === 'which' ? Array.from(y.array, () => 1) : y.array)], x.itemSize)); } return g; }
/** A cart's wheel, axle along y, 0.5 m to its rim. */
function wheelMould(): BufferGeometry {
  const o = new Clay(), k = 24, box = (a: number, r0: number, r1: number, w: number, h: number, tint: P3) => { const d: P3 = [Math.sin(a), 0, Math.cos(a)], s: P3 = [d[2], 0, -d[0]], P = (r: number, u: number, y: number): P3 => [d[0] * r + s[0] * u * (r === r1 ? 0.8 : 1), y, d[2] * r + s[2] * u * (r === r1 ? 0.8 : 1)]; for (const [u0, y0, u1, y1] of [[w, -h, w, h], [w, h, -w, h], [-w, h, -w, -h], [-w, -h, w, -h]] as const) o.quad(P(r0, u0, y0), P(r1, u0, y0), P(r1, u1, y1), P(r0, u1, y1), [[0, r0], [0, r1], [0.05, r1], [0.05, r0]], tint); };
  const ring = (r0: number, r1: number, h: number, n: number, tint: P3) => { for (let i = 0; i < n; i++) { const a = i / n * TAU, b = (i + 1) / n * TAU, P = (t: number, r: number, y: number): P3 => [Math.sin(t) * r, y, Math.cos(t) * r], N = (t: number, s: number): P3 => [Math.sin(t) * s, 0, Math.cos(t) * s], seam = i % 4 === 0 ? 0.55 : 1, c = tint.map(x => x * seam) as P3, u = (t: number, r: number): P2 => [r, t * r1]; for (const s of [1, -1]) { const q = [P(a, r0, s * h), P(a, r1, s * h), P(b, r1, s * h), P(b, r0, s * h)] as const, us: [P2, P2, P2, P2] = [u(a, r0), u(a, r1), u(b, r1), u(b, r0)]; if (s > 0) o.quad(q[0], q[1], q[2], q[3], us, c); else o.quad(q[3], q[2], q[1], q[0], [us[3], us[2], us[1], us[0]], c); } o.quad(P(a, r1, -h), P(b, r1, -h), P(b, r1, h), P(a, r1, h), [[0, a * r1], [0, b * r1], [h, b * r1], [h, a * r1]], c, [N(a, 1), N(b, 1), N(b, 1), N(a, 1)]); if (r0 > 0) o.quad(P(b, r0, -h), P(a, r0, -h), P(a, r0, h), P(b, r0, h), [[0, b * r0], [0, a * r0], [h, a * r0], [h, b * r0]], [0.7, 0.66, 0.62], [N(b, -1), N(a, -1), N(a, -1), N(b, -1)]); } };
  ring(0.395, 0.48, 0.032, k, OLD); ring(0, 0.075, 0.1, 12, [0.8, 0.78, 0.75]); for (let i = 0; i < 10; i++) box((i + 0.5) / 10 * TAU, 0.06, 0.41, 0.022, 0.016, i % 3 ? OLD : [0.85, 0.82, 0.8]); return o.done();
}
/** The head of a spear, point up, 0.36 m, its socket at y = 0. */
function spearMould(): BufferGeometry { const o = new Clay(), prof: [number, number, number][] = [[0, 0.019, 0.019], [0.1, 0.013, 0.013], [0.125, 0.02, 0.011], [0.165, 0.042, 0.009], [0.27, 0.026, 0.007], [0.36, 0.001, 0.001]], u = (i: number, x: number): P2 => [x, prof[i]![0]]; for (let i = 0; i < 5; i++) { const m = i < 2 ? 8 : 4, P = (r: number, j: number): P3 => { const [y, w, t] = prof[r]!, a = j / m * TAU; return [Math.cos(a) * w, y, Math.sin(a) * t]; }; for (let j = 0; j < m; j++) o.quad(P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1), [u(i, 0), u(i + 1, 0), u(i + 1, 0.03), u(i, 0.03)], i < 2 ? OLD : [1.7, 1.65, 1.6]); } return o.done(); }
const URN = { n: 6, t: 0.017, prof: [[0, 0.13], [0.03, 0.15], [0.12, 0.17], [0.3, 0.26], [0.46, 0.315], [0.6, 0.325], [0.72, 0.29], [0.8, 0.2], [0.84, 0.145], [0.9, 0.13], [0.96, 0.15], [1, 0.185]] as P2[] };
const urnR = (y: number) => { const p = URN.prof; for (let i = 0; i + 1 < p.length; i++) if (y <= p[i + 1]![0]) { const [y0, r0] = p[i]!, [y1, r1] = p[i + 1]!, t = (y - y0) / (y1 - y0), s = t * t * (3 - 2 * t) * 0.35 + t * 0.65; return r0 + (r1 - r0) * s; } return p.at(-1)![1]; };
/** A sixth of an urn's girth, in three heights. The cracks run round it alike, so any six fit. */
const SHARDS: [number, number, number][] = [[0, 0.37, 0], [0.37, 0.72, 0], [0.72, 1, 0]], jag = (x: number, s: number) => 0.6 * Math.sin(x * 5 + s) + 0.4 * Math.sin(x * 13 + s * 2.3) + 0.25 * Math.sin(x * 29 + s), lie = (a: number, k: number) => (jag(Math.sin(a * URN.n) * 0.4 + Math.cos(a * URN.n) * 0.5, k * 3)) * 0.026;
function shardMould(): BufferGeometry {
  const o = new Clay(), W = TAU / URN.n, A = 4, Y = 4; SHARDS.forEach(([y0, y1, turn], which) => {
    const at = (i: number, j: number, inner: number): { p: P3; n: P3; u: P2 } => { const v = j / Y, raw = y0 + (y1 - y0) * v, side = (i / A - 0.5) * W + turn + jag(raw * 2, 1) * 0.07, low = y0 > 0 ? lie(side, which) : 0, high = y1 < 1 ? lie(side, which + 1) : 0, y = raw + low * (1 - v) + high * v, r = urnR(Math.min(Math.max(y, 0), 1)) - inner * URN.t, e = 0.01, slope = (urnR(Math.min(y + e, 1)) - urnR(Math.max(y - e, 0))) / (2 * e), l = Math.hypot(1, slope), s = inner ? -1 : 1; return { p: [Math.sin(side) * r, y, Math.cos(side) * r], n: [Math.sin(side) / l * s, -slope / l * s, Math.cos(side) / l * s], u: [side * 0.32, y] }; };
    for (let i = 0; i < A; i++) for (let j = 0; j < Y; j++) { const q = [at(i, j, 0), at(i + 1, j, 0), at(i + 1, j + 1, 0), at(i, j + 1, 0)] as const, k = [at(i + 1, j, 1), at(i, j, 1), at(i, j + 1, 1), at(i + 1, j + 1, 1)] as const; for (const [s, tint] of [[q, OLD], [k, [1.5, 1.05, 0.8] as P3]] as const) o.quad(s[0].p, s[1].p, s[2].p, s[3].p, [s[0].u, s[1].u, s[2].u, s[3].u], tint, [s[0].n, s[1].n, s[2].n, s[3].n], which); }
    const rim = (a: { p: P3 }, b: { p: P3 }, c: { p: P3 }, d: { p: P3 }) => o.quad(a.p, b.p, c.p, d.p, [[0, 0], [0.04, 0], [0.04, 0.02], [0, 0.02]], [2, 1.35, 1], undefined, which); for (let i = 0; i < A; i++) { rim(at(i, Y, 0), at(i + 1, Y, 0), at(i + 1, Y, 1), at(i, Y, 1)); rim(at(i + 1, 0, 0), at(i, 0, 0), at(i, 0, 1), at(i + 1, 0, 1)); } for (let j = 0; j < Y; j++) { rim(at(A, j, 0), at(A, j, 1), at(A, j + 1, 1), at(A, j + 1, 0)); rim(at(0, j, 1), at(0, j, 0), at(0, j + 1, 0), at(0, j + 1, 1)); }
  }); return o.done();
}
/** Burial slab, 2 m by 0.9 by 0.15, lying in x and z. 0 and 1: the two parts of its far half. Turned about y they are the other half. `block`: a rough stone, a metre cube to be scaled. */
const SLAB = { l: 1, w: 0.45, t: 0.075 };
function stoneMould(): { g: BufferGeometry; block: BufferGeometry; mid: P2[]; size: P2[] } {
  let o = new Clay(); const r = rng(7), cross = Array.from({ length: 5 }, (_, i): P2 => [i === 0 ? 0 : (r() - 0.35) * 0.16, i / 4 * SLAB.w]), f = (z: number) => { const s = Math.sign(z), a = Math.abs(z) / SLAB.w * 4, i = Math.min(3, Math.floor(a)); return s * (cross[i]![0] + (cross[i + 1]![0] - cross[i]![0]) * (a - i)); };
  const midline: P2[] = [[f(-0.09), -0.09], [-0.24, -0.02], [-0.45, 0.09], [-0.66, 0.02], [-0.84, 0.13], [-1, 0.08]], edge = (z0: number, z1: number, n: number): P2[] => Array.from({ length: n - 1 }, (_, i) => [-1 + r() * 0.008, z0 + (z1 - z0) * (i + 1) / n]), long = (z: number): P2[] => [[-0.99, z * 0.98], [-0.7, z * (1 - r() * 0.012)], [-0.4, z], [-0.15, z * (1 - r() * 0.015)]];
  const crackDown = (z0: number, z1: number): P2[] => cross.map(([, z]) => z).flatMap(z => [z, -z]).filter(z => z > Math.min(z0, z1) + 1e-4 && z < Math.max(z0, z1) - 1e-4).sort((a, b) => z1 > z0 ? a - b : b - a).map((z): P2 => [f(z), z]);
  // Clockwise seen from above. A point is `cut` when the side that starts there is a crack.
  type C = { p: P2; cut: boolean }; const outer = (ps: P2[]): C[] => ps.map(p => ({ p, cut: false })), broke = (ps: P2[]): C[] => ps.map(p => ({ p, cut: true }));
  const P: C[] = [...outer([...edge(0.08, -SLAB.w, 3)]), ...outer(long(-SLAB.w)), ...broke([[f(-SLAB.w), -SLAB.w], ...crackDown(-SLAB.w, -0.09), ...midline.slice(0, 5)]), ...outer([midline[5]!])], Q: C[] = [...broke([...midline].reverse()), ...broke(crackDown(-0.09, SLAB.w)), ...outer([[f(SLAB.w), SLAB.w], ...long(SLAB.w).reverse()]), ...outer(edge(SLAB.w, 0.08, 3))];
  const mid: P2[] = [], size: P2[] = []; const slab = (ring: C[], which: number, T: number, B: number) => {
    const n = ring.length, xs = ring.map(c => c.p[0]), zs = ring.map(c => c.p[1]), cx = (Math.min(...xs) + Math.max(...xs)) / 2, cz = (Math.min(...zs) + Math.max(...zs)) / 2; mid[which] = [cx, cz]; size[which] = [(Math.max(...xs) - Math.min(...xs)) / 2, (Math.max(...zs) - Math.min(...zs)) / 2];
    // The outer edges are worn round; the cracks are sharp.
    const inset = ring.map((c, i): P2 => { const a = ring[(i + n - 1) % n]!, b = ring[(i + 1) % n]!; let x = c.p[0], z = c.p[1]; const push = (p: P2, q: P2) => { const dx = q[0] - p[0], dz = q[1] - p[1], l = Math.hypot(dx, dz) || 1; x -= dz / l * B; z += dx / l * B; }; if (!c.cut) push(c.p, b.p); if (!a.cut) push(a.p, c.p); return [x, z]; }), top = ring.map((_, i): P3 => [inset[i]![0], T, inset[i]![1]]), hi = ring.map((c): P3 => [c.p[0], T - B, c.p[1]]), lo = ring.map((c): P3 => [c.p[0], -T, c.p[1]]);
    const faces = ShapeUtils.triangulateShape(inset.map(p => new Vector2(p[0], p[1])), []), u = (p: P3): P2 => [p[0], p[2]]; for (const [a, b, c] of faces as [number, number, number][]) { const t = [top[a]!, top[b]!, top[c]!] as const, up = (t[1][2] - t[0][2]) * (t[2][0] - t[0][0]) - (t[1][0] - t[0][0]) * (t[2][2] - t[0][2]) > 0, [x, y, z] = up ? t : [t[0], t[2], t[1]]; o.tri(x, y, z, [u(x), u(y), u(z)], OLD, undefined, which); const l = [lo[a]!, lo[b]!, lo[c]!] as const, [d, e, g] = up ? [l[0], l[2], l[1]] : l; o.tri(d, e, g, [u(d), u(e), u(g)], [0.7, 0.7, 0.7], undefined, which); }
    let run = 0; for (let i = 0; i < n; i++) { const j = (i + 1) % n, cut = ring[i]!.cut, l = Math.hypot(hi[j]![0] - hi[i]![0], hi[j]![2] - hi[i]![2]), q = (d: number, y: number): P2 => [run + d, y]; const face = (a: P3, b: P3, c: P3, d: P3, uvs: [P2, P2, P2, P2], tint: P3) => o.quad(a, b, c, d, uvs, tint, undefined, which), mk: P3 = cut ? [1.55, 1.5, 1.42] : OLD; face(hi[j]!, hi[i]!, top[i]!, top[j]!, [q(l, 0), q(0, 0), q(0, B), q(l, B)], cut ? mk : [1.2, 1.18, 1.14]); face(lo[j]!, lo[i]!, hi[i]!, hi[j]!, [q(l, -2 * T), q(0, -2 * T), q(0, 0), q(l, 0)], mk); run += l; }
  }; slab(P, 0, SLAB.t, 0.018); slab(Q, 1, SLAB.t, 0.018);
  const g = o.done(); o = new Clay(); const k = rng(3), B: P2[] = [[-0.5, 0.5], [-0.5, 0], [-0.5, -0.5], [0, -0.5], [0.5, -0.5], [0.5, 0], [0.5, 0.5], [0, 0.5]]; slab(outer(B.map(([x, z]): P2 => [x * (1 - k() * 0.05), z * (1 - k() * 0.06)])), 0, 0.5, 0.05); return { g, block: o.done(), mid, size };
}

// ---- what they are made of ----
/** A scan on the piece's own surface, laid by its uv in metres, under the colour each part was given. `which` picks one of several shapes that share a draw call. */
function stuff(scan: Scanned, o: { base: number; worn: number; size: number; deep: number; rough: number; metal?: number; rust?: number; painted?: boolean }): MeshStandardNodeMaterial {
  const m = new MeshStandardNodeMaterial(), mine = attribute('mine', 'vec4'), turned = mine.x.greaterThan(7.5), way = select(turned, -1, 1), t = uv().mul(way).add(mine.yz), slow = grain(vec3(t.mul(5), mine.y.mul(9)) as N) as N, q = readScan(scan, vec3(t, 0), vec3(0, 0, 1), slow, o.size);
  const lum = q.c.dot(vec3(0.3, 0.59, 0.11)), base = mix(color(o.base), color(o.worn), smoothstep(0.35, 0.8, slow)), rust = o.rust ? smoothstep(0.42, 0.7, slow.add(lum.sub(1).mul(-0.35))).mul(o.rust) : float(0);
  m.positionNode = select(attribute('which', 'float').sub(select(turned, mine.x.sub(8), mine.x)).abs().lessThan(0.5), positionLocal, vec3(0, -900, 0)); m.colorNode = mix(base, color(0x54270f), rust).mul(mix(vec3(lum), q.c, 0.45)).mul(attribute('tone', 'vec3')).mul(mine.w);
  if (o.painted) { // Black bands and a running zigzag, worn thin.
    const h = uv().y, band = (a: number, b: number) => smoothstep(a, a + 0.004, h).mul(float(1).sub(smoothstep(b - 0.004, b, h))), zig = uv().x.mul(12 / (TAU / 6 * 0.32) / 3).fract().sub(0.5).abs().mul(0.1).add(0.485), line = float(1).sub(smoothstep(0.008, 0.012, h.sub(zig).abs())); m.colorNode = (m.colorNode as N).mul(mix(1, 0.22, max(max(band(0.575, 0.61), band(0.44, 0.458)), max(line, max(band(0.71, 0.72), band(0.93, 1.1)))).mul(smoothstep(0.25, 0.42, slow)).mul(smoothstep(0.1, 0.3, attribute('tone', 'vec3').x.sub(1.3).abs())))); }
  m.normalNode = TBN.mul(vec3(q.g.xy.mul(way).mul(-o.deep), 1)).normalize(); m.roughnessNode = mix(float(o.rough), q.r, 0.55).add(rust.mul(0.25)).clamp(0.2, 1); m.metalnessNode = float(o.metal ?? 0).mul(float(1).sub(rust.mul(0.85))); return m;
}
type Mould = 'plank' | 'pole' | 'stave' | 'wheel' | 'hoop' | 'rib' | 'spear' | 'shard' | 'stone' | 'block' | 'sword' | 'shield';
interface Cast { geo: BufferGeometry; mat: MeshStandardNodeMaterial }
let casts: Map<Mould, Cast> | null = null, slabs: { mid: P2[]; size: P2[] }, swordBox: { half: V3; mid: V3; up: 'x' | 'y' | 'z' } = { half: { x: 0.1, y: 0.5, z: 0.02 }, mid: { x: 0, y: 0, z: 0 }, up: 'y' }, asked: Promise<void> | null = null;
async function pour(): Promise<void> {
  const url = (p: string) => new URL(`assets/${p}`, new URL(import.meta.env.BASE_URL, globalThis.document?.baseURI ?? 'http://localhost/')).href, load = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), pic = async (p: string, srgb = false) => { const t: Texture = await new TextureLoader().loadAsync(url(p)); t.flipY = false; if (srgb) t.colorSpace = SRGBColorSpace; t.anisotropy = 4; return t; };
  const got = await Promise.all([load.loadAsync(url('weapon/corpse-sword.glb')), load.loadAsync(url('horde/shield.glb')), pic('horde/shield-c.webp', true), pic('horde/shield-n.webp')]).catch((e: unknown) => { console.warn('scenery: the weapons of the racks could not be fetched', e); return null; }); cast(got && dress(got)); }
function dress([sw, sh, sc, sn]: [{ scene: Object3D }, { scene: Object3D }, Texture, Texture]): { sword: Cast; shield: Cast } {
  const meshOf = (o: Object3D) => { let m!: Mesh; o.updateMatrixWorld(true); o.traverse(x => { if ((x as Mesh).isMesh) m = x as Mesh; }); const g = m.geometry.clone(); for (const k of ['position', 'normal'] as const) { const a = g.attributes[k]!, f = new Float32Array(a.count * 3); for (let i = 0; i < a.count; i++) f.set([a.getX(i), a.getY(i), a.getZ(i)], i * 3); g.setAttribute(k, new Float32BufferAttribute(f, 3)); } g.applyMatrix4(m.matrixWorld); return { g, m: m.material as MeshStandardMaterial }; };
  const plain = (g: BufferGeometry) => { g.setAttribute('which', new Float32BufferAttribute(new Float32Array(g.attributes.position!.count), 1)); return g; }, sword = meshOf(sw.scene), shield = meshOf(sh.scene); sword.g.computeBoundingBox(); const bb = sword.g.boundingBox!, d = bb.getSize(new Vector3()), c = bb.getCenter(new Vector3()); swordBox = { half: { x: d.x / 2, y: d.y / 2, z: d.z / 2 }, mid: { x: c.x, y: c.y, z: c.z }, up: d.x > d.y && d.x > d.z ? 'x' : d.y > d.z ? 'y' : 'z' };
  const steel = new MeshStandardNodeMaterial({ map: sword.m.map, normalMap: sword.m.normalMap, roughnessMap: sword.m.roughnessMap, metalnessMap: sword.m.metalnessMap, metalness: 1, roughness: 1 }), front = new MeshStandardNodeMaterial({ roughness: 0.8 }), n: N = texture(sn, uv()), xy = n.xy.mul(2).sub(1); front.colorNode = texture(sc, uv()).rgb.mul(vec3(0.62, 0.55, 0.48)); front.normalNode = TBN.mul(vec3(xy, max(float(1).sub(xy.dot(xy)), 0.05).sqrt())).normalize(); front.roughnessNode = n.z; front.metalnessNode = select(uv().x.greaterThan(0.5), 0.6, 0); return { sword: { geo: plain(sword.g), mat: steel }, shield: { geo: plain(shield.g), mat: front } };
}
function cast(arms: { sword: Cast; shield: Cast } | null): void {
  const stone = stoneMould(); slabs = stone; const wood = stuff('wood', { base: 0x4a3526, worn: 0x75604b, size: 1.1, deep: 1.7, rough: 0.82 }), oak = stuff('wood', { base: 0x3c2617, worn: 0x5e432c, size: 0.9, deep: 1.5, rough: 0.7 }), iron = stuff('iron', { base: 0x3b3835, worn: 0x55504a, size: 0.7, deep: 1.6, rough: 0.55, metal: 0.8, rust: 0.9 }), clay = stuff('masonry', { base: 0x6e4630, worn: 0x8a6045, size: 0.8, deep: 0.8, rough: 0.7, painted: true }), rock = stuff('masonry', { base: 0x5d564f, worn: 0x857b6e, size: 1.5, deep: 1.5, rough: 0.88 });
  casts = new Map<Mould, Cast>([['plank', { geo: plankMould(), mat: wood }], ['pole', { geo: poleMould(), mat: wood }], ['stave', { geo: staveMould(), mat: oak }], ['wheel', { geo: wheelMould(), mat: wood }], ['hoop', { geo: hoopMould(), mat: iron }], ['rib', { geo: beside(ribMould(), linkMould()), mat: iron }], ['spear', { geo: spearMould(), mat: iron }], ['shard', { geo: shardMould(), mat: clay }], ['stone', { geo: stone.g, mat: rock }], ['block', { geo: stone.block, mat: rock }], ['sword', arms?.sword ?? { geo: spearMould(), mat: iron }], ['shield', arms?.shield ?? { geo: spearMould(), mat: iron }]]);
}

// ---- how they are put together ----
/** Exported for the test: every mould of the far halves must meet its own turned self. */
export const plankHalf = (): BufferGeometry => plankMould();
/** One piece in the picture. `which`: the shape within its mould, and 8 more for a half that was turned about. `m`: from the frame of its chunk. */
interface Bit { mould: Mould; which: number; m: Matrix4; tint: number; row: number; /** Its box among those that throw the shadows, or -1. */ dark: number; /** Where on the scan it was cut from: the two halves of a board share it. */ from: P2; }
/** What stays in one lump when the thing goes. `m`: in the frame of the thing. */
interface Chunk { m: Matrix4; shape: Piece['shape']; h: V3; dense: number; bits: Bit[]; id: number; at: Matrix4; light: number }
interface Thing { place: Place; m: Matrix4; chunks: Chunk[]; box: { c: V3; h: V3 }; tough: number; state: 'whole' | 'falling' | 'broken'; body: number; was: number; age: number; solid: string; /** Somebody hangs on it. */ taken?: boolean; /** The way a pier goes over. */ way?: { x: number; z: number } }
const M = (x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) => new Matrix4().compose(new Vector3(x, y, z), new Quaternion().setFromEuler(new Euler(rx, ry, rz)), new Vector3(sx, sy, sz));
/** Turns x to run from a to b. `roll` turns it about itself. */
const along = (a: V3, b: V3, roll = 0) => { const d = new Vector3(b.x - a.x, b.y - a.y, b.z - a.z), l = d.length(); return { l, m: new Matrix4().compose(new Vector3((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2), new Quaternion().setFromUnitVectors(new Vector3(1, 0, 0), d.divideScalar(l)).multiply(new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), roll)), new Vector3(1, 1, 1)) }; };
const V = (x: number, y: number, z: number): V3 => ({ x, y, z }), FLIP = M(0, 0, 0, 0, Math.PI, 0), UPRIGHT = M(0, 0, 0, 0, 0, -Math.PI / 2);
class Maker {
  chunks: Chunk[] = []; readonly r: () => number; constructor(seed: number) { this.r = rng(seed); }
  add(m: Matrix4, shape: Piece['shape'], h: V3, bits: [Mould, number, Matrix4, number?][], dense = 0.35, light = 1, from: P2 = [this.r() * 3, this.r() * 3]): void { this.chunks.push({ m, shape, h, dense, light, id: -1, at: m.clone(), bits: bits.map(([mould, which, k, tint]) => ({ mould, which, m: k, tint: tint ?? 0.8 + this.r() * 0.4, row: -1, dark: -1, from })) }); }
  /** A board from a to b, `t` thick and `w` wide. `snap`: how likely it is to break across. */
  plank(a: V3, b: V3, t: number, w: number, snap = 0.6, roll = 0): void {
    const { l, m } = along(a, b, roll), tint = 0.72 + this.r() * 0.5, S = M(0, 0, 0, 0, 0, 0, l, t / 0.03, w / 0.16), halves = [S, FLIP.clone().multiply(S)], from: P2 = [this.r() * 3, this.r() * 3];
    if (this.r() > snap) this.add(m, 'box', V(l / 2, t / 2, w / 2), halves.map((k, i) => ['plank', i * 8, k, tint]), 0.6, 1, from); else halves.forEach((k, i) => { const x = (i ? 1 : -1) * l / 4; this.add(m.clone().multiply(M(x, 0, 0)), 'box', V(l / 4, t / 2, w / 2), [['plank', i * 8, M(-x, 0, 0).multiply(k), tint]], 0.35, 1, from); });
  }
  /** A pole from a to b, `r` its radius. `sharp`: 1 for the end at a. `head`: a spear's, at b. */
  pole(a: V3, b: V3, r: number, o: { snap?: number; sharp?: boolean; head?: boolean } = {}): void {
    const { l, m } = along(a, b, this.r() * 6), tint = 0.75 + this.r() * 0.45, S = M(0, 0, 0, 0, 0, 0, l, r / 0.025, r / 0.025), up = m.clone().multiply(UPRIGHT), inv = UPRIGHT.clone().invert(), near: [Mould, number, Matrix4, number] = ['pole', o.sharp ? 1 : 0, inv.clone().multiply(S), tint], from: P2 = [this.r() * 3, this.r() * 3], far: [Mould, number, Matrix4, number] = ['pole', 8, inv.clone().multiply(FLIP).multiply(S), tint], tip: [Mould, number, Matrix4, number] = ['spear', 0, M(0, l / 2 - 0.05, 0), 1];
    if (this.r() > (o.snap ?? 0.5)) this.add(up, 'rod', V(r, l / 2, r), o.head ? [near, far, tip] : [near, far], 0.35, 1, from); else for (const [k, y] of [[near, -1], [far, 1]] as const) this.add(up.clone().multiply(M(0, y * l / 4, 0)), 'rod', V(r, l / 4, r), [[k[0], k[1], M(0, -y * l / 4, 0).multiply(k[2]), tint], ...(o.head && y > 0 ? [['spear', 0, M(0, l / 4 - 0.05, 0), 1] as [Mould, number, Matrix4, number]] : [])], 0.35, 1, from);
  }
  hoop(m: Matrix4, r: number, w: number, tint = 1): void { this.add(m, 'disc', V(r, w / 2, r), [['hoop', 0, M(0, 0, 0, 0, 0, 0, r, w, r), tint]], 0.5); }
  stone(which: 0 | 1, turned: boolean, y: number): void { const [x, z] = slabs.mid[which]!, h = slabs.size[which]!, base = M(0, y, 0, 0, turned ? Math.PI : 0, 0); this.add(base.clone().multiply(M(x, 0, z)), 'box', V(h[0] * 0.92, SLAB.t, h[1] * 0.92), [['stone', turned ? which + 8 : which, M(-x, 0, -z), 1]], 2.4, 0.5, [0.7, 1.9]); }
  block(m: Matrix4, h: V3, dark = 1): void { this.add(m, 'box', h, [['block', 0, M(0, 0, 0, 0, 0, 0, h.x * 2, h.y * 2, h.z * 2), dark * (0.8 + this.r() * 0.4)]], 2.4, 0.35); }
}
/** Builds one, and says how large it stands. */
function build(kind: Kind, seed: number): { chunks: Chunk[]; box: { c: V3; h: V3 }; tough: number } {
  const k = new Maker(seed), r = k.r, j = (a: number) => (r() - 0.5) * a;
  switch (kind) {
    case 'barrel': {
      for (let i = 0; i < STAVES; i++) { const turn = M(0, 0.5, 0, 0, i / STAVES * TAU, 0), whole = r() < 0.55, tint = 0.75 + r() * 0.45, rr = BARREL.r - 0.02, down = M(0, 0, 0, 0, 0, Math.PI), from: P2 = [r() * 3, r() * 3]; if (whole) k.add(turn.clone().multiply(M(0, 0, rr)), 'box', V(0.07, 0.48, 0.02), [['stave', 0, M(0, 0, -rr), tint], ['stave', 8, M(0, 0, -rr).multiply(down), tint]], 0.35, 1, from); else for (const s of [1, -1]) k.add(turn.clone().multiply(M(0, s * 0.25, rr - 0.02)), 'box', V(0.07, 0.23, 0.02), [['stave', s > 0 ? 0 : 8, s > 0 ? M(0, -0.25, 0.02 - rr) : M(0, 0.25, 0.02 - rr).multiply(down), tint]], 0.35, 1, from); }
      for (const [y, R] of [[0.06, 0.3], [0.27, 0.347], [0.73, 0.347], [0.94, 0.3]] as const) k.hoop(M(0, y, 0), R, 0.045); for (const y of [0.045, 0.955]) for (let i = 0; i < 4; i++) { const x = (i - 1.5) * 0.132, l = Math.sqrt(0.266 ** 2 - (Math.abs(x) + 0.03) ** 2); k.plank(V(x, y, -l), V(x, y, l), 0.02, 0.13, 0.3); } return { chunks: k.chunks, box: { c: V(0, 0.5, 0), h: V(0.36, 0.5, 0.36) }, tough: 2 };
    }
    case 'rack': {
      const W = 1.15; for (const s of [-1, 1]) { k.plank(V(s * W, 0, 0.34), V(s * W, 1.62, -0.02), 0.07, 0.09, 0.8); k.plank(V(s * W, 0, -0.4), V(s * W, 1.3, 0), 0.06, 0.08, 0.8); k.plank(V(s * W, 0.3, 0.3), V(s * W, 0.3, -0.3), 0.045, 0.07, 0.4); } k.plank(V(-W - 0.12, 1.42, 0.07), V(W + 0.12, 1.42, 0.07), 0.045, 0.11, 1, Math.PI / 2); k.plank(V(-W - 0.1, 0.46, 0.27), V(W + 0.1, 0.46, 0.27), 0.045, 0.1, 1, Math.PI / 2); k.plank(V(-W, 0.05, 0.38), V(W, 0.05, 0.38), 0.05, 0.14, 0.6);
      for (const x of [-0.98, -0.78, -0.3, 0.32, 0.98]) k.pole(V(x + j(0.05), 0.07, 0.42), V(x + j(0.12), 2.05 + j(0.25), 0.02 + j(0.03)), 0.015, { snap: 0.45, head: true }); const b = swordBox, long = Math.max(b.half.x, b.half.y, b.half.z), point = b.up === 'y' ? M(0, 0, 0) : b.up === 'x' ? M(0, 0, 0, 0, 0, Math.PI / 2) : M(0, 0, 0, -Math.PI / 2, 0, 0);
      for (const x of [-0.55, 0.06, 0.58]) k.add(M(x + j(0.04), 0.09 + long, 0.36 - long * 0.18, -0.2, j(0.3), j(0.08)).multiply(point), 'box', V(Math.max(b.half.x, 0.012), Math.max(b.half.y, 0.012), Math.max(b.half.z, 0.012)), [['sword', 0, M(-b.mid.x, -b.mid.y, -b.mid.z), 1]], 1.6); for (const x of [-0.12, 0.76]) k.add(M(x, 0.8, 0.47 + j(0.02), -0.26, j(0.2), j(0.14)), 'box', V(0.26, 0.68, 0.035), [['shield', 0, M(0, 0, 0), 1]], 0.7);
      return { chunks: k.chunks, box: { c: V(0, 0.9, 0.08), h: V(1.25, 0.9, 0.42) }, tough: 2.5 };
    }
    case 'cart': {
      for (let i = 0; i < 6; i++) { const z = (i - 2.5) * 0.175; k.plank(V(-1.05 + j(0.05), 0.72, z), V(1.05 + j(0.05), 0.72, z), 0.032, 0.168, 0.8); } for (const s of [-1, 1]) { k.plank(V(-1.1, 0.67, s * 0.42), V(1.1, 0.67, s * 0.42), 0.075, 0.075, 0.6); for (const y of [0.86, 1.05]) k.plank(V(-1.08, y, s * (0.53 + (y - 0.7) * 0.22)), V(1.06, y + j(0.03), s * (0.53 + (y - 0.7) * 0.22)), 0.026, 0.15, 0.85, Math.PI / 2 - s * 0.2); for (const x of [-0.95, 0, 0.95]) k.plank(V(x, 0.62, s * 0.55), V(x, 1.16, s * 0.66), 0.04, 0.06, 0.4); k.pole(V(1, 0.66, s * 0.36), V(2.55, 0.62 + j(0.1), s * 0.33), 0.032, { snap: 0.9 }); k.add(M(-0.12, 0.5, s * 0.72, Math.PI / 2, 0, 0), 'disc', V(0.5, 0.035, 0.5), [['wheel', 0, M(0, 0, 0, 0, r() * 6, 0), 1], ['hoop', 0, M(0, 0, 0, 0, 0, 0, 0.482, 0.07, 0.482), 1]], 0.7, 0.7); }
      for (const x of [-1.06, 1.06]) for (const y of [0.86, 1.05]) if (x < 0 || y < 1) k.plank(V(x, y, -0.55), V(x, y, 0.55), 0.026, 0.15, 0.6, Math.PI / 2); k.pole(V(-0.12, 0.5, -0.8), V(-0.12, 0.5, 0.8), 0.036, { snap: 1 }); return { chunks: k.chunks, box: { c: V(0, 0.6, 0), h: V(1.1, 0.56, 0.78) }, tough: 3 };
    }
    case 'cage': {
      const floor = -CAGE.h; for (let i = 0; i < 10; i++) k.add(M(0, floor, 0, 0, i / 10 * TAU, 0).multiply(M(0.36, 1.02, 0)), 'box', V(0.09, 0.98, 0.016), [['rib', 0, M(-0.36, -1.02, 0), 0.8 + r() * 0.4]], 2); for (const y of [0.26, 0.75, 1.28]) k.hoop(M(0, floor + y, 0), CAGE.r + 0.003, 0.05, 1.1); k.hoop(M(0, floor + 1.99, 0), 0.085, 0.09); for (let i = 0; i < 4; i++) { const x = (i - 1.5) * 0.2, l = Math.sqrt(0.41 ** 2 - (Math.abs(x) + 0.03) ** 2); k.plank(V(x, floor + 0.12, -l), V(x, floor + 0.12, l), 0.025, 0.19, 0.5); } return { chunks: k.chunks, box: { c: V(0, floor / 2, 0), h: V(0.46, 1.02, 0.46) }, tough: 2 };
    }
    case 'urn': SHARDS.forEach(([y0, y1, turn], which) => { for (let i = 0; i < URN.n; i++) { const y = (y0 + y1) / 2, R = urnR(y), a = turn, c = M(Math.sin(a) * R * 0.9, y, Math.cos(a) * R * 0.9, 0, a, 0); k.add(M(0, 0, 0, 0, i / URN.n * TAU, 0).multiply(c), 'box', V(R * 0.45, (y1 - y0) / 2, 0.03), [['shard', which, c.clone().invert(), 1]], 1.2, 1.1, [i * TAU / URN.n * 0.32, 0.4]); } }); return { chunks: k.chunks, box: { c: V(0, 0.5, 0), h: V(0.32, 0.5, 0.32) }, tough: 1.5 };
    case 'slab': { const y = 0.42; for (const s of [-1, 1]) k.block(M(s * 0.68, 0.17, j(0.05), 0, j(0.12), 0), V(0.17, 0.17, 0.36)); for (const turned of [false, true]) for (const w of [0, 1] as const) k.stone(w, turned, y); return { chunks: k.chunks, box: { c: V(0, 0.25, 0), h: V(1, 0.25, 0.45) }, tough: 5 }; }
    case 'pier': { // Two stones to a course, laid across each other, on a broad foot; its top was broken long ago.
      k.block(M(0, 0.14, 0, 0, j(0.06), 0), V(0.56, 0.16, 0.56), 0.7); let y = 0.3; for (let i = 0; i < 8; i++) { const tall = 0.265 + j(0.05), a = i % 2 * Math.PI / 2 + j(0.05); for (const s of [-1, 1]) if (i < 7 || s > 0) k.block(M(0, y + tall, 0, 0, a, 0).multiply(M(s * 0.212, 0, j(0.03))), V(0.207, tall - 0.006, 0.42 + j(0.03)), 0.7); y += tall * 2; }
      return { chunks: k.chunks, box: { c: V(0, 2.4, 0), h: V(0.45, 2.4, 0.5) }, tough: Infinity };
    }
    case 'stake': { const l = 0.24 + j(0.2), a = r() * TAU; k.pole(V(Math.sin(a) * l, 1.75 + j(0.3), Math.cos(a) * l), V(0, -0.15, 0), 0.048, { snap: 1, sharp: true }); return { chunks: k.chunks, box: { c: V(0, 0.8, 0), h: V(0.14, 0.85, 0.14) }, tough: 1.5 }; }
    case 'barricade': {
      k.pole(V(-1.3, 0.62, 0), V(1.3, 0.66, 0), 0.062, { snap: 1 }); for (let i = 0; i < 6; i++) { const x = -1.05 + i * 0.42 + j(0.1), s = i % 2 ? 1 : -1, top = 1.35 + j(0.25); k.pole(V(x + j(0.2), top, s * (0.72 + j(0.12))), V(x + j(0.12), 0, -s * 0.6), 0.036, { snap: 0.7, sharp: true }); } for (let i = 0; i < 2; i++) { const s = i ? 1 : -1; k.plank(V(-1.1 + j(0.2), 0.3 + j(0.2), s * 0.36), V(1.1 + j(0.2), 0.42 + j(0.4), s * 0.34), 0.03, 0.15, 1, Math.PI / 2 + s * 0.75); } return { chunks: k.chunks, box: { c: V(0, 0.6, 0), h: V(1.3, 0.6, 0.55) }, tough: 2.5 };
    }
  }
}
/** Splinters, grit and shards too small to be worth working out: they fly, fall and lie. */
interface Chip { bit: Bit; p: Vector3; v: Vector3; a: Vector3; q: Quaternion; w: number; s: Vector3; floor: number; still: boolean }
const CHIP: Record<Kind, [Mould, number, number]> = { rack: ['pole', 0, 22], barrel: ['pole', 0, 18], cart: ['pole', 0, 26], barricade: ['pole', 0, 20], stake: ['pole', 0, 8], cage: ['rib', 1, 0], urn: ['block', 0, 10], slab: ['block', 0, 12], pier: ['block', 0, 24] };
const LINKS = 0.062;
/** Whatever is as good as a box throws a box's shadow, all of them in one draw. A wheel, a hoop and a cage have holes in them, so they throw their own. */
const BOXED = new Set<Mould>(['plank', 'pole', 'stave', 'spear', 'shard', 'stone', 'block', 'sword', 'shield']);
/** The box about each shape of a mould, as a unit cube is to be laid. */
function boxes(g: BufferGeometry): Matrix4[] {
  const p = g.getAttribute('position'), w = g.getAttribute('which'), lo: Vector3[] = [], hi: Vector3[] = [], v = new Vector3(); for (let i = 0; i < p.count; i++) { const k = Math.round(w.getX(i)); (lo[k] ??= new Vector3(1e9, 1e9, 1e9)).min(v.fromBufferAttribute(p, i)); (hi[k] ??= new Vector3(-1e9, -1e9, -1e9)).max(v); }
  return lo.map((a, k) => { const b = hi[k]!; return M((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2, 0, 0, 0, b.x - a.x, b.y - a.y, b.z - a.z); });
}

export class Scenery {
  /** Loads the surfaces and models. Once, before the first is built. */
  static load(): Promise<void> { return asked ??= pour(); }
  /** How far the rules have a pier fallen, 0 to 1: a blow stops the world and not this picture, and the men under it must die as it lands. */ fallen: ((i: number) => number) | null = null;
  /** What burst since the last `update`. */
  readonly bursts: Burst[] = [];
  private things: Thing[] = []; readonly meshes = new Map<Mould, InstancedMesh>(); private chips: { thing: Thing; list: Chip[] }[] = []; private live = new Set<Chunk>(); private flying: Chip[] = []; private scene: Scene; private wreck: Tumbler; private seven = new Float64Array(7); private r = rng(99); private pending: Burst[] = [];
  constructor(scene: Scene, wreck: Tumbler, places: Place[]) {
    if (!casts) throw new Error('scenery: await Scenery.load() first'); this.scene = scene; this.wreck = wreck; const rows = new Map<Mould, Bit[]>(), give = (b: Bit) => { const l = rows.get(b.mould) ?? []; rows.set(b.mould, l); b.row = l.length; l.push(b); };
    places.forEach((place, i) => {
      const { chunks, box, tough } = build(place.kind, i * 131 + 7), s = place.size ?? 1, m = M(place.x, place.y, place.z, 0, place.yaw, 0, s, s, s);
      if (place.kind === 'cage') { // The chain runs up from the crown of the cage to its hook.
        const drop = 1.1, n = Math.round(drop / LINKS); for (const c of chunks) c.m.premultiply(M(0, -drop, 0)); box.c.y -= drop; for (let l = 0; l < n; l++) { const lm = M(0, -(l + 0.5) * LINKS, 0, 0, l % 2 * Math.PI / 2 + 0.2, 0); chunks.push({ m: lm, at: lm.clone(), shape: 'rod', h: V(0.012, 0.04, 0.012), dense: 3, light: 0.8, id: -1, bits: [{ mould: 'rib', which: 1, m: new Matrix4(), tint: 1, row: -1, dark: -1, from: [l * 0.37, l * 0.11] }] }); } }
      const t: Thing = { place, m, chunks, box, tough, state: 'whole', body: -1, was: 0, age: 0, solid: `scenery-${i}` }; this.things.push(t); for (const c of chunks) for (const b of c.bits) give(b);
      const [mould, which, count] = CHIP[place.kind], list: Chip[] = Array.from({ length: count }, () => { const bit: Bit = { mould, which, m: new Matrix4(), tint: mould === 'block' ? place.kind === 'urn' ? 0.9 : 1.2 : 1.7, row: -1, dark: -1, from: [this.r() * 3, this.r() * 3] }; give(bit); return { bit, p: new Vector3(), v: new Vector3(), a: new Vector3(), q: new Quaternion(), w: 0, s: new Vector3(), floor: place.y, still: true }; }); this.chips.push({ thing: t, list });
      wreck.stand(t.solid, this.world(t, box.c), V(box.h.x * s * 0.9, box.h.y * s * 0.94, box.h.z * s * 0.8), place.yaw);
    });
    const dark: Bit[] = []; for (const [mould, list] of rows) { const { geo, mat } = casts.get(mould)!, g = geo.clone(), mine = new InstancedBufferAttribute(new Float32Array(list.length * 4), 4), mesh = new InstancedMesh(g, mat, list.length); list.forEach((b, i) => { mine.setXYZW(i, b.which, b.from[0], b.from[1], b.tint); mesh.setMatrixAt(i, GONE); if (BOXED.has(mould)) dark.push(b); }); g.setAttribute('mine', mine); mesh.castShadow = !BOXED.has(mould); if (!mesh.castShadow) this.box.set(mould, boxes(geo)); mesh.receiveShadow = true; mesh.frustumCulled = false; mesh.name = `scenery-${mould}`; scene.add(mesh); this.meshes.set(mould, mesh); }
    this.shade = new InstancedMesh(new BoxGeometry(), new MeshBasicNodeMaterial(), Math.max(1, dark.length)); this.shade.setMatrixAt(0, GONE); dark.forEach((b, i) => { b.dark = i; this.shade.setMatrixAt(i, GONE); }); this.shade.name = 'scenery-shade'; this.shade.layers.set(SUN); this.shade.castShadow = true; this.shade.frustumCulled = false; scene.add(this.shade);
    const w = new Matrix4(); for (const t of this.things) for (const c of t.chunks) { c.at.multiplyMatrices(t.m, c.m); this.show(c, w); }
  }
  private world(t: Thing, p: V3): V3 { const v = new Vector3(p.x, p.y, p.z).applyMatrix4(t.m); return { x: v.x, y: v.y, z: v.z }; }
  /** Where the lens stands. What flies past it closer than this is left out: a stave a hand from the glass is a black wall. */ lens = new Vector3(0, -99, 0);
  /** All the boxes that only the sun sees. */ private shade: InstancedMesh; private box = new Map<Mould, Matrix4[]>(); private laid = new Matrix4();
  private put(b: Bit, m: Matrix4) { const o = this.meshes.get(b.mould)!; o.setMatrixAt(b.row, m); o.instanceMatrix.needsUpdate = true; if (b.dark >= 0) { this.shade.setMatrixAt(b.dark, m === GONE ? m : this.laid.multiplyMatrices(m, this.box.get(b.mould)![b.which % 8]!)); this.shade.instanceMatrix.needsUpdate = true; } }
  private near(m: Matrix4) { const e = m.elements, l = this.lens; return Math.hypot(e[12]! - l.x, e[13]! - l.y, e[14]! - l.z) < 1.4; }
  private show(c: Chunk, w = new Matrix4(), loose = false): void { if (loose && this.near(c.at)) { for (const b of c.bits) this.put(b, GONE); return; } for (const b of c.bits) this.put(b, w.multiplyMatrices(c.at, b.m)); }
  /** How far a point is outside a thing that still stands. */
  private apart(t: Thing, p: V3): number { const s = t.place.size ?? 1, c = this.world(t, t.box.c), x = p.x - c.x, z = p.z - c.z, k = Math.cos(t.place.yaw), n = Math.sin(t.place.yaw), out = (a: number, h: number) => Math.max(0, Math.abs(a) - h * s); return Math.hypot(out(x * k - z * n, t.box.h.x), out(p.y - c.y, t.box.h.y), out(x * n + z * k, t.box.h.z)); }
  /** Whatever stands within `r` of `p` breaks and flies along `v`. Says how many did. */
  strike(p: V3, r: number, v: V3): number { let n = 0; for (const t of this.things) if (t.state === 'whole' && this.apart(t, p) < r) { this.hit(t, p, v); n++; } return n; }
  /** Where on the one at `i` a man is held who was flung on it at `p`. From then on the falling do not break it, and he can hang through it. */
  peg(i: number, p: V3): V3 | null {
    const t = this.things[i]; if (t?.state !== 'whole') return null; if (!t.taken) { t.taken = true; this.wreck.unstand(t.solid); } if (t.place.kind !== 'stake') return { x: p.x, y: t.place.y + 0.95 * (t.place.size ?? 1), z: p.z };
    let top: Matrix4 | null = null; for (const c of t.chunks) if (!top || c.at.elements[13]! > top.elements[13]!) top = c.at; const e = top!.elements; return { x: e[12]!, y: e[13]!, z: e[14]! };
  }
  /** Breaks the one at `i` of the list it was built from, if it still stands. */
  smash(i: number, p: V3, v: V3): void { const t = this.things[i]; if (t?.state === 'whole') this.hit(t, p, v); }
  private hit(t: Thing, p: V3, v: V3): void {
    if (t.place.kind === 'pier') { const l = Math.hypot(v.x, v.z) || 1; this.wreck.unstand(t.solid); t.state = 'falling'; t.age = 0; t.way = { x: v.x / l, z: v.z / l }; this.tell(t, p, { x: t.way.x * 3, y: 0, z: t.way.z * 3 }); return; }
    if (t.place.kind !== 'cage') { this.burst(t, p, v, t.m); return; }
    // A cage is torn off its chain, flies whole, and breaks where it lands.
    this.wreck.unstand(t.solid); t.state = 'falling'; t.age = 0; const s = t.place.size ?? 1, c = this.world(t, t.box.c), q = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), t.place.yaw); t.body = this.wreck.loose({ p: c, q, v: { x: v.x * 0.7, y: Math.max(1, v.y * 0.5 + 1), z: v.z * 0.7 }, w: { x: v.z * 0.35, y: this.r() * 3, z: -v.x * 0.35 }, shape: 'disc', h: V(0.45 * s, 1 * s, 0.45 * s), dense: 0.8 });
    for (const k of t.chunks) if (k.bits[0]!.mould === 'rib' && k.bits[0]!.which === 1) this.free(k, new Matrix4().multiplyMatrices(t.m, k.m), { x: v.x * 0.35 + this.r() - 0.5, y: 1 + this.r() * 2, z: v.z * 0.35 + this.r() - 0.5 }, 9, s); this.tell(t, c, v);
  }
  private tell(t: Thing, p: V3, v: V3): void { this.pending.push({ x: p.x, y: p.y, z: p.z, kind: t.place.kind, speed: Math.hypot(v.x, v.y, v.z), v }); }
  private free(c: Chunk, at: Matrix4, v: V3, spin: number, s: number): void { const p = new Vector3(), q = new Quaternion(), k = new Vector3(), r = this.r; at.decompose(p, q, k); c.at.copy(at); c.id = this.wreck.loose({ p, q, v, w: { x: (r() - 0.5) * spin, y: (r() - 0.5) * spin, z: (r() - 0.5) * spin }, shape: c.shape, h: V(c.h.x * s, c.h.y * s, c.h.z * s), dense: c.dense }); this.live.add(c); }
  private burst(t: Thing, p: V3, v: V3, at: Matrix4): void {
    t.state = 'broken'; this.wreck.unstand(t.solid); const s = t.place.size ?? 1, speed = Math.min(Math.hypot(v.x, v.y, v.z), 14), m = new Matrix4(), c = new Vector3(), r = this.r;
    for (const k of t.chunks) { if (k.id >= 0) continue; m.multiplyMatrices(at, k.m); c.setFromMatrixPosition(m); const d = new Vector3(c.x - p.x, c.y - p.y, c.z - p.z), l = Math.max(d.length(), 0.15), near = 1 / (1 + l * 0.9), go = (0.2 + 0.7 * near + r() * 0.3) * k.light, out = (0.8 + speed * 0.32) * near * k.light + 0.4; d.divideScalar(l); this.free(k, m, { x: v.x * go + d.x * out + (r() - 0.5) * 1.2, y: v.y * go * 0.6 + d.y * out + (0.6 + speed * 0.24 * r() + speed * 0.1) * k.light, z: v.z * go + d.z * out + (r() - 0.5) * 1.2 }, (3 + speed * 1.5) * k.light, s); }
    const [mould] = CHIP[t.place.kind], mid = new Vector3(); for (const k of t.chunks) mid.add(c.setFromMatrixPosition(k.at)); mid.divideScalar(t.chunks.length || 1);
    for (const h of this.chips.find(x => x.thing === t)!.list) { h.p.set((p.x + mid.x) / 2 + (r() - 0.5) * 0.7, Math.max(t.place.kind === 'cage' ? p.y : t.place.y + 0.1, (p.y + mid.y) / 2 + (r() - 0.5) * 0.7), (p.z + mid.z) / 2 + (r() - 0.5) * 0.7); const e = 0.4 + r() * 0.9; h.v.set(v.x * e + (r() - 0.5) * 4, 1.2 + r() * (2 + speed * 0.4), v.z * e + (r() - 0.5) * 4); h.a.set(r() - 0.5, r() - 0.5, r() - 0.5).normalize(); h.q.setFromAxisAngle(h.a, r() * 6); h.w = 8 + r() * 22; if (mould === 'pole') h.s.set(0.08 + r() * r() * 0.34, 0.12 + r() * 0.35, 0.12 + r() * 0.5); else { const g = 0.018 + r() * r() * 0.07; h.s.set(g * (0.7 + r()), g * (t.place.kind === 'urn' ? 0.35 : 0.8), g * (0.7 + r())); } h.floor = t.place.y; h.still = false; this.flying.push(h); }
    this.tell(t, p, v);
  }
  /** A pier goes over the edge of its foot, whole but for its joints that open, and breaks where it lies. The rules crush whoever is under it at the same moment. */
  private topple(t: Thing, dt: number): void {
    const f = t.way!, k = (t.place.size ?? 1) * 0.42, now = this.fallen?.(this.things.indexOf(t)), u = (t.age = now === undefined ? t.age + dt : now >= 1 ? HORDE.pier.secs : Math.min(Math.max(t.age + dt, now * HORDE.pier.secs), now * HORDE.pier.secs + DT)) / HORDE.pier.secs, a = lean(u) * Math.PI / 2, x = t.place.x + f.x * k, z = t.place.z + f.z * k, turn = new Matrix4().makeRotationAxis(new Vector3(f.z, 0, -f.x), a), at = M(x, t.place.y, z).multiply(turn).multiply(M(-x, -t.place.y, -z)).multiply(t.m), w = new Matrix4();
    if (u >= 1) { const l = t.box.c.y * (t.place.size ?? 1); this.burst(t, { x: x + f.x * l, y: t.place.y + 0.1, z: z + f.z * l }, { x: f.x * 7, y: 1, z: f.z * 7 }, at); return; }
    for (const c of t.chunks) { c.at.multiplyMatrices(at, c.m); const h = c.m.elements[13]!; c.at.premultiply(w.makeTranslation(f.x * h * a * -0.02, h * a * 0.02, f.z * h * a * -0.02)); this.show(c, w, true); }
  }
  /** Call it after `wreck.update`. */
  update(dt: number): void {
    this.bursts.length = 0; const whole = this.things.filter(t => t.state === 'whole'), { p, v } = this.wreck.him, s = Math.hypot(v.x, v.z);
    if (whole.length) {
      this.wreck.moving((c, u, handle) => { const k = Math.hypot(u.x, u.y, u.z); if (k < 2.8) return; for (const t of whole) if (t.state === 'whole' && !t.taken && k > t.tough + 1.2) { const gap = this.apart(t, c); if (gap > 0.2 + k * 0.012) continue; const ct = this.world(t, t.box.c); if (gap > 0.1 && (ct.x - c.x) * u.x + (ct.z - c.z) * u.z + (ct.y - c.y) * u.y < 0) continue; this.hit(t, c, { x: u.x * 0.85, y: u.y * 0.5, z: u.z * 0.85 }); this.wreck.slow(handle, t.place.kind === 'slab' ? 0.45 : t.place.kind === 'cart' || t.place.kind === 'rack' ? 0.82 : 0.9); } });
      if (s > 1) for (const t of whole) if (t.state === 'whole' && t.place.kind !== 'pier') { const at = { x: p.x, y: p.y + 0.9, z: p.z }; if (this.apart(t, at) < 0.42) this.hit(t, at, { x: v.x * 1.15, y: 0.8, z: v.z * 1.15 }); }
    }
    const q = this.seven, m = new Matrix4(), P = new Vector3(), Q = new Quaternion(), S = new Vector3();
    for (const t of this.things) if (t.state === 'falling' && t.way) this.topple(t, dt); else if (t.state === 'falling') { this.wreck.where(t.body, q); t.age += dt; const k = t.place.size ?? 1, body = m.compose(P.set(q[0]!, q[1]!, q[2]!), Q.set(q[3]!, q[4]!, q[5]!, q[6]!), S.set(k, k, k)).clone().multiply(M(-t.box.c.x, -t.box.c.y, -t.box.c.z)), fall = this.wreck.fallOf(t.body); for (const c of t.chunks) if (c.id < 0) { c.at.multiplyMatrices(body, c.m); this.show(c, m); }
      const stopped = t.age > 0.08 && Math.hypot(fall.x, fall.y, fall.z) < t.was - 2; t.was = Math.hypot(fall.x, fall.y, fall.z); if (stopped || t.age > 2.5) { this.wreck.clear(t.body); t.place = { ...t.place, y: q[1]! - 1 }; this.burst(t, { x: q[0]!, y: q[1]! - 0.4, z: q[2]! }, { x: fall.x * 0.6, y: 1.5, z: fall.z * 0.6 }, body); } }
    for (const c of this.live) if (this.wreck.where(c.id, q)) { const k = c.at.getMaxScaleOnAxis(); c.at.compose(P.set(q[0]!, q[1]!, q[2]!), Q.set(q[3]!, q[4]!, q[5]!, q[6]!), S.set(k, k, k)); this.show(c, m, true); }
    for (let i = this.flying.length - 1; i >= 0; i--) { const h = this.flying[i]!, flat = h.s.y * 0.02 + 0.004; h.v.y -= 16 * dt; h.p.addScaledVector(h.v, dt); h.q.premultiply(Q.setFromAxisAngle(h.a, h.w * dt)).normalize(); if (h.p.y < h.floor + flat) { h.p.y = h.floor + flat; if (h.v.y < -2.5) { h.v.y *= -0.3; h.v.x *= 0.55; h.v.z *= 0.55; h.w *= 0.5; } else { h.still = true; h.q.setFromAxisAngle(S.set(0, 1, 0), h.w * 7); this.flying.splice(i, 1); } } m.compose(h.p, h.q, h.s); this.put(h.bit, !h.still && this.near(m) ? GONE : m); }
    this.bursts.push(...this.pending); this.pending.length = 0;
  }
  /** Triangles drawn, and draw calls. */
  get cost(): { calls: number; triangles: number } { let triangles = 0; for (const m of this.meshes.values()) triangles += (m.geometry.index?.count ?? m.geometry.attributes.position!.count) / 3 * m.count; return { calls: this.meshes.size, triangles }; }
  dispose(): void { this.scene.remove(this.shade); this.shade.geometry.dispose(); (this.shade.material as MeshBasicNodeMaterial).dispose(); this.shade.dispose(); for (const m of this.meshes.values()) { this.scene.remove(m); m.geometry.dispose(); m.dispose(); } for (const c of this.live) this.wreck.clear(c.id); for (const t of this.things) { if (t.state === 'whole') this.wreck.unstand(t.solid); if (t.state === 'falling' && !t.way) this.wreck.clear(t.body); } this.things.length = 0; this.live.clear(); this.flying.length = 0; }
}
const GONE = new Matrix4().makeScale(0, 0, 0).setPosition(0, -900, 0);
