import { AdditiveBlending, Group, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, MeshBasicNodeMaterial, PlaneGeometry, PointLight, Sphere, Vector3, Vector4, type BufferGeometry } from 'three/webgpu';
import type { Asterion } from '../../../sim/guardians/asterion.ts';
import { mx_noise_float } from '../../noise.ts';
import { rng } from '../../../sim/math.ts';
import type { V3 } from '../../../sim/types.ts';
import { A, PASSAGE, WALLS } from '../../../sim/guardians/asterion/plan.ts';
import { PICTURES } from './place-fresco.ts';
import { alight, BLACK, BONE, cells, column, DOOR, EARTH, FRESCO, GYPSUM, horns, labrys, LAMPS, lathe, LIME, Marks, Mason, now, PAVE, put, RED, rock, RUBBLE, stone, T, turn, V, wob, WOOD, type Q } from './place-stuff.ts';
const { attribute, clamp, dot, exp, float, floor, Fn, fract, max, min, mix, normalize, select, sign, sin, smoothstep, sqrt, uniform, uniformArray, uv, vec3, vec4, varyingProperty } = T;

/** What a piece does when its wall goes. */
const BODY = 0, /** Earth and flags it carried up with it, which slide off. */ LOAD = 1, /** Hidden in the wall until it breaks. */ CRUMB = 2, /** Never leaves the ground. */ STUMP = 3, /** The ground it tore, along its foot. */ FOOT = 4, /** Comes down from above. */ FALL = 5;
export const GATE = WALLS.length, SHUT = GATE + 1, N = SHUT + 1;
type Leaf = (side: number, seed: number, kind: number, rest: number, make: () => void, at?: Vector3) => void;
interface Lamp { wall: number; p: Vector3; n: Vector3 }
export const LIGHTS: Lamp[] = [];
const inWorld = (w: { p: V3; yaw: number }, q: Vector3) => { const c = Math.cos(w.yaw), s = Math.sin(w.yaw); return V(w.p.x + q.x * c + q.z * s, q.y, w.p.z - q.x * s + q.z * c); };
const MAZE = WALLS.map((w, i) => ({ w, i })).filter(q => q.w.of === 'maze');
/** Does a wall of the Labyrinth cross the line between two places? */
function blocked(a: Vector3, b: Vector3, but: number) { for (const { w, i } of MAZE) { if (i === but) continue; const c = Math.cos(w.yaw), s = Math.sin(w.yaw), loc = (q: Vector3) => [(q.x - w.p.x) * c - (q.z - w.p.z) * s, (q.x - w.p.x) * s + (q.z - w.p.z) * c], [ax, az] = loc(a), [bx, bz] = loc(b); if (az * bz >= 0) continue; const t = az / (az - bz); if (Math.abs(ax + (bx - ax) * t) < w.w / 2) return true; } return false; }
/** Which lamp lights this place, and how much: its number, with the light behind the point. */
export function lampAt(p: Vector3, n: Vector3, own = -1) {
  let best = 0, k = 0; LIGHTS.forEach((l, i) => { const d = l.p.clone().sub(p), r = d.length(); if (r > 7.5) return; const f = Math.max(0, d.dot(n) / (r || 1)) * 0.85 + 0.15, v = f * 1.25 / (0.55 + r * r) * (1 - r / 7.5); if (v > best && !blocked(p.clone().addScaledVector(n, 0.12), l.p, own === l.wall ? own : -1)) { best = v; k = i; } }); return k + Math.min(0.97, Math.max(0.004, best));
}

