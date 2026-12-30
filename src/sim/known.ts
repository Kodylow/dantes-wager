import type { EnemySpawn } from './types.ts';
import type { Enemy } from './sim.ts';

/** What sort of foe this is, to him who meets it: its own name, or its guise, or one of the many, or its kind. */
export const typeOf = (s: Pick<EnemySpawn, 'kind' | 'name' | 'guise' | 'rank'>, common = s.rank === 'common'): string => s.name ?? s.guise ?? (common && s.kind === 'umbra' ? 'throng' : s.kind);
export const typeOfFoe = (e: Pick<Enemy, 'spawn' | 'common'>) => typeOf(e.spawn, !!e.common);

/** Whom he has met on the way down, and what he has killed. Neither his death nor a checkpoint takes it back; only a new story does. */
export class Known {
  readonly met: Set<string>; readonly slain: Set<string>;
  /** Told of every change, so that it can be written down. */ onChange: (() => void) | null = null;
  constructor(from: { met?: readonly string[]; slain?: readonly string[] } | null = null) { this.met = new Set(from?.met); this.slain = new Set(from?.slain); for (const x of this.slain) this.met.add(x); }
  /** True the first time only. */
  meet(type: string): boolean { if (this.met.has(type)) return false; this.met.add(type); this.onChange?.(); return true; }
  /** True for the first of its sort. Who has been killed has been met. */
  slay(type: string): boolean { if (this.slain.has(type)) return false; this.slain.add(type); this.met.add(type); this.onChange?.(); return true; }
  keep() { return { met: [...this.met], slain: [...this.slain] }; }
}
