/** The way to a man who stands further off than a blow's own step: he runs it on his feet, and only then does the blow begin. So the steel always lands as long after the blow begins as it was made to, and nobody crosses four metres in a tenth of a second. While he is on his way he is simply on the ground: he can parry, dodge, jump or turn back at any moment. */
import type { Enemy, Sim } from '../sim.ts';
import { DT, clamp, fwd, hdist, turn, yawOf } from '../math.ts';
import { T } from '../tuning.ts';
import { heroMove, type HeroMoveId } from './moves.ts';
import type { ArmsMove } from '../arsenal/types.ts';

export class Close {
  private s: Sim; /** The blow at the end of the way, whom it is for, and how long he has been going. */ on: { id: HeroMoveId; foe: string; t: number } | null = null;
  constructor(s: Sim) { this.s = s; }
  /** Metres from him to where he stands when `id` meets `e`. */
  gap(id: HeroMoveId, e: Enemy) { return hdist(e.p, this.s.player.p) - this.s.breeds.rolls.keeps(e) - T.enemy[e.spawn.kind].r - ((heroMove(id) as ArmsMove).keep ?? T.stand + T.nearer - (this.s.warrior.armed === 'blade' ? T.nearer : 0)); }
  /** What the blow's own step covers at the pace of a man. */
  private own(id: HeroMoveId) { const m = heroMove(id); return Math.max(T.close.least, T.close.v * T.close.share * (Math.min(m.go.to, m.hits[0].from) - m.go.from)); }
  /** He sets off, unless the man is near enough to be struck from here. */
  sets(id: HeroMoveId, e: Enemy | null) {
    const s = this.s, P = s.player; if (!e || P.state === 'air' || e.state === 'launch' || this.gap(id, e) <= this.own(id)) return false;
    P.act = null; P.ask = null; s.set('ground'); this.on = { id, foe: e.id, t: 0 }; return true;
  }
  /** One tick of the way. True while he is on it. `dx`, `dz`: where the stick leans. */
  step(dx: number, dz: number) {
    const C = this.on, s = this.s, P = s.player; if (!C) return false; const e = s.fight.foe(C.foe); C.t += DT;
    if (!e || e.state === 'launch' || e.state === 'held') { this.on = null; return false; }
    const x = e.p.x - P.p.x, z = e.p.z - P.p.z, d = Math.hypot(x, z) || 1; if ((dx * x + dz * z) / d < T.close.back) { this.on = null; return false; }
    P.yaw = turn(P.yaw, yawOf(x, z), T.close.turn * DT);
    if (this.gap(C.id, e) <= this.own(C.id) || C.t > T.close.most) { this.on = null; s.fight.play(C.id, e); if (P.act) P.act.ran = true; s.keeps(heroMove(C.id).light); return true; }
    s.keeps(0);
    const f = fwd(yawOf(x, z)), rest = Math.max(0, this.gap(C.id, e) - this.own(C.id)), v = Math.min(T.close.v, Math.sqrt(T.close.into ** 2 + 2 * T.close.ease * rest) /* he gathers himself for the blow as he comes near */, Math.max(T.close.from, P.vel.x * f.x + P.vel.z * f.z) + T.close.accel * DT), k = clamp(DT * 16, 0, 1), side = P.vel.x * f.z - P.vel.z * f.x;
    P.vel.x = f.x * v + f.z * side * (1 - k); P.vel.z = f.z * v - f.x * side * (1 - k); s.brink(f); return true;
  }
}
