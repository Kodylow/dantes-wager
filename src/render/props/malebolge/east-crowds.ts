import { AdditiveBlending, BufferGeometry, CircleGeometry, DoubleSide, Group, InstancedMesh, LatheGeometry, Mesh, MeshBasicNodeMaterial, MeshStandardNodeMaterial, Object3D, Vector2 } from 'three/webgpu';
import { color, float, mix, normalWorld, positionGeometry, positionWorld, time as clock, vec3 } from 'three/tsl';
import { dikeTop, dikeZ, ditch, FILTH_Y, PITCH_Y, SHIFT } from '../../../levels/malebolge/layout.ts';
import level from '../../../levels/malebolge.ts';
import { Demons, STAND } from './malebranche.ts';
import type { Tick } from '../types.ts';
import { Many, paceOf } from '../../assets/crowd.ts';
import { hide, join, loft, many, tag } from './east-forms.ts';
import { fonts } from './pieces.ts';
import { FONT } from '../../../story/malebolge/ditches.ts';
import { KING } from '../../../story/malebolge/moments.ts';
import { mx_noise_float } from '../../noise.ts';

/** The people of the first five ditches. Shrouded, seen from above, never made a spectacle of. */
type Rand = () => number;
const MUCK = 0x6e6038, TAR = 0x14100e;
const cloth = () => hide('cloth', 0.92, 0xb8c4d0, 0.4);
const dummy = new Object3D();
/** `place` poses `dummy` for instance i. It is called for every instance on every frame. */
function crowd(g: BufferGeometry, m: MeshStandardNodeMaterial, n: number, place: (i: number, t: number) => void, reach = 4, shadow = false): InstancedMesh {
  const c = many(g, m, n, shadow), put = (t: number) => { for (let i = 0; i < n; i++) { dummy.rotation.set(0, 0, 0, 'YXZ'); dummy.scale.setScalar(1); place(i, t); dummy.updateMatrix(); c.setMatrixAt(i, dummy.matrix); } c.instanceMatrix.needsUpdate = true; };
  put(0); c.computeBoundingSphere(); c.boundingSphere!.radius += reach; c.frustumCulled = true; c.userData.tick = put; return c;
}
/** Ditch 1. Two files, "for all upon one side ... on the other" (18.25-36), and the wielders of the lash between them. */
export function panders(rand: Rand): Object3D {
  const d = ditch(1), root = new Group(), n = 110, w = d.x1 - d.x0 - 6, seed = Array.from({ length: n }, (_, i) => ({ x: (i >> 1) / (n / 2) * w + rand() * 1.4, z: rand() * 3.4, s: 0.92 + rand() * 0.18, p: rand() * 9 }));
  // One file walks with us and one against us, as the lash lets them. Where Jason comes (moments.ts), those of the far file who would run through the lens are left out.
  const how = (['shade/run+shade/flee', 'shade/run', 'shade/run+shade/plead', 'shade/run+shade/shun', 'shade/run+shade/weep'] as const), file = new Many(seed.map((q, i) => ({ x: 0, y: d.floor, z: 0, clip: how[(i * 7 + (i >> 2)) % how.length]!, size: q.s, yaw: i % 2 ? Math.PI / 2 : -Math.PI / 2, rate: (i % 2 ? 2.5 : 1.9) / paceOf('shade/run') })), { shadow: true, light: 1.8, end: 120 }); root.add(file.root);
  const go = (t: number, jason = false) => { seed.forEach((q, i) => { const near = i % 2 === 0, x = ((q.x + t * (near ? 1.9 : 2.5)) % w) + d.x0 + 3; const at = near ? x : d.x0 + d.x1 - x; file.move(i, { x: at, y: jason && !near && at > KING.x - 16 && at < KING.x + 14 ? d.floor - 60 : d.floor, z: near ? d.za - 6.5 - q.z : d.zb + 9 - q.z }); }); file.live(t); };
  const at = [-30, -12, 6, 24, 40], c = new Demons([3, 7, 9, 2, 5], 'whip', false);
  c.root.userData.tick = (t: number, _dt?: number, _sim?: unknown, on?: { id: string } | null) => { go(t, on?.id === 'malebolge-jason'); at.forEach((x, i) => { const k = (t * 0.42 + i * 0.37) % 1, up = k < 0.5 ? k * 2 : Math.max(0, 1 - (k - 0.5) * 7), s = i % 2 ? 1 : -1; c.set(i, { ...STAND, x: x + Math.sin(t * 0.3 + i) * 2, y: d.floor + 4.4, z: (d.za + d.zb) / 2 + s * 0.7, yaw: s > 0 ? Math.PI : 0, armR: -0.2 + up * 2.6, armL: -0.4, spread: 0.12 + up * 0.25, legR: 0.25, legL: -0.25, nod: 0.1, roll: up * 0.1, pitch: 0.08 * up - 0.06 }); }); c.commit(); };
  c.root.userData.tick(0); c.settle(); root.add(c.root); return root;
}
/** Ditch 2. "A people smothered in a filth" (18.113). */
export function flatterers(rand: Rand): Object3D {
  const d = ditch(2), root = new Group();
  const n = 84, how = ['shade/sunk', 'shade/weep', 'shade/drown', 'shade/plead', 'shade/reach'], who = Array.from({ length: n }, (_, i) => ({ x: d.x0 + 6 + rand() * (d.x1 - d.x0 - 12), y: 0, z: d.zb + 3 + rand() * 24, yaw: rand() * 6.3, clip: how[i % how.length]!, size: 0.94 + rand() * 0.14 })), deep = who.map(() => 0.75 + rand() * 0.45);
  const lot = new Many(who, { coat: [MUCK, 0.72], rough: 0.32, end: 120 }); root.add(lot.root); root.userData.tick = (t: number) => { deep.forEach((k, i) => lot.move(i, { y: FILTH_Y - k + Math.sin(t * 0.7 + i) * 0.05 })); lot.live(t); };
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
  const spots = [{ ...FONT }, ...rims.map(s => ({ x: s.c.x, y: s.c.y + s.h.y, z: s.c.z }))]; for (let gx = d.x0 + 5; gx < d.x1 - 4; gx += 4.1) for (let gz = d.zb + 3; gz < d.za - 2; gz += 4.1) { const x = gx + rand() * 1.2, z = gz + rand() * 1.2; if (spots.length < 72 && clear(x, z)) spots.push({ x, y: d.floor, z }); }
  // The jets come up out of these fonts, so the fonts stand where the jets are.
  const jets = level.hazards.filter(h => h.kind === 'jet' && h.zone.c.z < d.za && h.zone.c.z > d.zb);
  for (const { zone: z } of jets) for (let x = z.c.x - z.h.x + 1; x <= z.c.x + z.h.x - 0.8; x += 2.05) for (let q = z.c.z - z.h.z + 1; q <= z.c.z + z.h.z - 0.8; q += 2.05) if (!road.some((b, i) => { const a = road[Math.max(0, i - 1)], l = Math.hypot(b.x - a.x, b.z - a.z) || 1, u = Math.max(0, Math.min(1, ((x - a.x) * (b.x - a.x) + (q - a.z) * (b.z - a.z)) / l / l)); return Math.hypot(x - a.x - (b.x - a.x) * u, q - a.z - (b.z - a.z) * u) < 1.5; }) && !spots.some(o => Math.hypot(o.x - x, o.z - q) < 1.9)) spots.push({ x, y: d.floor, z: q });
  const jet = spots.map(q => jets.find(({ zone: z }) => Math.abs(q.x - z.c.x) < z.h.x + 0.9 && Math.abs(q.z - z.c.z) < z.h.z + 0.9)?.id), heat = spots.map(() => 1);
  /** Feet by a jet burn low while it rests, shiver as it gathers, and blaze with it. */
  let broken = false;                                                                                                // the first font, once Dante has broken it
  root.userData.tick = ((_t, dt, sim, scene) => { const on = scene?.id === 'malebolge-nicholas' ? scene : null; broken = on ? on.shot === 6 && on.u > 0.62 : sim.seenScenes.has('malebolge-nicholas'); heat[0] += ((on ? on.shot === 6 ? 2.6 : on.shot === 0 || on.shot === 2 ? 1.5 : 0.8 : 1) - heat[0]) * (1 - Math.exp(-dt * 6)); for (let i = 1; i < spots.length; i++) { const h = jet[i] && sim.hazards.find(x => x.id === jet[i]); if (h) heat[i] += ((h.phase === 'on' ? 3.6 : h.phase === 'warn' ? 2.3 - Math.min(1, h.left) : 0.6) - heat[i]) * (1 - Math.exp(-dt * 12)); } }) as Tick;
  const phase = spots.map(() => ({ a: rand() * 6.3, p: rand() * 9, k: 0.8 + rand() * 0.6 }));
  const hole = tag(new CircleGeometry(0.62, 16).rotateX(-Math.PI / 2).translate(0, -0.12, 0), 0x050303); root.add(fonts(spots.map((q, i) => [q.x, q.y, q.z, phase[i].a])));
  root.add(crowd(join([hole]), hide('font', 0.95, 0xb8c4d0, 0.04), spots.length, i => { const q = spots[i]; dummy.position.set(q.x, q.y, q.z); dummy.rotation.y = phase[i].a; }, 1));
  const shin = (x: number, l: number) => [loft([[x, -0.1, 0.02, 0.085], [x, 0.24, 0.05, 0.09, 0.1], [x, 0.52 + l, 0, 0.05], [x, 0.66 + l, -0.02, 0.055, 0.05], [x, 0.72 + l, 0.06, 0.03]], 0xc4a690, { seg: 8, rough: 0.08, glow: 0.05 }), loft([[x, 0.68 + l, 0.08, 0.03], [x, 0.69 + l, 0, 0.045, 0.05], [x, 0.7 + l, -0.14, 0.055, 0.035], [x, 0.69 + l, -0.24, 0.05, 0.02], [x, 0.68 + l, -0.29, 0.01]], 0xc4a690, { seg: 7, glow: 0.14 })];
  const kick = (i: number, t: number) => { const q = spots[i], f = phase[i], w = Math.sin(t * 5.2 * f.k + f.p) * Math.sin(t * 1.7 + f.p) * (i ? 1 : heat[0]); dummy.position.set(q.x, i || !broken ? q.y : q.y - 9, q.z); dummy.rotation.set(w * 0.16, f.a, Math.cos(t * 4.4 * f.k + f.p) * 0.11); };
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
  // Their heads are turned round, so they step backward to see where they go (20.13-15).
  const how = ['shade/old~', 'shade/monk~', 'shade/plod~', 'shade/drag~'], file = new Many(seed.map((q, i) => ({ x: 0, y: d.floor, z: 0, clip: how[i % 4]!, size: q.s, yaw: Math.PI / 2, rate: -0.42 / paceOf(how[i % 4]!) })), { shadow: true, light: 1.8, end: 120 }); root.add(file.root);
  root.userData.tick = (t: number) => { seed.forEach((q, i) => { const x = (q.x + t * 0.42) % w; file.move(i, { x: d.x0 + 3 + x, z: (d.za + d.zb) / 2 - 1 - q.z + Math.sin((d.x0 + x) * 0.09) * 5 }); }); file.live(t); }; return root;
}
/** Ditch 5. Backs like dolphins (22.19-24) and muzzles like frogs (22.25-28), all along the pitch. */
export function barrators(rand: Rand): Object3D {
  const d = ditch(5), root = new Group();
  const w = d.x1 - d.x0 - 12, how = ['shade/drown', 'shade/idle', 'shade/watch', 'shade/stoop'], sunk = [1.14, 1.36, 1.36, 1.14], frogs = Array.from({ length: 160 }, (_, i) => ({ x: d.x0 + 6 + rand() * w, y: 0, z: i % 3 ? d.zb + 1 + rand() * 6 : d.za - 1 - rand() * 5, yaw: rand() * 6.3, clip: how[i % 4]!, size: 0.94 + rand() * 0.14 })), arch = Array.from({ length: 40 }, () => ({ x: d.x0 + 6 + rand() * w, y: 0, z: d.zb + 6 + rand() * 18, yaw: rand() * 6.3, clip: 'shade/crawl', size: 1 })), when = [...frogs, ...arch].map(() => rand() * 40);
  const lot = new Many([...frogs, ...arch], { coat: [TAR, 0.9], rough: 0.24, end: 110 }); root.add(lot.root);
  root.userData.tick = (t: number) => { when.forEach((p, i) => { if (i < frogs.length) lot.move(i, { y: PITCH_Y - sunk[i % 4]! - Math.max(0, Math.sin(t * 0.35 + p) - 0.72) * 3 + Math.sin(t * 1.1 + p) * 0.03 }); else { const k = ((t + p) % 7) / 1.9; lot.move(i, { y: PITCH_Y - 0.28 - (k < 1 ? 1 - Math.sin(k * Math.PI) : 1) * 0.6 }); } }); lot.live(t); };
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
