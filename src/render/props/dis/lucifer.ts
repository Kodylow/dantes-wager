/** The Emperor (34.28-57): trunk, arms, three faces joined at the crest, six wings of a bat, and the legs that hang the other way. */
import { BufferAttribute, BufferGeometry, Group, InstancedMesh, Matrix4, Mesh, Object3D, Quaternion, Vector3, type Material } from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import DIS from '../../../levels/dis.ts';
import { CENTRE, section, trunk } from '../../../levels/dis/shape.ts';
import { ball, fbm, join, limb, noise, ridge, sheet, skinOf, smin, type Field } from './geo.ts';
import { FACES, hideStuff, webStuff, type Wrist } from './carved.ts';
import { matter } from './matter.ts';

export const mesh = (g: BufferGeometry, m: Material, shadow = true) => { const o = new Mesh(g, m); o.castShadow = o.receiveShadow = shadow; return o; };
type Rand = () => number;

/** One lock of matted hair, hanging down -Y from its root and curling out along +Z. */
function lock(r: Rand) {
  const blades: BufferGeometry[] = [];
  for (let i = 0; i < 7; i++) { const x = (r() - 0.5) * 0.9, z = r() * 0.25, l = 1.6 + r() * 1.5, w = 0.1 + r() * 0.13, bx = (r() - 0.5) * 0.9, bz = 0.15 + r() * 0.5, tw = r() * 3; blades.push(sheet(1, 5, (u, v) => { const k = w * (1 - v * 0.92) * (u - 0.5) * 2; return [x + bx * v * v + Math.cos(tw) * k, -v * l, z + bz * Math.sin(v * 2.4) + Math.sin(tw) * k]; })); }
  return join(blades);
}
/** Joined, with soft shading across the joins. */
const fused = (gs: BufferGeometry[]) => { const g = mergeGeometries(gs)!; return g; };
const M = new Matrix4(), Q = new Quaternion(), S = new Vector3(), T = new Vector3();
/** Locks laid over a surface given by `at(i)` = position, outward direction and size. */
export function locks(count: number, r: Rand, at: (i: number) => { p: Vector3; out: Vector3; s: number } | null) {
  const m = new InstancedMesh(lock(r), matter().hair, count); let n = 0;
  for (let i = 0; i < count; i++) { const a = at(i); if (!a) continue; Q.setFromUnitVectors(new Vector3(0, 0, 1), T.copy(a.out).setY(0).normalize()); Q.multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), (r() - 0.5) * 0.5)); S.setScalar(a.s); m.setMatrixAt(n++, M.compose(a.p, Q, S)); }
  m.count = n; m.castShadow = false; m.receiveShadow = true; m.computeBoundingSphere(); return m;
}

/** Places where the arm has split: the same two the level leaves open, as positions along it. */
export let RENTS: [Vector3, Vector3][] = [];
export const setRents = (r: [Vector3, Vector3][]) => { RENTS = r; };
/** A soul as a plain body, no features: for the ice and for the three mouths. `bend` folds it, bow-like. */
export function soul(arms: number, bend = 0, spread = 0.12, cell = 0.125) {
  const c = Math.cos(bend), s = Math.sin(bend), parts: Field[] = [limb(0, 0.92, 0, 0, 0.88 + 0.5 * c, 0.5 * s, 0.13, 0.17), ball(0, 0.88 + 0.86 * c, 0.86 * s + 0.02, 0.1, 0.13, 0.115), limb(0, 0.88 + 0.55 * c, 0.55 * s, 0, 0.88 + 0.8 * c, 0.8 * s, 0.09, 0.06)];
  for (const k of [-1, 1]) { const kx = k * (0.1 + spread), kz = 0.07 + bend * 0.14, sy = 0.88 + 0.52 * c, sz = 0.52 * s, ex = k * (0.28 + arms * 0.1), ey = sy - 0.28 + arms * 0.42; parts.push(limb(k * 0.08, 0.9, 0, kx, 0.46, kz, 0.105, 0.07), limb(kx, 0.46, kz, kx, 0.05, -bend * 0.2, 0.07, 0.042), limb(kx, 0.03, -bend * 0.2, kx, 0.0, 0.14 - bend * 0.2, 0.045, 0.03), limb(k * 0.17, sy, sz, ex, ey, sz + 0.12, 0.065, 0.048), limb(ex, ey, sz + 0.12, k * 0.2, ey - 0.25 + arms * 0.6, sz + 0.27, 0.048, 0.032)); }
  const f: Field = (x, y, z) => { let d = 9; for (const p of parts) d = smin(d, p(x, y, z), 0.09); return d - (cell > 0.1 ? 0.025 : 0); };
  return skinOf(f, [-0.75, -0.15, -0.5], [0.75, 2.1, 1.3], cell);
}

