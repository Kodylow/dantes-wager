/** The fight in the air: up with the foe he has thrown, cuts that hold them both there, from one to the next, and down on top of him. A weapon answers it with four moves (`skyOf`). */
import type { Enemy, Sim } from '../sim.ts';
import { DT, clamp, fwd, hdist, turn, yawOf } from '../math.ts';
import { T } from '../tuning.ts';
import { heroMove, type HeroMoveId } from './moves.ts';
import type { WeaponId } from '../arsenal/types.ts';

/** While he fights up there. `foe`: whom he is with; `cuts`: made on this one; `leaps`: from one to the next; `hang`: seconds for which he falls slowly; `go`: seconds on his way to a foe, or null. */
export interface Aloft { foe: string | null; cuts: number; leaps: number; hang: number; go: number | null }
/** What each weapon does up there. `chain`: the light blows, of which the last sends them off; `smash`: heavy. `gap`: how far from his man he fights, `leap`: how far off the next may be. `hauls`: the next one is drawn to him while he goes to meet him. */
export interface SkySet { chain: readonly HeroMoveId[]; smash: HeroMoveId; gap?: number; leap?: number; hauls?: boolean }
const BLADE: SkySet = { chain: ['sky1', 'sky2', 'sky3'], smash: 'smash' };
/** The triangle has three cuts; the line two thrusts, along it, and a third that nails him to the ground; the circle three rings and one stood on end. */
export const SKYSETS: Record<WeaponId, SkySet> = {
  blade: BLADE,
  spear: { chain: ['skewer1', 'skewer2'], smash: 'pin', gap: 1.9 },
  chain: { chain: ['airring1', 'airring2', 'airring3'], smash: 'aircrash', gap: 2.2, leap: 9, hauls: true },
};
const OF = new Map<HeroMoveId, SkySet>(Object.values(SKYSETS).flatMap(k => [...k.chain, k.smash].map(m => [m, k] as const)));
/** Whom he can leap to and cut up there. */
export const airborne = (e: Enemy) => e.state === 'launch' && e.spawn.kind !== 'brute';

export class Sky {
  private s: Sim;
  constructor(s: Sim) { this.s = s; }
  private get set(): SkySet { return SKYSETS[this.s.warrior.armed]; }
  private speed(up: number, g: number) { return Math.sqrt(2 * g * Math.max(0, up)); }

