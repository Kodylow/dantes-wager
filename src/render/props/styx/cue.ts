import type { OnScreen } from '../types.ts';
import type { Sim } from '../../../sim/sim.ts';
import { DT } from '../../../sim/math.ts';

/** Where the story stands: the shot on screen and the scenes already over. */
export class Cue {
  now: OnScreen | null = null; private sim: Sim | null = null;
  update(sim: Sim, scene: OnScreen | null) { this.sim = sim; this.now = scene; }
  get id() { return this.now?.id ?? ''; }
  get shot() { return this.now?.shot ?? -1; }
  get u() { return this.now?.u ?? 0; }
  /** Roughly how far down the lake the eye is. A scene can be far from where Dante stands. */
  get z() { const s: Record<string, number> = { 'styx.fen': -50, 'styx.sullen': -115, 'styx.phlegyas': -230, 'styx.argenti': -286, 'styx.kings': -98, 'styx.hymn': -158 }; return s[this.id] ?? (this.id ? -410 : this.sim?.player.p.z ?? 0); }
  /** How far the one sent from Heaven has walked up to the gate, from 0 to 1. The walls empty before him. */ get sent() { return this.sim?.rites.sent?.share ?? 0; }
  /** How much of the host on the walls has come down to fight, from 0 to 1. */ get down() { return this.sim?.horde.on ? Math.min(1, this.sim.horde.dead / 240) : this.seen('styx.furies') ? 1 : 0; }
  seen(id: string) { return this.sim?.seenScenes.has(id) ?? false; }
  /** Progress through shot `n` of a scene: 0 before it, 1 after it or once the scene is over. */
  at(id: string, n: number): number { return this.id === id ? this.shot > n ? 1 : this.shot < n ? 0 : this.u : this.seen(id) ? 1 : 0; }
}
export const ease = (u: number, a = 0, b = 1) => { const t = Math.min(1, Math.max(0, (u - a) / (b - a))); return t * t * (3 - 2 * t); };
/** How far between the last two ticks the picture stands, as for the player's body: things that move are blended by it. */
export const blender = () => { let tick = 0, lag = 0; return (dt: number, sim: Sim) => { lag = Math.min(1, Math.max(0, lag + dt / DT - (sim.tick - tick))); tick = sim.tick; return lag; }; };
