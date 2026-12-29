import type { Enemy, Sim } from '../sim/sim.ts';
import { NO_INPUT, type Input, type V3 } from '../sim/types.ts';
import type { Kind } from '../sim/elements/matter.ts';
import { sinOf } from '../sim/arsenal/sins.ts';
import { angDiff, hdist, yawOf } from '../sim/math.ts';

const DOWN = new Set(['dead', 'dormant', 'kneel', 'broken', 'held', 'fall']);
/** A player who fights with what the place holds: takes up what answers the foe before him, throws it, catches what is thrown, and leaves the close work to the player it is given. */
export class Turner {
  private s: Sim; private hands: { think(): Input }; private n = 0; private want: Kind = 'fire'; private rest = 0; used: Partial<Record<string, number>> = {}; private had = false;
  constructor(sim: Sim, hands: { think(): Input }) { this.s = sim; this.hands = hands; }
  /** What this foe should be met with, given what already clings to it. */
  private choose(e: Enemy): Kind {
    const a = this.s.arsenal.ails.get(e.id); if (a?.has('frozen')) return 'earth'; if (a && a.amount('soaked') > 0.5) return 'ice';
    const by = sinOf(e.spawn)?.by ?? []; for (const k of ['water', 'earth', 'ice', 'fire'] as const) if (by.includes(k)) return k; return e.spawn.kind === 'brute' ? 'earth' : e.spawn.kind === 'umbra' && !e.spawn.guise && e.id.charCodeAt(e.id.length - 1) % 2 ? 'water' : 'fire';
  }
  think(): Input {
    const s = this.s, P = s.player, inp = { ...NO_INPUT, ...this.hands.think() }; this.n++; this.rest--; if (P.state === 'dead') return inp;
    const foes = s.enemies.filter(e => !DOWN.has(e.state) && Math.abs(e.p.y - P.p.y) < 3).sort((a, b) => hdist(a.p, P.p) - hdist(b.p, P.p)), near = foes[0], H = P.hand, held = !!H && (H.phase === 'take' || H.phase === 'hold');
    if (H && !this.had) this.used[H.element] = (this.used[H.element] ?? 0) + 1; this.had = !!H; if (!near) { return inp; } const d = hdist(near.p, P.p), to = (p: V3) => yawOf(p.x - P.p.x, p.z - P.p.z);
    if (held) {
      inp.hand = true; inp.look = to(near.p); inp.sprint = false; const clear = s.world.ray({ x: P.p.x, y: P.p.y + 1.3, z: P.p.z }, { x: near.p.x, y: near.p.y + 1.2, z: near.p.z }) >= 1;
      if (H!.phase === 'hold' && d < 2.4 && !inp.parry && !inp.dodge && near.state !== 'windup' && near.state !== 'strike') { const many = foes.filter(e => hdist(e.p, P.p) < 4.5).length > 1 && near.state === 'stagger'; inp.heavy = many && this.n % 2 === 0; inp.attack = !many && this.n % 2 === 0; }
      else if (H!.phase === 'hold' && clear && d < 13 && (H!.size >= (d > 6 ? 3 : 2) || d < 4.5 || H!.heat > 0.6)) { inp.hand = false; this.rest = 24; }
      else inp.attack = false; return inp;
    }
    const coming = s.matter.bodies.find(b => b.at === 'loose' && b.by !== 'hero' && b.by !== null && hdist(b.p, P.p) < 2.3 && b.v.x * (P.p.x - b.p.x) + b.v.z * (P.p.z - b.p.z) > 0);
    if (coming) { inp.look = to(coming.p); inp.hand = this.n % 2 === 0; inp.parry = inp.dodge = false; return inp; }
    if (d < (near.state === 'stagger' || near.state === 'down' ? 1.5 : 3.4) || this.rest > 0 || foes.some(e => (e.state === 'windup' || e.state === 'strike') && hdist(e.p, P.p) < 5)) return inp;
    this.want = this.choose(near); const from = s.matter.wells.filter(w => w.s.kind === this.want && w.m > 0.9).map(w => ({ p: w.s.p ?? { x: Math.max(w.s.zone!.c.x - w.s.zone!.h.x, Math.min(w.s.zone!.c.x + w.s.zone!.h.x, P.p.x)), y: 0, z: Math.max(w.s.zone!.c.z - w.s.zone!.h.z, Math.min(w.s.zone!.c.z + w.s.zone!.h.z, P.p.z)) } })).sort((a, b) => hdist(a.p, P.p) - hdist(b.p, P.p))[0];
    const here = s.matter.reach(P.p, from ? to(from.p) : s.gaze, 6.8, this.want, 'hero')[0]; if (here) { inp.look = to(here.p); inp.attack = inp.heavy = false; inp.hand = Math.abs(angDiff(s.gaze, inp.look)) < 0.4 && this.n % 2 === 0; return inp; }
    if (from && hdist(from.p, P.p) < 14 && !inp.parry && !inp.dodge) { const l = hdist(from.p, P.p) || 1; inp.mx = (from.p.x - P.p.x) / l; inp.mz = (from.p.z - P.p.z) / l; inp.sprint = l > 4; inp.attack = false; } return inp;
  }
}
