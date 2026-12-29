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
import { Cage, Ripples, Slabs } from './storm-hits.ts';
import { Hours } from './storm-light.ts';
import { Seat } from './storm-seat.ts';
import { SADDLE } from '../../body/ridecuts.ts';
import { Winds } from './storm-wind.ts';

const EMBER: RGB = [3, 1.05, 0.25], GOLD: RGB = [2.6, 1.6, 0.55];
/** The air of Cocytus: three winds, the light of every hour, and what his hands do to the ice. Reads the sim and never writes to it. */
class Storm implements EmperorPart {
  readonly root = new Group(); private free = new Group(); private g: Emperor; private hours: Hours; private winds: Winds; private slabs = new Slabs(); private rings = new Ripples(); private shock = new Shock(); private cage = new Cage(); private b: Bits; private env: Env; private seat: Seat;
  private eye = new Vector3(0, 3, 330); private hero: V3 = { x: 0, y: 0, z: 0 }; private snow: [number, number, number] = [0.4, 0.45, 0.5]; private hum = 0; private spark = 0; private owed = 0; private held = -1;
  constructor(g: Emperor, sim: Sim) {
    this.g = g; this.seat = new Seat(g, this.root); this.env = new Env(sim.level.mood); this.hours = new Hours(sim.level.mood); this.b = new Bits(this.env, this.snow); const seen: Mesh['onBeforeRender'] = (_r, _s, cam) => { this.eye.setFromMatrixPosition(cam.matrixWorld); }; this.b.bits.mesh.onBeforeRender = seen; this.winds = new Winds(seen); this.hours.root.children[0].onBeforeRender = seen;
    this.root.add(this.hours.root, this.winds.root, this.slabs.mesh, this.cage.mesh, this.rings.mesh, this.free); this.free.add(this.hours.free, this.b.bits.mesh, this.shock.mesh);
    const { p, yaw } = g.spec; this.free.rotation.y = -yaw; this.free.position.set(-(p.x * Math.cos(yaw) - p.z * Math.sin(yaw)), -p.y, -(p.x * Math.sin(yaw) + p.z * Math.cos(yaw)));
  }
  private quake(k: number, p: V3, reach = 26, y = -1) { const l = Math.hypot(p.x - this.hero.x, p.y - this.hero.y, p.z - this.hero.z), f = 1 / (1 + (l / reach) ** 2); if (k * f > 0.03) QUAKE.kicks.push({ k: k * f, dir: { x: (this.hero.x - p.x) / (l + 1) * 0.6, y, z: (this.hero.z - p.z) / (l + 1) * 0.6 } }); }
  event(e: GuardianEvent) {
    const g = this.g, b = this.b, R = b.R, p = e.p, m = g.mine(p), y = p.y;
    switch (e.what) {
      case 'slam': b.ring(p, 40, 3.8, 17, 1.2, 1.7, 0.42, y); b.billow(p, 16, 4.6, 8, 1.5, 2, 0.36, y); b.grit(p, 60, 13, 0.34, y, this.snow, 0, 1, 0, 0.75); this.slabs.throw(m.x, 0, m.z, 15, 4.6, 9.5, 1.25, R); this.rings.add(m.x, m.z, 0.6); this.shock.hit(p, 0.6); this.quake(1.5, p); break;
      case 'star-lands': b.sparks(p, 46, 15, 0.09, 1.1, 0, 0.9, 0, 0.8, y, 0, EMBER); b.star({ x: p.x, y: y + 1, z: p.z }, 7, 0.28, 1.6, 0, EMBER); b.ring(p, 20, 1.5, 9, 1, 1.3, 0.5, y); b.grit(p, 22, 10, 0.26, y, this.snow); this.slabs.throw(m.x, 0, m.z, 6, 2, 8, 0.8, R); this.rings.add(m.x, m.z, 0.9); this.quake(0.9, p, 14); break;
      case 'wings-fall': { const a = g.act; if (!a) break; for (const x of a.x) for (let i = 0; i < 6; i++) { const q = g.world({ x, y: 0, z: 104 + i * 13 }); b.billow(q, 3, 2, 4, 1.6, 1.8, 0.45, y); if (i % 2) b.grit(q, 5, 9, 0.3, y, this.snow); } this.rings.add(a.x[1] ?? 0, m.z, 0.7); this.quake(1.4, this.hero); this.shock.hit(this.hero, 0.35); break; }
      case 'wings-lift': b.ring(this.hero, 26, 2, 9, 1.4, 1.6, 0.4, this.hero.y); break;
      case 'spit': break;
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
      case 'jaws-cassius-wedge': case 'bitten': this.quake(0.8, p); break;
          }
  }
  update(sim: Sim, dt: number) {
    const g = this.g, P = sim.player, H = this.hero, E0 = this.env; H.x = P.p.x; H.y = P.p.y; H.z = P.p.z; E0.clock.value += dt; E0.sim.value = sim.time; E0.beat.value = sim.clock; E0.eye.value.copy(this.eye); this.seat.update(sim, dt);
    const look = g.mine(this.eye), me = g.mine(H); this.spark = Math.max(0, this.spark - dt * 2.6); this.hours.update(g, dt, this.eye, H, look, this.spark); const a = this.hours.pale; for (let i = 0; i < 3; i++) this.snow[i] = a[i] * 0.55;
    this.winds.update(g, dt, me, look, a); this.slabs.update(dt, look); this.rings.update(dt, look, g.phase === 'eyes' && g.embers.length > 0); this.shock.update(dt, H); this.b.bits.flush();
    // The ice shuts on him with the wound, to the waist; and he comes out of it.
    { const R = g.ride, A = SADDLE.aside, u = R?.id === 'bone' && R.step === 6 ? R.t : -1; this.cage.update(u >= 0.06 && u < 0.84 ? Math.min(1, (u - 0.06) / 0.2) : 0, me.x + A.x, me.y + (A.y ?? 0), me.z + A.z); if (u >= 0.84 && this.held < 0.84 && this.held >= 0) { const q = { x: H.x, y: H.y + 0.7, z: H.z }; this.slabs.throw(me.x, me.y + 0.5, me.z, 12, 0.7, 5.5, 0.3, this.b.R); this.b.grit(q, 46, 8, 0.15, H.y - 6, this.snow); this.b.billow(q, 8, 0.7, 2.6, 0.6, 0.9, 0.4, H.y); this.quake(0.9, q); } this.held = u; }
    // The ground hums under what is coming, and never in the last quiet.
    const hum = g.phase === 'won' || g.ride?.id === 'turn' ? 0 : g.phase === 'gales' ? g.beat === 'opening' ? 0.12 : g.wind * 0.2 : g.ride?.id === 'lift' && g.ride.step === 1 ? 0.3 : g.wind * 0.14; this.hum += (hum - this.hum) * Math.min(1, dt * 6); QUAKE.hum = this.hum < 0.004 ? 0 : this.hum;
    // Gold motes that go up from the scar.
    if (g.phase === 'wound') { this.owed += dt * (5 + 16 * g.light); while (this.owed > 1) { this.owed--; const R = this.b.R, q = g.world({ x: (R() - 0.5) * 3, y: E.brow.c.y + g.heave, z: E.brow.c.z + (R() - 0.5) * 7 }); this.b.sparks(q, 1, 2.4, 0.035, 2.4, 0, 1, 0, 0.3, q.y - 40, 0, GOLD, 1); } }
  }
  dispose() { this.seat.dispose(); this.hours.dispose(); this.winds.dispose(); this.b.bits.mesh.geometry.dispose(); this.slabs.mesh.dispose(); this.rings.mesh.geometry.dispose(); QUAKE.hum = 0; QUAKE.kicks.length = 0; }
}
export function emperorStorm(g: Emperor, sim: Sim): EmperorPart { return new Storm(g, sim); }
