/** The Emperor (34.28-57): trunk, arms, three faces joined at the crest, six wings of a bat, and the legs that hang the other way. */
import { BufferGeometry, ConeGeometry, Group, InstancedMesh, Matrix4, Mesh, Object3D, Quaternion, SphereGeometry, Vector3, type Material } from 'three/webgpu';
import DIS from '../../../levels/dis.ts';
import { ARM, armAt, CENTRE, section, trunk } from '../../../levels/dis/shape.ts';
import { ball, fbm, join, limb, noise, ridge, sheet, skinOf, smin, type Field } from './geo.ts';
import { matter } from './matter.ts';

export const mesh = (g: BufferGeometry, m: Material, shadow = true) => { const o = new Mesh(g, m); o.castShadow = o.receiveShadow = shadow; return o; };
type Rand = () => number;

/** One lock of matted hair, hanging down -Y from its root and curling out along +Z. */
function lock(r: Rand) {
  const blades: BufferGeometry[] = [];
  for (let i = 0; i < 7; i++) { const x = (r() - 0.5) * 0.9, z = r() * 0.25, l = 1.6 + r() * 1.5, w = 0.1 + r() * 0.13, bx = (r() - 0.5) * 0.9, bz = 0.15 + r() * 0.5, tw = r() * 3; blades.push(sheet(1, 5, (u, v) => { const k = w * (1 - v * 0.92) * (u - 0.5) * 2; return [x + bx * v * v + Math.cos(tw) * k, -v * l, z + bz * Math.sin(v * 2.4) + Math.sin(tw) * k]; })); }
  return join(blades);
}
const M = new Matrix4(), Q = new Quaternion(), S = new Vector3(), T = new Vector3();
/** Locks laid over a surface given by `at(i)` = position, outward direction and size. */
export function locks(count: number, r: Rand, at: (i: number) => { p: Vector3; out: Vector3; s: number } | null) {
  const m = new InstancedMesh(lock(r), matter().hair, count); let n = 0;
  for (let i = 0; i < count; i++) { const a = at(i); if (!a) continue; Q.setFromUnitVectors(new Vector3(0, 0, 1), T.copy(a.out).setY(0).normalize()); Q.multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), (r() - 0.5) * 0.5)); S.setScalar(a.s); m.setMatrixAt(n++, M.compose(a.p, Q, S)); }
  m.count = n; m.castShadow = false; m.receiveShadow = true; m.computeBoundingSphere(); return m;
}

