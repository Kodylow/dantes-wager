import { DoubleSide, MeshStandardNodeMaterial, Quaternion, Skeleton, SkinnedMesh, Vector3 } from 'three/webgpu';
import { attribute, cameraPosition, color, float, normalView, normalWorld, positionGeometry, positionWorld, screenCoordinate, interleavedGradientNoise, positionViewDirection, smoothstep, step, uniform, vec3 } from 'three/tsl';
import type { Devil, DevilAct } from '../../../sim/guardians/malebranche.ts';
import { angDiff, clamp, lerp, rng } from '../../../sim/math.ts';
import { devil, LR, sides, tip, type Make } from './clay.ts';
import { Puppet } from './puppet.ts';
import { mx_noise_float, mx_noise_vec3 } from '../../noise.ts';

/** Per-object numbers for the one shared hide: `heat` when sense shows malice, `edge` when a blow is coming. */
const per = (k: string) => (uniform(0) as unknown as { onObjectUpdate(f: (a: { object: { userData: Record<string, number> } }) => number): ReturnType<typeof float> }).onObjectUpdate(({ object }) => object.userData[k] ?? 0);
/** The player's breast, set each frame. Whatever stands on the line from the eye to it is thinned away. */
export const quarry = uniform(new Vector3());
/** 1 in the eye's way, 0 clear of it. */
function inTheWay() {
  const line = quarry.sub(cameraPosition), from = positionWorld.sub(cameraPosition), len = line.length(), u = from.dot(line).div(len.mul(len)), off = from.sub(line.mul(u.clamp(0, 1))).length();
  const wide = smoothstep(0.9, 1.9, off).oneMinus().mul(smoothstep(0.72, 0.9, u).oneMinus()), close = smoothstep(1.4, 3.0, from.length()).oneMinus(); return wide.max(close).mul(0.94);
}
/** Tarred hide: black, wet on the ridges, dull in the folds, with the pitch's red under it. */
export function tar() {
  const m = new MeshStandardNodeMaterial({ side: DoubleSide }), lit = attribute<'float'>('lit', 'float'), p = positionGeometry, is = (k: number) => float(1).sub(lit.sub(k).abs().mul(4)).clamp(0, 1), eye = is(1), edge = is(2), thin = is(3), heat = per('heat'), hot = per('edge');
  const blot = mx_noise_float(p.mul(5)).mul(0.5).add(mx_noise_float(p.mul(23)).mul(0.45)), rim = float(1).sub(normalView.dot(positionViewDirection).abs()).clamp(0, 1).pow(3.4), below = float(0.55).sub(normalWorld.y.mul(0.45));
  m.opacityNode = float(1).sub(attribute<'float'>('rip', 'float')).add(mx_noise_float(p.mul(15)).mul(0.16)).add(mx_noise_float(p.mul(47)).mul(0.08)).sub(step(interleavedGradientNoise(screenCoordinate.xy), inTheWay())); m.alphaTest = 0.5;
  m.colorNode = attribute<'vec3'>('tone', 'vec3').mul(blot.add(1)).mul(0.95); m.roughnessNode = float(0.5).add(blot.mul(0.32)).add(thin.mul(0.18)).sub(edge.mul(0.15)).clamp(0.24, 0.95); m.metalnessNode = edge.mul(0.7);
  m.normalNode = normalView.add(mx_noise_vec3(p.mul(62)).mul(0.3)).add(mx_noise_vec3(p.mul(24)).mul(0.26)).normalize();
  m.emissiveNode = color(0xff6a1c).mul(eye).mul(heat.mul(5).add(1.7)).add(color(0xff5a18).mul(edge).mul(hot).mul(1.5)).add(vec3(0.26, 0.05, 0.02).mul(rim).mul(below).mul(float(1).sub(eye)).mul(0.15)).add(vec3(1, 0.1, 0.02).mul(rim).mul(heat).mul(0.38)).add(attribute<'vec3'>('tone', 'vec3').mul(thin).mul(vec3(1.0, 0.4, 0.25)).mul(0.35));
  return m;
}

