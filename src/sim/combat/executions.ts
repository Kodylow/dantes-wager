/** Long finishers, as data: what happens when, what stops, what slows, what comes off, what is said over it, and where the lens stands. The sim takes `dur`, `kill`, `gap`, `stops` and `end` from here;
 *  `render/fight/execution.ts` plays the rest for any entry, so the end of a great foe can be one more file in `executions/`. Pure: no three.js, no clock, no dice of its own. */
import { EXECUTIONS, type ExecutionId } from './executions/index.ts';
import type { Execution, When } from './executions/types.ts';
import type { SinId } from '../arsenal/sins.ts';
import type { FoeKind } from './moves.ts';
export { eyes } from './executions/types.ts';
export { EXECUTIONS, executionOf, LONG, type ExecutionId } from './executions/index.ts';
export type { Beat, BeatKind, Execution, Lens, P3, Shot, Verdict, When } from './executions/types.ts';

/** What the moment offers. `recent`: the long ones before, the latest last. `chance`: the sim's own seeded number. */
export interface Moment { kind: FoeKind; /** One of the many: worth so long only as the reward of a streak, and not often. */ common: boolean; /** Metres of clear floor about the foe. */ room: number; /** 0 to 3. */ tier: number; has: ReadonlySet<When>; /** Foes still standing near, this one not counted. */ others: number; recent: readonly string[]; /** What it is guilty of. */ sin?: SinId; /** Who it is, if it is anyone. */ name?: string; /** Metres to the stone, and to the drop, behind the foe, if there are any. */ wall?: number; edge?: number; /** Seconds since the last one. */ since: number; chance: () => number }
/** How far the foe may be moved so that the place fits. */
export const SLIDE = 0.8;
const LIST = Object.entries(EXECUTIONS) as [ExecutionId, Execution][];
/** Those that fit here and now. */
export const fitting = (m: Pick<Moment, 'kind' | 'room' | 'tier' | 'has' | 'wall' | 'edge' | 'sin' | 'name'>, list: readonly [string, Execution][] = LIST) => list.filter(([, e]) => { const w = e.when ?? []; return e.on.includes(m.kind) && (!e.named || e.named === m.name) && (!e.sin || !!m.sin && e.sin.includes(m.sin)) && e.room <= m.room && (e.tier ?? 0) <= m.tier && w.every(x => m.has.has(x)) && (['wall', 'edge'] as const).every(x => e[x] === undefined || m[x] !== undefined && Math.abs(m[x]! - e[x]!) <= SLIDE) && (!e.second || m.has.has('pair')) && (['behind', 'lying', 'unaware'] as const).every(x => !m.has.has(x) || w.includes(x)); });
/** Which one, or null for a short finisher. One of the many gets one only as the crown of a streak. The last of a crowd gets one, unless there was one just now; in the thick of it they are rare, for nobody wants the fight taken from him. What the place offers is taken before what could be done anywhere, and what was seen lately comes last. */
export function pick(m: Moment, list: readonly [string, Execution][] = LIST): ExecutionId | null {
  const own = m.name && fitting(m, list).find(([, e]) => e.named === m.name); if (own) return own[0] as ExecutionId;
  if (m.common && (m.tier < 1 || m.since < 26 - 2 * m.tier)) return null; const fit = fitting(m, list); if (!fit.length) return null; const last = m.recent[m.recent.length - 1]; let from = fit.filter(([id]) => id !== last); if (!from.length) { if (m.since < 40) return null; from = fit; }
  const want = m.common ? 0.4 + m.tier * 0.15 : m.others === 0 ? m.since > 45 ? 1 : 0.25 : m.since < 15 ? 0 : Math.min(0.85, 0.3 + m.tier * 0.15 + (m.kind === 'brute' ? 0.3 : 0) - Math.min(0.2, m.others * 0.04)); if (m.chance() >= want) return null;
  const weight = ([id, e]: readonly [string, Execution]) => (1 + 2 * (e.when?.length ?? 0) + (e.sin ? 3 : 0)) * (m.recent.slice(-5).includes(id) ? 0.15 : 1); let r = m.chance() * from.reduce((n, e) => n + weight(e), 0); for (const e of from) if ((r -= weight(e)) < 0) return e[0] as ExecutionId; return from[from.length - 1][0] as ExecutionId;
}
/** Share of full speed at second `t` of an execution. It eases in and out: a clock that steps is seen as a picture that sticks. */
const INTO = 0.05, OUT = 0.12, soft = (x: number) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
export function pace(e: Execution, t: number): number {
  let r = 1; for (const b of e.beats) if (b.slow && t > b.at && t < b.at + b.slow[1] + OUT) r = Math.min(r, 1 - (1 - b.slow[0]) * Math.min(soft((t - b.at) / INTO), soft((b.at + b.slow[1] + OUT - t) / OUT))); return r;
}
