import { STAND } from '../../../sim/guardians/asterion/lens.ts';
import { Arc } from './storm-arc.ts';
import { type Bone, Color, Group, type Material, type Mesh, type SkinnedMesh, Matrix4, type Object3D, PointLight, Quaternion, Vector3 } from 'three/webgpu';
import { type Asterion, K, RIDES } from '../../../sim/guardians/asterion.ts';
import { A, alongOf, PASSAGE, PIERS, STEPS, WALLS, wayAt, wayYaw, type Wall } from '../../../sim/guardians/asterion/plan.ts';
import { clamp, hdist, lerp } from '../../../sim/math.ts';
import type { Sim } from '../../../sim/sim.ts';
import type { GuardianEvent } from '../../../sim/guardians/types.ts';
import type { V3 } from '../../../sim/types.ts';
import type { AsterionPart } from '../asterion.ts';
import HOLDS from '../../assets/minotaur.holds.json';
import { GALE, SADDLE } from '../../body/ridecuts.ts';
import { CONTACT } from '../../body/bullcuts.ts';
import { QUAKE } from '../../camera.ts';
import { Shock } from '../../fight/shock.ts';
import { Env } from '../../fx/env.ts';
import { KIND } from '../../fx/particles.ts';
import { alight } from './place-stuff.ts';
import { LIGHTS } from './place-walls.ts';
import { Bits, BONE, FIRE, GORE, PLASTER, STEAM, STONE, TAU, WOOD, type RGB } from './storm-bits.ts';
import { Rocks, Shadow, STAIN, Stains, Tread } from './storm-ground.ts';

/** Sparks off the river, and the red steam of it. */ const EMBER: RGB = [3, 0.75, 0.14], REEK: RGB = [0.16, 0.022, 0.012];

const smooth = (u: number) => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); }, HOOF = ['LeftHand', 'RightHand', 'LeftFoot', 'RightFoot'] as const, RIB = new Vector3(0, 0, -0.2), CHIN = new Vector3(0, -0.02, -0.03);
const hold = (id: string) => { const h = HOLDS.find(q => q.id === id)!; return new Vector3(h.at[0], h.at[1], h.at[2]); }, NAPE = hold('nape'), HORN_L = hold('hornL').add(new Vector3(-0.075, 0.035, -0.03)), HORN_R = hold('hornR').add(new Vector3(0.05, 0.02, -0.02));
/** A stone on its way down the mountain, or a wall about to give: something that has to happen a little later. */
interface Due { t: number; what: 'rock' | 'dust' | 'mortal'; p: V3 }
/** Everything about him that is neither flesh nor stone: his weight on the ground, the bow wave of a charge, what a wall throws out when he comes through it, his breath, his blood, and the dread of him on the far side of a wall.
 *  Reads the sim and never writes to it. Five draws, two lights. `root` is laid in his frame; `free` inside it is the world's. */
class Storm implements AsterionPart {
  readonly root = new Group(); private free = new Group(); private g: Asterion; private env: Env; private b: Bits; private stains: Stains; private shadow: Shadow; private tread = new Tread(); private rocks = new Rocks(); private shock = new Shock(); private meshes: Mesh[];
  /** The blow that has just landed; and the light Dante stands against, so that he is never a dark man on dark stone. */
  private flash = new PointLight(0xffa866, 0, 60, 2); private rim = new PointLight(0xffc89a, 0, 9, 2); private eye = new Vector3(0, 3, 8); private seen = false;
  private spark = 0; private warm = 4; private clock = 0; private owed = new Float32Array(16); private hum = 0; private due: Due[] = Array.from({ length: 12 }, () => ({ t: -1, what: 'dust' as const, p: { x: 0, y: 0, z: 0 } })); private phase = ''; private horned = 0; private drip = 0;
  private bones: Partial<Record<string, Bone>> = {}; private horn: Mesh | null = null; private hoof = HOOF.map(() => ({ y: 0, vy: 0, down: 0 }));
  /** Scratch. */ private a: V3 = { x: 0, y: 0, z: 0 }; private c: V3 = { x: 0, y: 0, z: 0 }; private hero: V3 = { x: 0, y: 0, z: 0 }; private f = { x: 0, z: 0 }; private v = new Vector3(); private v2 = new Vector3(); private q = new Quaternion(); private q2 = new Quaternion();
  private arc: Arc; private air: [number, number, number] = [0.1, 0.08, 0.07];
  constructor(g: Asterion, sim: Sim) {
    this.g = g; const mood = sim.level.mood, E = this.env = new Env(mood), k = new Color(mood.key), l = (k.r + k.g + k.b) / 3;
    this.b = new Bits(E, [(k.r * 0.5 + l * 0.5) * 0.25, (k.g * 0.5 + l * 0.5) * 0.2, (k.b * 0.5 + l * 0.5) * 0.17]); this.stains = new Stains(E); this.shadow = new Shadow(E); this.b.falls = (x, y, z, vx, vz, r, wait) => { const s = Math.hypot(vx, vz), long = 1 + Math.min(1.2, s * 0.13); if (this.open(x, z)) this.stains.add(STAIN.blood, x, y, z, Math.atan2(vx, vz), r, r * long, 70, wait); };
    this.meshes = [this.stains.mesh, this.b.bits.mesh, this.shock.mesh, this.shadow.mesh, this.rocks.mesh, this.tread.mesh]; this.root.add(this.shadow.mesh, this.free); this.free.add(this.tread.mesh, this.stains.mesh, this.b.bits.mesh, this.shock.mesh, this.rocks.mesh, this.flash, this.rim, (this.arc = new Arc(mood)).root);
    this.b.bits.mesh.onBeforeRender = (_r, _s, cam) => { this.eye.setFromMatrixPosition(cam.matrixWorld); this.seen = true; };
    const { p, yaw } = g.spec; this.free.rotation.y = -yaw; this.free.position.set(-(p.x * Math.cos(yaw) - p.z * Math.sin(yaw)), -p.y, -(p.x * Math.sin(yaw) + p.z * Math.cos(yaw)));
  }

  // --- where things are ---
  /** The ground still lies here to be marked. */ private open(x: number, z: number) { this.a.x = x; this.a.z = z; const m = this.g.mine(this.a); return !this.g.gate && Math.abs(m.x) < A.court.half && Math.abs(m.z) < A.court.half; }
  private floor(p: V3) { const g = this.g; if (g.phase !== 'slide' && g.phase !== 'won') return g.spec.p.y; return g.spec.p.y + g.floorAt(g.mine(p)); }
  private way(yaw: number) { const y = yaw + this.g.spec.yaw; this.f.x = -Math.sin(y); this.f.z = -Math.cos(y); return this.f; }
  private bone(n: string) { const b = this.bones[n]; if (b) return b; const top = this.root.parent; if (!top) return null; top.traverse(o => { if ((o as Bone).isBone && !this.bones[o.name]) this.bones[o.name] = o as Bone; if (o.name === 'asterion-horn') this.horn = this.measured(o as Mesh); if ((o as SkinnedMesh).isSkinnedMesh && !this.skin) this.skin = o as SkinnedMesh; }); this.horns(); return this.bones[n] ?? null; }
  private skin: SkinnedMesh | null = null; private grab = { L: HORN_L.clone(), R: HORN_R.clone(), wound: new Vector3() }; private crowned = false;
  /** Where a fist closes on the horns that are still on his head: a third of the way out from the brow. */
  private horns() { const s = this.skin, i = s?.skeleton.bones.findIndex(b => b.name === 'Head') ?? -1; if (!s || i < 0 || !this.horn) return; const M = s.skeleton.boneInverses[i]; this.grab.R.copy(this.third).applyMatrix4(M); this.grab.L.copy(this.third); this.grab.L.x *= -1; this.grab.L.applyMatrix4(M); }
  /** The horns as they truly grow, bone and all, once: a grip a third of the way out from the brow on each; and the place under his left jaw where the last blow goes in. */
  private crown() {
    const top = this.root.parent, H = this.bone('Head'), J = this.bone('Jaw'), N = this.bone('Neck2') ?? this.bone('Neck1'); if (!top || !H || !J || !N) return; this.crowned = true; const v = this.v, inv = this.m.copy(H.matrixWorld).invert(), tip = this.v2, of = (m: SkinnedMesh, i: number) => m.getVertexPosition(i, v).applyMatrix4(m.matrixWorld).applyMatrix4(inv);
    top.traverse(o => {
      const m = o as SkinnedMesh; if (!m.isSkinnedMesh) return; const n = m.geometry.getAttribute('position').count;
      if (o.name === 'hornL' || o.name === 'hornR') { let far = 0; for (let i = 0; i < n; i++) { const l = of(m, i).lengthSq(); if (l > far) { far = l; tip.copy(v); } } let long = 0; for (let i = 0; i < n; i++) long = Math.max(long, of(m, i).distanceTo(tip)); const s = new Vector3(); let k = 0; for (let i = 0; i < n; i++) if (Math.abs(of(m, i).distanceTo(tip) / long - 0.66) < 0.05) { s.add(v); k++; } this.grab[o.name === 'hornL' ? 'L' : 'R'].copy(s.multiplyScalar(1 / Math.max(1, k))); }
    });
    const f = this.way(this.g.yaw), a = new Vector3().setFromMatrixPosition(J.matrixWorld).lerp(new Vector3().setFromMatrixPosition(N.matrixWorld), 0.4); a.x += f.z * 2; a.z -= f.x * 2; a.y -= 0.3; a.applyMatrix4(inv);
    top.traverse(o => { const m = o as SkinnedMesh; if (!m.isSkinnedMesh || o.name !== 'skin') return; const n = m.geometry.getAttribute('position').count; const S = m.geometry.getAttribute('skinIndex'), W = m.geometry.getAttribute('skinWeight'), neck = m.skeleton.bones.map(b => /^(Head|Jaw|Neck2)$/.test(b.name)); let best = 1e9; for (let i = 0; i < n; i += 2) { let k = 0; for (let j = 0; j < 4; j++) if (neck[S.getComponent(i, j)]) k += W.getComponent(i, j); if (k < 0.8) continue; const d = of(m, i).distanceToSquared(a); if (d < best) { best = d; this.grab.wound.copy(v); } } });
  }
  private m = new Matrix4(); private lodged: Matrix4 | null = null; private set = new Matrix4(); private p0 = new Vector3(); private p1 = new Vector3(); private thrust = new Vector3(); private way0 = new Vector3(0, 0, -1); private set0 = new Vector3(); private last = { t: -1, L: new Vector3(), R: new Vector3() };
  private third = new Vector3();
  /** A place on a bone, in the world. */
  private on(n: string, out: V3, at?: Vector3) { const b = this.bone(n); if (!b) { const h = this.g.world(this.g.head); out.x = h.x; out.y = h.y; out.z = h.z; return out; } const v = this.v2; if (at) v.copy(at).applyMatrix4(b.matrixWorld); else v.setFromMatrixPosition(b.matrixWorld); out.x = v.x; out.y = v.y; out.z = v.z; return out; }

