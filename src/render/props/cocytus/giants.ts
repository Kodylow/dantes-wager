import { type BufferGeometry, CatmullRomCurve3, Color, DynamicDrawUsage, Euler, Group, InstancedMesh, type Material, Matrix4, Mesh, PlaneGeometry, Quaternion, TubeGeometry, Vector3 } from 'three/webgpu';
import { DoubleSide, MeshBasicNodeMaterial, MeshStandardNodeMaterial } from 'three/webgpu';
import { color as tint, positionWorld as pw, smoothstep as ss, uv } from 'three/tsl';
import type { OnScreen, Tick } from '../types.ts';
import type { V3 } from '../../../sim/types.ts';
import { ANTAEUS, BRIAREUS, EPHIALTES, LAKE, local, NIMROD, PALM, polar, RIM, SET_DOWN, yawAt } from '../../../levels/cocytus/plan.ts';
import { STOOP } from '../../../story/cocytus.ts';
import { add, block, cut, egg, fbm, type Field, join, limb, noise, type Part, skinField } from './sculpt.ts';
import { giant, horn, iron } from './matter.ts';

type P3 = [number, number, number];
const clamp = (x: number) => Math.max(0, Math.min(1, x)), ease = (x: number) => { x = clamp(x); return x * x * (3 - 2 * x); };
/** Weathered hide: slow swells, then pits. */
const hide = (f: Field, big = 0.16, fine = 0.06): Field => (x, y, z) => { const d = f(x, y, z); return d > 1.2 ? d : d + big * fbm(x * 0.5, y * 0.9, z * 0.5, 2) + fine * noise(x * 2.1, y * 2.6, z * 2.1); };
/** Locks of hair and beard, combed out from a root line. Hair hides the face: we never look a giant in the eye. */
const locks = (n: number, root: (t: number) => P3, tip: (t: number) => P3, r: number, seed: number): Part[] => Array.from({ length: n }, (_, i) => { const t = n > 1 ? i / (n - 1) : 0.5, a = root(t), b = tip(t), j = noise(i * 3.7, seed, 0.5) * 0.45; return add(limb(a, [b[0] + j, b[1] + j, b[2] + j * 0.4], r, r * 0.35), 0.22); });
const skull = (bow = 0): Part[] => [
  add(egg([0, 18.3, -0.1], [2.05, 2.5, 2.35]), 0.5), add(egg([0, 16.7, 0.9 + bow], [1.55, 1.5, 1.5]), 0.8), add(egg([0, 18.75, 2], [1.75, 0.42, 0.62]), 0.35), add(limb([0, 18.6, 2.25], [0, 17.35, 2.95], 0.3, 0.46), 0.3),
  add(egg([1.05, 17.6, 1.75], [0.7, 0.6, 0.6]), 0.4), add(egg([-1.05, 17.6, 1.75], [0.7, 0.6, 0.6]), 0.4), cut(egg([0.82, 18.12, 2.5], [0.52, 0.34, 0.6]), 0.25), cut(egg([-0.82, 18.12, 2.5], [0.52, 0.34, 0.6]), 0.25), cut(egg([0, 16.75, 2.75], [0.75, 0.2, 0.7]), 0.2),
];
const mane = (seed: number, len: number): Part[] => [
  ...locks(9, t => [(t - 0.5) * 2.6, 16.3 - Math.sin(t * Math.PI) * 0.3, 1.3 + Math.sin(t * Math.PI) * 0.9], t => [(t - 0.5) * 3.4, 15.4 - len * (0.5 + Math.sin(t * Math.PI) * 0.6), 2.4 + Math.sin(t * Math.PI) * 1.1], 0.62, seed),
  ...locks(12, t => { const a = Math.PI * (0.02 + t * 0.96); return [Math.cos(a) * 1.85, 19.4, -Math.sin(a) * 2.1 + 0.5]; }, t => { const a = Math.PI * (0.02 + t * 0.96); return [Math.cos(a) * 3.1, 13.9 - Math.sin(a), -Math.sin(a) * 3 + 0.4]; }, 0.85, seed + 9),
];
const trunk = (s = 1): Part[] => [
  add(egg([0, -4, 0], [5.1, 4.2, 3.7])), add(egg([0, 2, 0.2], [4.7 * s, 6.4, 3.4]), 2), add(egg([0, 8.4, 0], [6, 5.3, 4.1]), 2), add(egg([2.55, 9.5, 2.7], [2.75, 1.9, 1.5]), 0.8), add(egg([-2.55, 9.5, 2.7], [2.75, 1.9, 1.5]), 0.8),
  add(limb([4.9, 12.2, -0.4], [1, 14.6, -0.3], 1.35, 1.5), 1.2), add(limb([-4.9, 12.2, -0.4], [-1, 14.6, -0.3], 1.35, 1.5), 1.2), add(limb([0, 12, -0.2], [0, 16, 0.3], 2, 1.8), 1), add(egg([6.3, 11, 0], [2.5, 2.4, 2.4]), 1), add(egg([-6.3, 11, 0], [2.5, 2.4, 2.4]), 1),
  cut(limb([0, 9.8, 4.7], [0, -1, 4], 0.34, 0.26), 0.7), ...[4.4, 2.2, 0].flatMap(y => [cut(limb([0.4, y, 4], [3, y + 0.5, 3.1], 0.2, 0.12), 0.6), cut(limb([-0.4, y, 4], [-3, y + 0.5, 3.1], 0.2, 0.12), 0.6)]),
  ...[7.2, 6, 4.8].flatMap(y => [cut(limb([4, y + 0.8, 3], [5.9, y - 0.2, 0.6], 0.18), 0.5), cut(limb([-4, y + 0.8, 3], [-5.9, y - 0.2, 0.6], 0.18), 0.5)]),
];
const armDown = (s: number): Part[] => [add(limb([s * 6.7, 10.6, 0], [s * 7.9, 3.4, 0], 1.95, 1.45), 0.9), add(egg([s * 7.5, 6.6, 0.7], [1.5, 2.4, 1.4]), 0.8), add(limb([s * 7.9, 3.4, 0], [s * 7.3, -5.5, 1.6], 1.55, 0.95), 0.6), add(egg([s * 7.2, -7, 1.9], [1.1, 1.8, 1.3]), 0.5)];
const cache = new Map<string, BufferGeometry>(); const once = (k: string, f: () => BufferGeometry) => { let g = cache.get(k); if (!g) cache.set(k, g = f()); return g; };
const solid = (g: BufferGeometry, m: Material = giant) => { const o = new Mesh(g, m); o.castShadow = o.receiveShadow = true; return o; };