/** A wall of Knossos, its own middle at the origin. Blocks of gypsum below, a beam, a painted band, and above it a gallery of red columns that lets the evening through, or a crest of rubble. */
function palace(M: Mason, leaf: Leaf, r: () => number, n: number, lamp: number) {
  const w = A.cell / 2, h = A.wall.tall, D = A.wall.thick / 2, open = n % 3 !== 1, knots = [0, 1].map(() => Array.from({ length: 5 }, (_, i) => ({ p: V(-w + (i + 0.3 + r() * 0.4) * w * 2 / 5, 1.8 + r() * 1.9, D / 2), s: r() * 0.99 })));
  for (const side of [0, 1]) {
    let x = -w; while (x < w - 0.05) { const b = w - x < 1.9 ? w : x + 1 + r() * 0.7, m = (x + b) / 2, e = D + 0.03 + r() * 0.05, end = Math.abs(m) > w - 0.9; leaf(side, r(), end ? STUMP : BODY, 0.2, () => M.box(x + 0.012, b - 0.012, 0, end ? 0.28 + r() * 0.2 : 1.14, 0, e, { mat: GYPSUM, side: GYPSUM, bevel: 0.028, worn: 0.018, step: 0.9 })); if (end) leaf(side, r(), BODY, 0.2, () => M.box(x + 0.02, b - 0.02, 0.3, 1.14, 0, e - 0.02, { mat: GYPSUM, side: GYPSUM, bevel: 0.028, step: 9 })); x = b; }
    for (const [a, b] of [[-w, -0.3 + r()], [0.6, w]]) leaf(side, r(), BODY, 0.18, () => M.box(a, b, 1.15, 1.41, 0.1, D + 0.075, { mat: WOOD, side: WOOD, bevel: 0.03, worn: 0.03, step: 1.2 }));
    leaf(side, r(), BODY, 0.18, () => M.box(-w, w, 3.5, 3.72, 0.1, D + 0.08, { mat: WOOD, side: WOOD, bevel: 0.03, worn: 0.03, step: 1.4 }));
    const field = (y0: number, y1: number, nx: number, ny: number, mat: number, top?: (x: number) => number) => { const W = w, H = (y1 - y0) / 2, my = (y0 + y1) / 2, pts: number[][] = []; for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { pts.push([(i + 0.5 + (j % 2) * 0.35 + (r() - 0.5) * 1.1) * 2 * W / nx - W, (j + 0.5 + (r() - 0.5) * 0.9) * 2 * H / ny - H]); if (r() < 0.4) pts.push([pts[pts.length - 1][0] + 0.3 + r() * 0.3, pts[pts.length - 1][1] + (r() - 0.5) * 0.7]); }
      for (const o of cells(W, H, pts)) { const q = o.map(([a, b]) => [a, b + my]), cx = q.reduce((s, a) => s + a[0], 0) / q.length, cy = q.reduce((s, a) => s + a[1], 0) / q.length; if (top && cy > top(cx)) continue; const K = r() < 0.62 ? knots[side].reduce((a, b) => Math.hypot(b.p.x - cx, b.p.y - cy) < Math.hypot(a.p.x - cx, a.p.y - cy) ? b : a) : null; leaf(side, K ? K.s : r(), BODY, 0.2, () => M.cut(q, 0, D + (mat === FRESCO ? 0 : -0.02 + r() * 0.07), { mat, side: RUBBLE, bevel: mat === FRESCO ? 0.004 : 0.045, worn: mat === FRESCO ? 0 : 0.05, step: mat === FRESCO ? 0.9 : 0.6 }), K?.p); } };
    field(1.41, 3.5, 5, 2, FRESCO); if (open) field(3.72, 4.32, 4, 1, RUBBLE); else { const lean = r() < 0.5 ? -1 : 1, s = r() * 50; field(3.72, 8.2, 5, 4, RUBBLE, q => 6.1 + lean * q * 0.35 + wob(q * 0.8, s, side * 0.2) * 0.9); }
  }
  if (open) {
    for (const s of [-1, 1]) leaf(0, r(), BODY, 0.3, () => M.box(s * w - 0.45 * (s > 0 ? 2 : 0) + (s > 0 ? 0 : 0), s * w + 0.45 * (s < 0 ? 2 : 0), 4.32, 6.15, -D + 0.05, D - 0.05, { mat: GYPSUM, side: GYPSUM, bevel: 0.03, worn: 0.03, step: 1 }));
    const lost = n % 4 === 0 ? 1 : -1; for (let i = 0; i < 3; i++) if (i !== lost) leaf(0, r(), BODY, 0.24, () => column(M, (i - 1) * 1.55, 4.32, 0, 1.84, 0.27)); else leaf(0, r(), BODY, 0.24, () => lathe(M, 0, 4.32, 0, [[0, 0.3], [0.09, 0.3], [0.1, 0.22], [0.5, 0.23], [0.62, 0.1]], 9, j => j < 2 ? BLACK : RED));
    for (const [a, b] of [[-w, -0.1], [-0.08, w]]) leaf(0, r(), BODY, 0.25, () => { M.box(a, b, 6.15, 6.5, -D + 0.02, D - 0.02, { mat: RED, side: RED, bevel: 0.04, worn: 0.03, step: 1.5 }); for (let q = a + 0.35; q < b; q += 0.62) for (const s of [0, 1]) M.cut(Array.from({ length: 7 }, (_, i) => [q + Math.cos(i * 0.898) * 0.13, 6.32 + Math.sin(i * 0.898) * 0.13]), s ? -D - 0.05 : D - 0.02, s ? -D + 0.03 : D + 0.05, { mat: BLACK, side: BLACK, bevel: 0, step: 9, back: s === 1 }); });
    let x = -w; while (x < w - 0.05) { const b = w - x < 2 ? w : x + 1.3 + r() * 0.8; leaf(0, r(), BODY, 0.24, () => M.box(x + 0.01, b - 0.01, 6.5, 7, -D - 0.06, D + 0.06, { mat: GYPSUM, side: GYPSUM, bevel: 0.03, worn: 0.03, step: 1.2 })); x = b; }
    for (const x of n % 2 ? [-1.7, 0.1, 1.8] : [-1.1, 1.3]) if (r() < 0.8) leaf(0, r(), BODY, 0.2, () => horns(M, x, 6.98, 0, 1.05 + r() * 0.25, 0.42));
  }
  // The broken ends stay in the ground, and between them a line of teeth.
  for (let i = 0; i < 6; i++) { const x = (i - 2.5) * 1.05, y = 0.16 + Math.abs(i - 2.5) ** 1.6 * 0.055 + r() * 0.08; leaf(0, r(), STUMP, 0.1, () => M.lump(x - 0.55, x + 0.55, -0.2, y, -D * 0.8, D * 0.8, RUBBLE, 0.4, 1)); }
  if (lamp >= 0) { const L = LIGHTS[lamp], s = L.n.x + L.n.z > 0 ? 0 : 1; leaf(s, r(), BODY, 0.1, () => { const x = s ? -lampX(n) : lampX(n); lathe(M, x, 0, D + 0.17, [[0, 0.17], [0.07, 0.17], [0.12, 0.09], [0.62, 0.08], [0.72, 0.17], [0.84, 0.2], [0.85, 0.14], [0.8, 0.02]], 8, GYPSUM); }); }
  dress(M, leaf, r, w, h, D, open ? 7 : 6.3);
}
const lampX = (n: number) => ((n * 7) % 5 - 2) * 0.9;
/** What every wall brings: rubble inside it, the slope it carries up on its head, and the torn ground at its foot. */
function dress(M: Mason, leaf: Leaf, r: () => number, w: number, h: number, D: number, top: number) {
  for (let i = 0; i < 34; i++) {
    const x = (r() * 2 - 1) * w, y = 0.5 + r() * (h - 1), s = 0.05 + r() ** 2.5 * 0.4, k = i % 11; // stones of every size, drums of columns, ends of beams, flakes of painted plaster
    if (k === 0) leaf(0, r(), CRUMB, 0.24, () => lathe(M, x, y, 0, [[0, 0.02], [0.005, 0.26], [0.45 + r() * 0.35, 0.28], [0.8, 0.02]], 9, RED)); else if (k === 5) leaf(0, r(), CRUMB, 0.1, () => M.box(x - 0.11, x + 0.11, y - 0.4 - r() * 0.5, y + 0.4, -0.1, 0.1, { mat: WOOD, side: WOOD, bevel: 0.02, worn: 0.03, step: 0.6 }));
    else if (k === 3 || k === 8) { const py = 1.8 + r() * 1.3; leaf(r() < 0.5 ? 0 : 1, r(), CRUMB, 0.03, () => M.cut([[x - 0.2 - r() * 0.2, py - 0.14], [x + 0.25, py - 0.2 * r()], [x + 0.1, py + 0.3 * r() + 0.1]], 0.3, 0.35, { mat: FRESCO, side: GYPSUM, bevel: 0, worn: 0.03, step: 9 })); } else leaf(0, r(), CRUMB, s * 0.45, () => rock(M, Math.floor(r() * 999), s > 0.2 ? 1 : 0, V(x, y, 0), V(s, s * (0.5 + r() * 0.4), s * 0.8), r() < 0.35 ? GYPSUM : LIME));
  }
  for (let i = 0; i < 6; i++) { const x = -w + (i + r()) * w * 2 / 6, a = 0.4 + r() * 0.6, y = top + 0.05 + r() * 0.35; leaf(r() < 0.5 ? 0 : 1, r(), LOAD, 0.08, () => i % 2 ? rock(M, i * 9 + 1, 1, V(x, y + 0.1, 0.1), V(a * 0.45, a * 0.3, a * 0.4)) : M.plate([[x - a, -0.7], [x + a * 0.4, -0.9], [x + a, 0.1], [x + a * 0.3, 0.8], [x - a * 0.7, 0.6]], y, y + 0.16 + r() * 0.2, { mat: r() < 0.7 ? LIME : PAVE, side: LIME, bevel: 0.03, worn: 0.15, step: 0.7 })); }
  for (const s of [0, 1]) for (let i = 0; i < 6; i++) { const x = -w + (i + 0.5 + (r() - 0.5) * 0.5) * w / 3, y = 0.1 + r() * 0.22, l = 0.5 + r() * 0.35; leaf(s, r(), FOOT, 0.1, () => M.lump(x - l, x + l, -0.35, y, D - 0.15, D + 0.2 + r() * 0.35, i % 3 ? EARTH : LIME, 0.5, 2)); }
}
/** A wall older than the Labyrinth: great undressed blocks, a fallen course, a stump of column. */
function ruin(M: Mason, leaf: Leaf, r: () => number, W: number, h: number, n: number) {
  const w = W / 2, D = 0.5; let y = 0, j = 0; const tilt = n % 2 ? 1 : -1, crest = (x: number) => h + 0.5 + tilt * x * 0.28 + wob(x, n * 3, 1) * 0.6;
  while (y < h + 1.6) { const H = 0.5 + r() * 0.62; let x = -w - 0.05; while (x < w - 0.1) { const b = w - x < 1.5 ? w + 0.05 : x + 0.7 + r() * r() * 1.9, m = (x + b) / 2; if (y + H * 0.6 < crest(m)) for (const s of [0, 1]) if (y < h - 0.6 || r() < 0.8) leaf(s, r(), y < 0.1 && H < 0.6 && Math.abs(m) > w - 0.9 ? STUMP : BODY, 0.2, () => M.box(s ? -b : x, s ? -x : b, y + 0.005, y + H, 0, D + 0.02 + r() * 0.16, { mat: LIME, side: LIME, bevel: 0.05, worn: 0.07, step: 0.75 })); x = b; } y += H; j++; }
  if (n % 2) leaf(0, r(), BODY, 0.3, () => column(M, tilt * -w * 0.55, h - 0.7, 0, 2.1, 0.34)); else leaf(0, r(), BODY, 0.24, () => horns(M, tilt * w * 0.45, crest(tilt * w * 0.45) - 0.35, 0, 1.3, 0.5));
  for (let i = 0; i < 5; i++) { const x = (r() * 2 - 1) * w, z = D + 0.25 + r() * 0.6, s = 0.18 + r() * 0.24; leaf(r() < 0.5 ? 0 : 1, r(), FOOT, 0.1, () => rock(M, Math.floor(r() * 999), 1, V(x, s * 0.4, z), V(s, s * 0.8, s))); }
  dress(M, leaf, r, w, h, D, h - 1);
}
/** The way out to the mountain, walled up long ago: a porch of two great columns, the gap between them choked, a bronze axe over it. */
function gate(M: Mason, leaf: Leaf, r: () => number) {
  const w = 5.5, D = 1.2; for (const side of [0, 1]) { for (const s of [-1, 1]) { let y = 0; while (y < 8.4) { const H = 1.05 + r() * 0.5, x0 = 3.2, b = 0.25 + r() * 0.5; for (const [a, c] of [[x0, 4.2 + b], [4.2 + b, w + 0.25]]) leaf(side, r(), BODY, 0.35, () => M.box(s > 0 ? a : -c, s > 0 ? c : -a, y + 0.01, Math.min(8.5, y + H), 0, D + 0.02 + r() * 0.1, { mat: GYPSUM, side: GYPSUM, bevel: 0.05, worn: 0.04, step: 0.8 })); y += H; } }
    const pts: number[][] = []; for (let i = 0; i < 4; i++) for (let j = 0; j < 5; j++) pts.push([(i + 0.5 + (j % 2) * 0.4 + (r() - 0.5) * 0.6) * 1.6 - 3.2, (j + 0.5 + (r() - 0.5) * 0.6) * 1.42 - 3.55]);
    for (const o of cells(3.2, 3.55, pts)) leaf(side, r(), BODY, 0.35, () => M.cut(o.map(([a, b]) => [a, b + 3.55]), 0, D - 0.65 + r() * 0.35, { mat: r() < 0.25 ? LIME : RUBBLE, side: RUBBLE, bevel: 0.06, worn: 0.09, step: 0.6 }));
    leaf(side, r(), BODY, 0.4, () => column(M, -1.75, 0, 0.98, 7.1, 0.5, 12)); leaf(side, r(), BODY, 0.4, () => column(M, 1.75, 0, 0.98, 7.1, 0.5, 12)); }
  for (const [a, b] of [[-3.4, 0.2], [0.24, 3.4]]) leaf(0, r(), BODY, 0.45, () => M.box(a, b, 7.1, 8.5, -D - 0.12, D + 0.35, { mat: GYPSUM, side: GYPSUM, bevel: 0.14, worn: 0.09, step: 0.9 })); leaf(0, r(), BODY, 0.45, () => M.box(-w - 0.3, w + 0.3, 8.5, 9.05, -D - 0.2, D + 0.45, { mat: GYPSUM, side: GYPSUM, bevel: 0.12, worn: 0.1, step: 1 }));
  leaf(0, r(), BODY, 0.3, () => horns(M, 0, 9.03, 0, 3.2, 0.9)); for (const s of [-1, 1]) leaf(0, r(), BODY, 0.3, () => horns(M, s * 3.7, 9.03, 0, 1.9, 0.7)); leaf(0, r(), BODY, 0.15, () => labrys(M, 0, 5.2, 1.0, 2.6, 0.16)); dress(M, leaf, r, w, 8, D, 9);
}
/** Fire above each lamp. They stand in one place, so one quad each will do, turned to the eye. */
function flames() {
  const q = new InstancedBufferGeometry(), pl = new PlaneGeometry(1, 1); q.setIndex(pl.getIndex()); for (const k of ['position', 'uv', 'normal']) q.setAttribute(k, pl.getAttribute(k)); q.setAttribute('iA', new InstancedBufferAttribute(new Float32Array([...LIGHTS.flatMap((l, i) => [l.p.x, l.p.y, l.p.z, i]), ...[-1, 1].flatMap(s => [PASSAGE.p.x + s * 4.6, PASSAGE.p.y + 1.75, PASSAGE.p.z - 2.9, DOOR])]), 4)); q.instanceCount = LIGHTS.length + 2; q.boundingSphere = new Sphere(new Vector3(), 400);
  const m = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: AdditiveBlending }), on = uniformArray(alight as never, 'float') as Q, k = varyingProperty('float', 'vOn'), sd = varyingProperty('float', 'vSd'); m.fog = false;
  m.vertexNode = Fn(() => { const a = attribute('iA', 'vec4'), v = T.modelViewMatrix.mul(vec4(a.xyz, 1)).toVar(), o = on.element(a.w.toInt()); k.assign(o); sd.assign(a.w); v.xy.addAssign(attribute('position', 'vec3').xy.mul(select(a.w.greaterThan(DOOR - 0.5), float(6.5), float(1.5))).mul(select(o.greaterThan(0.01), float(1), float(0)))); return T.cameraProjectionMatrix.mul(v); })();
  const p = uv().sub(0.5).mul(1.5), sway = mx_noise_float(vec3(p.y.mul(6).sub(now.mul(3.4)), sd.mul(7), now)).mul(p.y.add(0.1).max(0)).mul(0.35), y = p.y.add(0.09), w = smoothstep(0, 0.07, y).mul(smoothstep(0.36, 0.05, y)).mul(0.055).add(0.001), f = smoothstep(w, w.mul(0.2), p.x.add(sway).abs()).mul(smoothstep(-0.01, 0.03, y)).mul(smoothstep(0.36, 0.2, y)), halo = exp(p.length().mul(-6.5)).mul(0.34).mul(smoothstep(0.74, 0.4, p.length()));
  m.colorNode = vec3(1, 0.62, 0.2).mul(f).mul(5).add(vec3(1, 0.36, 0.09).mul(halo)).mul(k).mul(sin(now.mul(9.3).add(sd.mul(2.1))).mul(0.08).add(0.95)); const o = new Mesh(q, m); o.frustumCulled = false; o.renderOrder = 6; return o;
}