  // --- what is felt ---
  private quake(k: number, p: V3, y = -1) { const l = Math.hypot(p.x - this.hero.x, p.y - this.hero.y, p.z - this.hero.z), f = 1 / (1 + (l / 15) ** 2); if (k * f > 0.03) QUAKE.kicks.push({ k: k * f, dir: { x: (this.hero.x - p.x) / (l + 1) * 0.7, y, z: (this.hero.z - p.z) / (l + 1) * 0.7 } }); }
  private light(p: V3, power: number, y = 2) { if (this.g.phase === 'fists' && !this.g.ride) power *= 0.4; /* the lens is close, and his hide would burn white */ if (power < this.spark) return; this.spark = power; this.flash.position.set(p.x, p.y + y, p.z); }
  private many(i: number, rate: number, dt: number) { const o = this.owed; o[i] = Math.min(28, o[i] + rate * dt); const n = Math.floor(o[i]); o[i] -= n; return n; }
  private later(what: Due['what'], p: V3, t: number) { const d = this.due.find(q => q.t < 0); if (!d) return; d.t = t; d.what = what; d.p.x = p.x; d.p.y = p.y; d.p.z = p.z; }

  /** He is on the other side of something. Each hoof shakes dust down the walls between, more from those nearest him, and his lamps gutter. `k`: how hard. */
  private dread(k: number) {
    const g = this.g, him = g.p, me = g.mine(this.hero), R = this.b.R;
    for (const w of WALLS) {
      const s = g.walls.get(w.id)!; if (s.up < 0.9 || s.broken) continue; const d = hdist(w.p, him), l = hdist(w.p, me); if (d > 13 || l > 17) continue; const near = k * (1 - d / 13), c = Math.cos(w.yaw), z = Math.sin(w.yaw), n = Math.round(near * 8 + R() * 0.9);
      for (let i = 0; i < n; i++) {
        const x = (R() - 0.5) * w.w, side = R() < 0.5 ? -1 : 1, o = side * (w.d / 2 + 0.14), high = w.h * (i % 3 === 2 ? 0.35 + R() * 0.5 : 0.93), p = g.world({ x: w.p.x + x * c + o * z, y: high, z: w.p.z - x * z + o * c }), bx = z * side, bz = c * side;
        // Skeins of it that pour from the ledges, and the odd stone that rattles down.
        for (let j = 0; j < 8; j++) { const u = j / 7; this.b.one(KIND.smoke, p.x + (R() - 0.5) * 0.18, p.y, p.z + (R() - 0.5) * 0.18, bx * (0.35 + R() * 0.3), -0.3 - u * 3.4, bz * (0.35 + R() * 0.3), 1.5 + R() * 0.7, 0.13 + u * 0.05, 0.75 + R() * 0.35, PLASTER, 0.75, -3.6, 0.5, 0.8, 0, R() * 0.12); }
        if (i % 2) this.b.one(KIND.chip, p.x, p.y, p.z, bx * (0.6 + R()), 0.3 + R(), bz * (0.6 + R()), 2.2, 0.05 + R() * 0.09, 0.05, PLASTER, 1, -20, 0.1, 0, 0);
      }
    }
    for (let i = 0; i < LIGHTS.length; i++) { const l = LIGHTS[i], d = hdist(l.p, him); if (d < 14) alight[i] *= 1 - 0.55 * k * (1 - d / 14); }
  }
  /** Flames lie over towards him, as if he drew breath through the wall. */
  private lamps(dt: number, k: number) {
    const g = this.g, R = this.b.R, him = g.p; for (let i = 0; i < LIGHTS.length; i++) {
      const L = LIGHTS[i], d = hdist(L.p, him); if (alight[i] < 0.12 || d > 15 || hdist(L.p, g.mine(this.hero)) > 18) continue; const pull = k * (1 - d / 15); if (R() > dt * 34 * pull) continue; const p = g.world(L.p), dx = (him.x - L.p.x) / (d || 1), dz = (him.z - L.p.z) / (d || 1), y = g.spec.yaw, c = Math.cos(y), s = Math.sin(y), x = dx * c + dz * s, z = -dx * s + dz * c, v = 1.4 + pull * 3;
      this.b.one(KIND.flame, p.x + x * 0.05, p.y + 0.02, p.z + z * 0.05, x * v, 0.5, z * v, 0.3 + R() * 0.16, 0.17, 0.3, FIRE, 0.8, 0.4, 1.4, 0); if (R() < 0.35) this.b.one(KIND.spark, p.x, p.y, p.z, x * v * 1.5, 0.5 + R() * 0.7, z * v * 1.5, 0.7, 0.022, 0.01, FIRE, 1.6, 0.6, 1.2, 0.03);
    }
  }
  /** What a wall throws when he, or Dante, is driven through it. */
  private sheet(p: V3, w: Wall, dx: number, dz: number, k: number) {
    const b = this.b, R = b.R, y = this.g.spec.p.y, sx = -dz, sz = dx, h = w.h;
    for (let i = 0; i < 110 * k; i++) { const s = (R() - 0.5) * 5.4, u = R(), v = (4 + R() * 13) * (1 - Math.abs(s) / 5); b.one(KIND.smoke, p.x + sx * s, y + 0.3 + u * h * 0.9, p.z + sz * s, dx * v + sx * s * 0.9, (0.6 - u) * 3 + R() * 2, dz * v + sz * s * 0.9, 1 + R() * 1.3, 0.9 + R() * 0.7, 3 + R() * 2.2, i % 3 === 0 ? b.dust : PLASTER, 0.88, -0.9, 1.7, 0.6, y, R() * 0.08); }
    // And what falls back towards where he came from.
    for (let i = 0; i < 20 * k; i++) { const s = (R() - 0.5) * 6; b.one(KIND.smoke, p.x + sx * s, y + R() * h, p.z + sz * s, -dx * (1 + R() * 2), -0.6, -dz * (1 + R() * 2), 1.8 + R(), 0.7, 2.6, b.dust, 0.3, -0.5, 1.2, 0.8, y, 0.1 + R() * 0.2); }
    this.a.x = p.x; this.a.y = y + h * 0.42; this.a.z = p.z; b.grit(this.a, Math.round(90 * k), 17, 0.15, y, STONE, dx, 0.3, dz, 0.45); b.grit(this.a, Math.round(50 * k), 12, 0.12, y, PLASTER, dx, 0.5, dz, 0.7); b.sparks(this.a, Math.round(26 * k), 17, 0.05, 0.6, dx, 0.25, dz, 0.5, y);
    this.a.x = p.x + dx * 1.4; this.a.z = p.z + dz * 1.4; this.light(this.a, 420 * k, 0.6); this.quake(1.35 * k, p); this.shock.hit(p, 0.5 * k, 0.2);
  }
  /** He strikes stone with all he has. */
  private slam(p: V3, r: number, k: number) { const b = this.b, y = this.floor(p); b.ring(p, Math.round(34 * k), r * 0.35, 15 * k, 1.1, 1.3, 0.5, y); b.billow(p, 7, r * 0.4, 4, 1, 1.2, 0.36, y); b.grit(p, Math.round(46 * k), 12, 0.3, y, STONE); b.sparks(p, 24, 13, 0.05, 0.6, 0, 0.5, 0, 0.9, y); if (this.open(p.x, p.z)) this.stains.add(STAIN.crack, p.x, y, p.z, b.R() * TAU, r * 0.85, r * 0.85, 60); this.light(p, 260 * k, 1); this.quake(1.25 * k, p); this.shock.hit(p, 0.36 * k, 0.18); }
  /** He comes down on a slab of the way with all four, and a piece of its edge goes. */
  private lands(p: V3) {
    const g = this.g, b = this.b, R = b.R, y = this.floor(p), s = Math.sign(g.lane) || 1, yaw = g.spec.yaw + wayYaw(alongOf(g.p)), x = Math.cos(yaw) * s, z = -Math.sin(yaw) * s, e = A.slide.wide / 2 - Math.abs(g.lane) - 0.2; this.slam(p, 5, 0.7); this.stains.add(STAIN.crack, p.x, y, p.z, R() * TAU, 3.2, 3.2, 5);
    for (let i = 0; i < 46; i++) { const o = (R() - 0.5) * 5, px = p.x + x * e - z * o, pz = p.z + z * e + x * o, v = 2 + R() * 6; if (i % 3) b.one(KIND.chip, px, y - R() * 0.6, pz, x * v + (R() - 0.5) * 3, 1 + R() * 6, z * v + (R() - 0.5) * 3, 2, 0.12 + R() ** 3 * 0.75, 0.2, [STONE[0] * b.light[0], STONE[1] * b.light[1], STONE[2] * b.light[2]], 1, -19, 0.1, 0, -1e4); else b.one(KIND.smoke, px, y - 0.2, pz, x * v, -1 - R() * 2, z * v, 1.4 + R(), 0.8, 3 + R() * 2, b.dust, 0.5, -1.5, 0.9, 0.7, -1e4); }
    this.quake(1.6, this.hero, -1);
  }
  private bellow(p: V3, k: number) { const f = this.way(this.g.yaw), b = this.b, R = b.R; for (let i = 0; i < 26 * k; i++) { const v = 5 + R() * 9; b.one(KIND.smoke, p.x + f.x * 0.5, p.y, p.z + f.z * 0.5, f.x * v + (R() - 0.5) * 3, (R() - 0.35) * 3, f.z * v + (R() - 0.5) * 3, 0.7 + R() * 0.6, 0.25, 1.5 + R(), STEAM, 0.34, 0.6, 2.2, 0.8, -1e4, R() * 0.5); } this.shock.hit(p, 0.5 * k, 0.45); this.quake(1.1 * k, p, 0.3); this.dread(1); }

