import type { Enemy, Sim } from './sim.ts';
import { T } from './tuning.ts';
import { clamp, fwd, yawOf } from './math.ts';

/** Main Force (7.27): "Rolling weights forward by main force of chest". A press of jump with a man under his feet spends it on the man: up and on he goes, and the man goes the other way. So he crosses a crowd from head to head, and never comes down till he likes. */
export class Force {
  private s: Sim; private last = ''; private since = 9; /** The man he is thrown at. */ private to = '';
  constructor(s: Sim) { this.s = s; }
  reset() { this.last = this.to = ''; this.since = 9; }
  tick(dt: number) {
    const s = this.s, P = s.player, F = T.force; this.since += dt; if (P.state === 'ground') this.last = ''; if (!this.to) return;
    // Men walk while he is in the air: he bends his fall to where the next one is, and has his body back when that one is gone or he has passed him.
    const e = s.enemies.find(q => q.id === this.to), drop = e ? P.p.y - e.p.y - this.tall(e) - 0.1 : 0; if (!e || P.state !== 'air' || !P.assisted || e.state === 'dead' || e.state === 'down' || e.state === 'held' || drop < -0.4) { this.to = ''; if (P.state === 'air') P.assisted = false; return; }
    const t = (P.vel.y + Math.sqrt(Math.max(0, P.vel.y ** 2 + 2 * T.gravity * Math.max(0, drop)))) / T.gravity; if (t < 0.06) return; const x = e.p.x - P.p.x, z = e.p.z - P.p.z, d = Math.hypot(x, z), v = Math.min(F.most, d / t), k = Math.min(1, F.bend * dt);
    if (d > 0.05) { P.vel.x += (x / d * v - P.vel.x) * k; P.vel.z += (z / d * v - P.vel.z) * k; }
  }
  /** Whom his feet would find: from the chest up to a little over the head, nearest to where he will be in a moment. */
  under(dx = 0, dz = 0): Enemy | null {
    const s = this.s, P = s.player, F = T.force; let best: Enemy | null = null, bs = Infinity;
    for (const e of s.enemies) {
      if (e.state === 'dead' || e.state === 'held' || e.state === 'down' || e.id === this.last && this.since < F.again) continue;
      const y = P.p.y - e.p.y, tall = this.tall(e); if (y < tall * F.chest || y > tall + F.over) continue;
      const x = e.p.x - P.p.x - P.vel.x * F.soon, z = e.p.z - P.p.z - P.vel.z * F.soon, d = Math.hypot(x, z), r = F.r + (e.spawn.kind === 'brute' ? 0.4 : 0); if (d > r) continue; const k = d - 0.4 * (x * dx + z * dz); if (k < bs) { bs = k; best = e; }
    }
    return best;
  }
  /** The speed that brings him down on the next head the way he leans, if there is one within a leap. */
  private next(off: Enemy, g: { x: number; z: number }): { x: number; z: number; id: string } | null {
    const s = this.s, P = s.player, F = T.force; let best: { x: number; z: number; id: string } | null = null, bs = Infinity;
    for (const e of s.enemies) {
      if (e === off || e.state === 'dead' || e.state === 'held' || e.state === 'down' || e.state === 'launch') continue; const drop = P.p.y + F.up - e.p.y - this.tall(e) - 0.1; if (drop < 0.3) continue;
      const t = Math.sqrt(2 * F.up / T.gravity) + Math.sqrt(2 * drop / T.gravity), x = e.p.x - P.p.x, z = e.p.z - P.p.z, d = Math.hypot(x, z); if (d < F.near || d / t > F.most) continue;
      const a = Math.acos(clamp((x * g.x + z * g.z) / d, -1, 1)); if (a > F.cone) continue; const k = a * 5 + Math.abs(d / t - F.on); if (k < bs && s.world.ray({ x: P.p.x, y: P.p.y + F.up, z: P.p.z }, { x: e.p.x, y: e.p.y + 1.6, z: e.p.z }) >= 0.98) { bs = k; best = { x: x / t, z: z / t, id: e.id }; }
    }
    return best;
  }
  private tall(e: Enemy) { return T.height * (e.spawn.kind === 'brute' ? 1.35 : e.spawn.kind === 'hound' ? 0.55 : 1); }
  /** The press is spent if there is somebody to spend it on. */
  press(dx: number, dz: number): boolean {
    const s = this.s, P = s.player, A = P.air, F = T.force; if (P.plunge || A.swing || A.stoop !== null || !s.has('force')) return false; const e = this.under(dx, dz); if (!e) return false;
    const h = Math.hypot(P.vel.x, P.vel.z), g = dx || dz ? { x: dx, z: dz } : h > 1 ? { x: P.vel.x / h, z: P.vel.z / h } : fwd(P.yaw), on = clamp(h, F.on, F.most);
    // Straight up off him, when nothing is asked: he may well mean to come down on the same man.
    const go = dx || dz || h > 3 ? on : 0, vy = Math.sqrt(2 * T.gravity * F.up), n = go ? this.next(e, g) : null; P.act = null; /* With another man that way he is thrown to come down on that one, and not a hand's breadth beside him. */ s.drop(n ? { x: n.x, y: vy, z: n.z } : { x: g.x * go, y: vy, z: g.z * go }, !!n); A.leap = A.ready = true; A.soar = 'kick'; P.t = n ? 0 : T.soar.free - F.free; if (n) P.yaw = yawOf(n.x, n.z); else if (go) P.yaw = yawOf(g.x, g.z); this.last = e.id; this.to = n?.id ?? ''; this.since = 0;
    const big = !e.common && e.spawn.kind === 'brute'; s.fight.smite(e, { dmg: F.dmg, poise: big ? F.poise : 60, react: big ? 'stagger' : 'down', push: big ? 1.5 : F.push }, { x: -g.x, z: -g.z }); if (e.common) e.thrown = true; s.hitstop = Math.max(s.hitstop, 2); s.at('spring'); return true;
  }
}
