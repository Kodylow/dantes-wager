import { Sim } from './sim.ts';
import arena from './guardians/arenas/charon.ts';
import { M, RUNGS } from './guardians/charon/plan.ts';

/** A fresh blade and the same safe landing every time, independent of the Journey. */
export function keelStart() {
  const kept = new Sim(arena, 1).keep()!;
  kept.p = [0, M.keel.y + 0.001, -4];
  kept.yaw = Math.PI / 2;
  kept.fired = ['aboard', 'charon.awake', 'charon.wake', 'said-cry', 'charon.deck', 'charon.rise',
    'charon.hull', 'cp-hull', 'said-vessel', 'charon.stave', 'charon.halves', 'cp-halves',
    'charon.over', 'charon.keel', 'cp-keel'];
  kept.seen = ['gate.fight-cry', 'gate.fight-vessel'];
  kept.guardians.charon = { phase: 'keel', cuts: 0, wounds: 0, best: RUNGS.length - 1, felled: true };
  return kept;
}

/** One attempt ends on the first wound or the guardian's victory cue.
 * Time stops at the player's last input, before the closing scene. */
export class KeelWager {
  get ticks() { return this.sheathed; }
  turns = 0;
  sheathed = 0;
  result: 'wound' | 'short' | 'won' | null = null;
  private last?: Sim['guardians']['events'];
  observe(s: Sim) {
    if (this.result) return;
    if (s.events.some(e => e.t === 'hurt' || e.t === 'death') || s.deaths) {
      this.result = 'wound';
      return;
    }
    if (this.last === s.guardians.events) return;
    this.last = s.guardians.events;
    for (const e of this.last) {
      if (e.id !== 'charon') continue;
      if (e.what === 'turned') this.turns++;
      if (e.what === 'vex-lower') this.sheathed = s.tick;
      if (e.what === 'won') this.result = this.turns >= 2 && this.sheathed ? 'won' : 'short';
    }
  }
  get marks() { return this.turns >= 2 ? '◆ ◆' : this.turns ? '◆ ◇' : '◇ ◇'; }
}