/** What moves about the heads: the three in his teeth, his tears and the "bloody drivel" (34.54), frozen where they ran. */
function mouths(ticks: Tick[]) {
  const m = matter(), g = new Group(), jaws: Object3D[] = [], open: [number, number, number] = [0.42, 0.42, 0.42]; g.position.set(0, 84, 5);
  const run = (n: number, x0: number, w: number, y0: number, z0: number, lo: number, hi: number, r: Rand) => { const q: BufferGeometry[] = []; for (let i = 0; i < n; i++) { const x = x0 + (r() - 0.5) * w, l = lo + r() ** 2 * (hi - lo), k = 0.07 + l * 0.013, a = r() * 9; const c = sheet(6, 9, (u, v) => { const t = u * 6.283, e = k * (1 - v) ** 0.7 * (1 + 0.25 * noise(v * 6, a, u * 3)); return [x + Math.cos(t) * e, y0 - v * l, z0 - Math.abs(x) * 0.22 + Math.sin(t) * e]; }, { closed: true }); q.push(c); } return join(q); };
  let seed = 5; const r = () => (seed = seed * 16807 % 2147483647) / 2147483647, tears = join([run(5, -5.2, 3, 5.6, 14.6, 2, 11, r), run(5, 5.2, 3, 5.6, 14.6, 2, 11, r)]), drivel = run(11, 0, 8, -13.4, 12.6, 2, 9, r);
  FACES.forEach((q, i) => { const h = new Group(); h.position.set(...q.at); h.rotation.y = q.yaw; h.scale.setScalar(q.s); h.add(mesh(tears, m.ice, false), mesh(drivel, m.blood, false)); const jaw = new Object3D(); jaw.position.set(0, -9.4, 11.6); h.add(jaw); jaws.push(jaw); g.add(h);
    // The one in front "plies his legs without"; the others hang and writhe.
    const hang = i ? 2.75 : -0.85; ticks.push(t => { const k = t * (i ? 0.9 : 2.1) + i * 2; jaw.rotation.set(hang + Math.sin(k) * 0.16, Math.sin(k * 0.7 + 1) * 0.3, Math.sin(k * 1.3) * 0.14); open[i] = 0.4 + 0.09 * Math.sin(t * 1.7 + i * 2.3) * Math.max(0, Math.sin(t * 0.41 + i)); }); });
  const y = g.position.y; ticks.push(t => { g.position.y = y + Math.sin(t * 0.55) * 0.25; g.rotation.x = 0.06 + Math.sin(t * 0.32) * 0.02; }); return { g, jaws, open };
}
/** `spread`: his wings, 0 folded to 1 "opened wide apart" (34.72). */
export type Tick = (time: number, dt: number, spread: number) => void;