const legs = () => once('legs', () => skinField(hide(join([-1, 1].flatMap(s => [add(limb([s * 2.7, -5, 0], [s * 3.2, -17, 0.9], 2.9, 2), 0.8), add(egg([s * 3.2, -17, 1.6], [1.9, 2.1, 1.7]), 0.8), add(limb([s * 3.2, -17, 0.9], [s * 3.4, -28, 0], 2.1, 1.35), 0.8), add(egg([s * 3.6, -21, -0.9], [1.7, 3.4, 1.5]), 0.8)])), 0.2), [-7, -29, -4], [7, -5, 5], 0.55));
const body = (id: string, extra: Part[], bow = 0) => once('body' + id, () => skinField(hide(join([...trunk(), ...extra])), [-11, -9.5, -6], [11, 16, 7], 0.34));
const headOf = (id: string, seed: number, len: number, bow = 0) => once('head' + id, () => skinField(hide(join([add(limb([0, 13, -0.2], [0, 16, 0.3], 1.9, 1.7)), ...skull(bow), ...mane(seed, len)]), 0.06, 0.05), [-5.2, 7, -5], [5.2, 21.8, 6.4], 0.2, 0.9));

/** Two bones that always reach their target. Geometry runs along +Y from the joint. */
const UPPER = 9, FORE = 8.6;
class Arm {
  root = new Group(); hand = new Group(); private up: Mesh; private fore: Mesh; private s: Vector3; private pole: Vector3;
  constructor(s: P3, pole: P3) {
    this.s = new Vector3(...s); this.pole = new Vector3(...pole).normalize();
    this.up = solid(once('upper', () => skinField(hide(join([add(limb([0, 0, 0], [0, UPPER, 0], 2.05, 1.5)), add(egg([0, 4, 0.7], [1.55, 2.8, 1.5]), 0.9), add(egg([0, 4.6, -0.7], [1.4, 2.8, 1.3]), 0.9), add(egg([0, UPPER, 0], [1.6, 1.5, 1.6]), 0.6)])), [-3, -2.6, -3], [3, UPPER + 2, 3], 0.32)));
    this.fore = solid(once('fore', () => skinField(hide(join([add(limb([0, 0, 0], [0, FORE, 0], 1.55, 0.95)), add(egg([0, 2.4, 0.4], [1.7, 2.6, 1.6]), 0.8)])), [-2.6, -2, -2.6], [2.6, FORE + 1.4, 2.6], 0.3)));
    this.root.add(this.up, this.fore, this.hand);
  }
  reach(t: Vector3, shoulder?: Vector3) {
    const s = shoulder ?? this.s, d = t.clone().sub(s), L = d.length(), k = Math.max(1, L / (UPPER + FORE - 0.3)), a = UPPER * k, b = FORE * k; d.divideScalar(L);
    const x = (a * a - b * b + L * L) / (2 * L), h = Math.sqrt(Math.max(0, a * a - x * x)), p = this.pole.clone().addScaledVector(d, -this.pole.dot(d)).normalize(), e = s.clone().addScaledVector(d, x).addScaledVector(p, h), y = new Vector3(0, 1, 0);
    this.up.position.copy(s); this.up.quaternion.setFromUnitVectors(y, e.clone().sub(s).normalize()); this.up.scale.set(1, k, 1);
    this.fore.position.copy(e); this.fore.quaternion.setFromUnitVectors(y, t.clone().sub(e).normalize()); this.fore.scale.set(1, k, 1);
  }
}