  event(e: GuardianEvent) {
    const p = e.p, g = this.g, b = this.b, y = this.floor(p), k = e.k ?? 0, f = this.way(g.yaw), fx = f.x, fz = f.z, C = CONTACT[e.what] ?? 0;
    switch (e.what) {
      case 'awake': this.stains.wipe(); break;
      case 'creak': b.billow(p, 5, 2, 1, 0.5, 1.2, 0.4, y); break;
      case 'roll': b.ring(p, 14, 1.6, 4, 0.7, 1.2, 0.5, y); this.quake(0.35, p); break;
      case 'split': b.grit(p, 20, 7, 0.22, y, WOOD); b.billow(p, 6, 1.6, 2, 0.6, 1, 0.45, y); this.quake(0.5, p); break;
      case 'burst': this.a.x = p.x; this.a.y = y + 2.6; this.a.z = p.z; b.grit(this.a, 90, 17, 0.4, y, WOOD, 0, 0.6, 0, 1.1); b.ring(p, 40, 1.6, 17, 1.2, 1.4, 0.55, y); b.billow(this.a, 12, 2, 5, 1, 1.3, 0.5, y); b.gore(this.a, 14, 9, 0, 0.7, 0, 0.9, y); this.stains.add(STAIN.crack, p.x, y, p.z, 1, 4.4, 4.4, 60); this.light(this.a, 520, 0.5); this.quake(1.5, p); this.shock.hit(this.a, 0.6, 0.28); break;
      case 'shell-falls': this.a.x = p.x; this.a.y = y + 4; this.a.z = p.z; b.grit(this.a, 50, 9, 0.35, y, WOOD, 0, 0.5, 0, 1); this.quake(0.5, p); break;
      // --- his feet ---
      case 'hoof': this.quake(k > 0.6 ? 0.52 : 0.26, p); this.dread(k > 0.6 ? 0.8 : 0.4); break;
      case 'charge-tell': this.puff(1.5); break;
      case 'lunge-tell': this.puff(1.6); b.ring(p, 16, 2, 8, 1.2, 1.1, 0.5, y); this.quake(0.8, this.hero, 0.6); break;
      case 'charge': b.ring(p, 22, 2, 11, 1.1, 1.2, 0.52, y); this.a.x = p.x - fx * 2.6; this.a.y = y; this.a.z = p.z - fz * 2.6; b.grit(this.a, 26, 12, 0.24, y, STONE, -fx, 0.7, -fz, 0.6); this.quake(0.7, p); break;
      case 'skid': b.ring(p, 24, 2.4, 9, 1.2, 1.5, 0.5, y); for (let i = 0; i < 22; i++) { const v = 7 + b.R() * 9, s = (b.R() - 0.5) * 3.4; b.one(KIND.smoke, p.x + fx * 2.6 - fz * s, y + 0.3, p.z + fz * 2.6 + fx * s, fx * v, 1 + b.R() * 2.4, fz * v, 1 + b.R() * 0.8, 0.9, 3 + b.R(), b.dust, 0.5, 0, 1.8, 0.55, y); }
        for (const s of [-0.9, 0.9]) if (this.open(p.x, p.z)) this.stains.add(STAIN.furrow, p.x + fx * 2 - fz * s, y, p.z + fz * 2 + fx * s, g.yaw + g.spec.yaw, 0.5, 3.4, 60, 0.1); this.quake(0.8, p); break;
      // --- walls ---
      case 'burst-tell': { const w = this.wallBy(p); this.a.x = p.x; this.a.y = y + 1.8; this.a.z = p.z; b.billow(this.a, 9, 1.6, 0.6, 0.5, 1.2, 0.6, y, PLASTER); for (const s of [-1, 1]) for (let i = 0; i < 12; i++) b.one(KIND.smoke, p.x + (b.R() - 0.5) * 3 * fz, y + 0.5 + b.R() * 5.5, p.z - (b.R() - 0.5) * 3 * fx, fx * s * (1.5 + b.R() * 3), 0.2, fz * s * (1.5 + b.R() * 3), 0.8 + b.R() * 0.6, 0.25, 1.4, PLASTER, 0.7, -1.5, 2.5, 0.6, y, b.R() * 0.25); b.grit(this.a, 18, 6, 0.16, y, PLASTER, 0, 0.6, 0, 1); void w; this.quake(0.5, p); break; }
      case 'wall': { const w = this.wallBy(p), s = w && g.walls.get(w.id)?.broken; let dx = fx, dz = fz; if (s) { const c = Math.cos(g.spec.yaw), q = Math.sin(g.spec.yaw), l = Math.hypot(s.dir.x, s.dir.z) || 1; dx = (s.dir.x * c + s.dir.z * q) / l; dz = (-s.dir.x * q + s.dir.z * c) / l; } if (w) this.sheet(p, w, dx, dz, 0.55 + 0.45 * k); break; }
      case 'wall-rises': { const w = this.wallBy(p); if (!w) break; const c = Math.cos(w.yaw + g.spec.yaw), s = Math.sin(w.yaw + g.spec.yaw), R = b.R; for (let i = 0; i < 13; i++) { const x = (R() - 0.5) * w.w, o = i % 2 ? 1 : -1; if (i % 4 === 0) b.one(KIND.chip, p.x + x * c, y + 0.2, p.z - x * s, o * s * 3, 5 + R() * 6, o * c * 3, 1.8, 0.14 + R() * 0.26, 0.2, STONE, 1, -20, 0.1, 0, y); else b.one(KIND.smoke, p.x + x * c + o * s * 0.6, y + 0.2, p.z - x * s + o * c * 0.6, o * s * (1.5 + R() * 3), 1 + R() * 3, o * c * (1.5 + R() * 3), 1.3 + R(), 0.6, 2 + R(), b.dust, 0.42, -0.4, 1.6, 0.6, y); } this.quake(0.4, p); break; }
      case 'tear-tell': this.puff(1.4); this.quake(0.4, p); break;
      case 'tear': this.slam(p, 6, 1.25); this.quake(1.5, this.hero, 1); break;
      case 'pier': { const q = this.on('Head', this.c); this.a.x = p.x - fx * 0.9; this.a.y = Math.max(y + 2.2, q.y); this.a.z = p.z - fz * 0.9; b.sparks(this.a, 110, 17, 0.06, 0.8, -fx * 0.6, 0.35, -fz * 0.6, 0.9, y); b.grit(this.a, 46, 11, 0.3, y, PLASTER, -fx * 0.6, 0.6, -fz * 0.6, 0.9); b.ring(p, 26, 1.2, 12, 1.1, 1.4, 0.5, y); b.gore(this.a, 8, 7, -fx, 0.4, -fz, 0.6, y); for (let i = 0; i < 24; i++) b.one(KIND.smoke, p.x + (b.R() - 0.5) * 2.6, y + 3 + b.R() * 6, p.z + (b.R() - 0.5) * 2.6, (b.R() - 0.5) * 1.5, -1.5 - b.R() * 2, (b.R() - 0.5) * 1.5, 1.4 + b.R(), 0.4, 1.7 + b.R(), PLASTER, 0.5, -2, 0.8, 0.7, y, b.R() * 0.5); this.star(this.a, 4.5, 0.14, 1.1); this.light(this.a, 520, 0.3); this.quake(1.6, p); this.shock.hit(this.a, 0.6, 0.24); break; }
      case 'stuck': case 'wrench': this.on('Head', this.a, HORN_R); b.grit(this.a, 26, 7, 0.22, y, PLASTER, -fx * 0.5, 0.4, -fz * 0.5, 0.8); b.billow(this.a, 6, 0.8, 1, 0.4, 0.9, 0.45, y, PLASTER); this.quake(0.8, p); break;
      case 'horn-cut': this.on('Head', this.a, HORN_R); b.sparks(this.a, 26 + Math.round(k * 26), 11, 0.04, 0.5, 0, 0.5, 0, 0.9, y); b.grit(this.a, 10, 7, 0.09, y, BONE, 0, 0.8, 0, 0.9); this.star(this.a, 1.6, 0.09, 0.9); this.light(this.a, 90 + 90 * k, 0.4); this.quake(0.3 + 0.25 * k, p); break;
      case 'horn-cracks': this.on('Head', this.a, HORN_R); b.gore(this.a, 14, 7, 0, 0.7, 0, 0.7, y); b.grit(this.a, 22, 9, 0.12, y, BONE); this.quake(0.7, p); break;
      case 'horn-breaks': this.on('Head', this.a, HORN_R); b.gore(this.a, 44, 11, fz * -0.3, 0.9, fx * 0.3, 0.6, y, 0, 1.4); b.grit(this.a, 40, 13, 0.2, y, BONE, 0, 0.8, 0, 0.9); b.sparks(this.a, 40, 15, 0.05, 0.7, 0, 0.6, 0, 0.9, y); this.light(this.a, 500, 0.5); this.star(this.a, 4, 0.12, 1.2); this.quake(1.5, this.hero, 0.6); this.shock.hit(this.a, 0.75, 0.3); this.bellow(this.on('Jaw', this.c), 0.9); break;
      // --- blows ---
      case 'bound-tell': this.puff(1.6); b.ring(p, 18, 2, 7, 1, 1.1, 0.5, y); this.quake(0.8, this.hero, 0.5); break;
      case 'slam': if (g.act?.kind === 'bound') { this.lands(p); break; } this.slam(p, k * 6, clamp(k * 1.15, 0.6, 1.15)); break;
      case 'rear-tell': this.warn(3.4, 5.4, 1.55); break; case 'slam-tell': this.warn(3, 4.2, 0.98); break;
      case 'whiff': { const q = this.on('RightHand', this.c); for (let i = 0; i < 9; i++) b.one(KIND.smoke, q.x, Math.max(y + 0.6, q.y), q.z, fx * (4 + b.R() * 7), (b.R() - 0.5) * 2, fz * (4 + b.R() * 7), 0.5, 0.35, 1.7, b.dust, 0.3, 0, 2, 0.9); this.quake(0.3, q); break; }
      case 'cut': b.gore(p, 5 + Math.round(9 * k), 6 + 3 * k, (this.hero.x - p.x) * 0.25, 0.75, (this.hero.z - p.z) * 0.25, 0.7, y); if (k > 0.8) this.quake(0.35, p); break;
      case 'fist': b.gore(p, 4 + Math.round(6 * k), 5, 0, 0.6, 0, 0.8, y, 0, 0.8); b.one(KIND.ring, p.x, p.y, p.z, 0, 0, 0, 0.16, 0.2, 1.1, STEAM, 0.7, 0, 0.01, 0); b.billow(p, 3, 0.3, 0.6, 0.25, 0.5, 0.4); this.quake(0.3 + 0.35 * k, p); break;
      case 'glance': b.sparks(p, 12, 8, 0.03, 0.4, 0, 0.5, 0, 0.9, y); b.grit(p, 3, 5, 0.06, y, BONE); break;
      case 'bite': this.on('LeftForeArm', this.a); b.gore(this.a, 12 + k * 6, 6 + k * 1.6, 0, 0.55, 0, 0.8, y, 0, 1.15); this.quake(0.4, p); break;
      case 'fury': this.on('Jaw', this.a); this.bellow(this.a, 1); break;
      case 'snort': this.puff(1); break;
      case 'feed-tell': this.puff(0.8); break;
      case 'slain': this.a.x = p.x; this.a.y = y + 1.4; this.a.z = p.z; b.gore(this.a, 26, 10, fx * 0.6, 0.6, fz * 0.6, 0.6, y); this.quake(0.4, p); break;
      case 'gored': this.a.x = p.x; this.a.y = p.y + 1.1; this.a.z = p.z; b.gore(this.a, 16, 8, fx * 0.7, 0.5, fz * 0.7, 0.6, y); this.quake(1.5, this.hero, 0.2); this.shock.hit(this.a, 0.7, 0.24); break;
      case 'struck': this.quake(1, this.hero, 0.2); break; case 'blocked': case 'parried': this.a.x = p.x + fx * -0.6; this.a.y = p.y + 1.4; this.a.z = p.z + fz * -0.6; b.sparks(this.a, e.what === 'parried' ? 70 : 24, 14, 0.045, 0.6, -fx * 0.4, 0.4, -fz * 0.4, 0.9, y); this.light(this.a, e.what === 'parried' ? 300 : 90, 0.3); this.quake(0.7, this.hero, 0); break;
      case 'caught': this.quake(0.9, this.hero, 1); break;
      case 'loosed': this.a.x = p.x; this.a.y = p.y + 1.1; this.a.z = p.z; b.gore(this.a, 24, 9, 0, 0.7, 0, 0.8, y); this.quake(0.8, this.hero, -0.5); break;
      case 'wrenched': case 'slipped': this.a.x = p.x; this.a.y = p.y + 1; this.a.z = p.z; b.gore(this.a, 8, 6, 0, 0.6, 0, 0.8, y); this.quake(0.9, this.hero, 0.4); break;
      case 'crushed': this.a.x = p.x; this.a.y = p.y + 1; this.a.z = p.z; b.gore(this.a, 20, 6, 0, 0.3, 0, 0.9, y); this.quake(1.3, this.hero, -1); break;
      case 'thrown': this.quake(1.2, this.hero, 0.5); this.shock.hit(p, 0.45, 0.2); break;
      case 'through': this.quake(1.4, this.hero, 0); break;
      // --- on him ---
      case 'neck-leap': b.ring(p, 14, 0.3, 5, 0.5, 0.8, 0.5, this.floor(p)); this.quake(0.35, this.hero, 1); break;
      case 'neck-grip': case 'neck-hold': this.quake(0.45, this.hero, 1); break;
      case 'neck-drive': case 'neck-home': { const home = e.what === 'neck-home'; this.a.x = p.x + fx * 0.75; this.a.y = p.y + 0.35; this.a.z = p.z + fz * 0.75; b.gore(this.a, home ? 60 : 30, home ? 9 : 7, 0, 1, 0, 0.55, g.spec.p.y, C, home ? 1.4 : 1.1); this.light(this.a, home ? 260 : 130, 1); this.quake(home ? 1.6 : 1.1, this.hero, -1); this.shock.hit(this.a, home ? 0.8 : 0.45, home ? 0.3 : 0.2); if (home) this.bellow(this.on('Jaw', this.c), 0.8); break; }
      case 'neck-sword': this.a.x = p.x; this.a.y = p.y + 0.4; this.a.z = p.z; b.gore(this.a, 30, 7, 0.2, 0.9, 0.2, 0.6, g.spec.p.y, C); b.sparks(this.a, 16, 7, 0.03, 0.4, 0, 0.8, 0, 0.8, -1e4, C); this.quake(1.2, this.hero, -1); this.shock.hit(this.a, 0.5, 0.22); break;
      case 'neck-thrown': this.quake(0.9, this.hero, 1); break;
      case 'bout-close': b.ring(p, 20, 1.6, 7, 0.8, 1.1, 0.45, y); this.quake(1, this.hero); break;
      case 'bout-rib': case 'bout-jaw': { const jaw = e.what === 'bout-jaw'; this.on(jaw ? 'Jaw' : 'Spine2', this.a); this.a.x += fx * (jaw ? 0 : 0.7); this.a.z += fz * (jaw ? 0 : 0.7); b.gore(this.a, jaw ? 26 : 12, jaw ? 9 : 6, jaw ? 0 : fx * 0.5, jaw ? 0.9 : 0.3, jaw ? 0 : fz * 0.5, 0.6, y, C); this.star(this.a, 1.5, 0.1, 0.55, C, STEAM); b.billow(this.a, 6, 0.4, 0.8, 0.35, 0.7, 0.45, -1e4, b.dust, C); this.light(this.a, 12, 0.4); this.quake(jaw ? 1.35 : 1.15, this.hero, jaw ? 1 : 0.2); this.shock.hit(this.a, jaw ? 0.6 : 0.5, 0.2); break; }
      case 'bout-seize': this.quake(0.6, this.hero, -0.6); break;
      case 'bout-mortal': this.later('mortal', p, C); break;
      case 'bout-hurl': this.quake(1.3, this.hero, 0.4); this.shock.hit(p, 0.5, 0.22); break;
      case 'gate': { this.a.x = p.x; this.a.y = y + 0.5; this.a.z = p.z; const w = { h: 6 } as Wall; this.sheet(this.a, w, -Math.sin(g.spec.yaw), -Math.cos(g.spec.yaw), 1.2); this.stains.wipe(); break; }
      // --- before and after ---
      case 'stirs': this.puff(0.7); b.billow(p, 4, 1.6, 0.6, 0.4, 1, 0.35, y); break;
      case 'mortal': this.on('Head', this.a, this.crowned ? this.grab.wound : undefined); b.gore(this.a, 40, 7, fz * 0.5, 0.3, -fx * 0.5, 0.8, y, 0, 1.2); this.bellow(this.on('Jaw', this.c), 0.8); break;
      case 'knee': b.ring(p, 26, 1.4, 8, 0.9, 1.2, 0.5, y); b.grit(p, 24, 8, 0.24, y, STONE); this.on('Head', this.a, this.crowned ? this.grab.wound : undefined); b.gore(this.a, 26, 5, fx * 0.4, 0.1, fz * 0.4, 0.7, y, 0, 1.2); if (this.open(p.x, p.z)) this.stains.add(STAIN.crack, p.x, y, p.z, b.R() * TAU, 2.6, 2.6, 60); this.quake(1.1, p); break;
      case 'driven': this.on('Jaw', this.a); b.gore(this.a, 22, 8, -fx * 0.4, 0.7, -fz * 0.4, 0.7, y); this.quake(0.9, p, 0.6); this.shock.hit(this.a, 0.5, 0.22); this.puff(1.6); break;
      // --- the islands ---
      case 'teeters': this.a.x = p.x; this.a.y = y; this.a.z = p.z; b.grit(this.a, 34, 8, 0.32, -1e4, STONE, fx, 0.4, fz, 0.6); b.billow(this.a, 6, 1.4, 2, 0.7, 1.4, 0.4, -1e4); this.quake(0.8, p); break;
      case 'groans': this.quake(1, this.hero, -0.6); b.billow(p, 9, 5, 1.2, 1, 1.8, 0.4, -1e4); break;
      case 'rift-tell': b.sparks(p, 16, 6, 0.04, 0.7, 0, 1, 0, 0.5, -1e4); break;
      case 'rift': b.sparks(p, 46, 13, 0.05, 0.9, 0, 1, 0, 0.45, -1e4); this.light(p, 240, 1.6); this.quake(0.4, p, 0.6); break;
      case 'seared': case 'burnt': this.a.x = p.x; this.a.y = p.y + 0.9; this.a.z = p.z; b.sparks(this.a, 40, 8, 0.045, 0.7, 0, 0.8, 0, 0.8, -1e4); for (let i = 0; i < 16; i++) b.one(KIND.flame, this.a.x + (b.R() - 0.5) * 0.7, this.a.y + (b.R() - 0.5) * 1.3, this.a.z + (b.R() - 0.5) * 0.7, 0, 1.6 + b.R() * 1.6, 0, 0.35 + b.R() * 0.3, 0.3, 0.55, FIRE, 0.9, 0.6, 1.2, 0, -1e4, b.R() * 0.4); this.light(this.a, 200, 0.4); this.quake(0.8, this.hero, 0.5); break;
      // --- the mountain ---
      case 'slab-falls': this.a.x = p.x; this.a.y = p.y - 0.6; this.a.z = p.z; b.billow(this.a, 7, 3.4, 2.4, 1.3, 1.9, 0.42, -1e4); b.grit(this.a, 7, 6, 0.4, -1e4, STONE); this.quake(0.24, p); break;
      case 'rock-tell': { this.c.x = p.x; this.c.y = this.floor(p); this.c.z = p.z; this.later('rock', this.c, K.slide.warn); const R = b.R; for (let i = 0; i < 12; i++) b.one(KIND.smoke, p.x + (R() - 0.5) * 2, p.y + 5 + R() * 3, p.z + (R() - 0.5) * 2, 0, -13 - R() * 4, 0, 1.1, 0.6, 1.8, b.dust, 0.5, -6, 0.2, 0.7, this.c.y, R() * 0.25); this.rocks.drop(this.c, K.slide.warn); break; }
      case 'taken-leap': b.ring(p, 20, 1, 9, 0.9, 1.1, 0.5, y); this.quake(1, this.hero, 1); break;
      case 'taken-lip': this.a.x = p.x; this.a.y = p.y; this.a.z = p.z + 4; b.ring(this.a, 26, 1.5, 10, 0.9, 1.4, 0.5, p.y); b.grit(this.a, 40, 9, 0.35, p.y, STONE); this.quake(1.6, this.hero, -1); this.shock.hit(this.a, 0.6, 0.28); break;
      case 'taken-gone': this.on('Head', this.a); b.gore(this.a, 12, 6, 0, 0.6, 0, 0.8, -99); this.bellow(this.a, 1); this.quake(1.7, this.hero, 1); break;
    }
  }
  /** The death blow, where his head truly is as it lands. */
  private mortal() { const g = this.g, b = this.b, y = g.spec.p.y, f = this.way(g.yaw), fx = f.x, fz = f.z; this.on('Head', this.a, this.crowned ? this.grab.wound : undefined); b.gore(this.a, 64, 8, fx * 0.7 + fz * 0.4, 0.45, fz * 0.7 - fx * 0.4, 0.7, y, 0, 1.2); this.light(this.a, 150, 0.4); this.quake(1.7, this.hero, -0.6); this.shock.hit(this.a, 0.95, 0.4); }
  private star(p: V3, size: number, life: number, a: number, delay = 0, c: RGB = FIRE) { this.b.star(p, size, life, a, delay, c); }
  /** Both nostrils. */ private puff(k: number) { this.breath(k, 16); }
  private breath(k: number, n: number) { const f = this.way(this.g.yaw), R = this.b.R, p = this.on('Jaw', this.c), low = this.g.stance === 'four' ? -0.55 : -0.25; for (let i = 0; i < n; i++) { const s = i % 2 ? 0.32 : -0.32, v = (2 + R() * 4.6) * (0.6 + 0.6 * k); this.b.one(KIND.smoke, p.x + f.x * 0.45 - f.z * s, p.y + 0.1, p.z + f.z * 0.45 + f.x * s, f.x * v - f.z * s * 3.5, low * v + (R() - 0.5), f.z * v + f.x * s * 3.5, 0.7 + R() * 0.7, 0.12, 0.9 + R() * 0.7, STEAM, 0.3 + 0.16 * k, 0.9, 2.4, 0.85, -1e4, R() * 0.22); } }
  /** Where he is about to come down. */
  private warn(ahead: number, r: number, secs: number) { const g = this.g, f = this.way(g.yaw), p = g.world(g.p); this.stains.add(STAIN.tell, p.x + f.x * ahead, g.spec.p.y + 0.02, p.z + f.z * ahead, 0, r, r, secs); }
  private wallBy(p: V3): Wall | null { const m = this.g.mine(p); let b: Wall | null = null, l = 4; for (const w of WALLS) { const d = Math.abs((m.x - w.p.x) * Math.cos(w.yaw) - (m.z - w.p.z) * Math.sin(w.yaw)) - w.w / 2, o = Math.abs((m.x - w.p.x) * Math.sin(w.yaw) + (m.z - w.p.z) * Math.cos(w.yaw)), q = Math.max(0, d) + o - (this.g.walls.get(w.id)?.up ? 0.4 : 0); if (q < l) { l = q; b = w; } } return b; }

