/** What makes him known from far off: the scowl, the beards hung with ice, the locks between the faces, the ruin of the crown, and the neck that bears it all. "Thou sealest up the sum... every precious stone was thy covering" (Ezekiel 28.12-13): of that the sockets are left. */
import { BufferAttribute, type BufferGeometry, type Mesh, type Vector3 } from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { FACES } from '../../props/dis/carved.ts';
import { ball, fbm, limb, noise, ridge, skinOf, smin, type Field } from '../../props/dis/geo.ts';
import { inn, out } from './body-face.ts';
import { cl, dice, fog, hide, mesh, mixn, pic, ramp, sm, told, tsl, V, type N } from './body-kit.ts';
import { Soup } from './body-soup.ts';
const { attribute, float, mix, sin, texture, varying, vec2, vec3 } = tsl;
const TURN = Math.PI * 2, bell = (x: number) => Math.exp(-x * x), off = (a: number, b: number) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
const whose = (a: number) => { let i = 0, best = 9; FACES.forEach((F, k) => { const d = Math.abs(off(a, F.yaw)); if (d < best) { best = d; i = k; } }); return { i, d: best }; };

/** The carving is three good faces round a drum. Here the drum goes: the faces part, the cheeks fall in, the brows come down. */
export function shaped(g: BufferGeometry) {
  const p = g.getAttribute('position'), v = V(), l = V(); for (let n = 0; n < p.count; n++) {
    v.fromBufferAttribute(p, n); const { i, d } = whose(Math.atan2(v.x, v.z + 1)), part = sm((d - 0.5) / 0.4), high = sm((v.y - 13) / 9), keep = i === 0 ? sm((d - 0.45) / 0.3) : 1, r = Math.hypot(v.x, v.z), in_ = 1 - 0.27 * part * sm((v.y + 26) / 8) * sm((21 - v.y) / 8) - 0.16 * high * keep; v.x *= in_; v.z *= in_; v.y += (4.5 * part + 5 * bell(r / 8)) * high * keep;
    // On the face itself.
    const face = sm((0.95 - d) / 0.35); if (face > 0) { l.copy(v); inn(i, l); const x = Math.abs(l.x), y = l.y, f = face * sm((l.z - 3) / 5); l.z += f * (2.9 * bell((y - 9.3 - 0.24 * x) / 1.7) * sm((11.5 - x) / 3) - 1.5 * bell((x - 8.2) / 2.1) * bell((y + 3.5) / 4) + 1.3 * bell((x - 7.4) / 2) * bell((y - 2.6) / 1.7) - 0.9 * bell((x - 4.8) / 2) * bell((y - 6.4) / 1.6)); l.y -= f * 0.8 * bell((y - 9.6) / 2.2) * bell(x / 3.2); l.x *= 1 - 0.3 * f * sm((-9 - y) / 15); out(i, l); v.lerp(l, face); }
    p.setXYZ(n, v.x, v.y, v.z);
  }
  g.computeVertexNormals(); return g;
}
/** Beard, moustache and locks, matted and frozen, sewn to the head so that they go with the jaws. */
const plain = (g: BufferGeometry, keep: string[]) => { for (const k of Object.keys(g.attributes)) if (!keep.includes(k)) g.deleteAttribute(k); const c = g.getAttribute('color'), f = new Float32Array(c.count * 4); for (let i = 0; i < c.count; i++) for (let k = 0; k < 4; k++) f[i * 4 + k] = k < c.itemSize ? c.getComponent(i, k) : 1; g.setAttribute('color', new BufferAttribute(f, 4)); g.setIndex(Array.from(g.index!.array)); return g; };
export function maned(g: BufferGeometry, z: (x: number, y: number) => number) {
  const s = new Soup({ aJaw: 2, color: 4 }), r = dice(3417), day = [0.75, 0.85, 0.5, 1];
  const lock = (at: (v: number, to: Vector3) => void, k: number, w: number, jaw: number[], nv = 13) => s.tube(at, (v, a) => k * (0.55 + 0.75 * Math.sin(Math.min(1, v * 1.7) * 1.9)) * (1 - 0.93 * v ** 1.5) * (1 + 0.4 * Math.sin(a * 2 + v * 9 + w) + 0.25 * noise(v * 11, w, a)), 5, nv, { aJaw: jaw, color: day });
  FACES.forEach((_, i) => {
    for (let n = 0; n < 46; n++) { const row = n % 3, x0 = ((n + r()) / 46 - 0.5) * 20, side = Math.abs(x0) / 10, y0 = -15.5 - row * 2.6 + side * 6, l = (8 + 17 * (1 - side) ** 1.2) * (0.65 + r() * 0.5), w = r() * 9, k = 0.35 + r() ** 2 * 0.6, z0 = z(cl(x0, -9, 9), y0) - 0.7; lock((v, to) => { to.set(x0 * (1 - 0.42 * v) + Math.sin(v * 7 + w) * 0.7 * v, y0 - v * l, z0 + 1.6 * Math.sin(Math.min(1, v * 1.6) * 1.6) - v * v * 2.5 + 0.5 * Math.sin(v * 9 + w * 2)); out(i, to); }, k, w, [i, 1]); }
    for (const e of [-1, 1]) for (let n = 0; n < 5; n++) { const w = r() * 9, y0 = -2.2 - n * 0.35, l = 7 + n * 1.3 + r() * 2; lock((v, to) => { const x = e * (1 + n * 0.5 + v * (5.4 + n * 0.3)), y = y0 - l * v * v; to.set(x, y, z(cl(x, -9, 9), Math.max(y, -14)) + 0.5 + 0.3 * Math.sin(v * 8 + w)); out(i, to); }, 0.5 + r() * 0.2, w, [i, 0.25], 12); }
  });
  // Between the faces the hair falls to the shoulders.
  for (const a0 of [-0.98, 0.98, -2.62, 2.62, Math.PI]) for (let n = 0; n < 13; n++) { const a = a0 + (r() - 0.5) * 0.75, y0 = 12 - r() * 13, l = 22 + r() * 17, w = r() * 9, k = 0.42 + r() ** 2 * 0.75; lock((v, to) => { const R = 15.5 + 4.6 * Math.sin(Math.min(1, v * 1.8) * 1.7) + 8 * v ** 1.7 + 0.6 * Math.sin(v * 8 + w), b = a + 0.05 * Math.sin(v * 6 + w); to.set(Math.sin(b) * R, y0 - v * l, Math.cos(b) * R - 1); }, k, w, [0, 0]); }
  return mergeGeometries([plain(g, ['position', 'normal', 'color', 'aJaw']), s.done()])!;
}
/** The crown: a ring broken over his brow, with nine great rays and lesser ones, all snapped, and dark where the stones were. */
export function crown(g: BufferGeometry, scar: N): Mesh {
  const p = g.getAttribute('position'), B = 72, wide = new Float32Array(B), r = dice(97); for (let n = 0; n < p.count; n++) { const y = p.getY(n); if (y > 11 && y < 18) { const b = Math.floor(((Math.atan2(p.getX(n), p.getZ(n)) / TURN + 1) % 1) * B); wide[b] = Math.max(wide[b], Math.hypot(p.getX(n), p.getZ(n))); } }
  const R = (a: number) => { const u = ((a / TURN + 1) % 1) * B, i = Math.floor(u); return Math.max(14, mixn(wide[i % B], wide[(i + 1) % B], u - i)); }, s = new Soup({ aGem: 4 }), OPEN = 0.5;
  // The band, in pieces that no longer meet.
  let a0 = OPEN; while (a0 < TURN - OPEN - 0.1) { const a1 = Math.min(TURN - OPEN, a0 + 0.34 + r() * 0.5), dy = (r() - 0.5) * 1.1, lean = (r() - 0.5) * 1.6, A = a0; s.sheet(18, 14, (u, v, to) => { const a = mixn(A, a1, u), t = v * TURN, c = Math.cos(t), e = Math.sin(t), end = Math.min(1, Math.min(u, 1 - u) * 16), q = R(a) + 0.35 + (Math.sign(c) * Math.abs(c) ** 0.6 * 0.8 + 0.12 * noise(a * 14, v * 6, 1)) * (0.75 + 0.25 * end); to.set(Math.sin(a) * q, 13.7 + dy + lean * (u - 0.5) + Math.sign(e) * Math.abs(e) ** 0.6 * 1.75 * (0.8 + 0.2 * end) + 0.25 * noise(a * 9, 2, v * 5) * (1 - end), Math.cos(a) * q); }, { aGem: (_u, v) => [0, 0, v, A] }, true); a0 = a1 + 0.03 + r() * 0.05; }
  const ray = (a: number, tall: number, wide_: number, snapped: number, n: number) => { const b = R(a) + 0.5, face = V(Math.sin(a), 0, Math.cos(a)), side = V(Math.cos(a), 0, -Math.sin(a)), stone = n % 3 === 0 ? 1 : 0; s.sheet(12, 22, (u, v, to) => { const t = u * TURN, c = Math.cos(t), e = Math.sin(t), h = v * snapped, w = wide_ * (1 - h) ** 0.62 * (1 + 0.16 * noise(h * 7, Math.sign(c), n)) * (1 + 0.5 * bell((h - 0.04) / 0.06)), jag = v > 0.93 ? (v - 0.93) / 0.07 : 0, y = h * tall + jag * wide_ * (0.95 * c * (n % 2 ? 1 : -1) + 0.9 * noise(c * 2.3 + n, e * 2.3, n) + 0.35 * noise(c * 7, e * 7, n)); const cx = Math.sign(c) * Math.abs(c) ** 1.35 * w * (1 - jag * jag * 0.97) + 0.12 * noise(h * 20, c * 3, n), cz = Math.sign(e) * Math.abs(e) ** 1.35 * (0.35 + w * 0.42) * (1 - jag * jag * 0.97); to.copy(face).multiplyScalar(b + cz + tall * (0.24 * h + 0.3 * h * h)).addScaledVector(side, cx + tall * 0.05 * Math.sin(h * 3 + n)); to.y = 14 + y; }, { aGem: (_u, v) => [v, 1, tall, n] }, false);
    // A socket at its foot; a few still hold what is left of a stone.
    s.sheet(12, 7, (u, v, to) => { const t = u * TURN, q = Math.sin(v * Math.PI * 0.5) * wide_ * 0.62, k = stone ? Math.cos(v * Math.PI * 0.5) * 0.75 + 0.25 * noise(Math.cos(t) * 2, v * 3, Math.sin(t) * 2 + n) : 0.35 * v ** 6 - 0.0; to.copy(face).multiplyScalar(b + 0.35 + wide_ * 0.42 + tall * 0.02 + k).addScaledVector(side, Math.cos(t) * q); to.y = 14 + wide_ * 1.05 + Math.sin(t) * q * 1.2; }, { aGem: (_u, v) => [v, stone ? 3 : 2, n, 0] }, false); };
  // Tall over the temples, so that the head is a head from any side; on his left one is gone to the root.
  const T: [number, number, number, number][] = [[0.62, 27, 2.5, 0.92], [-0.62, 31, 2.7, 0.52], [1.0, 34, 2.8, 0.83], [-1.02, 33, 2.7, 0.95], [1.5, 24, 2.3, 0.4], [-1.48, 27, 2.4, 0.86], [2.05, 25, 2.3, 0.9], [-2.0, 24, 2.3, 0.35], [2.65, 27, 2.4, 0.7], [-2.6, 27, 2.4, 0.9], [Math.PI, 30, 2.6, 0.8]]; T.forEach(([a, h, w, k], n) => { ray(a, h * 0.9, w * 1.45, k, n); if (n < 10) ray(a + (a > 0 ? 0.2 : -0.2), h * 0.42, w * 0.55, 0.5 + r() * 0.45, n + 20); });
  // Ice hangs from the ring.
  for (let n = 0; n < 46; n++) { const a = OPEN + r() * (TURN - 2 * OPEN), l = 1.5 + r() ** 2 * 7, q = R(a) + 0.9 + r() * 0.3, k = 0.12 + l * 0.05; s.tube((v, to) => to.set(Math.sin(a) * q, 12.4 - v * l, Math.cos(a) * q), v => k * (1 - v) ** 0.8 + 0.01, 5, 5, { aGem: (_u, v) => [v, 4, n, 0] }); }
  const G = varying(attribute('aGem', 'vec4')) as N, is = (k: number): N => ramp(0.45, 0.3, tsl.abs(G.y.sub(k))); return mesh(s.done(), hide({ size: 0.5, white: 0.75, hue: (q, w) => { void w; const n = fog(q.xy.mul(0.11).add(q.zz.mul(0.07))); return mix(vec3(0.06, 0.046, 0.032), vec3(0.22, 0.15, 0.07), ramp(0.45, 0.75, n.r)).mul(texture(pic('scar'), vec2(q.x.add(q.z), q.y.mul(0.4)).div(2.3)).b.add(0.3)); }, over: ({ c, rough, glow, p: q }) => {
    const n = G.z, hue = mix(mix(vec3(0.5, 0.05, 0.03), vec3(0.5, 0.36, 0.1), ramp(2, 4, n)), vec3(0.08, 0.35, 0.3), ramp(5, 7, n)), split = fog(q.xy.mul(0.4).add(q.zz.mul(0.3))).r; rough.assign(mix(mix(rough.mul(0.75), float(0.9), is(2)), float(0.1), is(3).add(is(4)).min(1))); c.assign(mix(mix(mix(c, vec3(0.004), is(2)), hue.mul(split.mul(0.5).add(0.05)), is(3)), vec3(0.2, 0.28, 0.33), is(4)));
    // Where light was torn out of it a little stays, like heat in a cut horn.
    const cut = is(1).mul(ramp(0.9, 1, G.x)).mul(ramp(0.4, 0.62, split)); glow.addAssign(vec3(1.5, 1.05, 0.5).mul(cut).mul(sin(told.time.mul(0.7).add(G.w)).mul(0.2).add(0.8)).mul(scar.mul(0.9).add(0.25))).addAssign(hue.mul(is(3)).mul(ramp(0.45, 0.7, split)).mul(0.6)).addAssign(vec3(0.02, 0.05, 0.065).mul(is(4)));
  } }), 'crown', false);
}
/** Neck, throat and shoulders, joined to the breast that was carved. His right shoulder stays low, for there Dante stands. */
export function necked(g: BufferGeometry) {
  const F: Field[] = [limb(0, 42, 3, 0, 55, -2, 11.5, 10)]; for (const k of [-1, 1]) F.push(limb(k * 12, 62, -5, k * 6.5, 44.5, 10.5, 2.9, 1.6), limb(k * 7, 60, -8, k * 16, 52, -8, 7.5, 7.5), limb(k * 16, 52, -8, k * (k < 0 ? 25 : 38), k < 0 ? 40 : 43, -4, 7.5, k < 0 ? 6 : 8)); F.push(ball(44, 39.5, 3, 15, 8.5, 13), /* the collar bones */ limb(-4, 39.5, 9.5, -19, 44, 3, 4.6, 4), limb(4, 39.5, 9.5, 21, 45, 3, 4.6, 4));
  const h = skinOf((x, y, z) => { let d = 1e9; for (const f of F) d = smin(d, f(x, y, z), 5); const a = Math.atan2(x, z - 6); return d + 0.5 * ridge(a * 2.6, y * 0.05, 3) * sm((y - 44) / 8) + 0.3 * fbm(x * 0.3, y * 0.14, z * 0.3) + 0.22 * ridge(x * 0.4, y * 0.6, z * 0.4); }, [-32, 31, -18], [62, 74, 25], 1.55), n = h.getAttribute('position').count; h.setAttribute('color', new BufferAttribute(new Float32Array(n * 4).map((_, i) => [0.72, 0.85, 0.5, 1][i % 4]), 4)); if (!h.index) h.setIndex(Array.from({ length: n }, (_, i) => i)); const own = ['position', 'normal', 'color']; return mergeGeometries([plain(g, own), plain(h, own)])!;
}
