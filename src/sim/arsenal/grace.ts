import type { Power } from './types.ts';
import type { IreBand } from '../types.ts';

/** Grace is given, never earned by the blow. It comes to someone who stands, or who spares; waiting and killing bring none.
 *  Sorcery is punished in this very Hell (20.115-123), so every power is a prayer, and in wrath none is answered. */
export const G = {
  max: 100, start: 0,
  /** A parry; a last-moment dodge; sparing a broken foe. */
  parry: 9, evade: 3, spare: 34,
  /** Sparing: how long the hand must be held out, and how near. */
  hand: { secs: 1.1, reach: 2.2 },
} as const;
export type Answer = 'given' | 'wrath' | 'dread' | 'short';
export class Grace {
  have: number = G.start; known = new Set<string>();
  /** `dread`: the fallen angels' shadow is on him, and nothing comes. */
  gain(what: 'parry' | 'evade' | 'spare', dread = false) { if (!dread) this.have = Math.min(G.max, this.have + G[what]); }
  ask(p: Power, band: IreBand, dread = false): Answer {
    if (band === 'wrath') return 'wrath'; if (dread) return 'dread'; if (this.have < p.cost) return 'short';
    this.have -= p.cost; return 'given';
  }
}