  // --- every frame ---
  update(sim: Sim, dt: number) {
    const g = this.g, P = sim.player.p, E = this.env, a = g.act, R = g.ride, b = this.b, r = b.R; dt = Math.min(dt, 0.1); this.clock += dt; E.clock.value += dt; E.sim.value = sim.time; E.eye.value.set(P.x, P.y + 1, P.z); this.hero.x = P.x; this.hero.y = P.y + 1; this.hero.z = P.z; this.carried(sim, dt);
    if (g.phase !== this.phase) { if (g.phase === 'cow' || g.phase === 'sleep') this.stains.wipe(); this.phase = g.phase; } const awake = g.phase !== 'sleep' && g.phase !== 'won', f = this.way(g.yaw), fx = f.x, fz = f.z, at = g.world(g.p), y = g.spec.p.y, slide = g.phase === 'slide', born = g.cow.burst > 0.9;
    this.press((awake && born || a?.kind === 'wake') && R?.id !== 'taken' && g.phase !== 'won'); if (awake && born && !R) { this.steps(dt, at); this.run(dt, at, fx, fz); }
    // His breath, and it can be counted: slow when he stalks, a gale when he is spent.
    if (awake && born) { const spent = a?.kind === 'open' || a?.kind === 'stuck' || R?.id === 'bout', every = g.speed > 8 ? 0.5 : spent ? 0.95 : 1.9, u = this.clock % every / every; if (u < 0.42) { const n = this.many(0, (spent ? 46 : g.speed > 8 ? 42 : 22), dt); if (n) this.breath(spent ? 1 : 0.55, n); } }
    // The far side of the wall.
    if (awake && !slide && !R) { const h = g.heard; if (h.what !== 'none') { this.lamps(dt, h.loud * (h.hidden ? 1.25 : 0.8)); if (h.what === 'bellow' && Math.floor(this.clock * 6) !== Math.floor((this.clock - dt) * 6)) this.dread(0.45); else if (h.what === 'breath' && h.hidden && Math.floor(this.clock / 1.9) !== Math.floor((this.clock - dt) / 1.9)) this.dread(0.3); } }
    // Roads in the rock and the pier that holds him.
    if (a?.kind === 'stuck') { const p = this.on('Head', this.a, HORN_R), tug = Math.sin(this.clock * 8); if (tug > 0.2) { const n = this.many(1, 44, dt); b.sparks(p, n, 7, 0.028, 0.4, -fx * 0.5, 0.2, -fz * 0.5, 0.9, y); if (n && r() < 0.35) b.grit(p, 1, 4, 0.14, y, PLASTER, 0, 0.2, 0, 1); } }
    if (a?.mark === 'horned') { this.horned += dt; const n = this.many(2, 60, dt); this.a.x = P.x; this.a.y = P.y + 0.9; this.a.z = P.z; for (let i = 0; i < n; i++) b.one(KIND.smoke, P.x + (r() - 0.5) * 1.6, P.y + r() * 2, P.z + (r() - 0.5) * 1.6, -fx * 6, 0.5, -fz * 6, 0.35, 0.18, 0.9, b.dust, 0.26, 0, 2, 0.9); if (n && r() < 0.4) b.gore(this.a, 2, 5, -fx, 0.3, -fz, 0.6, y); }
    if (slide || g.phase === 'won') this.mountain(sim, dt, at, fx, fz); else this.shadow.set(0, 0, 0, 1, 0, 0);
    if (R?.id === 'neck' && R.step > 0 && R.step < 6) { this.drip += dt; if (this.drip > 0.05 && g.wounds.hump > 0) { this.drip = 0; this.a.x = P.x + fx * 0.7; this.a.y = P.y + 0.3; this.a.z = P.z + fz * 0.7; b.gore(this.a, 1 + Math.round(g.wounds.hump), 4.5, -fx * 0.2, 0.9, -fz * 0.2, 0.7, y); } }
    if (awake && born && (g.wounds.forearm > 0.3 || g.wounds.ribs > 0)) { if (this.many(3, 0.7 + g.wounds.forearm, dt)) { this.on('LeftForeArm', this.a); this.stains.add(STAIN.blood, this.a.x, this.floor(this.a), this.a.z, r() * TAU, 0.1 + r() * r() * 0.26, 0.12 + r() * r() * 0.3, this.open(this.a.x, this.a.z) ? 60 : 0.01, 0.6); } }
    for (const d of this.due) if (d.t >= 0) { d.t -= dt; if (d.t < 0 && d.what === 'mortal') this.mortal(); else if (d.t < 0) { b.ring(d.p, 22, 0.8, 10, 0.9, 1.1, 0.5, d.p.y); b.grit(d.p, 30, 11, 0.36, d.p.y, STONE); b.sparks(d.p, 20, 12, 0.05, 0.5, 0, 0.6, 0, 0.9, d.p.y); this.light(d.p, 160, 1); this.quake(1.1, d.p); } }

    // The ground does not stop shaking while he runs.
    const l = Math.hypot(at.x - P.x, at.z - P.z), want = R ? R.id === 'taken' ? R.step === 2 ? 0.75 : 0.4 : R.id === 'neck' && R.step > 0 && R.step < 6 ? 0.22 : 0.04 : slide ? (a?.kind === 'lunge' ? 0.42 : 0.22) : awake && g.speed > 8 ? 0.42 / (1 + (l / 11) ** 2) : g.phase === 'maze' && g.risen > 0 && g.risen < 1 ? 0.55 : 0; this.hum += (want - this.hum) * Math.min(1, dt * 7); QUAKE.hum = g.phase === 'won' || g.phase === 'sleep' ? 0 : this.hum;
    this.spark *= Math.exp(-dt * 9); if (this.spark < 3) this.spark = 0; this.flash.intensity = this.spark; this.flash.color.setHex(0xffa866);
    // Before he is out, it is the wooden cow that burns, from within: the one red thing in the court.
    if (g.phase === 'cow' && g.cow.burst < 1.6 && this.spark < 60) { const q = this.v.set(at.x, y + 2.6, at.z), dx = this.eye.x - q.x, dz = this.eye.z - q.z, d = Math.hypot(dx, dz) || 1; this.flash.position.set(q.x + dx / d * 3.4, q.y + 1.6, q.z + dz / d * 3.4); const bare = a?.kind === 'wake'; this.flash.color.setHex(bare ? 0xffa27a : 0xff4a22); if (bare) { this.flash.position.x += dz / d * 3.6; this.flash.position.z -= dx / d * 3.6; this.flash.position.y += 1.6; } this.flash.intensity = (bare ? 95 : 190) * (1.6 - g.cow.burst) / 1.6 * (0.85 + 0.15 * Math.sin(this.clock * 7)); }
    // And at the last, when he goes about with his death in him, a little of it goes with him, or he would be black upon black.
    if (a?.kind === 'mortal' && this.spark < 90) { const q = this.v.set(at.x, y + 3, at.z), dx = this.eye.x - q.x, dz = this.eye.z - q.z, d = Math.hypot(dx, dz) || 1; this.flash.position.set(q.x + (dx * 3.6 + dz * 2.6) / d, q.y + 2.4, q.z + (dz * 3.6 - dx * 2.6) / d); this.flash.color.setHex(0xffa27a); this.flash.intensity = 150; }
    // Out on the ledge over the river, all the light there is comes up from it, and he stands before it.
    if (g.phase === 'won') { const m = g.world({ x: PASSAGE.p.x, y: PASSAGE.p.y, z: PASSAGE.p.z - 25 }); this.flash.position.set(m.x, m.y + 1.2, m.z); this.flash.color.setHex(0xff3a18); this.flash.intensity = 190 * smooth(g.pt / 2) * (0.92 + 0.08 * Math.sin(this.clock * 3.1)); }
    // A lamp of his own, high on the side he is seen from, so that he is read against whatever is behind him.
    { const dx = this.eye.x - P.x, dz = this.eye.z - P.z, d = Math.hypot(dx, dz) || 1, x = dx / d, z = dz / d, body = this.v.set(P.x, P.y, P.z); const last = R?.id === 'bout', wedged = a?.kind === 'stuck' || a?.kind === 'unhorn', play = !last && !wedged && !R && !a?.mark, side = last ? 0 : wedged ? 0.5 : play ? 1.9 : 1.1, near = last ? 2.1 : wedged ? 3.2 : play ? 2.5 : 1.25; /* In play it stands well off him: near by it burned stripes into the folds of his cloak. */ body.x += SADDLE.at.x; body.y += SADDLE.at.y; body.z += SADDLE.at.z; let free = 1; if (play || wedged) { this.v2.x = body.x + x * near - z * side * 0.8; this.v2.y = P.y; this.v2.z = body.z + z * near + x * side * 0.8; free = room(g, g.mine(this.v2)); } /* and nearer him, and lower, where it would burn a hole in a wall or in the bull */ const u = play ? 0.45 + 0.55 * free : 1; this.rim.position.set(body.x + (x * near - z * side * 0.8) * u, body.y + (play ? lerp(1.9, 2.5, free) : 1.7), body.z + (z * near + x * side * 0.8) * u); this.rim.intensity += ((g.phase === 'sleep' || g.phase === 'won' || !this.seen ? 0 : (R?.id === 'bout' ? 27 : wedged ? 24 * (0.25 + 0.75 * free) : R || a?.mark ? 15 : (g.phase === 'maze' ? 60 : g.phase === 'fists' ? 44 : 46) * (0.2 + 0.8 * free) * clamp((Math.hypot(at.x - P.x, at.z - P.z) - 2) / 4, 0.75, 1)) * this.arc.glow) - this.rim.intensity) * Math.min(1, dt * 6); }
    this.arc.update(g, dt, this.eye, P, g.spec.p); this.rim.color.copy(this.arc.lamp); b.light = this.arc.pale; { const L = this.arc.pale; this.air[0] = 0.02 + 0.2 * L[0]; this.air[1] = 0.017 + 0.19 * L[1]; this.air[2] = 0.015 + 0.18 * L[2]; b.dust = this.air; }
    this.shore(dt, P); this.rocks.update(dt); this.stains.update(); this.shock.update(dt, P); b.bits.flush();
    if (this.warm > 0) { this.warm--; for (const m of this.meshes) m.visible = true; }
  }
  /** The dark under him, gone as he leaves the ground. */
  private press(there: boolean) {
    for (let i = 0; i < 4; i++) { const p = this.on(HOOF[i], this.a), f = this.floor(p); this.tread.set(i, p.x, f, p.z, there ? 0.94 * clamp(1.6 - (p.y - f) / 1.4, 0, 1) : 0); }
    const h = this.on('Hips', this.a), x = h.x, y = h.y, z = h.z, c = this.on('Chest', this.a); c.x = (c.x + x) / 2; c.z = (c.z + z) / 2; const f = this.floor(c); this.tread.set(4, c.x, f, c.z, there ? 0.8 * clamp(1.7 - (Math.min(y, c.y) - f) / 5, 0, 1) : 0);
  }
  /** Four hooves, each where it truly comes down. */
  private steps(dt: number, at: V3) {
    if (dt <= 0) return; const g = this.g, b = this.b; for (let i = 0; i < 4; i++) {
      if (i < 2 && g.stance === 'two') continue; const p = this.on(HOOF[i], this.a), H = this.hoof[i], floor = this.floor(p), vy = (p.y - H.y) / dt; H.down = Math.max(0, H.down - dt);
      if (vy > -1 && H.vy < -2.2 && p.y - floor < 1.1 && H.down <= 0 && Math.abs(H.vy) < 60) { H.down = 0.14; const k = clamp(-H.vy / 12, 0.25, 1) * (g.speed > 8 ? 1 : 0.7); p.y = floor; b.ring(p, 5 + Math.round(9 * k), 0.4, 3.5 + 6 * k, 0.45 + 0.4 * k, 0.9, 0.5, floor); b.grit(p, 3 + Math.round(9 * k), 4 + 6 * k, 0.12 + 0.1 * k, floor, STONE); if (g.speed > 8) b.sparks(p, 5, 9, 0.035, 0.4, 0, 0.4, 0, 0.9, floor); if (this.open(p.x, p.z) && k > 0.3) this.stains.add(STAIN.crack, p.x, floor, p.z, b.R() * TAU, 0.7 + 0.9 * k, 0.7 + 0.9 * k, 40); if (g.speed < 6) this.quake(0.42 * k, p); }
      H.y = p.y; H.vy = vy;
    } void at;
  }
  /** What he pushes before him, and what hangs behind. */
  private run(dt: number, at: V3, fx: number, fz: number) {
    const g = this.g, b = this.b, R = b.R, v = g.speed; if (v < 6 || g.phase === 'slide' && g.act?.kind !== 'lunge') return; const y = this.floor(at), k = clamp(v / 14, 0, 1), n = this.many(4, 130 * k, dt);
    for (let i = 0; i < n; i++) {
      const s = i % 2 ? 1 : -1, o = R(), x = -fz * s, z = fx * s; if (i % 4 === 3) { b.one(KIND.chip, at.x + fx * 3.8 + x * o * 2, y + 0.2, at.z + fz * 3.8 + z * o * 2, fx * v * (0.6 + R() * 0.6) + x * (2 + R() * 6), 3 + R() * 5, fz * v * (0.6 + R() * 0.6) + z * (2 + R() * 6), 1.5, 0.1 + R() ** 3 * 0.42, 0.1, STONE, 1, -21, 0.2, 0, y); continue; }
      if (i % 4 === 2) { b.one(KIND.smoke, at.x - fx * 2.4 + x * o * 1.6, y + 0.4, at.z - fz * 2.4 + z * o * 1.6, fx * 1.5 + x * R() * 1.6, 0.8 + R() * 1.6, fz * 1.5 + z * R() * 1.6, 1.7 + R(), 0.9, 3.4 + R() * 2, b.dust, 0.42, 0.1, 1.2, 0.8, y); continue; }
      b.one(KIND.smoke, at.x + fx * (3.6 - o) + x * (0.5 + o * 1.5), y + 0.25, at.z + fz * (3.6 - o) + z * (0.5 + o * 1.5), fx * v * 0.62 + x * (4 + R() * 6), 1 + R() * 3, fz * v * 0.62 + z * (4 + R() * 6), 0.8 + R() * 0.6, 0.55, 2 + R() * 1.6, b.dust, 0.62, -0.8, 1.7, 0.5, y);
    }
  }
  /** The whole mountain, a dozen paces behind: a wall of dust that rolls with boulders in it, and his shadow thrown down the way before it. */
  private mountain(sim: Sim, dt: number, at: V3, fx: number, fz: number) {
    const g = this.g, b = this.b, R = b.R, P = sim.player.p, slide = g.phase === 'slide', gone = g.ride?.id === 'taken', fights = !!g.duel || g.waits !== null || g.act?.kind === 'spring'; if (!slide && g.pt > 3) { this.shadow.set(0, 0, 0, 1, 0, 0); return; }
    const y = this.floor(at), back = gone ? PASSAGE.d / 2 + 5 : g.p.z < g.mine(P).z + 2 ? 15 : 4.5, ahead = slide && !gone && g.p.z < g.mine(P).z + 2, base = gone ? g.world({ x: PASSAGE.p.x, y: 0, z: PASSAGE.p.z }) : ahead ? P : at, n = this.many(5, ahead ? 26 : 62, dt), yaw = g.spec.yaw, sx = Math.cos(yaw), sz = -Math.sin(yaw), dx = -Math.sin(yaw), dz = -Math.cos(yaw);
    for (let i = 0; i < n; i++) { const s = (R() - 0.5) * 34, far = Math.abs(s) / 17, h = R(); if (i % 5 === 4) b.one(KIND.chip, base.x + sx * s - dx * back, y + 3 + h * 5, base.z + sz * s - dz * back, dx * (8 + R() * 9), 2 + R() * 6, dz * (8 + R() * 9), 2.2, 0.3 + R() ** 2 * 1.5, 0.4, STONE, 1, -18, 0.05, 0, y - 0.6); else b.one(KIND.smoke, base.x + sx * s - dx * (back + 1 + R() * 5 + far * -5), y + h * 7 * (1 - far * 0.4), base.z + sz * s - dz * (back + 1 + R() * 5 + far * -5), dx * (6 + R() * 6), 1 + R() * 3.5, dz * (6 + R() * 6), 1.6 + R() * 1.2, 2.2, 6 + R() * 4, i % 3 ? b.dust : STONE, 0.5, 0, 0.5, 0.35, -1e4); }
    // Runnels of grit over the slabs, past Dante's feet: the way itself is going.
    if (slide && !fights) { const big = this.many(7, 11, dt); for (let i = 0; i < big; i++) { const s = (R() < 0.5 ? -1 : 1) * (5.4 + R() * 7), q = 13; this.a.x = P.x + sx * s - dx * q; this.a.z = P.z + sz * s - dz * q; const fl = this.floor(this.a), v = 12 + R() * 8; for (let j = 0; j < 4; j++) b.one(KIND.smoke, this.a.x, fl + 0.4, this.a.z, dx * v, 1 + R() * 2, dz * v, 1.5 + R(), 0.8, 3 + R() * 2.4, b.dust, 0.45, 0, 0.5, 0.7, -1e4, R() * 0.3); } }
    const m = this.many(6, fights ? 8 : 44, dt); for (let i = 0; i < m; i++) { const s = (R() - 0.5) * 9, q = 3 + R() * 7; this.a.x = P.x + sx * s - dx * q; this.a.z = P.z + sz * s - dz * q; const fl = this.floor(this.a); if (i % 3) b.one(KIND.chip, this.a.x, fl + 0.4, this.a.z, dx * (12 + R() * 6), 1 + R() * 3, dz * (12 + R() * 6), 1.4, 0.08 + R() ** 3 * 0.4, 0.1, STONE, 1, -16, 0.08, 0, fl - 1.2); else b.one(KIND.smoke, this.a.x, fl + 0.2, this.a.z, dx * (10 + R() * 5), 0.4, dz * (10 + R() * 5), 0.8, 0.4, 1.8, b.dust, 0.32, 0, 0.6, 0.8, fl - 1); }
    if (slide) { const m = g.mine(P), y0 = g.floorAt(m); this.shadow.plane(m.x, m.z, y0, (g.floorAt({ x: m.x + 0.8, z: m.z }) - g.floorAt({ x: m.x - 0.8, z: m.z })) / 1.6, (g.floorAt({ x: m.x, z: m.z + 0.8 }) - g.floorAt({ x: m.x, z: m.z - 0.8 })) / 1.6); } if (slide && !g.ride && g.act?.kind === 'bound') { const q = g.act.t - K.bound.crouch, down = alongOf(g.p); if (q > 0 && q < K.bound.air + 0.2) this.shadow.set(g.p.x + Math.sin(wayYaw(down)) * 3.2, g.p.z + Math.cos(wayYaw(down)) * 3.2, wayYaw(down), 8.5, 0.92, this.clock); else this.shadow.set(0, 0, 0, 1, 0, 0); } else if (slide && !g.ride && !fights) { const me = g.mine(P), gap = Math.max(2, hdist(g.p, me)), hot = g.act?.kind === 'lunge', u = hot ? smooth(g.act!.t / 0.5) : 0, long = lerp(clamp(gap + 5, 9, 60), gap + 10, u), down = alongOf(g.p); this.shadow.set(g.p.x, g.p.z, wayYaw(down), long, g.pt < 1 ? 0 : lerp(clamp(1.05 - gap / 45, 0.35, 0.7), 0.9, u), this.clock); } else this.shadow.set(0, 0, 0, 1, 0, 0); void fx; void fz; void STEPS; void wayAt; void PIERS; void GORE;
  }
  /** For Dante's body: what it is doing on him, and the places on the beast that his hands have to meet. */
  private carried(sim: Sim, dt: number) {
    this.killing(sim, dt); this.lodge();
  }
  private lodge() {
    const h = this.horn, H = this.lodged && this.bone('Head'); if (!h || !H || !this.lodged) return; if (this.g.phase === 'cow' || this.g.phase === 'sleep' || this.g.phase === 'maze' || this.g.phase === 'horns' || this.g.phase === 'fists' && this.g.ride?.id !== 'bout') { this.lodged = null; return; }
    h.visible = true; h.matrix.copy(this.m.copy(h.parent!.matrixWorld).invert()).multiply(H.matrixWorld).multiply(this.lodged); h.matrixWorldNeedsUpdate = true;
  }
  /** The death blow: one hand on the horn that is left; in the other the one he broke, out of the hump again, and into the throat. */
  private slay(c: { id: string; t: number; waits: boolean }, dt: number) {
    const G = SADDLE.grab, h = this.horn!, H = this.bone('Head')!, P = this.hero, T = CONTACT['bout-mortal'], hit = c.id === 'bout-mortal', t = c.waits ? 0 : c.t, L = this.last, cold = L.t < 0 || dt <= 0; if (!this.crowned) this.crown(); L.t = 1; G.reach = 8;
    // His head goes up faster than a hand is told of it: each is sent to where it will be.
    const send = (at: Vector3, was: Vector3, k: number, left: boolean) => { const p = this.v.copy(at).applyMatrix4(H.matrixWorld), d = this.v2.copy(p).sub(was); was.copy(p); if (!cold && d.length() < 2.5) p.add(d); if (left) { G.lx = p.x; G.ly = p.y; G.lz = p.z; G.l = k; } else { G.rx = p.x; G.ry = p.y; G.rz = p.z; G.r = k; } };
    send(this.grab.L, L.L, hit ? 1 : smooth(t / 0.3), true); if (!hit && t < 0.3) return; SADDLE.horn = true;
    if (this.lodged) { send(this.thrust, L.R, 1, false); return; }
    // In the hand, with its point towards the place.
    const o = SADDLE.fist, y = this.seat.yaw, s = Math.sin(y), k = Math.cos(y), fist = this.p0.set(this.seat.x + o.x * k + o.z * s, this.seat.y + o.y, this.seat.z - o.x * s + o.z * k), w = this.p1.copy(this.grab.wound).applyMatrix4(H.matrixWorld), d = this.v2.copy(w).sub(fist).normalize(); void P;
    const drive = hit && !c.waits ? smooth((t - T + 0.1) / 0.1) : 0, LONG = 1.05, DEEP = 0.5;
    // From the moment it starts forward its way is fixed, upon his head: the hand may run past the place, the point may not turn round.
    if (drive > 0) d.copy(this.way0).transformDirection(H.matrixWorld); else this.way0.copy(d).transformDirection(this.m.copy(H.matrixWorld).invert());
    if (drive > 0) { G.r = drive; G.rx = w.x - d.x * (LONG - DEEP); G.ry = w.y - d.y * (LONG - DEEP); G.rz = w.z - d.z * (LONG - DEEP); }
    const in0 = hit && !c.waits && t >= T, tip = this.v.copy(fist).addScaledVector(d, LONG); if (drive > 0) tip.lerp(this.set0.copy(w).addScaledVector(d, DEEP), drive); this.q.setFromUnitVectors(UP, d.negate()); this.set.compose(tip, this.q, this.size.setScalar(A.size.scale * 0.72)).multiply(this.frame); this.m.copy(h.parent!.matrixWorld).invert(); this.set.premultiply(this.m); h.visible = true;
    const free = hit ? 1 : smooth((t - 0.3) / 0.25); if (free < 1) { h.matrix.decompose(this.p0, this.q, this.size); this.set.decompose(this.p1, this.q2, this.v); this.p0.lerp(this.p1, free); this.q.slerp(this.q2, free); this.size.lerp(this.v, free); h.matrix.compose(this.p0, this.q, this.size); } else h.matrix.copy(this.set); h.matrixWorldNeedsUpdate = true;
    if (in0) { this.m.copy(H.matrixWorld).invert(); this.lodged = new Matrix4().copy(this.m).multiply(h.parent!.matrixWorld).multiply(h.matrix); this.thrust.copy(w).addScaledVector(this.v2, LONG - DEEP).applyMatrix4(this.m); }
  }
  private seat = { x: 0, y: 0, z: 0, yaw: 0 };
  private killing(sim: Sim, dt: number) {
    { const q = sim.player; this.seat.x = q.p.x; this.seat.y = q.p.y; this.seat.z = q.p.z; this.seat.yaw = q.yaw; }
    const g = this.g, R = g.ride, P = sim.player, c = sim.guardians.carry; SADDLE.now = c; SADDLE.step = R?.step ?? 0; SADDLE.n = 0; SADDLE.of = 1; SADDLE.duck = -1; SADDLE.slope = 0; SADDLE.bare = g.phase !== 'won' && (g.bare || g.wounds.shoulder > 0 && !(c?.id === 'neck-sword' && c.t < CONTACT['neck-sword'])); const G = SADDLE.grab; G.l = G.r = 0; void RIDES; { const s = R?.id === 'bout' ? STAND[R.step] : null, A = SADDLE.aside, q = 1 - Math.exp(-dt * 14), x = s ? -s[1] : 0, z = s ? s[0] : 0; if (!c) A.x = A.z = 0; else { A.x += (x - A.x) * q; A.z += (z - A.z) * q; if (!s && Math.abs(A.x) + Math.abs(A.z) < 0.01) A.x = A.z = 0; } } if (!c) return;
    const put = (h: 'L' | 'R', n: string, at: Vector3, k: number, reach: number) => { const p = this.on(n, this.a, at); if (h === 'L') { G.lx = p.x; G.ly = p.y; G.lz = p.z; G.l = k; } else { G.rx = p.x; G.ry = p.y; G.rz = p.z; G.r = k; } G.reach = reach; };
    this.last.t = -1; if (c.id === 'horned') { if (!this.crowned) this.crown(); put('L', 'Head', g.hornR ? this.grab.R : this.grab.L, 1, 2.4); put('R', 'Head', this.grab.L, g.hornR ? 1 : 0, 2.4); }
    else if (c.id === 'neck-hold' && this.horn) this.held(1); else if (c.id === 'neck-grip') put('L', 'Neck1', NAPE, 1, 0.35);
    // The fist is on him while it lands, and not a hand's breadth short of him.
    else if ((c.id === 'bout-rib' || c.id === 'bout-jaw') && !c.waits && c.t > 0.05 && c.t < 0.3) { put('R', c.id === 'bout-rib' ? 'Spine2' : 'Jaw', c.id === 'bout-rib' ? RIB : CHIN, smooth((c.t - 0.05) / 0.05) * (1 - smooth((c.t - 0.22) / 0.08)), 0.7); /* From the ground he reaches the low ribs, and no higher. */ if (c.id === 'bout-rib') { G.ry = Math.min(G.ry, P.p.y + 2.3); G.reach = 0.3; } }
    else if ((c.id === 'bout-seize' || c.id === 'bout-mortal') && this.horn) { SADDLE.horn = false; this.slay(c, dt); return; }
    else if (c.id === 'bout-hurl') put('L', 'Head', this.grab.L, 1 - smooth(c.t / 0.22), 8);
    // Once it is in the hump, his fists go where the horn is.
    else if (R?.id === 'neck' && this.horn && g.wounds.hump > 0 && (c.id === 'neck-home' || c.id === 'neck-drive' && c.t >= CONTACT['neck-drive'])) this.held(1);
    // The horn goes where his fists go, until it is in the hump.
    if (this.horn && R?.id === 'neck' && g.wounds.hump === 0 || this.horn && c.id === 'neck-drive' && !c.waits && c.t < CONTACT['neck-drive']) { const o = SADDLE.fist, h = this.horn!, yaw = P.yaw, s = Math.sin(yaw), k = Math.cos(yaw), v = this.v.set(o.x * k + o.z * s, o.y, -o.x * s + o.z * k), d = this.v2.set(o.bx * k + o.bz * s, o.by, -o.bx * s + o.bz * k).normalize(); this.q.setFromUnitVectors(UP, d.negate()); h.visible = true; SADDLE.horn = true; const S = A.size.scale * 0.72; v.addScaledVector(d, -0.62); const m = g.mine({ x: P.p.x + v.x, y: P.p.y + v.y, z: P.p.z + v.z }); this.v.set(m.x, m.y, m.z); this.q2.setFromAxisAngle(UP, -g.spec.yaw).multiply(this.q); h.matrix.compose(this.v, this.q2, this.size.setScalar(S)).multiply(this.frame); h.matrixWorldNeedsUpdate = true; } else SADDLE.horn = false;
  }
  private held(k: number) { const G = SADDLE.grab, h = this.horn!, p = this.v.copy(this.grip[1]).applyMatrix4(h.matrixWorld); G.lx = p.x; G.ly = p.y; G.lz = p.z; p.copy(this.grip[0]).applyMatrix4(h.matrixWorld); G.rx = p.x; G.ry = p.y; G.rz = p.z; G.l = G.r = k; G.reach = 0.8; }
  private size = new Vector3(); private frame = new Matrix4(); private grip = [new Vector3(), new Vector3()];
  /** The loose horn: the turn that puts its point at the origin and its root up, and two places along it for two fists. */
  private measured(m: Mesh) {
    const p = m.geometry.getAttribute('position'), root = new Vector3(0.105, 1.625, -0.125), tip = new Vector3(), v = new Vector3(); let far = 0; for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const l = v.distanceTo(root); if (l > far) { far = l; tip.copy(v); } }
    this.frame.makeRotationFromQuaternion(new Quaternion().setFromUnitVectors(root.sub(tip).normalize(), UP)).multiply(new Matrix4().makeTranslation(-tip.x, -tip.y, -tip.z)); const inv = this.frame.clone().invert();
    [0.62, 0.86, 0.9].forEach((k, j) => { const s = this.grip[j] ?? this.third; let n = 0; for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(this.frame); if (Math.abs(v.y - k * far) < far * 0.09) { s.add(v); n++; } } s.multiplyScalar(1 / Math.max(1, n)).applyMatrix4(inv); }); return m;
  }
  /** Out over the river there is wind, up off the water and in at him: it has his cloak, and carries steam and sparks past him. */
  private pit: Object3D[] = [];
  private shore(dt: number, P: V3) {
    const g = this.g, k = g.phase === 'won' ? smooth((g.pt - 1.2) / 2) : 0; GALE.x = k * (4.6 + 2.2 * Math.sin(this.clock * 0.9)); GALE.z = k * (5.4 + 2 * Math.sin(this.clock * 0.63 + 1)); /* The wall of the pit goes with the eye wherever it goes, and would stand up through this sky. */ if (!this.pit.length) { let o: Object3D = this.root; while (o.parent) o = o.parent; if (o !== this.root) this.pit = o.children.filter(c => c.userData.common); } for (const o of this.pit) o.visible = !(g.phase === 'won' && g.pt > 1.4 && g.pt < 60); if (k <= 0) return;
    const b = this.b, R = b.R, m = g.world({ x: PASSAGE.p.x, y: PASSAGE.p.y, z: PASSAGE.p.z - 23.5 }); void P;
    for (let i = this.many(9, 90 * k, dt); i > 0; i--) { const near = R() < 0.35, s = (R() - 0.5) * (near ? 14 : 70), z = near ? R() * 5 : 6 + R() * 42; b.one(KIND.spark, m.x + s, m.y - (near ? 3 : 11) + R() * 4, m.z - z, 1.2 + R() * 2, 2.2 + R() * 3.4, 0.6 + R() * 1.6, 3 + R() * 2.5, (near ? 0.02 : 0.085) * (0.7 + R()), 0.01, EMBER, 1.5, 0.35, 0.05, 0.02); }
    for (let i = this.many(10, 6 * k, dt); i > 0; i--) { const s = (R() - 0.5) * 46; b.one(KIND.smoke, m.x + s, m.y - 13, m.z - 4 - R() * 26, 1.4 + R(), 2.6 + R() * 1.8, 0.5 + R() * 0.6, 5 + R() * 2.5, 2.4, 8 + R() * 5, REEK, 0.2, 0.05, 0.08, 0.5); }
  }
  dispose() { GALE.x = GALE.z = 0; SADDLE.now = null; SADDLE.bare = false; QUAKE.hum = 0; QUAKE.kicks.length = 0; for (const m of this.meshes) { m.geometry.dispose(); (m.material as Material).dispose(); } this.flash.dispose(); this.rim.dispose(); this.arc.dispose(); }
}
const UP = new Vector3(0, 1, 0);
export function asterionStorm(g: Asterion, sim: Sim): AsterionPart { return new Storm(g, sim); }
/** 0 to 1: how much room a lamp has there before it is up against a wall, a pier, the cliff or the bull. */
function room(g: Asterion, q: V3) {
  let m = g.phase === 'slide' ? 9 : A.court.half - Math.max(Math.abs(q.x), Math.abs(q.z)); const box = (p: V3, yaw: number, w: number, d: number) => { const c = Math.cos(yaw), n = Math.sin(yaw), x = q.x - p.x, z = q.z - p.z; m = Math.min(m, Math.hypot(Math.max(0, Math.abs(x * c - z * n) - w), Math.max(0, Math.abs(x * n + z * c) - d))); };
  if (g.phase !== 'slide') { for (const w of WALLS) { const s = g.walls.get(w.id)!; if (s.up > 0.1 && !s.broken) box(w.p, w.yaw, w.w / 2, w.d / 2); } for (const p of PIERS) if (g.piers.get(p.id)!.up > 0.1) box(p.p, 0, A.pier.half, A.pier.half); }
  const four = g.stance === 'four'; box(g.p, g.yaw, 1.4, four ? 3.6 : 1.4); const k = Math.min(1, Math.max(0, m - 0.2) / 2.4); return k * k * (3 - 2 * k);
}
