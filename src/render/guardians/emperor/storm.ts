import { Group, type Mesh, Vector3 } from 'three/webgpu';
import type { Emperor } from '../../../sim/guardians/emperor.ts';
import { E } from '../../../sim/guardians/emperor/plan.ts';
import type { GuardianEvent } from '../../../sim/guardians/types.ts';
import type { Sim } from '../../../sim/sim.ts';
import type { V3 } from '../../../sim/types.ts';
import { QUAKE } from '../../camera.ts';
import { Shock } from '../../fight/shock.ts';
import { Env } from '../../fx/env.ts';
import type { EmperorPart } from '../emperor.ts';
import { Bits, type RGB } from '../asterion/storm-bits.ts';
import { Cage, Feathers, Ripples, Slabs } from './storm-hits.ts';
import { Hours } from './storm-light.ts';
import { Seat } from './storm-seat.ts';
import { SADDLE } from '../../body/ridecuts.ts';
import { Winds } from './storm-wind.ts';
import { lendGiant } from './place-sphere.ts';

/** Cold meat. */ const GORE: RGB = [0.2, 0.075, 0.07];
/** What an eye is full of. */ const HUMOUR: RGB = [0.62, 0.6, 0.5];
/** The light at the middle of the ice. */ const STAR: RGB = [0.7, 1.9, 2.8];
const EMBER: RGB = [3, 1.05, 0.25], GOLD: RGB = [2.6, 1.6, 0.55];
/** The air of Cocytus: three winds, the light of every hour, and what his hands do to the ice. Reads the sim and never writes to it. */
class Storm implements EmperorPart {
  readonly root = new Group(); private free = new Group(); private g: Emperor; private hours: Hours; private winds: Winds; private slabs = new Slabs(); private rings = new Ripples(); private shock = new Shock(); private cage = new Cage(); private down = new Feathers(); private fast = 0; private drip = 0; private b: Bits; private env: Env; private seat: Seat;
  private eye = new Vector3(0, 3, 330); private hero: V3 = { x: 0, y: 0, z: 0 }; private snow: [number, number, number] = [0.4, 0.45, 0.5]; private hum = 0; private spark = 0; private owed = 0; private held = -1; private inside = false; private point: V3 = { x: 0, y: 0, z: 0 };
  constructor(g: Emperor, sim: Sim) {
    this.g = g; this.seat = new Seat(g, this.root); { const seated = SADDLE.before; this.before = (...a) => { seated?.(...a); this.empty(); }; SADDLE.before = this.before; } this.env = new Env(sim.level.mood); this.hours = new Hours(sim.level.mood); this.b = new Bits(this.env, this.snow); const seen: Mesh['onBeforeRender'] = (_r, _s, cam) => { this.eye.setFromMatrixPosition(cam.matrixWorld); }; this.b.bits.mesh.onBeforeRender = seen; this.winds = new Winds(seen); this.hours.root.children[0].onBeforeRender = seen;
    this.root.add(this.hours.root, this.winds.root, this.slabs.mesh, this.cage.mesh, this.rings.mesh, this.down.mesh, this.free); this.free.add(this.hours.free, this.b.bits.mesh, this.shock.mesh);
    const { p, yaw } = g.spec; this.free.rotation.y = -yaw; this.free.position.set(-(p.x * Math.cos(yaw) - p.z * Math.sin(yaw)), -p.y, -(p.x * Math.sin(yaw) + p.z * Math.cos(yaw)));
  }
  /** Nothing in his hands from the turn on: the sword stayed in the brow. His seat says so while something bears him; this, when nothing does. */ private before: typeof SADDLE.before = null; private empty() { const g = this.g; if (g.phase === 'sphere' || g.phase === 'rise' || g.phase === 'won' || g.ride?.id === 'turn' && g.ride.step >= 2) SADDLE.bare = true; }
  private quake(k: number, p: V3, reach = 26, y = -1) { const l = Math.hypot(p.x - this.hero.x, p.y - this.hero.y, p.z - this.hero.z), f = 1 / (1 + (l / reach) ** 2); if (k * f > 0.03) QUAKE.kicks.push({ k: k * f, dir: { x: (this.hero.x - p.x) / (l + 1) * 0.6, y, z: (this.hero.z - p.z) / (l + 1) * 0.6 } }); }
  event(e: GuardianEvent) {
    const g = this.g, b = this.b, R = b.R, p = e.p, m = g.mine(p), y = p.y;
    switch (e.what) {
      case 'slam': b.ring(p, 40, 3.8, 17, 1.2, 1.7, 0.42, y); b.billow(p, 16, 4.6, 8, 1.5, 2, 0.36, y); b.grit(p, 60, 13, 0.34, y, this.snow, 0, 1, 0, 0.75); this.slabs.throw(m.x, 0, m.z, 15, 4.6, 9.5, 1.25, R); this.rings.add(m.x, m.z, 0.6); this.shock.hit(p, 0.6); this.quake(1.5, p); break;
      case 'star-lands': b.sparks(p, 46, 15, 0.09, 1.1, 0, 0.9, 0, 0.8, y, 0, EMBER); b.star({ x: p.x, y: y + 1, z: p.z }, 7, 0.28, 1.6, 0, EMBER); b.ring(p, 20, 1.5, 9, 1, 1.3, 0.5, y); b.grit(p, 22, 10, 0.26, y, this.snow); this.slabs.throw(m.x, 0, m.z, 6, 2, 8, 0.8, R); this.rings.add(m.x, m.z, 0.9); this.quake(0.9, p, 14); break;
      case 'wings-fall': { const a = g.act; if (!a) break; for (const x of a.x) for (let i = 0; i < 6; i++) { const q = g.world({ x, y: 0, z: 104 + i * 13 }); b.billow(q, 3, 2, 4, 1.6, 1.8, 0.45, y); if (i % 2) b.grit(q, 5, 9, 0.3, y, this.snow); } this.rings.add(a.x[1] ?? 0, m.z, 0.7); this.quake(1.4, this.hero); this.shock.hit(this.hero, 0.35); break; }
      case 'wings-lift': b.ring(this.hero, 26, 2, 9, 1.4, 1.6, 0.4, this.hero.y); break;
      case 'spit': break;
      // His wings part, and the lake takes the stroke before the air does: it rings, and far off it begins to go. Then the wind is there.
      case 'wings-open': if (g.phase !== 'gales') break; this.rings.add(0, 104, 1); this.rings.add(E.laid.x, 172, 0.6); this.quake(0.8, this.hero); break;
      case 'gale-pale': case 'gale-red': case 'gale-black': { if (g.phase !== 'gales') break; const h = g.mine(this.hero); this.shock.hit(this.hero, 0.7); QUAKE.kicks.push({ k: 2.4, dir: { x: 0, y: -0.35, z: 1 } }); this.rings.add(h.x, h.z - 14, 1); for (const s of [-1, 1]) { this.slabs.throw(h.x + s * 9, 0, h.z - 9, 5, 4, 8, 1.5, R); this.slabs.throw(h.x + s * 17, 0, h.z - 20, 4, 5, 10, 2, R); b.billow(g.world({ x: h.x + s * 8, y: 0, z: h.z - 8 }), 7, 4, 9, 1.2, 1.8, 0.5, 0); } break; }
      // Those who fell with him. They burn while they crawl, and there is nothing in them but fire, feathers and ice.
      case 'angel-rises': b.sparks({ x: p.x, y: y + 0.9, z: p.z }, 34, 5, 0.06, 1.2, 0, 1, 0, 0.8, y, 0, EMBER); b.billow(p, 6, 1.2, 2, 0.8, 1, 0.4, y); break;
      case 'angel-cut': b.sparks({ x: p.x, y: y, z: p.z }, 26, 7, 0.055, 0.8, 0, 0.6, 0, 0.8, y - 1.2, 0, EMBER); b.grit(p, 8, 4, 0.1, y - 1.2, this.snow); break;
      case 'angel-clasps': b.star({ x: p.x, y: y + 1.1, z: p.z }, 1.5, 0.14, 0.5, 0, EMBER); b.sparks({ x: p.x, y: y + 1, z: p.z }, 30, 4, 0.06, 1.1, 0, 1, 0, 0.7, y, 0, EMBER); this.quake(0.7, p, 14); break;
      case 'angel-heave': b.sparks({ x: p.x, y: y + 1.2, z: p.z }, 16, 5, 0.06, 0.8, 0, 0.8, 0, 0.8, y, 0, EMBER); this.quake(0.35, p, 14); break;
      case 'angel-breaks': case 'angel-crushed': { const fist = e.what === 'angel-crushed', H0 = g.hand; this.down.add(m.x, 0.4, m.z, fist && g.act?.kind === 'sweep' ? Math.sign(H0.p.x - m.x || 1) * 6 : 0, 0); if (fist) this.down.add(m.x, 0.9, m.z, 0, 4); b.star({ x: p.x, y: y + 1.1, z: p.z }, fist ? 7 : 3, 0.2, fist ? 1.8 : 0.8, 0, EMBER); b.sparks({ x: p.x, y: y + 1, z: p.z }, fist ? 90 : 48, fist ? 17 : 9, 0.09, 1.3, 0, 0.9, 0, 0.8, y, 0, EMBER); b.grit({ x: p.x, y: y + 0.8, z: p.z }, 30, fist ? 12 : 6, 0.2, y, this.snow); b.billow(p, fist ? 12 : 7, 1.6, fist ? 7 : 3, 1.1, 1.3, 0.45, y); this.slabs.throw(m.x, 0, m.z, fist ? 9 : 5, 0.8, fist ? 9 : 5, 0.55, R); this.rings.add(m.x, m.z, 0.6); this.quake(fist ? 1.1 : 0.5, p, 14); break; }
      // He beats his wings to tear his hand out of the lake, and it is that wind which shuts the lake on it.
      case 'rage-open': this.rings.add(g.hand.p.x, g.hand.p.z, 0.8); this.quake(1.2, this.hero); break;
      case 'hand-frozen': b.ring(p, 30, 5, 5, 1.2, 1.4, 0.5, 0); b.grit(p, 50, 7, 0.16, 0, this.snow, 0, 1, 0, 1.2); this.rings.add(m.x, m.z, 1); this.shock.hit(p, 0.35); this.quake(1.5, p); break;
      // What he stood behind goes.
      case 'floe-breaks': { const near = Math.hypot(m.x - g.mine(this.hero).x, m.z - g.mine(this.hero).z); this.slabs.burst(m.x, m.z + 2, E.floe.w, E.floe.lift, R); b.billow({ x: p.x, y: 1, z: p.z }, 14, 6, 9, 1.3, 2.4, 0.55, 0); b.grit({ x: p.x, y: 1.5, z: p.z }, 40, 13, 0.3, 0, this.snow, 0, 0.6, 0, 0.8); this.rings.add(m.x, m.z, 1); this.quake(near < 20 ? 1.7 : 0.9, p, 20); if (near < 20) this.shock.hit(p, 0.45); break; }
      case 'plate-breaks': this.slabs.throw(m.x, 0, m.z, 8, 5, 5, 1.1, R); b.grit(p, 16, 6, 0.3, y, this.snow); this.quake(0.7, p, 14); break;
      case 'plate-falls': b.billow(p, 12, 6, 6, 1.6, 2, 0.5, y - 1); this.quake(0.5, p, 14); break;
      case 'floe-rises': if (Math.hypot(p.x - this.hero.x, p.z - this.hero.z) < 40) { for (let i = 0; i < 5; i++) b.grit({ x: p.x + (i - 2) * 3, y: 0, z: p.z + E.floe.d / 2 }, 4, 5, 0.24, y, this.snow); b.billow({ x: p.x, y, z: p.z + 6 }, 6, 5, 2, 1, 1.2, 0.4, y); this.quake(0.35, p, 12); } break;
      case 'floe-sinks': b.billow(p, 8, 6, 5, 1.4, 1.6, 0.45, y); this.slabs.throw(m.x, 0, m.z, 5, 5, 5, 0.8, R); break;
      case 'crack': b.grit({ x: p.x, y: y + 1, z: p.z }, 8, 4, 0.14, y, this.snow); break;
      case 'shattered': b.grit({ x: p.x, y: y + 1, z: p.z }, 46, 8, 0.24, y, this.snow); b.billow({ x: p.x, y: y + 1, z: p.z }, 8, 0.6, 2, 0.6, 0.8, 0.5, y); this.quake(0.6, p); break;
      case 'claw': case 'pluck': b.ring(p, 26, 1.8, 9, 0.9, 1.2, 0.55, y); b.grit(p, 34, 9, 0.24, y, this.snow); this.quake(1.1, p, 16); this.shock.hit(p, 0.3); break;
      case 'shake': b.billow(p, 16, 3, 5, 1, 1.4, 0.45, y); this.quake(1.2, p); break;
      case 'true-strike': { const q = g.world({ x: 0, y: E.brow.c.y + g.heave + 0.1, z: E.brow.c.z }); this.spark = 1.6; b.sparks(q, 60, 14, 0.07, 1.3, 0, 1, 0, 0.6, y - 2, 0, GOLD); b.star({ x: q.x, y: q.y + 0.5, z: q.z }, 5, 0.3, 1.2, 0, GOLD); b.ring(q, 18, 1, 8, 0.7, 1.1, 0.4, q.y); this.shock.hit(q, 0.5); this.quake(1.2, q); break; }
      case 'shelf': b.grit(p, 40, 9, 0.28, y - 30, this.snow, 0, 0.6, 0, 1); b.billow(p, 12, 2, 3, 0.9, 1, 0.5); this.quake(1.2, p); break;
      case 'shelf-passed': b.billow({ x: p.x, y: y - 1, z: p.z }, 5, 3, 5, 0.6, 0.6, 0.3); this.quake(0.2, p); break;
      case 'bone-stab': case 'bone-through': case 'cut': b.grit(p, 14, 6, 0.12, y - 1.5, this.snow); break;
      case 'hand-burns': { const k = Math.min(1.6, 0.7 + (e.k ?? 1) * 0.3); b.star({ x: p.x, y, z: p.z }, 9, 0.4 * k, 2.2, 0, EMBER); b.sparks(p, 70, 22 * k, 0.32, 1.3, 0, 0.6, 0, 1, y - 9, 0, EMBER); b.billow(p, 14, 3, 7, 1.4, 1.8, 0.5, y - 3); b.grit(p, 30, 10, 0.24, y - 8, this.snow); this.quake(1.3, p, 40); this.shock.hit(p, 0.5); break; }
      case 'lift-rise': this.quake(1.6, p); this.slabs.throw(E.laid.x, 0, E.laid.z - 6, 20, 9, 12, 1.7, R); for (let i = 0; i < 6; i++) b.billow(g.world({ x: E.laid.x + (i % 2 ? 9 : -9), y: 1, z: 150 + i * 5 }), 5, 4, 8, 2, 2.6, 0.55, 0); break;
      // --- the little sphere, and the way up ----
      case 'turn-gather': this.quake(1.8, this.hero); b.billow(this.hero, 14, 5, 8, 1.6, 2, 0.4, y); break;
      case 'phase-sphere': b.ring(this.hero, 44, 3, 15, 1.1, 1.6, 0.5, y); b.grit(this.hero, 60, 11, 0.24, y, this.snow, 0, 1, 0, 0.9); this.shock.hit(this.hero, 0.5); this.quake(2, this.hero); break;
      case 'orb-slam': { const k = e.k ?? 1; b.ring(p, 46, 4, 18, 1.1, 1.6, 0.5, y); b.billow(p, 20, 4.4, 9, 1.4, 1.9, 0.42, y); b.grit(p, 80, 15, 0.32, y - 3, this.snow, 0, 1, 0, 0.8); this.slabs.throw(m.x, m.y, m.z, 18, 4.4, 10, 1.15, R); this.shock.hit(p, 0.65); this.quake(1.3 + 0.6 * k, p, 34); break; }
      case 'orb-cracks': case 'orb-deeper': b.sparks({ x: p.x, y: y + 0.4, z: p.z }, 40, 12, 0.07, 1, 0, 1, 0, 0.7, y - 4, 0, STAR); this.quake(0.7 + (e.k ?? 0), this.hero); break;
      case 'orb-rake': b.grit(p, 50, 10, 0.24, y - 3, this.snow, 0, 1, 0, 0.6); this.quake(1, this.hero); break;
      case 'orb-sweep': b.billow(p, 10, 4, 9, 1.2, 1.4, 0.35, y); this.quake(0.8, this.hero); break;
      case 'slab': { const k = e.k ?? 1; b.ring(p, 20, 1.6 * k, 9, 0.8, 1.1, 0.5, y); b.grit(p, 36, 10, 0.24, y - 3, this.snow, 0, 1, 0, 0.8); b.billow(p, 6, 1.6, 4, 0.9, 1.1, 0.42, y); this.slabs.throw(m.x, m.y, m.z, 7, 1.6, 7, 0.6 * k, R); this.quake(0.7, p, 12); break; }
      case 'wave-hits': b.grit(p, 26, 7, 0.18, y - 2, this.snow, 0, 1, 0, 0.7); this.quake(0.8, p); break;
      case 'orb-bursts': b.grit(p, 90, 20, 0.3, y - 60, this.snow, 0, 0.6, 0, 1); b.billow(p, 24, 5, 14, 1.8, 2.4, 0.5, y - 40); b.star({ x: p.x, y: y - 2, z: p.z }, 12, 0.4, 2.4, 0, STAR); this.shock.hit(p, 1); this.quake(2.6, p); break;
      case 'rise-hit': b.grit({ x: p.x, y: y + 1, z: p.z }, 60, 13, 0.24, y - 60, this.snow, 0, -0.4, 0, 1); b.billow({ x: p.x, y: y + 1, z: p.z }, 6, 1, 4, 0.8, 0.8, 0.45, y - 60); this.shock.hit(p, 0.4); this.quake(1.6, p); break;
      case 'rise-past': this.quake(0.25 * (e.k ?? 1), p, 14); break;
      case 'rise-grab': this.quake((e.k ?? 0) > 0.5 ? 2 : 1, this.hero); break;
      case 'jaws-cassius-wedge': case 'bitten': this.quake(0.8, p); break;
          }
  }
  update(sim: Sim, dt: number) {
    const g = this.g, P = sim.player, H = this.hero, E0 = this.env; H.x = P.p.x; H.y = P.p.y; H.z = P.p.z; E0.clock.value += dt; E0.sim.value = sim.time; E0.beat.value = sim.clock; E0.eye.value.copy(this.eye); this.seat.update(sim, dt); this.empty(); lendGiant(this.root.parent);
    const look = g.mine(this.eye), me = g.mine(H); this.spark = Math.max(0, this.spark - dt * 2.6); this.hours.update(g, dt, this.eye, H, look, this.spark); const a = this.hours.pale; for (let i = 0; i < 3; i++) this.snow[i] = a[i] * 0.55;
    this.winds.update(g, dt, me, look, a); this.slabs.update(dt, look, me); this.down.update(dt); this.burn(g, dt); this.rings.update(dt, look, g.phase === 'eyes' && g.embers.length > 0 || g.phase === 'gales' && g.faces[0] === 'red', g.phase === 'gales' && g.faces[0] === 'pale'); this.shock.update(dt, H); this.b.bits.flush();
    // Steel goes in with a crack of ice, and what it was in comes out with it.
    { const Z = SADDLE.steel, q = this.point; if (Z.k > 0.5 && !this.inside) { q.x = Z.x; q.y = Z.y + 0.45; q.z = Z.z; this.b.grit(q, 26, 5.5, 0.1, Z.y - 3, this.snow, 0, 1, 0, 0.8); this.b.ring(q, 12, 0.3, 3, 0.35, 0.5, 0.35, Z.y + 0.4); this.quake(0.5, q); } if (Z.k > 0) { this.inside = Z.k > 0.5 || this.inside && Z.k > 0.2; q.x = Z.x; q.y = Z.y + 0.5; q.z = Z.z; } else if (this.inside) { this.inside = false; this.b.grit(q, 30, 6.5, 0.13, q.y - 4, GORE, 0, 1, 0, 0.7); this.b.grit(q, 14, 4, 0.07, q.y - 4, this.snow, 0, 1, 0, 0.7); /* The eye runs out after the blade. */ if (this.g.ride?.id === 'jaws' && this.g.ride.step === 13) { const y = this.g.spec.yaw, dx = Math.sin(y), dz = Math.cos(y); q.x += dx * 1.7; q.z += dz * 1.7; this.b.grit(q, 60, 11, 0.2, q.y - 14, HUMOUR, dx, 0.25, dz, 0.35); this.b.grit(q, 50, 8, 0.15, q.y - 14, GORE, dx, 0.1, dz, 0.5); this.b.ring(q, 14, 0.4, 5, 0.4, 0.8, 0.4, q.y); this.quake(1.4, q); } } }
    // The ice shuts on him with the wound, to the waist; and he comes out of it.
    { const R = g.ride, A = SADDLE.aside, u = R?.id === 'bone' && R.step === 6 ? R.t : -1; this.cage.update(u >= 0.06 && u < 0.84 ? Math.min(1, (u - 0.06) / 0.2) : 0, me.x + A.x, me.y + (A.y ?? 0), me.z + A.z); if (u >= 0.84 && this.held < 0.84 && this.held >= 0) { const q = { x: H.x, y: H.y + 0.7, z: H.z }; this.slabs.throw(me.x, me.y + 0.5, me.z, 12, 0.7, 5.5, 0.3, this.b.R); this.b.grit(q, 46, 8, 0.15, H.y - 6, this.snow); this.b.billow(q, 8, 0.7, 2.6, 0.6, 0.9, 0.4, H.y); this.quake(0.9, q); } this.held = u; }
    // The ground hums under what is coming, and never in the last quiet.
    const hum = g.phase === 'rise' ? 0.1 + 0.3 * Math.min(1, (g.shaft?.v ?? 0) / 34) * (g.shaft && g.shaft.left < 40 ? g.shaft.left / 40 : 1) : g.phase === 'sphere' ? 0.05 + 0.2 * g.ball.cracks : g.ride?.id === 'turn' && g.ride.step === 2 ? 0.55 * g.gather : g.phase === 'won' || g.ride?.id === 'turn' ? 0 : g.phase === 'gales' ? g.beat === 'opening' ? 0.12 : g.wind * 0.42 : g.ride?.id === 'lift' && g.ride.step === 1 ? 0.3 : g.wind * 0.14; this.hum += (hum - this.hum) * Math.min(1, dt * 6); QUAKE.hum = this.hum < 0.004 ? 0 : this.hum;
    // Gold motes that go up from the scar.
    if (g.phase === 'wound') { this.owed += dt * (5 + 16 * g.light); while (this.owed > 1) { this.owed--; const R = this.b.R, q = g.world({ x: (R() - 0.5) * 3, y: E.brow.c.y + g.heave, z: E.brow.c.z + (R() - 0.5) * 7 }); this.b.sparks(q, 1, 2.4, 0.035, 2.4, 0, 1, 0, 0.3, q.y - 40, 0, GOLD, 1); } }
  }
  /** Embers fall from those that crawl; and when his hand comes out of the lake, all the ice on it goes at once. */
  private burn(g: Emperor, dt: number) {
    const b = this.b, R = b.R; if (this.fast >= 0.99 && g.fast < 0.5 && g.phase === 'eyes') { const q = g.hand.p, w = g.world({ x: q.x, y: 1.5, z: q.z }); this.slabs.burst(q.x, q.z - 3, 16, 3.5, R); this.slabs.throw(q.x, 0.5, q.z, 24, 7, 13, 1.3, R); b.grit(w, 90, 15, 0.26, 0, this.snow, 0, 0.9, 0, 0.9); b.billow(w, 16, 6, 9, 1.5, 2, 0.5, 0); this.rings.add(q.x, q.z, 1); this.quake(2, w); this.shock.hit(w, 0.6); } this.fast = g.fast;
    this.drip += dt; if (this.drip < 0.07) return; this.drip = 0; for (const e of g.embers) if (e.up > 0.05 && R() < 0.75) { const s = Math.sin(e.yaw), c = Math.cos(e.yaw), k = (R() - 0.5) * 2.4, w = g.world({ x: e.p.x + c * k - s * R(), y: 0.7 + R() * 1.1, z: e.p.z - s * k - c * R() }); b.sparks(w, 1, 1.1, 0.055, 1.3, 0, 1, 0, 0.4, 0, 0, EMBER); }
  }
  dispose() { this.seat.dispose(); if (SADDLE.before === this.before) SADDLE.before = null; SADDLE.bare = false; this.hours.dispose(); this.winds.dispose(); this.b.bits.mesh.geometry.dispose(); this.slabs.mesh.dispose(); this.rings.mesh.geometry.dispose(); QUAKE.hum = 0; QUAKE.kicks.length = 0; }
}
export function emperorStorm(g: Emperor, sim: Sim): EmperorPart { return new Storm(g, sim); }
