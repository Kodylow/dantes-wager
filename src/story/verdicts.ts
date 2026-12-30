/** What Dante says as he ends a foe. The words are in content/verdicts.json: `text` is spoken, in the poem's own Italian or in the Latin of the Bible he read; `en` is shown, from Longfellow or the King James. `say` is `text` respelt for the voice (tools/voice).
 *  `Judge` says when: each line is begun so early that its last heavy word is out as the blow falls. Pure; it reads the sim and never changes it. */
import LINES from '../../content/verdicts.json';
import { executionOf, pace, type Execution } from '../sim/combat/executions.ts';
import type { Sim } from '../sim/sim.ts';
import TIMES from './verdicts.times.json';

export type VerdictId = keyof typeof LINES;
/** `ref` is a place in the poem; `verse` a place in Scripture; `prayer` one of the Church's own. `low`: under the breath, over the dead, and everything else gives way to it. */
export interface Words { text: string; say: string; en: string; ref?: [number, number, number]; verse?: string; prayer?: string; low?: true; for: string[] }
export const VERDICTS = LINES as unknown as Record<string, Words>;
/** For each: where it lies in public/assets/sound/dante.flac, its length, and the second at which its last heavy syllable rises. */
export const SPOKEN = TIMES as unknown as Record<string, [at: number, length: number, land: number]>;

/** The word is out this long before the steel is in: a sentence, then its execution. */
const LEAD = 0.16;
const TICK = 1 / 60;
/** Real seconds from second `t` of a finisher to the blow at `to`, with what is slowed and what is held counted in. It steps as the sim steps, for deep in slow motion one tick is a tenth of a second and more. */
export function wait(x: Execution, t: number, to: number): number {
  let n = 0, q = t; while (q < to) { n += TICK / pace(x, q); q += TICK; } for (const s of x.stops) if (s.at > t && s.at < to) n += s.ticks * TICK; return n;
}
export class Judge {
  private fin: object | null = null; private id = ''; private due = Infinity; private after = false; private rest = 0; private said: string[] = []; private left = 0; private t = -1; private held = 0;
  /** What is being said, or null. */ now: string | null = null;
  /** Of the lines that suit it, one that there is time for, and the one longest unheard. */
  private choose(says: readonly string[], room: number) { const l = says.filter(k => SPOKEN[k]), fit = l.filter(k => SPOKEN[k][2] + LEAD <= room), age = (k: string) => this.said.lastIndexOf(k); return (fit.length ? fit : l).sort((a, b) => age(a) - age(b))[0] ?? ''; }
  /** Call once a frame with its length in real seconds. Gives a line's id in the frame in which it should begin. */
  update(s: Sim, dt: number): string | null {
    if (this.now && (this.left -= dt) <= 0) this.now = null;
    const P = s.player, X = P.state === 'finish' ? P.fin : null, x = X ? executionOf(X.id) : null; if (s.cutscene || P.state === 'dead') { this.fin = null; this.id = ''; this.now = null; return null; }
    const v = x?.verdict; if (X && x && v && X !== this.fin) { this.fin = X; this.after = !!v.after || v.blow === undefined; this.rest = typeof v.after === 'number' ? v.after : 0.35; this.due = this.after ? x.kill : x.stops[v.blow!].at; this.id = this.choose(v.says, this.after ? Infinity : wait(x, P.t, this.due)); }
    if (!X) { this.fin = null; if (!this.after) this.id = ''; }
    if (!this.id) return null; const [, len, land] = SPOKEN[this.id];
    // Between two ticks the finisher stands still and time does not.
    this.held = P.t === this.t && s.hitstop <= 0 ? this.held + dt : 0; this.t = P.t;
    // Over the fallen, once it is still; or so early that the word is out as the blow falls, and a frame early rather than a frame late.
    if (this.after ? x && P.t < this.due + this.rest : wait(x!, P.t, this.due) + s.hitstop * TICK - this.held - dt / 2 > land + LEAD) return null;
    const id = this.id; this.id = ''; this.now = id; this.left = Math.max(len, 1.6) + 0.7; this.said = [...this.said.slice(-60), id]; return id;
  }
}