interface Pose { lean: number; crouch: number; wing: number; flap: number; rate: number; look: number; g: [number, number, number]; n: [number, number, number]; grip: number; /** The left hand off the shaft. */ free: number }
const P = (o: Partial<Pose>): Pose => ({ lean: 0.18, crouch: 0.05, wing: 0.1, flap: 0.02, rate: 1.2, look: 1, g: [0.16, -0.12, -0.26], n: [-0.32, 0.85, -0.3], grip: 0.34, free: 0, ...o });
const POSE: Record<DevilAct, Pose> = {
  stand: P({ wing: 0.14, g: [0.3, -0.22, -0.24], n: [0.1, 0.95, -0.22], free: 1 }), march: P({ lean: 0.26, wing: 0.08, flap: 0.05, rate: 4, g: [0.3, -0.24, -0.26], n: [0.06, 0.9, -0.36], free: 1 }), jab: P({ lean: 0.4, crouch: 0.12, wing: 0.42 }), signal: P({ lean: -0.02, wing: 0.95, flap: 0.12, rate: 5, g: [0.2, 0.02, -0.24], n: [0.14, 1, -0.22], free: 0.6 }),
  run: P({ lean: 0.62, crouch: 0.1, wing: 0.72, flap: 0.22, rate: 9, g: [0.14, -0.2, -0.3], n: [-0.12, 0.28, -1] }), fly: P({ lean: 1.0, wing: 1, flap: 0.72, rate: 10.5, g: [0.08, -0.3, -0.2], n: [-0.05, -0.1, -1] }), poise: P({ lean: 0.85, wing: 1, flap: 0.7, rate: 11, g: [0.1, -0.1, -0.3], n: [-0.1, 0.5, -1] }),
  plunge: P({ lean: 0.5, crouch: 0.02, wing: 0.62, flap: 0.05, rate: 20 }), squat: P({ lean: 0.55, crouch: 0.4, wing: 1, flap: 0.12, rate: 3 }), low: P({ lean: 0.62, crouch: 0.25, wing: 0.55, flap: 0.2, rate: 12, grip: 0.24 }), high: P({ lean: 0.3, wing: 0.55, flap: 0.2, rate: 12, grip: 0.24 }), hook: P({ lean: 0.35, wing: 1, flap: 0.6, rate: 12 }),
  pinch: P({ lean: 0.1, crouch: 0.12, wing: 0.9, flap: 0.1, rate: 6 }), snatch: P({ lean: 0.75, crouch: 0.12, wing: 0.9, flap: 0.25, rate: 8 }), gaffed: P({ lean: 0.9, crouch: 0.42, wing: 0.5, flap: 0.18, rate: 2.2, g: [0.05, -0.3, -0.3], n: [0.2, -0.3, -1] }),
  grapple: P({ lean: 0.35, wing: 0.95, flap: 0.8, rate: 15, g: [0, -0.1, -0.35], n: [1, 0.3, -0.2] }), fall: P({ lean: 0.3, wing: 0.8, flap: 0.4, rate: 19, g: [0, 0, -0.35], n: [1, 0.2, 0] }), fan: P({ lean: 0.38, crouch: 0.16, wing: 0.86, flap: 0.09, rate: 2.4 }), stab: P({ lean: 0.62, crouch: 0.14, wing: 1, flap: 0.1, rate: 4 }), balk: P({ lean: 0.35, crouch: 0.12, wing: 0.7, flap: 0.18, rate: 3 }), hoist: P({ lean: 0.7, wing: 1, flap: 0.85, rate: 13 }),
};
const TELL = new Set<DevilAct>(['jab', 'plunge', 'low', 'high', 'pinch', 'hook', 'snatch', 'stab']), X = new Vector3(1, 0, 0), Y = new Vector3(0, 1, 0), Zed = new Vector3(0, 0, 1), rot = (x: number, y = 0, z = 0) => new Quaternion().setFromAxisAngle(Y, y).multiply(new Quaternion().setFromAxisAngle(X, x)).multiply(new Quaternion().setFromAxisAngle(Zed, z));

