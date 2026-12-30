import type { OnScreen } from '../types.ts';
import type { Sim } from '../../../sim/sim.ts';
import { DT } from '../../../sim/math.ts';
import { SCENES } from '../../../story/index.ts';
import { BLAST } from '../../../story/styx.ts';
import { shotLength } from '../../cine/film.ts';

/** Where the story stands: the shot on screen and the scenes already over. */
export class Cue {
  now: OnScreen | null = null; private sim: Sim | null = null;
  update(sim: Sim, scene: OnScreen | null) { this.sim = sim; this.now = scene; }
  get id() { return this.now?.id ?? ''; }
  get shot() { return this.now?.shot ?? -1; }
  get u() { return this.now?.u ?? 0; }
  /** How long the act on screen lasts, over all its pictures but those cut in while it stands still, and how many seconds of it are gone. */
  get length() { let secs = 0, share = 0; for (const s of SCENES[this.id]?.shots.filter((x, i) => Math.floor(x.cue?.[0] ?? i) === this.shot) ?? []) { const w = s.cue ? s.cue[1] - s.cue[0] : 1; if (w > 0.01) { secs += shotLength(s); share += w; } } return share ? secs / share : 1; }
  get secs() { return this.u * this.length; }
  /** Metres from the tip of the rod that the light has run through the iron, before the gate goes. */
  get crack() { return this.id !== 'styx.opened' ? 0 : this.shot === BLAST.shot - 1 ? Math.max(0, this.secs - this.length * 0.7) * 0.9 : this.shot === BLAST.shot ? 1.2 + 15 * ease(this.secs, 0, BLAST.at) ** 1.6 : 0; }
  /** Seconds since the gate of Dis went; below nought before that, 99 long after. The shot from inside sees the same moment again, slower. */
  get blast() { if (this.id !== 'styx.opened') return this.seen('styx.opened') ? 99 : -1; const n = this.shot - BLAST.shot; return n < 0 ? -1 : n === 0 ? this.secs - BLAST.at : n === 1 ? this.secs - 0.25 : n === 2 ? 0.12 + this.secs * 0.55 : n === 3 ? 6 + this.secs : n === 4 ? 12 + this.secs : 99; }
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