// ---- links of chain -------------------------------------------------------------------------------------------------
const link = () => once('link', () => { const c = new CatmullRomCurve3([[0.55, 0.5], [0.55, -0.5], [0.4, -0.95], [0, -1.12], [-0.4, -0.95], [-0.55, -0.5], [-0.55, 0.5], [-0.4, 0.95], [0, 1.12], [0.4, 0.95]].map(([x, y]) => new Vector3(x, y, 0)), true); return new TubeGeometry(c, 22, 0.24, 6, true); });
function chain(paths: Vector3[][], size = 1): InstancedMesh {
  const ms: Matrix4[] = [], step = 1.62 * size; for (const p of paths) { const c = new CatmullRomCurve3(p), n = Math.round(c.getLength() / step), y = new Vector3(0, 1, 0); for (let i = 0; i < n; i++) { const u = (i + 0.5) / n, q = new Quaternion().setFromUnitVectors(y, c.getTangentAt(u)); q.multiply(new Quaternion().setFromAxisAngle(y, (i % 2) * 1.57 + 0.5)); ms.push(new Matrix4().compose(c.getPointAt(u), q, new Vector3(size, size, size))); } }
  const m = new InstancedMesh(link(), iron, ms.length); ms.forEach((x, i) => m.setMatrixAt(i, x)); m.castShadow = m.receiveShadow = true; return m;
}