const trunkField: Field = (x, y, z) => { const { a, b } = trunk(y), s = section(a, b, Math.atan2(z, x)); return (Math.hypot(x, z) / s - 1) * Math.min(a, b) * 0.9; };
/** Breast, shoulders and neck, "issued from the ice from his mid-breast". */
function torso() {
  const parts: Field[] = [ball(19, 20, 18, 21, 15, 11), ball(-19, 20, 18, 21, 15, 11), ball(49, 32, 2, 17, 15, 15), ball(-49, 30, 3, 17, 13, 14), limb(-44, 38, 0, 0, 48, 2, 9, 12), limb(44, 38, 0, 0, 48, 2, 9, 12), limb(0, 40, -2, 0, 68, 3, 17, 13), limb(-12, 44, 14, -5, 66, 12, 3.5, 3), limb(12, 44, 14, 5, 66, 12, 3.5, 3)];
  const ribs = [0, 1, 2].flatMap(i => [-1, 1].map(s => limb(s * 40, 10 - i * 6, 12, s * 9, 6 - i * 5, 27, 2.2, 1.6)));
  const f: Field = (x, y, z) => { let d = y < 44 ? trunkField(x, y, z) : 50; for (const p of parts) d = smin(d, p(x, y, z), 9); for (const p of ribs) d = smin(d, p(x, y, z), 3.4); d += 0.55 * noise(x * 0.16, y * 0.16, z * 0.16) + 0.3 * ridge(x * 0.33, y * 0.5, z * 0.33); return x < -34 && x > -66 && z < 16 && z > -8 ? Math.max(d, y - 40.05) : d; };
  return skinOf(f, [-70, -7, -34], [70, 70, 40], 1.55);
}
/** Left arm: its crest is ground, so it is planed flat along the line the collision follows. */
function climbedArm() {
  const c = ARM.map(({ p, w }) => ({ x: p.x, z: p.z, y: p.y + 0.12, r: w * 1.22 }));
  const segs = c.slice(1).map((b, i) => { const a = c[i]; return limb(a.x, a.y - a.r * 0.74, a.z, b.x, b.y - b.r * 0.74, b.z, a.r, b.r); });
  const crest = (x: number, z: number) => { let best = 1e9, y = 0; for (let i = 0; i < c.length - 1; i++) { const a = c[i], b = c[i + 1], dx = b.x - a.x, dz = b.z - a.z, t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz))), d = Math.hypot(x - a.x - dx * t, z - a.z - dz * t); if (d < best) { best = d; y = a.y + (b.y - a.y) * t; } } return y; };
  const fingers = [[-21, 171, 3, 0.2], [-27.5, 175, 3.6, 0], [-34, 174.5, 3.4, -0.1], [-40, 170, 3, -0.3]].map(([x, z, y, a]) => { const s = Math.sin(a), k = Math.cos(a), f = limb(x - s * 9, y - 1.4, z - k * 9, x + s * 6, y - 1.6, z + k * 6, 3.1, 2.5), nail = limb(x + s * 6, y - 2.2, z + k * 6, x + s * 9.5, 0, z + k * 9.5, 1.9, 0.5); return ((px, py, pz) => Math.max(smin(f(px, py, pz), nail(px, py, pz), 1), py - y - 0.04)) as Field; });
  const f: Field = (x, y, z) => { let d = 1e9; for (const s of segs) d = smin(d, s(x, y, z), 3); d += 0.5 * ridge(x * 0.2, y * 0.35, z * 0.2) * (y < crest(x, z) - 2 ? 1 : 0.2); d = Math.max(d, y - crest(x, z) - 0.05 * noise(x, 0, z)); for (const g of fingers) d = smin(d, g(x, y, z), 1.6); for (const [a, b] of RENTS) d = Math.max(d, slab(x, y, z, a, b)); return d; };
  return skinOf(f, [-80, -2, 2], [-12, 43, 188], 1.25);
}
/** Places where the arm has split: the same two the level leaves open, as positions along it. */
export let RENTS: [Vector3, Vector3][] = [];
export const setRents = (r: [Vector3, Vector3][]) => { RENTS = r; };
/** Positive inside a split. */
const slab = (x: number, y: number, z: number, a: Vector3, b: Vector3) => { const dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz), t = ((x - a.x) * dx + (z - a.z) * dz) / l, jag = 0.35 * noise(x * 0.5, y * 0.5, z * 0.5), across = Math.abs((x - a.x) * dz - (z - a.z) * dx) / l; return across < 17 && y > 0.4 ? Math.min(t, l - t) + jag : -9; };
function restingArm() { const f0 = limb(50, 33, 3, 88, 12, 34, 14, 11), f1 = limb(88, 12, 34, 74, 1, 96, 11, 7), h = [0, 1, 2, 3].map(i => limb(74 - i * 2, 2, 94, 62 + i * 9, 0, 122 + (i % 2) * 4, 4, 2)); const f: Field = (x, y, z) => { let d = smin(f0(x, y, z), f1(x, y, z), 6); for (const q of h) d = smin(d, q(x, y, z), 3); return d + 0.6 * ridge(x * 0.2, y * 0.3, z * 0.2); }; return skinOf(f, [40, -3, -14], [106, 52, 132], 2); }