export class DevilRig {
  mesh: SkinnedMesh; private pup: Puppet; private m: Make; private cur: Pose; private step = 0; private beat: number; private air = 0; private yawLag = 0; private bank = 0; private head = { y: 0, x: 0 }; private g = new Vector3(0, 1.3, -0.3); private n = new Vector3(0, 1, 0); private life: number; private fresh = true; private roll = 0; private surge = 0; private slide = 0; tris: number;
  constructor(m: Make, seed: number, mat: MeshStandardNodeMaterial) {
    const { geometry, bones } = devil(m, rng(seed * 977 + 5)), at = (n: string) => bones.find(b => b.name === n)!.at; this.m = m; this.life = seed * 1.7; this.beat = seed; this.cur = { ...POSE.stand }; this.tris = geometry.index!.count / 3; const p = this.pup = new Puppet(bones);
    for (const s of sides) { const q = LR(s); p.axis(`arm${q}`, at(`arm${q}`), at(`fore${q}`)); p.axis(`fore${q}`, at(`fore${q}`), at(`hand${q}`)); p.axis(`thigh${q}`, at(`thigh${q}`), at(`shin${q}`)); p.axis(`shin${q}`, at(`shin${q}`), at(`foot${q}`)); p.axis(`foot${q}`, at(`foot${q}`), [s * 0.13, 0.03, 0.02]); p.axis(`w1${q}`, at(`w1${q}`), at(`w2${q}`)); p.axis(`w2${q}`, at(`w2${q}`), at(`f1${q}`)); for (let i = 1; i < 5; i++) p.axis(`f${i}${q}`, at(`f${i}${q}`), tip(m, s, i)); } p.axis('gaff', [0, 0, 0], [0, 0, -1]);
    const k = this.mesh = new SkinnedMesh(geometry, mat); for (const r of p.roots) k.add(r); k.updateMatrixWorld(true); k.bind(new Skeleton(p.list)); k.castShadow = k.receiveShadow = true; k.frustumCulled = false; k.scale.setScalar(m.scale);
  }
  update(d: Devil, sensing: boolean, look: Vector3, dt: number) {
    const { mesh, pup: p, m, cur: c } = this, w = POSE[d.act], sc = m.scale, a = (r: number) => this.fresh ? 1 : 1 - Math.exp(-dt * r); this.life += dt;
    const speed = Math.hypot(d.vel.x, d.vel.z), quick = d.act === 'plunge' || d.act === 'stab' || d.act === 'jab' ? 16 : 8;
    c.lean += (w.lean - c.lean) * a(quick); c.crouch += (w.crouch - c.crouch) * a(d.act === 'squat' ? 26 : 9); c.wing += (w.wing - c.wing) * a(d.act === 'signal' ? 5 : 6.5); c.flap += (w.flap - c.flap) * a(6); c.rate += (w.rate - c.rate) * a(6); c.grip = w.grip; c.free += (w.free * (this.life % 11 > 7 ? 0.0 : 1) - c.free) * a(5);
    this.air += (clamp((d.alt - 0.12) / 0.5, 0, 1) - this.air) * a(9); const air = this.air, dy = angDiff(d.yaw, this.fresh ? d.yaw : this.yawLag); this.yawLag = this.fresh ? d.yaw : this.yawLag + dy * a(7); this.bank += (clamp(dy * 1.4, -0.6, 0.6) * (0.3 + air) - this.bank) * a(8);
    mesh.position.set(d.p.x, d.p.y, d.p.z); mesh.rotation.set(0, d.yaw, 0); mesh.userData.heat = (mesh.userData.heat ?? 0) + ((sensing ? d.malice : 0) - (mesh.userData.heat ?? 0)) * a(6); mesh.userData.edge = (mesh.userData.edge ?? 0) + ((TELL.has(d.act) ? 1 : 0) - (mesh.userData.edge ?? 0)) * a(9);
    const cs = Math.cos(d.yaw), sn = Math.sin(d.yaw), toBody = (x: number, y: number, z: number) => { const dx = x - d.p.x, dz = z - d.p.z; return new Vector3((dx * cs - dz * sn) / sc, (y - d.p.y) / sc, (dx * sn + dz * cs) / sc); };
    const v = new Vector3(d.vel.x * cs - d.vel.z * sn, 0, d.vel.x * sn + d.vel.z * cs), go = clamp(speed / 1.2, 0, 1) * (1 - air), stride = clamp(0.95 + speed * 0.29, 0.95, 3.3), st = lerp(0.62, 0.36, clamp((speed - 2) / 5, 0, 1)); this.step += speed * dt / stride; const running = clamp((speed - 3) / 4, 0, 1);
    // Trunk. He breathes, rolls over the planted leg, and throws his weight into a run.
    this.beat += dt * c.rate; const breath = Math.sin(this.life * 2.2) * 0.02, ph = this.step * Math.PI * 2, fl = Math.sin(this.beat), swell = Math.cos(this.beat) * c.flap * air * 0.12, stab = d.act === 'jab' || d.act === 'stab' || d.act === 'snatch' ? clamp((d.t - 0.72) / 0.15, 0, 1) * clamp(1 - (d.t - 1.05) / 0.3, 0, 1) : 0; this.surge += (stab - this.surge) * a(22);
    const twist = Math.sin(ph) * 0.16 * go, sway = Math.cos(ph) * 0.05 * go, bob = (Math.abs(Math.sin(ph)) - 0.6) * lerp(0.025, 0.11, running) * go, writhe = d.act === 'gaffed' ? Math.sin(this.life * 3.1) * 0.25 : d.act === 'fall' ? Math.sin(this.life * 13) * 0.4 : 0;
    this.roll += ((d.act === 'fall' ? 1.9 : 0) - this.roll) * a(3); const lean = -(c.lean + this.surge * 0.22 + Math.sin(ph * 2) * 0.03 * go), hips = new Vector3(sway, 0.98 - c.crouch + bob + swell, 0.05 + this.surge * -0.16 + c.lean * 0.08);
    const tilt = rot(-this.roll, 0, 0); p.set('hips', rot(lean * lerp(0.45, 0.8, air), twist * 0.6, -this.bank + sway * 0.8).premultiply(tilt), hips); p.set('spine', rot(lean * 0.75, -twist * 0.3 + writhe * 0.5, -this.bank).premultiply(tilt)); p.set('chest', rot(lean + breath + (d.act === 'signal' ? 0.14 : 0), -twist + writhe, -this.bank).premultiply(tilt));
    // Head: held on the quarry, jaw working.
    const at = toBody(look.x, look.y, look.z), hy = clamp(Math.atan2(-at.x, -at.z), -1.15, 1.15), hx = clamp(Math.atan2(at.y - 1.7, Math.hypot(at.x, at.z) + 0.3), -0.7, 0.6), tic = Math.sin(this.life * 1.3) > 0.93 ? 0.16 : 0; this.head.y += (hy * w.look - this.head.y) * a(7); this.head.x += (hx - this.head.x) * a(7); const shake = d.act === 'jab' || d.act === 'fan' ? Math.sin(this.life * 21) * 0.03 * d.jaw : 0;
    p.set('neck', rot(lean * 0.6 + this.head.x * 0.3, this.head.y * 0.5, -this.bank * 0.5).premultiply(tilt)); p.set('head', rot(lean * 0.12 + this.head.x * 0.8 + d.jaw * 0.12, this.head.y + shake, tic + Math.sin(this.life * 0.9) * 0.06).premultiply(tilt)); p.bend('jaw', rot(0.17 - d.jaw * 0.62 - d.tongue * 0.12)); p.bend('tongue', rot(0.1 - d.tongue * 0.25, Math.sin(this.life * 15) * 0.18 * d.tongue)); p.bone.tongue.scale.set(1, 1, 0.75 + d.tongue * 1.05);
    // Legs: each hoof takes the ground, holds it while he passes over it, and is thrown on.
    const vl = v.length() || 1, fx = v.x / vl, fz = speed > 0.2 ? v.z / vl : -1; for (const s of sides) {
      const q = LR(s), k = (this.step + (s < 0 ? 0 : 0.5)) % 1, plant = k < st, u = plant ? k / st : (k - st) / (1 - st), reach = stride * st / sc, along = plant ? 0.5 - u : -0.5 + u * u * (3 - 2 * u), lift = plant ? 0 : Math.sin(u * Math.PI) * lerp(0.13, 0.36, running), heel = plant ? Math.max(0, u - 0.55) * 1.3 : (1 - u) * 0.7;
      const wide = 0.15 + c.crouch * 0.22, toe = new Vector3(s * wide * lerp(1, 0.75, running) + fx * along * reach * go, 0.03 + lift * go + heel * 0.05 * go, 0.02 + (s < 0 ? -0.09 : 0.13) * (1 - go) * (0.7 + c.crouch) + (fz * along * reach) * go), trail = d.act === 'plunge' ? new Vector3(s * 0.2, 0.05, -0.32) : d.act === 'fall' || d.act === 'grapple' ? new Vector3(s * 0.22, 0.32 + Math.sin(this.life * 11 + s) * 0.2, -0.3 * s) : new Vector3(s * 0.15, 0.2 + c.lean * 0.38 + Math.sin(this.beat - 1.2 + s * 0.4) * 0.05, 0.1 + c.lean * 0.72); toe.lerp(trail, air);
      const slope = lerp(heel * go, 0.5 + c.lean * 0.5, air), hock = toe.clone().add(new Vector3(0, 0.28 * Math.cos(slope) + 0.02, 0.13 + 0.17 * Math.sin(slope))); p.reach(`thigh${q}`, `shin${q}`, hock, new Vector3(s * 0.35, 0.15, -1)); p.aim(`foot${q}`, toe.clone().sub(p.p[`shin${q}`].clone().add(hock.clone().sub(p.p[`shin${q}`]).normalize().multiplyScalar(p.len[`shin${q}`]))));
    }
    // Gaff, then the hands that hold it.
    const bar = d.act === 'low' || d.act === 'high'; this.slide += ((bar ? 1 : 0) - this.slide) * a(7); p.bone.gaff.scale.z = 1 + this.slide * 0.22; const L = (1.4 * (1 + this.slide * 0.22) + this.slide * 0.85) * m.gaff, chest = p.p.chest, bq = rot(lean * 0.75).premultiply(tilt), grip = new Vector3(w.g[0], w.g[1], w.g[2] - Math.sin(this.life * 1.7) * 0.01).applyQuaternion(bq).add(chest), n = new Vector3(...w.n); n.x += Math.sin(this.life * 1.1) * 0.05; if (w.lean > 0.4) n.applyQuaternion(rot(lean * 0.15)); n.normalize();
    if (d.aim) { const tipAt = toBody(d.aim.x, d.aim.y, d.aim.z), home = new Vector3(0.1, -0.12, -0.3).applyQuaternion(bq).add(chest); n.copy(tipAt).sub(home).normalize(); grip.copy(tipAt).addScaledVector(n, -L); const off = grip.clone().sub(home), most = 0.34; if (off.length() > most) off.setLength(most); grip.copy(home).add(off); }
    this.g.lerp(grip, a(d.aim ? 20 : 9)); this.n.lerp(n, a(d.aim ? 18 : 8)).normalize(); const wag = Math.sin(this.beat * 2) * 0.02 * go; const butt = this.g.clone().addScaledVector(this.n, this.slide * 0.85 * m.gaff); p.set('gaff', new Quaternion().setFromUnitVectors(new Vector3(0, 0, -1), this.n.clone().add(new Vector3(wag, 0, 0)).normalize()), butt);
    for (const s of sides) { const q = LR(s), hold = this.g.clone().addScaledVector(this.n, s < 0 ? c.grip : -c.grip * (0.8 - 0.8 * c.free)).add(new Vector3(0, 0.05, 0)); if (s < 0 && c.free > 0.01) hold.lerp(new Vector3(-0.36 - c.wing * 0.12, -0.42 * m.arm, -0.2 + Math.sin(ph) * 0.22 * go + Math.sin(this.life * 1.4) * 0.03).applyQuaternion(bq).add(chest), c.free); p.reach(`arm${q}`, `fore${q}`, hold, new Vector3(s * 0.9, -0.55, 0.5)); if (s > 0 || c.free < 0.5) p.aim2(`hand${q}`, this.n); else p.bend(`hand${q}`, rot(0.35 + Math.sin(this.life * 2.3) * 0.1)); }
    // Wings: shoulder first, then forearm, then fingers, each a little late.
    const restless = Math.max(0, Math.sin(this.life * 0.8 + this.beat * 0.05)) ** 6 * 0.18, open = clamp(c.wing + restless * (1 - c.wing), 0, 1), A = c.flap, late = (t: number) => { const b = Math.sin(this.beat - t); return (b > 0 ? b * 0.85 : b) * A + A * 0.18; }, wq = rot(lean * lerp(0.75, 0.5, air), -twist * 0.6 + writhe, -this.bank * 1.2).premultiply(tilt); void fl;
    for (const s of sides) { const q = LR(s), ax = (name: string) => p.dir(name), mixd = (name: string, fold: Vector3, k: number, up: number, fwd: number) => { const e = clamp(open * 1.25 - k, 0, 1), t = e * e * (3 - 2 * e), v2 = fold.normalize().lerp(ax(name), t).normalize(); v2.applyAxisAngle(Zed, s * up * (0.25 + 0.75 * t)); v2.applyAxisAngle(Y, s * fwd * t); return v2.applyQuaternion(wq); }, beatFwd = Math.cos(this.beat - 0.4) * A * 0.35 + (d.act === 'plunge' ? -0.7 : 0), drag = go * running * 0.35;
      p.aim(`w1${q}`, mixd(`w1${q}`, new Vector3(s * 0.42, 0.42, 0.8), 0, late(0), beatFwd - drag)); p.aim(`w2${q}`, mixd(`w2${q}`, new Vector3(s * 0.1, 0.96, -0.16), 0.08, late(0.55), beatFwd - drag * 1.2)); for (let i = 1; i < 5; i++) p.aim(`f${i}${q}`, mixd(`f${i}${q}`, new Vector3(s * (0.02 + 0.055 * i), -1, 0.1 + 0.05 * i), 0.12 + i * 0.03, late(1.05 + i * 0.1) * 1.1, beatFwd * 0.7 - drag * 1.4)); }
    // Tail, always thinking.
    for (let i = 1; i < 5; i++) p.bend(`t${i}`, rot((i === 1 ? -c.lean * 0.1 : 0) + Math.sin(this.life * 1.9 - i * 0.7) * 0.1 + air * (i === 1 ? 0.55 : 0.12) + running * 0.2 * go, Math.sin(this.life * 2.6 - i * 0.8) * (0.14 + 0.16 * d.jaw) - dy * 0.5, 0)); this.fresh = false;
  }
  /** Moved without crossing the ground between: do not smear. */
  reset() { this.fresh = true; }
}
