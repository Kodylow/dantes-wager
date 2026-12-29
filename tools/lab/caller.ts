import { Bot } from '../../src/bot/bot.ts';
import type { Sim } from '../../src/sim/sim.ts';
import type { Input } from '../../src/sim/types.ts';
import { hdist } from '../../src/sim/math.ts';
import type { Going } from '../../src/sim/warrior/calling.ts';
import { SPECIALS, type SpecialId } from '../../src/sim/warrior/specials.ts';

/** A player who has mastered his specials: he fights as the bot does, calls one when enough of them are near, never the same twice, and answers each in time. For films. All are given to him. */
export class Caller {
  readonly bot: Bot; readonly log: string[] = []; private s: Sim; private turn = 0; private down = false; private rest = 0; private on: Going | null = null; private set: SpecialId[];
  constructor(s: Sim, set: SpecialId[], seed = 1) { this.s = s; this.set = set; this.bot = new Bot(s, undefined, seed); for (const p of ['lucia', 'fire', 'bulwark', 'hand'] as const) s.calling.prayers.add(p); s.warrior.forms.blade = s.warrior.forms.spear = s.warrior.forms.chain = 3; s.calling.wear(set.filter(x => x !== 'wrath')); }
  think(): Input {
    const s = this.s, C = s.calling, G = C.going, i = this.bot.think(), P = s.player, key = (id: SpecialId) => id === 'wrath' ? { judge: true } : { ask: C.slots.indexOf(id) + 1 }; i.judge = false; this.rest--; if (this.down) { this.down = false; return i; }
    if (G && G !== this.on) this.turn++; this.on = G; if (G) { this.rest = 40; if (G.open >= 0.03 && !G.answered && !G.spoilt) { this.log.push(`${s.time.toFixed(1)}:${G.id}!`); this.down = true; return { ...i, ...key(G.id) }; } return i; }
    const id = this.set[this.turn % this.set.length]!, reach = id === 'cast' ? 12 : id === 'hook' || id === 'wrath' ? 8 : 4.5, near = s.fight.live().filter(e => hdist(e.p, P.p) < reach).length;
    if (this.rest <= 0 && near >= 3 && C.able(id) && (SPECIALS[id].weapon ? s.can('attack') : P.state === 'ground')) { this.down = true; this.rest = 24; return { ...i, ...key(id), attack: false, heavy: false }; } return i;
  }
}
