import { Bot } from '../../src/bot/bot.ts';
import type { Sim } from '../../src/sim/sim.ts';
import type { Input } from '../../src/sim/types.ts';
import { hdist } from '../../src/sim/math.ts';
import { heroMove, type HeroMoveId } from '../../src/sim/combat/moves.ts';

/** A player who fights with the chain of the gate and nothing else: he walks, guards and gets out of the way as the bot does, and strings its blows together as a man would who knows them. For films, and to see what the chain is worth. L: light, H: heavy, F: thrown at one who stands off. */
const PHRASES = ['LLLHH', 'LHLHH', 'HLLHH', 'LLHH', 'LLHLL'];
export class Warden {
  readonly bot: Bot; private s: Sim; private n = 0; private song = 0; private at = 0; private was: unknown = null; private aim = 0; private did: unknown = null; private wait = 0; /** Blows he has begun, by name. */ readonly used: Record<string, number> = {};
  constructor(s: Sim, seed = 1) { this.s = s; this.bot = new Bot(s, undefined, seed); }
  think(): Input {
    const s = this.s, P = s.player, W = s.warrior, i = this.bot.think(), A = P.act; this.n++; if (A && A !== this.was) { this.was = A; this.used[A.id] = (this.used[A.id] ?? 0) + 1; }
    if (P.weapon !== 'chain') { if (W.arms.includes('chain') && this.n % 24 === 0 && s.can('attack')) i.arm = true; return { ...i, attack: false, heavy: false }; }
    const near = s.fight.live().filter(e => e.state !== 'held' && e.state !== 'idle' && e.state !== 'dormant' && Math.abs(e.p.y - P.p.y) < 2), d = Math.min(99, ...near.map(e => hdist(e.p, P.p))); if (!near.length) { this.aim = 0; return i; }
    const own = !!A && A.id in { mill: 1, crash: 1 }; if ((i.parry || i.dodge) && !own) { this.at = 0; return { ...i, attack: false, heavy: false }; } i.attack = i.heavy = i.parry = i.dodge = false;
    if (this.aim > 0) { this.aim++; i.parry = this.aim < 26; i.attack = this.aim > 14 && this.aim < 20; if (this.aim > 40) this.aim = 0; return i; }
    const press = () => { const c = PHRASES[this.song]![this.at]!; if (c === 'H') i.heavy = true; else i.attack = true; if (++this.at >= PHRASES[this.song]!.length) { this.at = 0; this.song = (this.song + 1) % PHRASES.length; } };
    if (A) { const m = heroMove(A.id as HeroMoveId), c = PHRASES[this.song]![this.at]!; if (this.at && this.did !== A && A.t > (c === 'H' ? m.heavy : m.light) - 0.06) { this.did = A; if (A.id === 'mill' && !(s.fight.many(9) > 2 || near.some(e => !e.common))) this.at = 0; /* he does not leap at nobody */ else press(); } return i; }
    // He goes to where most of them are, and begins when they are round him.
    if (P.state !== 'ground' && P.state !== 'guard') return i; if (d > 5 && d < 11 && W.chain.phase === 'rest' && this.n % 70 === 0) { this.aim = 1; i.parry = true; return i; }
    if (d < 4 && (s.fight.many(5) > 3 || ++this.wait > 40)) { this.at = this.wait = 0; press(); } else { let x = 0, z = 0; for (const e of near) { const l = hdist(e.p, P.p); if (l < 16) { x += (e.p.x - P.p.x) / l / l; z += (e.p.z - P.p.z) / l / l; } } const l = Math.hypot(x, z); if (l > 0) { i.mx = x / l; i.mz = z / l; } } return i;
  }
}