/** Every wall there is, from the first ruins to the gate, in one mesh. A stone knows its wall, and the wall says when it stands, when it breaks and which way it was driven. */
export class Walls {
  root = new Group(); private a = Array.from({ length: N }, () => new Vector4(0, -1, -1, 0)); private b = Array.from({ length: N }, () => new Vector4()); private sweep = uniform(-1) as Q; private sunk = uniform(0) as Q; private light = new PointLight(0xff8a3a, 0, 11, 2); private burn = 0; private gate = -1; private stones: Mesh; private late = 0;
  constructor() {
    // A lamp to every second wall, low, where a turning will show it.
    MAZE.filter((_, k) => k % 2 === 0 || k % 7 === 1).slice(0, LAMPS).forEach(({ w, i }) => { const s = i % 2 ? 1 : -1, x = lampX(i), D = A.wall.thick / 2 + 0.17; LIGHTS.length < LAMPS && LIGHTS.push({ wall: i, p: inWorld(w, V(x, 0.98, s * D)), n: V(0, 0, 0) }); const L = LIGHTS[LIGHTS.length - 1]; if (L.wall === i) L.n.set(0, 0, s); });
    const M = new Mason(411), iA = new Marks(4), iK = new Marks(3), lit = new Marks(1), all = [...WALLS.map(w => w as { p: V3; yaw: number; w: number; h: number; of: string }), { p: { x: 0, y: 0, z: -A.court.half - 1.6 }, yaw: 0, w: 11, h: 9, of: 'gate' }, { p: { x: 0, y: 0, z: A.court.half + 1.6 }, yaw: 0, w: 9, h: 9, of: 'shut' }];
    all.forEach((w, i) => {
      if (i === GATE) this.late = M.p.length / 3; // what is made after this is the gate, which outlasts the rest
      const r = rng(900 + i * 17), pics = [(i * 3 + 1) % PICTURES, (i * 5 + Math.floor(i / 3) + 4) % PICTURES]; if (pics[0] === pics[1]) pics[1] = (pics[1] + 3) % PICTURES;
      const leaf: Leaf = (side, seed, kind, rest, make, at) => { const from = M.p.length; make(); if (side) for (let k = from; k < M.p.length; k += 3) { M.p[k] *= -1; M.p[k + 2] *= -1; M.n[k] *= -1; M.n[k + 2] *= -1; } M.end(seed, at && side ? V(-at.x, at.y, -at.z) : at); iA.to(M, w.p.x, w.p.z, w.yaw, i); iK.to(M, kind, rest, pics[side] + (w.of === 'maze' ? 0 : 0)); if (w.of === 'maze' && kind !== CRUMB) for (let k = from; k < M.p.length; k += 9) { const q = [0, 3, 6].map(j => inWorld(w, V(M.p[k + j], M.p[k + j + 1], M.p[k + j + 2]))), nn = V(M.n[k], M.n[k + 1], M.n[k + 2]).applyAxisAngle(V(0, 1, 0), w.yaw), v = q.map(a => a.y > 5 ? 0.004 : lampAt(a, nn, i)), b = v.reduce((a, c) => c % 1 > a % 1 ? c : a), L = Math.floor(b); for (let j = 0; j < 3; j++) lit.data.push(Math.floor(v[j]) === L ? v[j] : L + 0.004); } else lit.to(M, 0.004); };
      if (w.of === 'maze') palace(M, leaf, r, i, LIGHTS.findIndex(l => l.wall === i)); else if (w.of === 'ruin') ruin(M, leaf, r, w.w, w.h, i); else if (w.of === 'gate') gate(M, leaf, r);
      else for (let k = 0; k < 17; k++) { const s = k < 9 ? 1.5 + r() * 0.7 : 0.7 + r() * 0.8, x = ((k % 5) / 4 * 2 - 1) * 3.7 + (r() - 0.5), y = k < 5 ? s * 0.6 : k < 10 ? 2.6 + r() * 0.8 : 4.4 + r() * 3 - Math.abs(x) * 0.2; leaf(0, r(), FALL, 0, () => rock(M, k * 7 + 3, k < 9 ? 3 : 2, V(x, y, (r() - 0.5) * 0.9), V(s, s * (0.7 + r() * 0.3), s * 0.8))); }
    });
    const UA = uniformArray(this.a, 'vec4') as Q, UB = uniformArray(this.b, 'vec4') as Q, g = M.geometry(); iA.on(g, 'iA'); iK.on(g, 'iK'); lit.on(g, 'iL');
    const mat = stone(() => {
      const I = attribute('iA', 'vec4'), K = attribute('iK', 'vec3'), pc = attribute('aPc', 'vec4'), pos = attribute('position', 'vec3'), i = I.w.toInt(), S = UA.element(i).toVar(), B = UB.element(i).toVar(), s = pc.w, s2 = fract(s.mul(17.31)), s3 = fract(s.mul(53.7)), up = vec3(0, 1, 0), kind = K.x, is = (k: number) => kind.equal(k), kept = is(STUMP).or(is(FOOT)), load = is(LOAD), fall = is(FALL);
      const face = turn(vec3(0, 0, 1), up, I.z), along = turn(vec3(1, 0, 0), up, I.z), home = turn(pc.xyz, up, I.z).add(vec3(I.x, 0, I.y)).toVar(), h = select(I.w.greaterThan(GATE - 0.5), float(13), float(10));
      // How far it is up. It overshoots, and shudders as it stops.
      const lift = S.x.sub(1).mul(select(is(FOOT), float(0.7), h)).add(select(S.z.greaterThan(0), sin(S.z.mul(31)).mul(exp(S.z.mul(-3.5))).mul(0.09), float(0))), jar = vec3(sin(now.mul(71).add(I.w)), 0, sin(now.mul(83).add(I.w.mul(3)))).mul(select(S.x.lessThan(1), float(0.05), float(0))); home.y.assign(home.y.add(select(fall, float(0), lift)).sub(select(is(STUMP).and(I.w.lessThan(GATE - 0.5)).and(pc.y.greaterThan(0.25)), smoothstep(0, 1.5, this.sweep).mul(0.72), float(0))));
      const side = select(s2.lessThan(0.5), float(-1), float(1)), dir = select(load, face.mul(side), vec3(B.z, 0, B.w)), d = T.length(home.sub(vec3(B.x, 1.7, B.y))), hard = select(load, float(0), exp(d.mul(d).mul(-0.11))).toVar(), clock = select(load, S.z.sub(s.mul(0.8).add(0.35)), select(kept.or(fall).or(S.y.lessThan(0)), float(-1), S.y.sub(d.mul(0.045)).sub(s.mul(0.09)))).toVar(), t = max(0, clock);
      // The nearest stones are shot along the way he was going; those above lose their footing and come down after them.
      const big = K.y.greaterThan(0.17), v0 = dir.mul(select(load, s3.mul(2).add(0.8), mix(s2.mul(2.4).add(0.9), s2.mul(11).add(8), hard))).add(along.mul(s3.sub(0.5).mul(mix(float(1.6), float(6), hard)))).add(up.mul(select(load, float(0.6), mix(s3.mul(1.4), s.mul(6).add(1.4), hard)))).toVar(), G = float(17), rest = K.y.mul(select(big, s3.sub(0.5).abs().mul(0.5).add(0.22), float(0.9))), y0 = max(home.y.sub(rest), 0), tl = v0.y.add(sqrt(v0.y.mul(v0.y).add(G.mul(2).mul(y0)))).div(G).toVar(), q = min(t, tl), after = max(0, t.sub(tl)).toVar(), skid = float(1).sub(exp(after.mul(-4))), hop = after.div(0.3).clamp(0, 1), flown = home.add(v0.mul(q)).sub(up.mul(q.mul(q).mul(G).mul(0.5))).add(vec3(v0.x, 0, v0.z).mul(skid.mul(0.16))).add(up.mul(hop.mul(hop.oneMinus()).mul(4).mul(s3.mul(0.35).add(0.05)))).toVar();
      const court = I.w.lessThan(GATE - 0.5); flown.x.assign(select(court, flown.x.clamp(-19.7, 19.7), flown.x)); flown.z.assign(select(court, flown.z.clamp(-19.7, 19.7), flown.z.sub(select(is(BODY), after.mul(0), float(0))))); flown.y.subAssign(select(court, float(0), max(0, float(-26).sub(flown.z)).mul(0.12)));
      // When the whole maze goes it goes outward: the great pieces are thrown up against the cliff in a ring, and the small ones lie where they fall.
      const k = smoothstep(0, 1, this.sweep.sub(s.mul(0.7)).div(1.1)), m = max(max(T.abs(flown.x), T.abs(flown.z)), 0.5), R = s2.mul(3.6).add(16.1), swept = select(court.and(big).and(I.w.greaterThan(7.5)).and(clock.greaterThan(0)).and(m.lessThan(R)), k, float(0)).toVar(), w = mix(float(1), R.div(m), swept); flown.x.mulAssign(w); flown.z.mulAssign(w); flown.y.addAssign(swept.mul(max(0, R.sub(18.6)).mul(s3)).add(swept.mul(swept.oneMinus()).mul(4).mul(s3.mul(3).add(1.2))));
      const went = smoothstep(0, 1, t.div(max(tl.add(0.12), 0.2))), sg = select(dot(face, dir).lessThan(0), float(-1), float(1)), ang = went.mul(1.5708).add(went.mul(select(big, float(0), floor(s2.mul(3)).mul(3.1416)))).add(went.mul(s3.sub(0.5)).mul(select(big, float(0.42), float(0.4)))).add(swept.mul(6.2832).mul(select(s.greaterThan(0.5), float(1), float(-1)))).mul(select(load, float(2), float(1))), spin = went.mul(s.sub(0.5)).mul(2.6).add(swept.mul(s3).mul(3));
      const drop = max(0, S.z.sub(s.mul(0.55))), high = max(0, float(26).sub(drop.mul(drop).mul(12))), D = pos.sub(pc.xyz).mul(select(is(CRUMB).and(clock.lessThanEqual(0)), float(0), float(1))).mul(select(S.x.greaterThan(0), float(1), float(0))).toVar(), rot = (v: Q) => turn(turn(turn(v, up, I.z), along.mul(sg), ang), up, spin), old = select(I.w.lessThan(7.5), this.sunk, float(0)), p = select(clock.greaterThan(0), flown, home).add(jar).add(rot(D)).sub(up.mul(old.mul(1.6))).add(select(fall, up.mul(high), vec3(0)));
      return { pos: select(S.x.greaterThan(0), p, vec3(0, -60, 0)), X: rot(vec3(1, 0, 0)), Y: rot(vec3(0, 1, 0)), P: pos, seed: s, lit: attribute('iL', 'float'), pic: K.z, dirt: select(I.w.lessThan(7.5).or(I.w.greaterThan(GATE - 0.5)), float(0.12), smoothstep(6, 0, S.z).mul(0.3).add(smoothstep(4.5, 8, pos.y).mul(0.12)).add(smoothstep(0.7, 0, pos.y).mul(0.3))) };
    }, { name: 'walls' });
    this.root.add(this.stones = put(g as BufferGeometry, mat), flames(), this.light); LIGHTS.length && this.light.position.copy(LIGHTS[0].p); void BONE; void clamp; void mix; void normalize; void sign; void floor;
  }
  update(g: Asterion, dt: number, me: V3) {
    const late = g.phase === 'horns' || g.phase === 'fists' || g.phase === 'slide' || g.phase === 'won'; this.sweep.value = !late ? -1 : g.phase === 'horns' ? g.pt : 99; this.sunk.value = g.risen;
    WALLS.forEach((w, i) => { const s = g.walls.get(w.id)!, a = this.a[i], b = this.b[i], up = s.up; a.z = up <= 0 ? -1 : w.of === 'ruin' ? 99 : up >= 1 && a.z < 0 ? 99 : Math.max(0, a.z) + dt; a.x = up <= 0 ? 0 : Math.max(0.001, 1 - (1 - up) ** 1.6); a.y = s.broken ? s.broken.t : -1; if (s.broken) b.set(s.broken.at.x, s.broken.at.z, s.broken.dir.x, s.broken.dir.z); });
    this.gate = g.gate ? Math.max(Math.max(0, this.gate) + dt, g.phase === 'slide' ? g.pt + 0.35 : g.phase === 'won' ? 99 : 0) : -1; this.a[GATE].set(1, this.gate, 99, 0); this.b[GATE].set(0, -A.court.half - 1, 0, -1); this.a[SHUT].set(g.phase === 'sleep' ? 0 : 1, -1, g.phase === 'sleep' ? -1 : g.phase === 'cow' ? g.pt : 99, 0);
    this.stones.castShadow = !g.gate; this.stones.geometry.setDrawRange(g.phase === 'slide' ? this.late : 0, Infinity); this.stones.visible = g.phase !== 'won' && !(g.phase === 'slide' && g.pt > 5); // by then the mountain lies over them
    // One true lamp follows him from flame to flame, so that he and the beast are lit by what lights the wall.
    let best = -1, d0 = 9; LIGHTS.forEach((l, i) => { const s = g.walls.get(WALLS[l.wall].id)!; alight[i] += ((s.up >= 1 && !s.broken ? 1 : 0) - alight[i]) * Math.min(1, dt * (s.broken ? 12 : 1.6)); const d = Math.hypot(l.p.x - me.x, l.p.z - me.z); if (alight[i] > 0.1 && d < d0) { d0 = d; best = i; } });
    if (g.phase === 'slide' || g.phase === 'won') { this.light.position.set(PASSAGE.p.x, PASSAGE.p.y + 2.4, PASSAGE.p.z - 2.4); this.light.intensity = alight[DOOR] * 40; return; }
    if (best >= 0 && this.light.position.distanceToSquared(LIGHTS[best].p) > 0.5 && this.burn > 0.05) this.burn = Math.max(0, this.burn - dt * 5); else { if (best >= 0) this.light.position.set(LIGHTS[best].p.x, 1.35, LIGHTS[best].p.z); this.burn += ((best >= 0 ? alight[best] : 0) - this.burn) * Math.min(1, dt * 4); } this.light.intensity = this.burn * 26;
  }
}