/** One wing, spread along +X. "No feathers had they, but as of a bat / Their fashion was" (34.49-50). */
function wing() {
  const E = new Vector3(30, 18, -4), W = new Vector3(56, 40, -8), O = new Vector3(0, 0, 0), tips = [new Vector3(126, 58, -16), new Vector3(122, 14, -12), new Vector3(100, -18, -8), new Vector3(64, -34, -4), new Vector3(8, -30, 0)];
  const bone = (a: Vector3, b: Vector3, r0: number, r1: number, sag = 0) => sheet(14, 30, (u, v) => { const p = a.clone().lerp(b, v), t = u * Math.PI * 2, r = (r0 + (r1 - r0) * v) * (1 + 0.12 * Math.exp(-(((v % 0.5) - 0.02) ** 2) * 60) + 0.16 * noise(v * 9, a.x, Math.cos(t))), d = b.clone().sub(a).normalize(), x = new Vector3(0, 0, 1), y = new Vector3().crossVectors(d, x).normalize(); p.y += Math.sin(v * Math.PI) * sag; return [p.x + (y.x * Math.cos(t)) * r, p.y + y.y * Math.cos(t) * r, p.z + Math.sin(t) * r]; }, { closed: true, flip: true });
  const bones = [bone(O, E, 4.6, 3, 1), bone(E, W, 3, 2.1, 1), ...tips.slice(0, 4).map((t, i) => bone(W, t, 1.5 - i * 0.12, 0.3, 5)), bone(W, new Vector3(57, 50, -4), 1.6, 0.2)];
  const web: BufferGeometry[] = [];
  for (let i = 0; i < 4; i++) { const a = tips[i], b = tips[i + 1]; web.push(sheet(26, 34, (u, v) => { const from = i === 3 ? (u < 0.5 ? W.clone().lerp(E, u * 2) : E.clone().lerp(O, u * 2 - 1)) : W, tip = a.clone().lerp(b, u), cup = Math.sin(u * Math.PI), p = from.clone().lerp(tip, v * (1 - 0.2 * cup)); p.y += Math.sin(v * Math.PI) * 5 * (1 - u * (i === 3 ? 1 : 0)) * (1 - cup * 0.5); p.z -= cup * Math.sin(v * Math.PI * 0.9) * 7; p.z += noise(p.x * 0.1, p.y * 0.1, i) * 1.4 + Math.sin(u * 40 + noise(p.x * 0.05, p.y * 0.05, i) * 5) * 0.35 * cup * v; const torn = Math.max(0, noise(p.x * 0.16, p.y * 0.16, i + 9) - 0.25) * v ** 6 * 16; p.lerp(from, torn / 60); return [p.x, p.y, p.z]; })); }
  // How far each point goes with the wrist: the fingers and the skin between them wholly, the last sail less and less towards the body.
  const B = join(bones), n = B.attributes.position.count, inner = 2 * n / bones.length, w = new Float32Array(n).fill(1, inner); B.setAttribute('bend', new BufferAttribute(w, 1));
  web.forEach((g, i) => { const p = g.attributes.position.count, q = new Float32Array(p).fill(1); if (i === 3) for (let j = 0; j < p; j++) { const u = 1 - (j % 27) / 26, v = Math.floor(j / 27) / 34, far = Math.min(1, v * 3); q[j] = u ** 1.5 * (far + (1 - far) * u ** 8); } g.setAttribute('bend', new BufferAttribute(q, 1)); });
  return { bones: B, web: fused(web) };
}
const ease = (u: number) => u * u * (3 - 2 * u);
export interface Wing { /** Right or left of him: 1 is +X. */ side: 1 | -1; /** 0 the highest pair. */ row: number; /** The joint at his shoulder. Zero lies straight out along +X. */ arm: Group; wrist: Wrist; tilt: number; back: number }
/** His six wings, folded by nobody: whoever has them turns `arm` and sets `wrist`. */
export function wingSet(): { root: Group; all: Wing[] } {
  const root = new Group(), all: Wing[] = [], { bones, web } = wing(), skin = hideStuff({ dry: true, wing: true }), web2 = webStuff(), roots = [[20, 52, -13, 0.32, 0.55], [32, 40, -15, 0.02, 0.4], [34, 22, -14, -0.34, 0.5]];
  roots.forEach(([x, y, z, tilt, back], row) => { for (const side of [1, -1] as const) { const w = new Group(); w.scale.set(side, 1, 1); w.position.set(side * x, y, z); const arm = new Group(), wrist = { lag: 0, fold: 0 }; for (const o of [mesh(bones, skin), mesh(web, web2)]) { o.userData.wrist = wrist; o.frustumCulled = false; arm.add(o); } w.add(arm); root.add(w); all.push({ side, row, arm, wrist, tilt, back }); } });
  return { root, all };
}
function wings(ticks: Tick[]) {
  const { root, all } = wingSet();
  for (const { row: i, arm, wrist, tilt, back } of all) { let k = 0; ticks.push((t, dt, spread) => { const go = (spread - k) * (1 - Math.exp(-dt * (6 - i * 1.6))); k += go; const lag = Math.max(-0.5, Math.min(0.5, go / Math.max(dt, 1e-3) * 0.3)); wrist.lag += (lag - wrist.lag) * (1 - Math.exp(-dt * 5)); arm.rotation.set(0, back + 0.75 - k * 1.05, tilt + 0.5 - k * 0.42 + Math.sin(t * 0.3 + i) * 0.015); }); }
  return root;
}