// ---- Nimrod: he has one word left, and it is a horn ---------------------------------------------------------------------
function nimrod(ticks: Tick[]) {
  const g = new Group(); g.add(solid(body('n', armDown(1))), solid(headOf('n', 3, 5)), solid(legs()));
  const arm = new Arm([-6.6, 11, 0.4], [-1, -0.7, 0.2]); g.add(arm.root);
  const c = new CatmullRomCurve3([[0, 0, 0], [-0.6, -1.2, 1], [-1.6, -2.2, 2.6], [-2.6, -1.9, 4.6], [-3.4, -0.4, 6.4], [-3.8, 1.6, 7.6]].map(p => new Vector3(...(p as P3)))), tube = new TubeGeometry(c, 28, 1, 14, false), pos = tube.attributes.position;
  for (let i = 0; i <= 28; i++) { const o = c.getPointAt(i / 28), r = 0.22 + (i / 28) ** 1.6 * 1.7 + (i % 7 === 0 ? 0.08 : 0); for (let j = 0; j <= 14; j++) { const n = i * 15 + j, v = new Vector3().fromBufferAttribute(pos, n).sub(o).multiplyScalar(r).add(o); pos.setXYZ(n, v.x, v.y, v.z); } } tube.computeVertexNormals(); tube.setAttribute('color', tube.attributes.normal.clone()); (tube.attributes.color.array as Float32Array).fill(0.9);
  const hornMesh = solid(tube, horn); (hornMesh.material as Material).side = DoubleSide; const fist = solid(once('fist', () => skinField(hide(join([add(egg([0, 0, 0], [1.25, 1.35, 1.2])), ...[-0.7, -0.2, 0.3, 0.8].map(y => add(limb([-0.8, y, 0.9], [0.8, y, 1], 0.36), 0.2))]), 0.05, 0.03), [-2, -2, -2], [2, 2, 2], 0.2))); arm.hand.add(fist); g.add(hornMesh);
  g.add(chain([[[-5.6, 11.8, 2.4], [-3, 9.4, 4.8], [0, 6.6, 5], [3, 3.2, 4.4], [5, 0, 2.6]].map(p => new Vector3(...(p as P3)))], 0.5));
  const mouth = new Vector3(0, 16.7, 3.2), rest = new Vector3(-1.4, 5.4, 5.4); let k = 0;
  ticks.push((time, dt, sim, scene) => {
    const w = sim.level.winds[0], t = sim.time, period = w?.period ?? 6, on = w?.on ?? 2.6, ph = (t + (w?.phase ?? 0)) % period, want = scene?.id === 'cocytus-nimrod' ? 0 : scene || ph < on || ph > period - 1.1 ? 1 : 0; // raised a full second before it sounds
    k += (want - k) * (1 - Math.exp(-dt * 5)); const m = rest.clone().lerp(mouth, ease(k)); hornMesh.position.copy(m); hornMesh.rotation.set(-0.25 * k + 0.7 * (1 - k), -0.15 + 0.7 * (1 - k), 0.1);
    const h = m.clone().add(new Vector3(-0.9, -1.3, 1.6)); arm.hand.position.copy(h); arm.reach(h); g.position.y = Math.sin(time * 0.6) * 0.08;
  });
  return g;
}

// ---- Ephialtes: carved to the boxes that are climbed --------------------------------------------------------------------
function ephialtes(ticks: Tick[]) {
  const g = new Group(), r = (v: number) => v - EPHIALTES.r;
  const parts: Part[] = [
    add(egg([0, -5, 0.5], [6.2, 6, 5])), add(block([0, -4.4, r(107.4)], [6, 6.4, 3.3], 1.8), 1.6), // belly under the arm
    add(block([0, 3.3, r(108.5)], [6.6, 2.4, 2.75], 0.5), 0.7), add(egg([5.6, 3.4, r(108.6)], [1.9, 2.3, 2.4]), 0.8), add(egg([-5.6, 3.3, r(109)], [1.5, 1.9, 1.9]), 0.7), add(limb([6.7, 11, -0.5], [6.6, 4, 2], 2.1, 1.9), 1),
    add(block([0, 6.7, r(106)], [6, 2.95, 3.3], 0.5), 0.5), add(block([0, 9.7, r(104.8)], [7.8, 3.6, 3.15], 0.7), 0.8), add(egg([6.9, 11, -0.6], [2, 2.15, 2.5]), 0.8), add(egg([-6.9, 11, -0.6], [2, 2.15, 2.5]), 0.8),
    add(egg([2.6, 10.6, r(106.7)], [2.6, 1.7, 1.15]), 0.7), add(egg([-2.6, 10.6, r(106.7)], [2.6, 1.7, 1.15]), 0.7), add(limb([-6.8, 11, -1.4], [-7, 3, -3.6], 2, 1.5), 0.9), add(limb([0, 12, -1.4], [0, 15.4, -1.1], 2.1, 1.9), 0.9),
    cut(limb([0, 12.6, r(108)], [0, 9.4, r(108)], 0.4), 0.7),
  ];
  g.add(solid(once('eph', () => skinField(hide(join(parts), 0.13, 0.06), [-10.4, -11, -6.5], [10.4, 16, 8.4], 0.3))), solid(legs()));
  const h = solid(headOf('e', 17, 3.2)); h.position.set(0, -0.2, -1.4); g.add(h);
  // "about with chains, that held him so begirt … as far as the fifth gyre" (31.88–90): five turns, each a handhold.
  const gyre = (y: number, hx: number, z0: number, z1: number, tilt: number) => { const p: Vector3[] = []; for (let i = 0; i <= 32; i++) { const a = i / 32 * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), q = 1 / Math.pow(Math.abs(c) ** 5 + Math.abs(s) ** 5, 0.2); p.push(new Vector3(c * q * hx, y + c * tilt, (z0 + z1) / 2 + s * q * (z1 - z0) / 2)); } return p; };
  const bound = chain([gyre(-1.2, 7, -5, 6.5, 0.5), gyre(2.3, 7.7, -4.6, 6.6, -0.5), gyre(7, 7, -4.2, 4.5, 0.35), gyre(8.4, 7.1, -4.2, 4.5, -0.35), gyre(11.2, 9.1, -4, 3.2, 0.55)]); g.add(bound);
  g.add(chain([[[19, -1.4, 4.2], [15.5, -2, 4.4], [11, -1.6, 4], [7, 0.4, 3.4]], [[19, 5, 11], [13, 5.5, 7], [8, 8.4, 3]], [[-19, 4, 11], [-13, 5.2, 6], [-8.4, 8.4, 2]]].map(p => p.map(q => new Vector3(...(q as P3)))), 1.15));
  // "There never was an earthquake of such might" (31.106). Small, or feet would leave the stone.
  ticks.push((time, _dt, sim) => { const on = sim.fired.has('quake') && !sim.fired.has('past'), b = Math.max(0, Math.sin(time * 1.55)) ** 10; h.rotation.set(0.05 + Math.sin(time * 0.5) * 0.02, on ? Math.sin(time * 31) * 0.04 * b : 0, on ? Math.sin(time * 23) * 0.05 * b : 0); const s = on ? b * 0.07 : 0; bound.position.set(Math.sin(time * 47) * s, Math.sin(time * 39) * s, 0); });
  return g;
}

