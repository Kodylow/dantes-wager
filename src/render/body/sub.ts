import { executionOf } from '../../sim/combat/executions.ts';
/** Seconds of the game that have passed since its last tick. In slow motion a tick is on the screen for several frames, and a body that moved only with ticks would stutter; the game writes this once a frame and the clips add it.
 *  `fin`: the same for a long finisher, whose own clock follows the game's a hair behind (a thirtieth of a second), so that a blow slows into its stop and out of it. */
export const SUB = { t: 0, fin: 0 };
/** How soon the picture's clock is with the game's, in real seconds. */ const TRAIL = 0.028;
let at = 0, whose: object | null = null;
/** Once a frame, before the bodies are posed. `dt`: real seconds. */
export function trail(p: { t: number; fin: { id: string } | null }, held: boolean, dt: number) {
  if (!p.fin || !executionOf(p.fin.id)) { whose = null; SUB.fin = SUB.t; return; } const now = p.t + (held ? 0 : SUB.t); if (whose !== p.fin) { whose = p.fin; at = now; } else if (dt > 0) at = Math.min(now, at + (now - at) * (1 - Math.exp(-dt / TRAIL))); SUB.fin = at - p.t;
}