/** Trunk below the ice, and legs that hang below the centre until the world turns and they stand. */
function lower() {
  const parts: BufferGeometry[] = [];
  parts.push(sheet(120, 50, (u, v) => { const y = 1 + (CENTRE - 9 - 1) * v, t = u * Math.PI * 2, { a, b } = trunk(y), s = section(a, b, t) + 0.5 * fbm(Math.cos(t) * 7, y * 0.13, Math.sin(t) * 7) - 0.2; return [Math.cos(t) * s, y, -Math.sin(t) * s]; }, { closed: true, flip: true }));
  for (const s of [-1, 1]) {
    // thigh, knee, shank, heel: leaning apart, bent a little, as if he had been thrown
    const path = [[19.5, 4, 0, 20.5, 26], [20, -8, 0, 20.6, 27.6], [21.5, -32, 0.5, 18.6, 27.4], [24, -48, 2, 15.5, 22], [26, -64, 6, 12.6, 15], [27, -76, 7, 13, 14], [28, -88, 3, 12, 14], [29, -106, -3, 9.4, 11], [30, -124, -6, 6.6, 8], [30, -134, -6, 7.4, 9]];
    parts.push(sheet(56, 54, (u, v) => { const k = v * (path.length - 1.0001), i = Math.floor(k), f = ease(k - i), q = (j: number) => path[i][j] + (path[i + 1][j] - path[i][j]) * f, t = u * Math.PI * 2, y = CENTRE + q(1), r = section(q(3), q(4), t, 2.7) * (1 + 0.05 * fbm(Math.cos(t) * 3 + s * 9, y * 0.09, Math.sin(t) * 3)); return [s * q(0) + Math.cos(t) * r, y, q(2) - Math.sin(t) * r]; }, { closed: true, flip: true }));
  }
  return parts;
}
function feet() {
  return join([-1, 1].map(s => { const x = s * 30, y = CENTRE - 134, parts: Field[] = [limb(x, y + 4, -6, x, y - 5, 4, 8, 6.5), limb(x, y - 4, -4, x + s * 3, y - 8, 26, 6, 4.6), limb(x, y - 3, -8, x, y - 9, -17, 5, 4)], toes = [-2, -1, 0, 1, 2].map(i => limb(x + s * 3 + i * 2.6, y - 8, 24, x + s * 3 + i * 4.4, y - 7 + Math.abs(i), 38 - Math.abs(i) * 2, 2.6, 0.5)); return skinOf((a, b, c) => { let d = 1e9; for (const p of parts) d = smin(d, p(a, b, c), 4); for (const p of toes) d = smin(d, p(a, b, c), 1.5); return d + 0.3 * ridge(a * 0.3, b * 0.4, c * 0.3); }, [x - 18, y - 18, -26], [x + 18, y + 14, 44], 1.4); }));
}

export function lucifer(r: Rand) {
  const m = matter(), above = new Group(), below = new Group(), ticks: Tick[] = [];
  const { g: heads, jaws, open: gape } = mouths(ticks); above.add(heads, wings(ticks));
  below.add(mesh(join(lower()), m.fell), mesh(feet(), m.fell));
  // Fell on the flanks: thick where the player goes down him and up him, thinner elsewhere.
  // Keep the hair back from the ledges near the centre, on both sides of the turn, so the player can always be seen.
  const ledges = DIS.solids.filter(q => q.id.startsWith('c:fell')), clear = (p: Vector3) => !ledges.some(q => Math.abs(p.x - q.c.x) < q.h.x + 0.5 && p.y - q.c.y < 5.5 && p.y - q.c.y > -5.5) || r() < 0.22,
    tufted = DIS.solids.filter(q => q.id.startsWith('a:fell') && q.c.y < 0), open = (p: Vector3) => !tufted.some(q => Math.abs(p.z - q.c.z) < q.h.z + 5 && Math.abs(p.x - q.c.x) < q.h.x + 5 && p.y - q.c.y < 8 && p.y - q.c.y > -3);
  const onTrunk = (y0: number, y1: number, t0: number, t1: number, s0: number) => () => { const y = y0 + (y1 - y0) * r(), t = t0 + (t1 - t0) * r(), { a, b } = trunk(y), s = section(a, b, t) + 0.1, p = new Vector3(Math.cos(t) * s, y, Math.sin(t) * s); return p.z > 12 && p.y < -60 && !clear(p) || (p.x < -28 || p.z > 12) && p.y > -60 && !open(p) ? null : { p, out: new Vector3(Math.cos(t) / a, 0, Math.sin(t) / b), s: s0 * (0.7 + r() * 0.9) }; };
  const flank = new Group(), hip = new Group();
  flank.add(locks(1500, r, onTrunk(4, -46, Math.PI * 0.72, Math.PI * 1.12, 1.35)), locks(260, r, onTrunk(4, -46, Math.PI * 0.4, Math.PI * 0.72, 2.2)));
  hip.add(locks(1300, r, onTrunk(-44, -90, Math.PI * 0.45, Math.PI * 1.02, 1.5)), locks(1000, r, onTrunk(-34, -90, 0.05, Math.PI * 0.5, 1.7))); below.add(flank, hip);
  const onThigh = (n: number) => locks(n, r, i => { const s = i % 4 ? -1 : 1, y = CENTRE - 2 - r() * 74, k = (CENTRE - y) / 76, R = 20.5 - k * 7.6, D = 27.4 - k * 12, t = Math.PI * (r() * 1.2 - 0.1), q = section(R, D, t, 2.7) + 0.1, p = new Vector3(s * (19.7 + k * 6.6) + Math.cos(t) * q, y, k * 5 + Math.sin(t) * q); return p.z > 12 && !clear(p) ? null : { p, out: new Vector3(Math.cos(t), 0, Math.sin(t)), s: 1.5 + r() * 1.4 }; });
  hip.add(onThigh(1500));
  return { above, below, heads, jaws, gape, flank, hip, ticks };
}