// ---- Antaeus: the leaning tower -------------------------------------------------------------------------------------------
const toLocal = (p: V3): Vector3 => { const c = Math.cos(ANTAEUS.a * Math.PI / 180), s = Math.sin(ANTAEUS.a * Math.PI / 180); return new Vector3(p.x * c + p.z * s, p.y, -p.x * s + p.z * c - ANTAEUS.r); };
const HOME = toLocal(polar(PALM.a, PALM.r, PALM.y)), DOWN = toLocal(polar(SET_DOWN.a, SET_DOWN.r, LAKE + 0.5));
const KEYS = [0, 0.2, 0.45, 0.72, 1], PATH = [HOME, new Vector3(-1, 2.4, 10.8), new Vector3(-10, 0.6, 8.6), new Vector3(-17, -14, 0.6), DOWN], POSE = [[0.05, 0, 0], [0.62, 0.1, 0], [0.5, 0.62, -2], [0.26, 1.12, -6.5], [0.2, 1.42, -9.5]];
const key = (u: number) => { let i = 0; while (i < KEYS.length - 2 && u > KEYS[i + 1]) i++; return { i, t: clamp((u - KEYS[i]) / (KEYS[i + 1] - KEYS[i])) }; };
/** The palm's path in the world, for the moving solid that will carry the player. */
export const palmAt = (u: number): V3 => { const p = new CatmullRomCurve3(PATH, false, 'centripetal').getPoint((key(u).i + key(u).t) / 4); return local(ANTAEUS.a, p.x, p.z + ANTAEUS.r, p.y); };
function antaeus(ticks: Tick[]) {
  const g = new Group(), waist = new Group(), core = new Group(); g.add(solid(legs()), waist); waist.add(core); core.position.y = 4;
  const head = new Group(), hm = solid(headOf('a', 41, 3.8)); head.position.y = 14; hm.position.y = -14; head.add(hm); core.add(solid(body('a', [...armDown(1), add(egg([0, 11, -3], [5, 3, 2]), 1)])), head);
  const arm = new Arm([0, 0, 0], [-0.9, 0.2, -0.5]); g.add(arm.root);
  const palm = solid(once('palm', () => skinField(hide(join([add(block([0, -0.85, 0], [3.35, 0.85, 3.3], 0.75)), add(limb([-4.6, -0.9, 0], [-2.8, -0.9, 0], 1.05, 1.5), 1.2), add(egg([-1.6, -0.7, 2.7], [1.9, 0.95, 1.3]), 0.6), add(limb([-2, -0.8, 3.1], [0, -0.75, 4.5], 0.9, 0.7), 0.7), add(limb([0, -0.75, 4.5], [1.7, -0.6, 4.9], 0.7, 0.5), 0.3), cut(limb([-2, 0.35, 1.6], [2.4, 0.35, 2.2], 0.36, 0.2), 0.3), cut(limb([-2.2, 0.4, -0.8], [2.8, 0.36, 0.2], 0.4, 0.22), 0.3)]), 0.05, 0.03), [-6, -3, -4.4], [4.4, 1.6, 6.4], 0.19, 0.8)));
  const finger = once('finger', () => skinField(hide(join([add(limb([0, 0, 0], [2.3, 0, 0], 0.78, 0.7)), add(limb([2.3, 0, 0], [3.9, 0.85, 0], 0.7, 0.62), 0.25), add(limb([3.9, 0.85, 0], [4.7, 1.9, 0], 0.62, 0.45), 0.25), add(egg([2.3, 0.05, 0], [0.8, 0.8, 0.8]), 0.2)]), 0.04, 0.03), [-1.2, -1.4, -1.2], [5.8, 3, 1.2], 0.17, 0.6));
  const fingers = [-2.5, -0.85, 0.85, 2.45].map((z, i) => { const f = solid(finger); f.position.set(2.9, -0.8, z); f.scale.setScalar([0.8, 0.95, 1, 0.93][i]); f.rotation.y = -z * 0.045; return f; }); arm.hand.add(palm, ...fingers);
  const cloak = (hue: number, x: number, z: number) => { const m = new MeshStandardNodeMaterial({ color: hue, roughness: 0.95 }), o = new Mesh(once('cloak', () => skinField(join([add(limb([0, 0.1, 0], [0, 1.25, 0], 0.4, 0.2), 0.2), add(egg([0, 1.55, -0.02], [0.17, 0.2, 0.19]), 0.12), add(limb([-0.24, 1.2, 0], [0.24, 1.2, 0], 0.11), 0.12)]), [-0.6, -0.4, -0.6], [0.6, 1.9, 0.6], 0.07)), m); o.position.set(x, 0, z); return o; };
  const two = new Group(); two.add(cloak(0x8e2420, 0.6, 0.5), cloak(0xb9b2a0, -0.4, -0.3)); arm.hand.add(two);
  const curve = new CatmullRomCurve3(PATH, false, 'centripetal');
  const cue = ({ shot, u }: OnScreen) => shot === STOOP.lean ? { u: ease(u) * 0.2, curl: 0.6 } : shot === STOOP.lower ? { u: 0.24 + ease(u) * 0.76, curl: 0.6 } : shot === STOOP.rise ? { u: 0.92 * (1 - ease(u)), curl: 0.1 } : { u: 0, curl: shot === 2 ? u * 0.6 : 0 };
  const lerp3 = (u: number) => { const { i, t } = key(u), e = ease(t) * 0.5 + t * 0.5; return POSE[i].map((v, j) => v + (POSE[i + 1][j] - v) * e); };
  ticks.push((time, _dt, sim, scene) => {
    const solidHand = sim.level.solids.find(s => s.id === 'antaeus-hand'); let c: { u: number; curl: number } | null = scene?.id === 'cocytus-antaeus' ? cue(scene) : null;
    if (!c && solidHand) { const y = solidHand.c.y + solidHand.h.y, u = y > 0 ? 0 : clamp((PALM.y - y) / (PALM.y - LAKE - 0.5)); c = { u: u <= 0 ? 0 : 0.3 + 0.7 * u, curl: 0.35 }; }
    const live = c?.u ?? 0, { i, t } = key(live), pose = lerp3(live), hand = curve.getPoint((i + t) / 4), breath = Math.sin(time * 0.55);
    two.visible = scene?.id === 'cocytus-antaeus' && scene.shot === STOOP.lower;
    waist.position.y = -4 + pose[2]; waist.rotation.set(pose[0] + breath * 0.008, 0, pose[1], 'ZXY'); head.rotation.set(0.2 + (live < 0.3 ? 0.12 : -0.3), -0.12 + breath * 0.02, live > 0.3 ? -0.5 : 0);
    waist.updateMatrix(); const s = new Vector3(-6.4, 15, 0.4).applyMatrix4(waist.matrix); arm.hand.position.copy(hand); arm.reach(hand.clone().add(new Vector3(-4.7, -0.8, 0)), s);
    const curl = c?.curl ?? 0; fingers.forEach((f, j) => { f.rotation.z = 0.1 + curl * (1 + j * 0.06) + breath * 0.012; });
  });
  return g;
}

