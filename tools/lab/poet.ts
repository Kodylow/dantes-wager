import { Bot } from '../../src/bot/bot.ts';
import type { Sim } from '../../src/sim/sim.ts';
import type { Input } from '../../src/sim/types.ts';
import { hdist } from '../../src/sim/math.ts';
import type { Voice } from '../../src/sim/warrior/canto.ts';

/** A player who fights in rhyme: he walks, guards and gets out of the way as the bot does, but chooses every blow by the measure, and so uses all three weapons. For films, and to prove that a whole canto can be made in a real fight. */
export class Poet {
  readonly bot: Bot; private s: Sim; private n = 0; private held = 0; private rest = 0; private was = 0; private turn = 0;
  /** What he sings when he is free to choose. */
  songs: Voice[] = ['blade:strike', 'blade:strong', 'spear:far', 'chain:strike', 'chain:strong', 'chain:far', 'spear:strike', 'spear:strong'];
  constructor(s: Sim, seed = 1) { this.s = s; this.bot = new Bot(s, undefined, seed); }
  private pick(): Voice {
    const w = this.s.warrior.canto.want, L = this.s.warrior.canto.lines, has = this.s.warrior.forms, S = this.songs.filter(v => has[v.split(':')[0] as 'blade'] > 0); if (w && 'like' in w && w.like !== 'hand') return w.like;
    if (L.length !== this.was) { this.was = L.length; this.turn++; } for (let k = 0; k < S.length; k++) { const v = S[(this.turn + k) % S.length]!; if (!(w && 'unlike' in w && w.unlike === v)) return v; } return S[0]!;
  }
  think(): Input {
    const s = this.s, P = s.player, i = this.bot.think(), W = s.warrior; this.n++; this.rest--; if (!s.inCombat || !s.can('attack')) { this.held = 0; return i; } const near = s.fight.live().filter(e => e.state !== 'held' && e.state !== 'idle' && e.state !== 'dormant'), d = Math.min(99, ...near.map(e => hdist(e.p, P.p)));
    if (i.parry || i.dodge || i.jump || i.interact) { this.held = 0; return { ...i, attack: false, heavy: false }; } i.attack = i.heavy = false; if (W.spear.phase === 'home' || this.rest > 0) return i;
    const v = this.pick(), [w, how] = v.split(':') as ['blade' | 'spear' | 'chain', string], out = w === 'spear' && W.spear.phase === 'stuck';
    if (P.weapon !== w) { this.held = 0; const A = W.arms, k = (A.indexOf(w) - A.indexOf(P.weapon) + A.length) % A.length; if (how === 'strike' || how === 'strong' || d > 2.4 || this.n % 24 === 0) { if (k === 1) i.arm = true; else i.armBack = true; this.rest = 9; } return i; }
    if (how === 'far' || out) { if (d > 13) return i; this.held++; i.parry = true; if (this.held > 26 && this.held % 8 === 0) i.attack = true; if (this.held > 90) this.held = 0; return i; }
    this.held = 0; if (d < (w === 'chain' ? 4 : w === 'spear' ? 3 : 2.6) && this.n % 5 === 0) { if (how === 'strong') i.heavy = true; else i.attack = true; } return i;
  }
}
