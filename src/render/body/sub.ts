import { executionOf } from '../../sim/combat/executions.ts';
/** `t`: seconds that Dante's own clock has run on since the last tick, as his body shows it (see flow.ts). The lens of a long finisher adds them, so that it moves with him.
 *  `fin`: how far the picture of a long finisher is behind even that (a thirtieth of a second), so that a blow slows into its stop and out of it. Never above nought. The game writes both once a frame. */
export const SUB = { t: 0, fin: 0 };
/** How soon the picture's clock is with the game's, in real seconds. */ const TRAIL = 0.028;
let at = 0, whose: object | null = null;
/** Once a frame, after `t` is known and before the bodies are posed. `dt`: real seconds. */
export function trail(p: { t: number; fin: { id: string } | null }, dt: number) {
  if (!p.fin || !executionOf(p.fin.id)) { whose = null; SUB.fin = 0; return; } const now = p.t + SUB.t; if (whose !== p.fin) { whose = p.fin; at = now; } else if (dt > 0) at = Math.min(now, at + (now - at) * (1 - Math.exp(-dt / TRAIL))); SUB.fin = at - now;
}