/** The others, "around the bank": too far off to be anything but towers. */
function crowd() {
  const geo = once('far', () => { const f = join([...trunk().filter(p => !p.cut), ...armDown(1), ...armDown(-1), ...skull().filter(p => !p.cut), ...mane(5, 4), ...[-1, 1].map(s => add(limb([s * 2.7, -5, 0], [s * 3.3, -28, 0], 2.9, 1.6), 0.8))]); return skinField(f, [-11, -29, -6], [11, 22, 7], 0.9); });
  const spots = [[192, 1.05], [224, 1.12], [262, 0.95], [304, 1.08]], m = new InstancedMesh(geo, giant, spots.length);
  spots.forEach(([a, s], i) => { const p = polar(a, 103); m.setMatrixAt(i, new Matrix4().compose(new Vector3(p.x, -1, p.z), new Quaternion().setFromEuler(new Euler(0, yawAt(a) + Math.sin(i * 5) * 0.4, 0)), new Vector3(s, s, s))); });
  // Briareus, whom Dante asks to see and is not shown (31.97-105): an outline that never gets nearer than the fog.
  const mat = new MeshBasicNodeMaterial(); mat.fog = false; mat.colorNode = tint(0x25313b).mul(ss(-34, 24, pw.y).mul(0.2).oneMinus()); const b = new Mesh(geo, mat), p = polar(BRIAREUS.a, BRIAREUS.r); b.position.set(p.x, 0, p.z); b.rotation.y = yawAt(BRIAREUS.a) + 0.35; b.scale.setScalar(1.35);
  const g = new Group(); g.add(m, b); return g;
}

