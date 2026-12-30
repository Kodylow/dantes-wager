import type { SimEvent } from '../types.ts';
import { PART } from '../../levels/order.ts';

/** What a deed can be measured by. The first kind add up over every visit to a canto. The second are the best he has done at one go. The third are sets of things met: each counts once, ever. */
export type Sum = 'felled' | 'many' | 'finish' | 'parry' | 'evade' | 'spare' | 'answered' | 'wrath' | 'place' | 'above' | 'dive' | 'returned';
export type Best = 'streak' | 'unhurt' | 'unfallen' | 'ways' | 'breath';
export type Met = 'scene' | 'heard' | 'end' | 'learn';
export const SUMS: readonly Sum[] = ['felled', 'many', 'finish', 'parry', 'evade', 'spare', 'answered', 'wrath', 'place', 'above', 'dive', 'returned'];
export const BESTS: readonly Best[] = ['streak', 'unhurt', 'unfallen', 'ways', 'breath'];
export type Tick = { by: Sum; n: 1 } | { by: Best; n: number } | { by: Met; id: string };
/** Seconds that count as one breath. */
export const BREATH = 9;
/** Killed by the place itself or by what he took up from it, not by the edge. */
const PLACE = new Set(['cast', 'burn', 'slam', 'ledge', 'brute']);

/** What the count needs to know of the game beyond its events. */
export interface Look { time: number; /** Is this foe one of the many? */ common(id: string): boolean; /** Has he come back for him? */ back(id: string): boolean }
/** Turns what happens into counts. It only reads: it never changes the game, and the same play always gives the same counts. */
export class Count {
  private unhurt = 0; private unfallen = 0; private moves = new Set<string>(); private dead: number[] = [];
  read(e: SimEvent, s: Look): Tick[] {
    switch (e.t) {
      case 'kill': {
        // Not his: one of the many shot by others, or lost to its own side. His own carry the streak.
        if (!e.streak) return []; const out: Tick[] = [{ by: s.common(e.target) ? 'many' : 'felled', n: 1 }], m = e.move ?? '';
        if (m === 'finish') out.push({ by: 'finish', n: 1 }); if (m === 'takedown') out.push({ by: 'above', n: 1 }); if (PLACE.has(m)) out.push({ by: 'place', n: 1 }); if (s.back(e.target)) out.push({ by: 'returned', n: 1 });
        this.moves.add(m); this.dead = this.dead.filter(t => t > s.time - BREATH); this.dead.push(s.time);
        out.push({ by: 'streak', n: e.streak }, { by: 'ways', n: this.moves.size }, { by: 'breath', n: this.dead.length }, { by: 'unhurt', n: ++this.unhurt }); return out;
      }
      case 'hurt': if (e.by) this.unhurt = 0; return [];
      case 'death': this.unhurt = this.unfallen = 0; return [];
      case 'checkpoint': return [{ by: 'unfallen', n: ++this.unfallen }];
      case 'parry': case 'evade': case 'dive': return [{ by: e.t, n: 1 }];
      case 'spare': return [{ by: 'spare', n: 1 }];
      case 'answered': return e.left <= 0 ? [{ by: 'answered', n: 1 }] : [];
      case 'doom': return e.phase === 'let' ? [{ by: 'wrath', n: 1 }] : [];
      case 'talk': case 'cutscene': return [{ by: 'scene', id: e.id }];
      case 'next': return e.on || e.level in PART ? [] : [{ by: 'end', id: 'end' }];
      default: return [];
    }
  }
}