  /** A rising cut has met somebody and he has not let go of the button, or he jumps: he goes up with him. */
  rises(holding: boolean, jump: boolean): boolean {
    const s = this.s, P = s.player, A = P.act; if (!A || !A.met || !holding && !jump) return false; const h = heroMove(A.id).hits[0]; if (h.way !== 'up' || h.react !== 'launch' || A.t < h.to || A.t > h.to + T.sky.after) return false;
    const up = s.enemies.filter(e => airborne(e) && hdist(e.p, P.p) < (this.set.gap ?? T.sky.gap) + 1.65 && e.vy > 0); if (!up.length) return false;
    const room = Math.min(T.sky.high, s.world.ceiling(P.p.x, P.p.z, P.p.y + 1) - P.p.y - T.height - 0.3); if (room < 1.2) return false;
    const first = up.find(e => e.id === A.foe) ?? up.sort((a, b) => hdist(a.p, P.p) - hdist(b.p, P.p))[0]!; const f = fwd(P.yaw);
    // The one he is after rises before him, the others to either side and not all to one height.
    up.forEach((e, i) => { e.vy = this.speed(room * (e === first ? 1 : i % 2 ? 1.12 : 0.86), T.lift.g); e.push.x *= 0.4; e.push.z *= 0.4; if (e === first) return; const side = (e.p.x - first.p.x) * -f.z + (e.p.z - first.p.z) * f.x < 0 ? -1 : 1; e.push.x += -f.z * side * T.sky.apart; e.push.z += f.x * side * T.sky.apart; });
    P.act = null; s.set('air'); P.assisted = P.plunge = false; P.vel = { x: f.x * 0.6, y: this.speed(room, T.gravity), z: f.z * 0.6 }; P.p.y += 0.02; P.sky = { foe: first.id, cuts: 0, leaps: 0, hang: 0, go: null }; s.at('soar'); return true;
  }
  /** Whoever is off the ground and within reach of a leap, the one he leans toward first. */
  private next(dx: number, dz: number, but: string | null): Enemy | null {
    const s = this.s, P = s.player, stick = !!(dx || dz), f = stick ? { x: dx, z: dz } : fwd(P.yaw); let best: Enemy | null = null, bs = Infinity;
    for (const e of s.fight.live()) {
      const d = hdist(e.p, P.p), y = e.p.y - P.p.y; if (!airborne(e) || d > (this.set.leap ?? T.sky.leap) || Math.abs(y) > 3 || e.id === but || e.p.y < this.floor(e) + 0.25 && e.vy < 0) continue;
      // Not out over a drop, and not through a wall.
      if (this.floor(e) < P.p.y - 7 || d > 1.7 && s.world.ray({ ...P.p, y: P.p.y + 1.2 }, { ...e.p, y: e.p.y + 1.2 }) < 1) continue;
      const k = d + Math.abs(y) * 0.5 - (stick && d > 0.1 ? ((e.p.x - P.p.x) * f.x + (e.p.z - P.p.z) * f.z) / d * 6 : 0) - (e.id === P.sky?.foe ? stick ? 0.5 : 1.5 : 0); if (k < bs) { bs = k; best = e; }
    }
    return best;
  }
  private floor(e: Enemy) { return this.s.world.ground(e.p.x, e.p.z, e.p.y + 0.3, 0.05)?.y ?? -Infinity; }
  /** One tick in the air. True: his body is this fight's, not the jump's. */
  step(dx: number, dz: number, buf: { attack: number; heavy: number }): boolean {
    const s = this.s, P = s.player; if (P.plunge || P.assisted) return false; let S = P.sky, A = S ? P.act : null; if (S) S.hang = Math.max(0, S.hang - DT);
    const heavy = buf.heavy > 0, light = !heavy && buf.attack > 0, m = A ? heroMove(A.id) : null; let C = this.set;
    if ((heavy || light) && P.air.dash <= 0 && s.can('attack') && (!A || S!.go === null && A.t >= (heavy ? m!.heavy : m!.light))) {
      const spent = !!S && S.cuts >= C.chain.length, e = this.next(dx, dz, light && spent ? S!.foe : null), other = !!e && !!S && e.id !== S.foe;
      if (e && (heavy || !other && !spent || !S || S.leaps < T.sky.leaps)) {
        buf.attack = buf.heavy = 0; if (!S) S = P.sky = { foe: null, cuts: 0, leaps: 0, hang: 0, go: null }; if (other) { S.cuts = 0; S.leaps++; } S.foe = e.id; const id = heavy ? C.smash : C.chain[S.cuts++]!;
        const far = hdist(e.p, P.p) > (C.gap ?? T.sky.gap) + 0.5 || Math.abs(e.p.y - P.p.y) > 0.9; S.go = far ? 0 : null; S.hang = T.sky.hang; P.vel.y = clamp(P.vel.y, T.sky.pop, T.sky.pop * 1.6); if (e.vy < 0) { e.vy = 0; } e.float = T.sky.hang;
        P.air.hand = false; if (S.go !== null && C.hauls) s.warrior.haul(e); s.warrior.press(heavy); s.fight.aloftBlow(id, e); A = P.act; if (S.go !== null) s.at('dash');
      } else if (S && light) buf.attack = 0; // nobody left up here to cut
    }
    if (!S || !A) return false; C = OF.get(A.id) ?? C; const near = C.gap ?? T.sky.gap, e = s.fight.foe(S.foe), d = e ? hdist(e.p, P.p) : 0; if (e) P.yaw = turn(P.yaw, yawOf(e.p.x - P.p.x, e.p.z - P.p.z), 24 * DT);
    if (S.go !== null) { // on his way, blade back
      S.go += DT; S.hang = T.sky.hang; const y = e ? e.p.y - P.p.y : 0, gap = d - near, l = Math.hypot(gap, y);
      if (!e || !airborne(e) || S.go > 0.4 || l < 0.35) { S.go = null; P.vel.x *= 0.15; P.vel.z *= 0.15; P.vel.y = T.sky.pop; }
      else { const v = Math.min(T.sky.fast, l / DT) / (l || 1) * (C.hauls ? 0.5 : 1); e.float = T.sky.hang; /* They meet half way. */ if (C.hauls) { e.push.x = -(e.p.x - P.p.x) / (d || 1) * gap * v; e.push.z = -(e.p.z - P.p.z) / (d || 1) * gap * v; e.vy = -y * v; } P.vel = { x: (e.p.x - P.p.x) / (d || 1) * gap * v, y: y * v, z: (e.p.z - P.p.z) / (d || 1) * gap * v }; return true; }
    }
    const M = heroMove(A.id), last = M.hits[M.hits.length - 1]!, smash = A.id === C.smash; A.t += DT;
    if (e && airborne(e) && A.t < last.from) { const k = clamp((d - near) * 9, -4, 8); P.vel.x = (e.p.x - P.p.x) / (d || 1) * k; P.vel.z = (e.p.z - P.p.z) / (d || 1) * k; S.hang = Math.max(S.hang, 0.05); } else { P.vel.x *= 0.88; P.vel.z *= 0.88; }
    const h = M.hits[A.n]; if (h && A.t >= h.from) {
      s.fight.cut(h); if (A.struck.length) P.air.ready = true; /* a cut that meets gives him back his dash */ for (const id of A.struck) { const o = s.fight.foe(id); if (!o) continue; if (smash) { o.state = 'launch'; o.vy = -T.sky.down; o.float = 0; o.push.x = o.push.z = 0; o.lifted = 99; o.crash = true; if (A.id === 'pin' && o === e) s.warrior.nail(o); } else if (airborne(o) && A.id !== C.chain[C.chain.length - 1]) { o.vy = clamp(T.sky.pop + (P.p.y - 0.12 - o.p.y) * 4, -1, 4); /* breast to breast */ o.float = T.sky.hang; o.push.x *= 0.3; o.push.z *= 0.3; } }
      if (A.t >= h.to) { A.n++; A.struck = []; }
    }
    // He goes down after him.
    if (smash && A.n >= M.hits.length) { P.act = null; P.sky = null; P.plunge = true; P.vel = { x: 0, y: -T.plunge, z: 0 }; return true; }
    if (A.t >= M.dur) P.act = null; return true;
  }
}