/** The horn's breath made visible: frost torn sideways along the rim while the gust blows. */
function breath(ticks: Tick[]) {
  const mat = new MeshBasicNodeMaterial(); mat.transparent = true; mat.depthWrite = false; mat.side = DoubleSide; mat.color = new Color(0x9fb8c8); mat.opacityNode = ss(0, 0.5, uv().x).mul(ss(1, 0.7, uv().x)).mul(ss(0, 0.5, uv().y)).mul(ss(1, 0.5, uv().y)).mul(0.22);
  const N = 90, m = new InstancedMesh(new PlaneGeometry(5.5, 0.22), mat, N); m.instanceMatrix.setUsage(DynamicDrawUsage); m.frustumCulled = false; const o = new Matrix4(), q = new Quaternion(); let k = 0;
  ticks.push((time, dt, sim) => {
    const w = sim.level.winds[0], ph = (sim.time + (w?.phase ?? 0)) % (w?.period ?? 6); k += ((ph < (w?.on ?? 2.6) ? 1 : 0) - k) * (1 - Math.exp(-dt * 7)); m.visible = k > 0.02; if (!m.visible) return;
    for (let i = 0; i < N; i++) { const h = (i * 0.618034) % 1, h2 = (i * 0.7548) % 1, a = 6 + ((h + time * (0.38 + h2 * 0.2)) % 1) * 25, p = polar(a, RIM - 1 + h2 * 13, 0.4 + ((i * 0.43) % 1) * 7); q.setFromEuler(new Euler(h * 0.6, yawAt(a), 0)); m.setMatrixAt(i, o.compose(p as Vector3, q, new Vector3(k, 1, 1))); } m.instanceMatrix.needsUpdate = true;
  });
  return m;
}

export function giants(): Group {
  const all = new Group(), ticks: Tick[] = [];
  const place = (o: Group, g: { a: number; r: number }) => { const p = polar(g.a, g.r), w = new Group(); w.position.set(p.x, 0, p.z); w.rotation.y = yawAt(g.a); w.add(o); all.add(w); };
  place(nimrod(ticks), NIMROD); place(ephialtes(ticks), EPHIALTES); place(antaeus(ticks), ANTAEUS); all.add(crowd(), breath(ticks));
  all.userData.tick = ((t, dt, sim, scene) => { for (const f of ticks) f(t, dt, sim, scene); }) as Tick; return all;
}
