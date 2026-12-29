import { AdditiveBlending, BufferGeometry, CircleGeometry, DoubleSide, Group, InstancedMesh, LatheGeometry, Mesh, MeshBasicNodeMaterial, MeshStandardNodeMaterial, Object3D, Vector2 } from 'three/webgpu';
import { color, float, mix, normalWorld, positionGeometry, positionWorld, time as clock, vec3 } from 'three/tsl';
import { dikeTop, dikeZ, ditch, FILTH_Y, PITCH_Y, SHIFT } from '../../../levels/malebolge/layout.ts';
import level from '../../../levels/malebolge.ts';
import { Demons, STAND } from './malebranche.ts';
import type { Tick } from '../types.ts';
import { hide, join, loft, many, mirror, tag } from './east-forms.ts';
import { mx_noise_float } from '../../noise.ts';

/** The people of the first five ditches. Shrouded, seen from above, never made a spectacle of. */
type Rand = () => number;
const PALE = 0xb9b0a4, MUCK = 0x6e6038, TAR = 0x14100e, SHADE = 0x0b0909;
const cloth = () => hide('cloth', 0.92, 0xb8c4d0, 0.4), slick = () => hide('slick', 0.28, 0xffa060, 0.3);
const dummy = new Object3D();
/** `place` poses `dummy` for instance i. It is called for every instance on every frame. */
function crowd(g: BufferGeometry, m: MeshStandardNodeMaterial, n: number, place: (i: number, t: number) => void, reach = 4, shadow = false): InstancedMesh {
  const c = many(g, m, n, shadow), put = (t: number) => { for (let i = 0; i < n; i++) { dummy.rotation.set(0, 0, 0, 'YXZ'); dummy.scale.setScalar(1); place(i, t); dummy.updateMatrix(); c.setMatrixAt(i, dummy.matrix); } c.instanceMatrix.needsUpdate = true; };
  put(0); c.computeBoundingSphere(); c.boundingSphere!.radius += reach; c.frustumCulled = true; c.userData.tick = put; return c;
}
const robe = (col: number, base = 0) => loft([[0, base, 0, 0.33, 0.29], [0.02, base + 0.12, 0, 0.29, 0.25], [0, 0.62, 0.03, 0.22, 0.19], [0, 1.05, 0.03, 0.21, 0.15], [0, 1.36, -0.02, 0.25, 0.16], [0, 1.5, -0.07, 0.13, 0.12], [0, 1.62, -0.12, 0.15, 0.16], [0, 1.78, -0.1, 0.13, 0.15], [0, 1.9, 0.0, 0.03, 0.04]], col, { seg: 10, rough: 0.1 });
const hollow = (z = 1) => loft([[0, 1.52, -0.16 * z, 0.03], [0, 1.62, -0.225 * z, 0.085, 0.05], [0, 1.73, -0.22 * z, 0.075, 0.045], [0, 1.8, -0.17 * z, 0.01]], SHADE, { seg: 7 });
const pairOf = (g: BufferGeometry) => [g, mirror(g)];
/** Hooded, arms thrown up against the lash. */
const scourged = () => join([robe(PALE), hollow(), ...pairOf(loft([[0.2, 1.36, 0, 0.075], [0.4, 1.52, -0.12, 0.06], [0.3, 1.82, -0.24, 0.045], [0.16, 1.98, -0.2, 0.035], [0.1, 2.05, -0.16, 0.01]], PALE, { seg: 6, rough: 0.12 }))]);
/** Head turned round upon the shoulders (20.11-15): the hood looks one way, breast and hands the other. */
const diviner = () => join([
  loft([[0, 0, 0, 0.33, 0.29], [0.02, 0.12, 0, 0.29, 0.25], [0, 0.62, 0.02, 0.22, 0.19], [0, 1.05, 0, 0.21, 0.16], [0, 1.34, -0.03, 0.27, 0.17], [0, 1.47, 0, 0.12, 0.11], [0, 1.6, 0.1, 0.15, 0.16], [0, 1.76, 0.08, 0.13, 0.15], [0, 1.88, -0.03, 0.03, 0.04]], 0x9ea2ac, { seg: 10, rough: 0.1 }), hollow(-1),
  loft([[0, 1.54, 0.24, 0.05], [0, 1.36, 0.25, 0.075, 0.04], [0, 1.0, 0.24, 0.06, 0.03], [0.02, 0.66, 0.24, 0.01]], 0xa8a8a4, { seg: 6, rough: 0.2 }),
  ...pairOf(loft([[0.24, 1.34, -0.02, 0.07], [0.3, 1.06, -0.1, 0.06], [0.16, 0.98, -0.28, 0.05], [0.02, 1.04, -0.32, 0.03]], 0x9ea2ac, { seg: 6 }))]);