/** One face of the three, looking down +Z: a mask of ruin, all brow and maw. */
function face() {
  const add: [Field, number][] = [[ball(0, 2, -2, 14, 20, 13), 1], [limb(0, 5.5, 13, 12, 11, 7, 3.6, 2.6), 3], [limb(0, 5.5, 13, -12, 11, 7, 3.6, 2.6), 3], [limb(0, 6, 13, 0, -3, 16.6, 1.9, 2.9), 3], [ball(9.5, -2.5, 8.5, 4.6, 4, 4.4), 3], [ball(-9.5, -2.5, 8.5, 4.6, 4, 4.4), 3], [limb(-8, -6, 10.5, 8, -6, 10.5, 2.4, 2.4), 2.4], [limb(11, -6, 3, 3, -19, 11.5, 4, 3.4), 3], [limb(-11, -6, 3, -3, -19, 11.5, 4, 3.4), 3], [ball(0, -20, 11.5, 5, 4, 4), 3], [limb(6, 13, 9, 3, 24, 0, 2, 1.4), 2], [limb(-6, 13, 9, -3, 24, 0, 2, 1.4), 2]];
  const cut: Field[] = [ball(6.2, 4, 12.5, 3.7, 2.5, 4), ball(-6.2, 4, 12.5, 3.7, 2.5, 4), ball(0, -11.6, 13, 6.8, 5, 9), ball(2, -4.4, 18.4, 1, 1.4, 1.6), ball(-2, -4.4, 18.4, 1, 1.4, 1.6)];
  const f: Field = (x, y, z) => { let d = 1e9; for (const [p, k] of add) d = smin(d, p(x, y, z), k); d += 0.35 * ridge(x * 0.28, y * 0.55, z * 0.28) + 0.16 * noise(x, y, z); for (const c of cut) d = -smin(-d, c(x, y, z), 1.4); return Math.max(d, -z - 6); };
  return skinOf(f, [-20, -27, -8], [20, 27, 24], 0.78);
}
const fang = (x: number, y: number, z: number, l: number, down: boolean, r: number) => { const g = new ConeGeometry(r, l, 5, 2); if (down) g.rotateX(Math.PI); g.translate(x, y + (down ? -l / 2 : l / 2), z); return g; };
const maw = () => { const g: BufferGeometry[] = []; for (let i = 0; i < 9; i++) { const a = (i - 4) / 4, x = a * 5.8, z = 13.6 - a * a * 3.6; g.push(fang(x, -7, z, i % 3 === 1 ? 3.6 : 2.2, true, 0.62)); g.push(fang(x * 0.86, -16.2, z - 1, i % 3 === 0 ? 2.8 : 1.7, false, 0.55)); } return join(g); };
/** Tears and "bloody drivel" (34.54), frozen where they ran. */
const weeping = (z0: number) => { const g: BufferGeometry[] = []; for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { const x = s * (4.6 + i * 1.7), l = 8 + i * 4 - (i === 2 ? 7 : 0); const c = new ConeGeometry(0.34, l, 5, 4); c.rotateX(Math.PI); c.translate(x, 1.6 - l / 2, z0 + 1.6 - i * 1.5); g.push(c); } return join(g); };
const drivel = () => { const g: BufferGeometry[] = []; for (let i = 0; i < 8; i++) { const a = (i - 3.5) / 3.5, l = 4 + ((i * 37) % 9); const c = new ConeGeometry(0.4, l, 5, 3); c.rotateX(Math.PI); c.translate(a * 5, -17 - l / 2, 14.6 - a * a * 3); g.push(c); } return join(g); };

