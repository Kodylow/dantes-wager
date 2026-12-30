import type { Input, Ring, V3 } from './types.ts';
import type { Sim } from './sim.ts';
import { T } from './tuning.ts';
import { angDiff, clamp, DT, fwd, v, yawOf } from './math.ts';

/** He hangs from a ring by the chain. `len`: metres of it that are out. `pull`: he is drawn straight up to it and thrown past. */
export interface OnChain { id: string; p: V3; len: number; pull: boolean; t: number; /** Whom his feet have met on this swing. */ met: string[] }
/** The chain of the gate as a way to move. From the air he hooks a ring and swings for as long as the hand is held; let go, and all his speed is his. From the floor it draws him up to the ring and over.
 *  A swing is a true pendulum with two gifts: it always begins with some speed, and the chain draws in by itself so that his feet clear the floor. */
export class Swing {
  /** The ring a press would take now, for whatever shows it. */ at: Ring | null = null; private s: Sim; private last = ''; private rest = 0;
  constructor(s: Sim) { this.s = s; }
  reset() { this.at = null; this.last = ''; this.rest = 0; }
  /** His fist over his head: the chain ends there. */ private hand(): V3 { const p = this.s.player.p; return v(p.x, p.y + T.chain.hand, p.z); }
  /** Once a tick: which ring he would take. The nearest to where he looks, in reach, with nothing between; the one just left only after a moment. */
  look(look?: number) {
    this.rest = Math.max(0, this.rest - DT); const s = this.s, P = s.player, C = T.chain, rings = s.level.rings; this.at = null; if (!rings?.length || P.hand || P.state !== 'ground' && P.state !== 'air' || P.air.swing) return; if (!s.has('chain')) return;
    const h = this.hand(), sp = Math.hypot(P.vel.x, P.vel.z), way = P.state === 'air' && sp > 3 ? yawOf(P.vel.x, P.vel.z) : look ?? P.yaw; let best = Infinity;
    for (const r of rings) {
      const x = r.p.x - h.x, y = r.p.y - h.y, z = r.p.z - h.z, d = Math.hypot(x, y, z), flat = Math.hypot(x, z); if (d > C.reach || y < (P.state === 'air' ? C.above : 0.5) || d < 2 || r.id === this.last && this.rest > 0) continue; const off = flat < 1.5 ? 0 : Math.abs(angDiff(yawOf(x, z), way)); if (off > C.cone) continue;
      const k = d + off * 6; if (k < best && s.world.ray(h, { x: h.x + x * 0.96, y: h.y + y * 0.96, z: h.z + z * 0.96 }) >= 1) { best = k; this.at = r; }
    }
    // On the floor the hand has other work first: a throat, a flame, something thrown at him.
    if (this.at && P.state === 'ground' && (s.fight.live().some(e => Math.hypot(e.p.x - P.p.x, e.p.z - P.p.z) < C.alone && Math.abs(e.p.y - P.p.y) < 3) || s.arrows.length || s.source.reach(P.p, s.gaze))) this.at = null;
  }
  /** The press. False: there is no ring for it. */
  hook(): boolean {
    const s = this.s, P = s.player, r = this.at, C = T.chain; if (!r) return false; const h = this.hand(), x = r.p.x - h.x, y = r.p.y - h.y, z = r.p.z - h.z, d = Math.hypot(x, y, z), flat = Math.hypot(x, z) || 1, pull = P.state === 'ground';
    const vel = { ...P.vel }; P.act = null; P.pain = null; P.plunge = P.assisted = false; s.set('air'); P.air.swing = { id: r.id, p: { ...r.p }, len: Math.max(C.least, d), pull, t: 0, met: [] }; P.vel = vel; this.last = r.id; this.rest = C.again; P.yaw = yawOf(x, z);
    if (!pull) { const on = (vel.x * x + vel.z * z) / flat; if (on < C.start) { P.vel.x += x / flat * (C.start - on); P.vel.z += z / flat * (C.start - on); } } s.at('ring'); return true;
  }
  /** One tick on it. False once he has let go. */
  step(inp: Input, held: boolean, jump: () => boolean): boolean {
    const s = this.s, P = s.player, A = P.air, W = A.swing!, C = T.chain; W.t += DT; const h = this.hand(), x = h.x - W.p.x, y = h.y - W.p.y, z = h.z - W.p.z, d = Math.hypot(x, y, z) || 1e-3;
    if (W.pull) {
      const near = d < C.near || W.t > 1.4; if (!near) { const v0 = Math.min(C.pull, 6 + W.t * 60); P.vel = v(-x / d * v0, -y / d * v0 + T.gravity * DT, -z / d * v0); P.yaw = yawOf(-x, -z); return true; }
      const f = Math.hypot(x, z) > 0.4 ? { x: -x / Math.hypot(x, z), z: -z / Math.hypot(x, z) } : fwd(P.yaw), g = inp.mx || inp.mz ? { x: inp.mx, z: inp.mz } : f; this.off(v(g.x * C.over, C.up, g.z * C.over), 0.35); return false;
    }
    const sp = Math.hypot(P.vel.x, P.vel.z); if (sp > 2 && s.catchWall(P.vel.x / sp, P.vel.z / sp)) { this.off({ ...P.vel }, 0); s.catchWall(P.vel.x / (sp || 1), P.vel.z / (sp || 1), true); return false; }
    this.kick(sp); /* A blow lets go, and he comes down on whoever is under him: see `Flight.fall`. */ if (!held || s.buf.attack > 0 || s.buf.heavy > 0 || jump()) { const up = y < 0 ? C.lift : 0; this.off(v(P.vel.x * C.more, P.vel.y + up, P.vel.z * C.more), C.fling); return false; }
    // Out of the way of the floor, his own and the one he swings towards.
    const lead = { x: P.p.x + P.vel.x * 0.35, z: P.p.z + P.vel.z * 0.35 }, floor = Math.max(...[P.p, W.p, lead].map(q => s.world.ground(q.x, q.z, P.p.y + 1.2)?.y ?? -Infinity)), room = W.p.y - floor - C.hand - C.clear; W.len = Math.max(C.least, Math.min(W.len, Math.max(C.least, W.len - C.reel * DT, room)));
    let vx = P.vel.x + inp.mx * C.pump * DT, vy = P.vel.y - T.gravity * DT, vz = P.vel.z + inp.mz * C.pump * DT; const n = { x: x / d, y: y / d, z: z / d };
    if (d >= W.len) { const out = vx * n.x + vy * n.y + vz * n.z, back = Math.min(C.reel, (d - W.len) * 14), k = Math.max(0, out + back); vx -= n.x * k; vy -= n.y * k; vz -= n.z * k; }
    const all = Math.hypot(vx, vy, vz), cap = all > C.most ? C.most / all : 1; P.vel = v(vx * cap, vy * cap + T.gravity * DT, vz * cap); /* He looks where he means to go, and swings back with his back to it. */ if (inp.mx || inp.mz) P.yaw += clamp(angDiff(yawOf(inp.mx, inp.mz), P.yaw), -7 * DT, 7 * DT); return true;
  }
  /** Through a crowd feet first: whoever is in his way goes the way he is going. */
  private kick(sp: number) {
    const s = this.s, P = s.player, K = T.chain.kick, W = P.air.swing!; if (sp < K.v) return; const f = { x: P.vel.x / sp, z: P.vel.z / sp };
    for (const e of s.fight.live()) {
      const x = e.p.x - P.p.x, y = P.p.y - e.p.y, z = e.p.z - P.p.z; if (W.met.includes(e.id) || e.state === 'held' || y > K.high || y < -1.2 || Math.hypot(x, z) > K.r + (e.common ? 0 : 0.4) || x * f.x + z * f.z < -0.3) continue; W.met.push(e.id);
      s.fight.smite(e, e.common ? { dmg: K.dmg, poise: 60, react: 'launch', push: sp * K.push } : { dmg: K.dmg, poise: K.poise, react: 'stagger', push: sp * K.push * 0.4 }, f); if (e.common) e.thrown = true; s.hitstop = Math.max(s.hitstop, 2);
    }
  }
  private off(vel: V3, fling: number) { const s = this.s, P = s.player, A = P.air; A.swing = null; A.leap = A.ready = true; A.hand = false; P.vel = vel; A.fling = fling; A.soar = 'kick'; P.t = 0; s.at('unhook'); if (Math.hypot(vel.x, vel.z) > 1) P.yaw = yawOf(vel.x, vel.z); }
}