const mired = (arm: boolean) => join([robe(MUCK, 0.5), hollow(), ...(arm ? [loft([[0.2, 1.36, 0, 0.08], [0.42, 1.5, -0.2, 0.06], [0.46, 1.86, -0.4, 0.05], [0.44, 2.1, -0.44, 0.045, 0.02], [0.44, 2.22, -0.42, 0.01]], MUCK, { seg: 6 })] : pairOf(loft([[0.2, 1.36, 0, 0.08], [0.36, 1.2, -0.3, 0.06], [0.14, 1.5, -0.34, 0.05], [0.06, 1.66, -0.3, 0.02]], MUCK, { seg: 6 })))]);
const frog = () => join([loft([[0, -0.4, 0.1, 0.24, 0.18], [0, 0, 0.04, 0.2, 0.15], [0, 0.16, -0.08, 0.13, 0.15], [0, 0.3, -0.08, 0.1, 0.12], [0, 0.38, 0, 0.02]], TAR, { seg: 9, rough: 0.12 }), ...pairOf(loft([[0.2, -0.2, -0.1, 0.06], [0.3, 0.06, -0.3, 0.05], [0.24, 0.04, -0.5, 0.045, 0.02], [0.2, -0.1, -0.62, 0.01]], TAR, { seg: 5 }))]);
const dolphin = () => loft([[0, -0.75, -0.75, 0.1], [0, -0.1, -0.6, 0.22, 0.18], [0, 0.26, -0.2, 0.27, 0.19], [0, 0.3, 0.2, 0.24, 0.17], [0, -0.05, 0.6, 0.2, 0.15], [0, -0.8, 0.8, 0.12]], TAR, { seg: 9, rough: 0.09, sub: 3 });