/** A soul as a plain body, no features: for the ice and for the three mouths. `bend` folds it, bow-like. */
export function soul(arms: number, bend = 0, spread = 0.12, cell = 0.125) {
  const c = Math.cos(bend), s = Math.sin(bend), parts: Field[] = [limb(0, 0.92, 0, 0, 0.88 + 0.5 * c, 0.5 * s, 0.13, 0.17), ball(0, 0.88 + 0.86 * c, 0.86 * s + 0.02, 0.1, 0.13, 0.115), limb(0, 0.88 + 0.55 * c, 0.55 * s, 0, 0.88 + 0.8 * c, 0.8 * s, 0.09, 0.06)];
  for (const k of [-1, 1]) { const kx = k * (0.1 + spread), kz = 0.07 + bend * 0.14, sy = 0.88 + 0.52 * c, sz = 0.52 * s, ex = k * (0.28 + arms * 0.1), ey = sy - 0.28 + arms * 0.42; parts.push(limb(k * 0.08, 0.9, 0, kx, 0.46, kz, 0.105, 0.07), limb(kx, 0.46, kz, kx, 0.05, -bend * 0.2, 0.07, 0.042), limb(kx, 0.03, -bend * 0.2, kx, 0.0, 0.14 - bend * 0.2, 0.045, 0.03), limb(k * 0.17, sy, sz, ex, ey, sz + 0.12, 0.065, 0.048), limb(ex, ey, sz + 0.12, k * 0.2, ey - 0.25 + arms * 0.6, sz + 0.27, 0.048, 0.032)); }
  const f: Field = (x, y, z) => { let d = 9; for (const p of parts) d = smin(d, p(x, y, z), 0.09); return d - (cell > 0.1 ? 0.025 : 0); };
  return skinOf(f, [-0.75, -0.15, -0.5], [0.75, 2.1, 1.3], cell);
}

/** Head: three faces "joined together at the crest" (34.42). Returns ticking parts. */
function head(ticks: Tick[]) {
  const m = matter(), g = new Group(), f = face(), teeth = maw(), tears = weeping(13), gore = drivel(), eye = join([-1, 1].map(s => new SphereGeometry(2.5, 14, 10).translate(s * 6.1, 3.6, 7.1))), sinner = soul(0.9, 0.25, 0.22, 0.06);
  g.position.set(0, 84, 5);
  const crest: BufferGeometry[] = []; for (let i = 0; i < 15; i++) { const a = i / 15 * Math.PI * 2, l = 9 + (i * 7 % 5) * 2.4, c = new ConeGeometry(1.7, l, 6, 3); c.translate(0, l / 2, 0); c.rotateX(0.35 + 0.1 * (i % 3)); c.rotateY(a); c.translate(Math.sin(a) * 6.5, 19.5, Math.cos(a) * 6.5 - 4); crest.push(c); }
  const back = skinOf((x, y, z) => ball(0, 3, -4, 15, 20, 14)(x, y, z) + 0.8 * ridge(x * 0.2, y * 0.3, z * 0.2), [-18, -20, -22], [18, 26, 12], 1.6);
  g.add(mesh(back, m.hide), mesh(join(crest), m.ice, false));
  for (let i = 0; i < 3; i++) {
    const h = new Group(); h.rotation.y = i === 0 ? 0 : i === 1 ? -Math.PI * 0.56 : Math.PI * 0.56; h.position.set(i === 0 ? 0 : i === 1 ? -6 : 6, i ? -1.5 : 0, i ? -3 : 2); h.scale.setScalar(i ? 0.94 : 1.04);   // his right hand is our left as we face him: "'twixt white and yellow" stands at -X
    h.add(mesh(f, m.brow[i]), mesh(eye, m.eye, false), mesh(tears, m.ice, false), mesh(gore, m.blood, false), mesh(teeth, m.shade, false));
    const jaw = new Object3D(), s = mesh(sinner, m.shade, false); s.scale.setScalar(5.4); s.position.y = i ? -4 : -5.6; const hang = i ? 2.75 : -1.25; jaw.position.set(0, i ? -11 : -11.4, 14.6); jaw.add(s); h.add(jaw); g.add(h);
    // The one in front "plies his legs without"; the others hang and writhe.
    ticks.push(t => { const k = t * (i ? 0.9 : 2.1) + i * 2; jaw.rotation.set(hang + Math.sin(k) * 0.16, Math.sin(k * 0.7 + 1) * 0.3, Math.sin(k * 1.3) * 0.14); });
  }
  const chew = g.position.y; ticks.push(t => { g.position.y = chew + Math.sin(t * 0.55) * 0.25; g.rotation.x = 0.1 + Math.sin(t * 0.32) * 0.02; });
  return g;
}
/** `spread`: his wings, 0 folded to 1 "opened wide apart" (34.72). */
export type Tick = (time: number, dt: number, spread: number) => void;