/** Ditch 1. Two files, "for all upon one side ... on the other" (18.25-36), and the wielders of the lash between them. */
export function panders(rand: Rand): Object3D {
  const d = ditch(1), root = new Group(), n = 110, w = d.x1 - d.x0 - 6, seed = Array.from({ length: n }, (_, i) => ({ x: (i >> 1) / (n / 2) * w + rand() * 1.4, z: rand() * 3.4, s: 0.92 + rand() * 0.18, p: rand() * 9 }));
  root.add(crowd(scourged(), cloth(), n, (i, t) => {
    const q = seed[i], near = i % 2 === 0, sp = near ? 1.9 : 2.5, x = ((q.x + t * sp) % w) + d.x0 + 3, st = t * sp * 2.4 + q.p;
    dummy.position.set(near ? x : d.x0 + d.x1 - x, d.floor + Math.abs(Math.sin(st)) * 0.08, near ? d.za - 6.5 - q.z : d.zb + 9 - q.z); dummy.rotation.set(-0.24 + Math.sin(st * 2) * 0.05, near ? -Math.PI / 2 : Math.PI / 2, Math.sin(st) * 0.09); dummy.scale.set(q.s, q.s * 0.96, q.s);
  }));
  const at = [-30, -12, 6, 24, 40], c = new Demons([3, 7, 9, 2, 5], 'whip', false);
  c.root.userData.tick = (t: number) => { at.forEach((x, i) => { const k = (t * 0.42 + i * 0.37) % 1, up = k < 0.5 ? k * 2 : Math.max(0, 1 - (k - 0.5) * 7), s = i % 2 ? 1 : -1; c.set(i, { ...STAND, x: x + Math.sin(t * 0.3 + i) * 2, y: d.floor + 4.4, z: (d.za + d.zb) / 2 + s * 0.7, yaw: s > 0 ? Math.PI : 0, armR: -0.2 + up * 2.6, armL: -0.4, spread: 0.12 + up * 0.25, legR: 0.25, legL: -0.25, nod: 0.1, roll: up * 0.1, pitch: 0.08 * up - 0.06 }); }); c.commit(); };
  c.root.userData.tick(0); c.settle(); root.add(c.root); return root;
}
/** Ditch 2. "A people smothered in a filth" (18.113). */
export function flatterers(rand: Rand): Object3D {
  const d = ditch(2), root = new Group();
  for (const arm of [true, false]) { const n = 26, seed = Array.from({ length: n }, () => ({ x: d.x0 + 6 + rand() * (d.x1 - d.x0 - 12), z: d.zb + 3 + rand() * 24, a: rand() * 6.3, p: rand() * 9 })); root.add(crowd(mired(arm), slick(), n, (i, t) => { const q = seed[i]; dummy.position.set(q.x, FILTH_Y - 1.05 + Math.sin(t * 0.7 + q.p) * 0.16, q.z); dummy.rotation.set(Math.sin(t * 0.9 + q.p) * 0.12 - 0.1, q.a, Math.sin(t * 0.6 + q.p * 2) * 0.12); })); }
  return root;
}
function flameMaterial() {
  const m = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide }), y = positionGeometry.y.div(0.62).clamp(0, 1), n = mx_noise_float(positionWorld.mul(4).sub(vec3(0, clock.mul(3.2), 0)));
  const rim = normalWorld.y.abs().oneMinus();
  m.colorNode = mix(color(0xffb050), color(0xe02a08), y.pow(0.7)).mul(1.5); m.opacityNode = float(1).sub(y).pow(1.1).mul(n.mul(0.9).add(0.75)).mul(rim.mul(0.5).add(0.4)).clamp(0, 1); return m;
}
/** Ditch 3. Round fonts, "all of one size", soles on fire "from heel to point" (19.13-30). One holds water. */
export function simonists(rand: Rand): Object3D {
  const d = ditch(3), root = new Group(), leap = level.leaps.find(l => l.to.z < d.za && l.to.z > d.zb)?.to ?? { x: SHIFT[3] - 10, y: d.floor, z: d.za - 13 };
  const road = level.route.filter(r => r.p.y < d.floor + 1 && r.p.z < d.za && r.p.z > d.zb).map(r => r.p), rims = level.solids.filter(s => s.skin === 'marble' && Math.abs(s.c.y + s.h.y - d.floor - 0.9) < 0.05 && s.c.z < d.za && s.c.z > d.zb);
  const clear = (x: number, z: number) => { if (Math.hypot(x - leap.x, z - leap.z) < 4.6) return false; for (let i = 0; i < road.length; i++) { const a = road[Math.max(0, i - 1)], b = road[i], l = Math.hypot(b.x - a.x, b.z - a.z) || 1, u = Math.max(0, Math.min(1, ((x - a.x) * (b.x - a.x) + (z - a.z) * (b.z - a.z)) / l / l)); if (Math.hypot(x - a.x - (b.x - a.x) * u, z - a.z - (b.z - a.z) * u) < 2.6) return false; } return !level.solids.some(s => s.c.y + s.h.y > d.floor + 0.3 && Math.abs(x - s.c.x) < s.h.x + 1.3 && Math.abs(z - s.c.z) < s.h.z + 1.3); };
  const spots = rims.map(s => ({ x: s.c.x, y: s.c.y + s.h.y, z: s.c.z })); for (let gx = d.x0 + 5; gx < d.x1 - 4; gx += 4.1) for (let gz = d.zb + 3; gz < d.za - 2; gz += 4.1) { const x = gx + rand() * 1.2, z = gz + rand() * 1.2; if (spots.length < 72 && clear(x, z)) spots.push({ x, y: d.floor, z }); }
  // The jets come up out of these fonts, so the fonts stand where the jets are.
  const jets = level.hazards.filter(h => h.kind === 'jet' && h.zone.c.z < d.za && h.zone.c.z > d.zb);
  for (const { zone: z } of jets) for (let x = z.c.x - z.h.x + 1; x <= z.c.x + z.h.x - 0.8; x += 2.05) for (let q = z.c.z - z.h.z + 1; q <= z.c.z + z.h.z - 0.8; q += 2.05) if (!road.some((b, i) => { const a = road[Math.max(0, i - 1)], l = Math.hypot(b.x - a.x, b.z - a.z) || 1, u = Math.max(0, Math.min(1, ((x - a.x) * (b.x - a.x) + (q - a.z) * (b.z - a.z)) / l / l)); return Math.hypot(x - a.x - (b.x - a.x) * u, q - a.z - (b.z - a.z) * u) < 1.5; }) && !spots.some(o => Math.hypot(o.x - x, o.z - q) < 1.9)) spots.push({ x, y: d.floor, z: q });
  const jet = spots.map(q => jets.find(({ zone: z }) => Math.abs(q.x - z.c.x) < z.h.x + 0.9 && Math.abs(q.z - z.c.z) < z.h.z + 0.9)?.id), heat = spots.map(() => 1);
  /** Feet by a jet burn low while it rests, shiver as it gathers, and blaze with it. */
  root.userData.tick = ((_t, dt, sim) => { for (let i = 0; i < spots.length; i++) { const h = jet[i] && sim.hazards.find(x => x.id === jet[i]); if (h) heat[i] += ((h.phase === 'on' ? 3.6 : h.phase === 'warn' ? 2.3 - Math.min(1, h.left) : 0.6) - heat[i]) * (1 - Math.exp(-dt * 12)); } }) as Tick;
  const phase = spots.map(() => ({ a: rand() * 6.3, p: rand() * 9, k: 0.8 + rand() * 0.6 }));
  const lip = tag(new LatheGeometry([[0.52, -0.02], [0.54, 0.16], [0.62, 0.22], [0.78, 0.19], [0.86, 0.06], [0.98, -0.02]].map(([a, b]) => new Vector2(a, b)), 22), 0x8f887c), hole = tag(new CircleGeometry(0.54, 20).rotateX(-Math.PI / 2).translate(0, 0.05, 0), 0x050303);
  root.add(crowd(join([lip, hole]), hide('font', 0.95, 0xb8c4d0, 0.04), spots.length, i => { const q = spots[i]; dummy.position.set(q.x, q.y, q.z); dummy.rotation.y = phase[i].a; }, 1));
  const shin = (x: number, l: number) => [loft([[x, -0.1, 0.02, 0.085], [x, 0.24, 0.05, 0.09, 0.1], [x, 0.52 + l, 0, 0.05], [x, 0.66 + l, -0.02, 0.055, 0.05], [x, 0.72 + l, 0.06, 0.03]], 0xc4a690, { seg: 8, rough: 0.08, glow: 0.05 }), loft([[x, 0.68 + l, 0.08, 0.03], [x, 0.69 + l, 0, 0.045, 0.05], [x, 0.7 + l, -0.14, 0.055, 0.035], [x, 0.69 + l, -0.24, 0.05, 0.02], [x, 0.68 + l, -0.29, 0.01]], 0xc4a690, { seg: 7, glow: 0.14 })];
  const kick = (i: number, t: number) => { const q = spots[i], f = phase[i], w = Math.sin(t * 5.2 * f.k + f.p) * Math.sin(t * 1.7 + f.p); dummy.position.set(q.x, q.y, q.z); dummy.rotation.set(w * 0.16, f.a, Math.cos(t * 4.4 * f.k + f.p) * 0.11); };
  root.add(crowd(join([...shin(0.13, 0), ...shin(-0.13, 0.07)]), hide('cloth', 0.92, 0xb8c4d0, 0.4), spots.length, kick, 1));
  const tongue = (x: number, y: number, z: number, h: number) => loft([[x, y, z, 0.05, 0.13], [x, y + h * 0.3, z, 0.075, 0.15], [x + 0.02, y + h * 0.7, z + 0.02, 0.035, 0.07], [x, y + h, z + 0.05, 0.004]], 0xffffff, { seg: 7, sub: 3 }).translate(0, 0, 0);
  const fire = join([tongue(0.13, 0, -0.08, 0.55), tongue(-0.13, 0.07, -0.08, 0.5)]), flames = crowd(fire, flameMaterial() as unknown as MeshStandardNodeMaterial, spots.length, (i, t) => { kick(i, t); dummy.translateY(0.69); dummy.scale.set(0.7 + heat[i] * 0.3, heat[i] * (1 + 0.25 * Math.sin(t * 9 + phase[i].p)), 0.7 + heat[i] * 0.3); }, 1); flames.receiveShadow = false; root.add(flames);
  // "One of which, not many years ago, I broke for some one, who was drowning in it" (19.19-20). Broad, chipped, and full.
  const bowl = new Mesh(tag(new LatheGeometry([[2.1, -0.02], [2.14, 0.3], [2.3, 0.36], [2.6, 0.32], [2.72, 0.1], [3.0, -0.02]].map(([a, b]) => new Vector2(a, b)), 40, 0.5, Math.PI * 2 - 1.1), 0x8d877c), cloth()); bowl.position.set(leap.x, leap.y, leap.z); bowl.receiveShadow = true; root.add(bowl);
  const water = new MeshStandardNodeMaterial({ color: 0x0a1a20, roughness: 0.42 }), ring = mx_noise_float(positionWorld.xzy.mul(2.4).add(vec3(0, 0, clock.mul(0.6)))); water.emissiveNode = mix(color(0x06181c), color(0x5fa8b0), ring.mul(0.5).add(0.5).pow(4)).mul(0.6);
  const pool = new Mesh(new CircleGeometry(2.35, 36).rotateX(-Math.PI / 2), water); pool.position.set(leap.x, leap.y + 0.05, leap.z); root.add(pool); return root;
}
/** Ditch 4. "Silent and weeping, coming at the pace which in this world the Litanies assume" (20.8-9). They advance backward, so they walk the way the face looks. */
export function diviners(rand: Rand): Object3D {
  const d = ditch(4), root = new Group(), n = 54, w = d.x1 - d.x0 - 6, seed = Array.from({ length: n }, (_, i) => ({ x: Math.floor(i / 2) / (n / 2) * w + rand() * 0.9, z: (i % 2) * 1.7 + rand() * 0.7, p: rand() * 9, s: 0.95 + rand() * 0.12 }));
  root.add(crowd(diviner(), cloth(), n, (i, t) => { const q = seed[i], x = (q.x + t * 0.42) % w, st = t * 1.5 + q.p; dummy.position.set(d.x0 + 3 + x, d.floor + Math.abs(Math.sin(st)) * 0.03, (d.za + d.zb) / 2 - 1 - q.z + Math.sin((d.x0 + x) * 0.09) * 5); dummy.rotation.set(0.05, Math.PI / 2, Math.sin(st) * 0.045); dummy.scale.setScalar(q.s); })); return root;
}
/** Ditch 5. Backs like dolphins (22.19-24) and muzzles like frogs (22.25-28), all along the pitch. */
export function barrators(rand: Rand): Object3D {
  const d = ditch(5), root = new Group();
  for (let b = 0; b < 4; b++) {
    const x0 = d.x0 + 6 + b * (d.x1 - d.x0 - 12) / 4, w = (d.x1 - d.x0 - 12) / 4, seed = Array.from({ length: 22 }, (_, i) => ({ x: x0 + rand() * w, z: i % 3 ? d.zb + 1 + rand() * 6 : d.za - 1 - rand() * 5, a: rand() * 6.3, p: rand() * 40 }));
    root.add(crowd(frog(), slick(), 22, (i, t) => { const q = seed[i], duck = Math.max(0, Math.sin(t * 0.35 + q.p) - 0.72) * 3; dummy.position.set(q.x, PITCH_Y - 0.02 - duck + Math.sin(t * 1.1 + q.p) * 0.03, q.z); dummy.rotation.y = q.a; }));
    const arch = Array.from({ length: 9 }, () => ({ x: x0 + rand() * w, z: d.zb + 6 + rand() * 18, a: rand() * 6.3, p: rand() * 40 }));
    root.add(crowd(dolphin(), slick(), 9, (i, t) => { const q = arch[i], k = ((t + q.p) % 7) / 1.9; dummy.position.set(q.x, PITCH_Y - (k < 1 ? 1 - Math.sin(k * Math.PI) : 2) * 0.9, q.z); dummy.rotation.set(k < 1 ? (k - 0.5) * 1.1 : 0, q.a, 0); }));
  }
  return root;
}
/** Two ships in the pitch, as in the Venetian Arsenal (21.7-15): bare ribs that the chase runs through. */
export function hulls(rand: Rand): Object3D {
  const run = level.route.filter(r => r.p.z > dikeZ(5) + 5 && r.p.z < ditch(5).za && r.p.x < -115 && r.p.x > -165).map(r => r.p), root = new Group();
  const wood = hide('wood', 0.85, 0xff9a5c, 0.18), TIMBER = 0x33261d, OLD = 0x4a3a2c, stone = dikeTop(5);
  const ship = (cx: number, cz: number, len: number, beam: number, up: number, yaw: number, roll: number) => {
    const g: BufferGeometry[] = [], y0 = PITCH_Y - 1, ribs = Math.round(len / 1.9);
    for (let i = 0; i <= ribs; i++) { const u = i / ribs * 2 - 1, x = u * len / 2, b = beam * Math.sqrt(1 - 0.75 * u * u * u * u), broken = rand();
      for (const s of [-1, 1]) { const h = (up - y0) * (broken < 0.3 && s > 0 ? 0.55 : 0.88 + rand() * 0.16), r = 0.2; g.push(loft([[x, y0, 0, r], [x, y0 + h * 0.12, s * b * 0.62, r], [x, y0 + h * 0.45, s * b, r * 0.9], [x, y0 + h * 0.8, s * b * 1.02, r * 0.75], [x + (rand() - 0.5) * 0.3, y0 + h, s * b * 0.94, r * 0.4]], TIMBER, { seg: 5, rough: 0.16 })); } }
    for (const s of [-1, 1]) for (const v of [0.2, 0.36, 0.5]) { if (rand() < 0.25) continue; const a = -0.95 + rand() * 0.5, e = 0.2 + rand() * 0.7, y = y0 + (up - y0) * v, bz = (u: number) => s * (beam * Math.sqrt(1 - 0.75 * u ** 4) * (v < 0.3 ? 0.86 : 1.02) + 0.18); g.push(loft([a, (a * 2 + e) / 3, (a + e * 2) / 3, e].map(u => [u * len / 2, y + Math.sin(u * 3) * 0.12, bz(u), 0.06, 0.2] as [number, number, number, number, number]), OLD, { seg: 4 })); }
    g.push(loft([[-len / 2 - 1.5, up + 1.6, 0, 0.12], [-len / 2 - 1.2, y0 + 4, 0, 0.26], [-len / 2 + 1.5, y0 + 0.4, 0, 0.3], [len / 2, y0, 0, 0.3]], TIMBER, { seg: 6, rough: 0.12 }));
    const m = new Mesh(join(g), wood); m.position.set(cx, 0, cz); m.rotation.set(roll, yaw, 0, 'YXZ'); m.receiveShadow = true; m.castShadow = true; return m;
  };
  const mean = (a: number, b: number, k: 'x' | 'z') => { const s = run.filter(p => p.x < a && p.x > b); return s.length ? s.reduce((q, p) => q + p[k], 0) / s.length : k === 'x' ? (a + b) / 2 : dikeZ(5) + 11; };
  root.add(ship(mean(-122, -139, 'x'), mean(-122, -139, 'z') + 0.6, 26, 5.6, stone - 0.6, 0.06, 0.02)); root.add(ship(-176, ditch(5).za - 9, 24, 5, stone - 5, -0.35, 0.3)); root.add(ship(-96, ditch(5).za - 13, 22, 4.6, stone - 6.5, 0.3, -0.35)); return root;
}