/** One wing, spread along +X. "No feathers had they, but as of a bat / Their fashion was" (34.49-50). */
function wing() {
  const E = new Vector3(30, 18, -4), W = new Vector3(56, 40, -8), O = new Vector3(0, 0, 0), tips = [new Vector3(126, 58, -16), new Vector3(122, 14, -12), new Vector3(100, -18, -8), new Vector3(64, -34, -4), new Vector3(8, -30, 0)];
  const bone = (a: Vector3, b: Vector3, r0: number, r1: number, sag = 0) => sheet(8, 10, (u, v) => { const p = a.clone().lerp(b, v), t = u * Math.PI * 2, r = (r0 + (r1 - r0) * v) * (1 + 0.35 * Math.exp(-(((v % 0.5) - 0.02) ** 2) * 160)), d = b.clone().sub(a).normalize(), x = new Vector3(0, 0, 1), y = new Vector3().crossVectors(d, x).normalize(); p.y += Math.sin(v * Math.PI) * sag; return [p.x + (y.x * Math.cos(t)) * r, p.y + y.y * Math.cos(t) * r, p.z + Math.sin(t) * r]; }, { closed: true, flip: true });
  const bones = [bone(O, E, 4.6, 3, 1), bone(E, W, 3, 2.1, 1), ...tips.slice(0, 4).map((t, i) => bone(W, t, 1.5 - i * 0.12, 0.3, 5)), bone(W, new Vector3(57, 50, -4), 1.6, 0.2)];
  const web: BufferGeometry[] = [];
  for (let i = 0; i < 4; i++) { const a = tips[i], b = tips[i + 1]; web.push(sheet(10, 12, (u, v) => { const from = i === 3 ? (u < 0.5 ? W.clone().lerp(E, u * 2) : E.clone().lerp(O, u * 2 - 1)) : W, tip = a.clone().lerp(b, u), cup = Math.sin(u * Math.PI), p = from.clone().lerp(tip, v * (1 - 0.2 * cup)); p.y += Math.sin(v * Math.PI) * 5 * (1 - u * (i === 3 ? 1 : 0)) * (1 - cup * 0.5); p.z -= cup * Math.sin(v * Math.PI * 0.9) * 7; p.z += noise(p.x * 0.1, p.y * 0.1, i) * 1.4; return [p.x, p.y, p.z]; })); }
  return { bones: join(bones), web: join(web) };
}
const ease = (u: number) => u * u * (3 - 2 * u);
function wings(ticks: Tick[]) {
  const g = new Group(), { bones, web } = wing(), m = matter();
  const roots = [[20, 52, -13, 0.32, 0.55], [32, 40, -15, 0.02, 0.4], [34, 22, -14, -0.34, 0.5]];
  roots.forEach(([x, y, z, tilt, back], i) => { for (const s of [1, -1]) { const w = new Group(); w.scale.set(s, 1, 1); w.position.set(s * x, y, z); const arm = new Group(); arm.add(mesh(bones, m.hide), mesh(web, m.web)); w.add(arm); g.add(w); let k = 0; ticks.push((t, dt, spread) => { k += (spread - k) * (1 - Math.exp(-dt * (6 - i * 1.6))); arm.rotation.set(0, back + 0.75 - k * 1.05, tilt + 0.5 - k * 0.42 + Math.sin(t * 0.3 + i) * 0.015); }); } });
  return g;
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
  above.add(mesh(torso(), m.hide), mesh(climbedArm(), m.hide), mesh(restingArm(), m.hide), head(ticks), wings(ticks));
  below.add(mesh(join(lower()), m.fell), mesh(feet(), m.hide));
  // Fell on the flanks: thick where the player goes down him and up him, thinner elsewhere.
  // Keep the hair back from the ledges near the centre, on both sides of the turn, so the player can always be seen.
  const ledges = DIS.solids.filter(q => q.id.startsWith('c:fell')), clear = (p: Vector3) => !ledges.some(q => Math.abs(p.x - q.c.x) < q.h.x + 0.5 && p.y - q.c.y < 5.5 && p.y - q.c.y > -5.5) || r() < 0.22,
    tufted = DIS.solids.filter(q => q.id.startsWith('a:fell') && q.c.y < 0), open = (p: Vector3) => !tufted.some(q => Math.abs(p.z - q.c.z) < q.h.z + 3 && Math.abs(p.x - q.c.x) < q.h.x + 3 && p.y - q.c.y < 8 && p.y - q.c.y > -3) || r() < 0.12;
  const onTrunk = (y0: number, y1: number, t0: number, t1: number, s0: number) => () => { const y = y0 + (y1 - y0) * r(), t = t0 + (t1 - t0) * r(), { a, b } = trunk(y), s = section(a, b, t) + 0.1, p = new Vector3(Math.cos(t) * s, y, Math.sin(t) * s); return p.z > 12 && p.y < -60 && !clear(p) || (p.x < -28 || p.z > 12) && p.y > -60 && !open(p) ? null : { p, out: new Vector3(Math.cos(t) / a, 0, Math.sin(t) / b), s: s0 * (0.7 + r() * 0.9) }; };
  const flank = new Group(), hip = new Group();
  flank.add(locks(1500, r, onTrunk(4, -46, Math.PI * 0.72, Math.PI * 1.12, 1.35)), locks(260, r, onTrunk(4, -46, Math.PI * 0.4, Math.PI * 0.72, 2.2)));
  hip.add(locks(1300, r, onTrunk(-44, -90, Math.PI * 0.45, Math.PI * 1.02, 1.5)), locks(1000, r, onTrunk(-34, -90, 0.05, Math.PI * 0.5, 1.7))); below.add(flank, hip);
  const onThigh = (n: number) => locks(n, r, i => { const s = i % 4 ? -1 : 1, y = CENTRE - 2 - r() * 74, k = (CENTRE - y) / 76, R = 20.5 - k * 7.6, D = 27.4 - k * 12, t = Math.PI * (r() * 1.2 - 0.1), q = section(R, D, t, 2.7) + 0.1, p = new Vector3(s * (19.7 + k * 6.6) + Math.cos(t) * q, y, k * 5 + Math.sin(t) * q); return p.z > 12 && !clear(p) ? null : { p, out: new Vector3(Math.cos(t), 0, Math.sin(t)), s: 1.5 + r() * 1.4 }; });
  hip.add(onThigh(1500));
  above.add(locks(520, r, () => { const u = 0.05 + r() * 0.9, a = armAt(u), b = armAt(Math.min(1, u + 0.01)), side = r() < 0.5 ? -1 : 1, dx = b.p.x - a.p.x, dz = b.p.z - a.p.z, l = Math.hypot(dx, dz) || 1, nx = -dz / l * side, nz = dx / l * side, w = a.w * (0.98 + r() * 0.16); const p = new Vector3(a.p.x + nx * w, a.p.y - 0.6 - r() * 3.5, a.p.z + nz * w); if (RENTS.some(([p0, p1]) => p.distanceTo(p0) < 9 || p.distanceTo(p1) < 9)) return null; return { p, out: new Vector3(nx, 0, nz), s: 1 + r() * 0.9 }; }));
  return { above, below, flank, hip, ticks };
}
