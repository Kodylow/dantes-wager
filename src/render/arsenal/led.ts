/** The chain in a blow, as it was simulated link by link in Blender (tools/blender/links.py) and led by the fist of the very recording his body plays. It is read by that body's own clock, so hand and chain cannot part.
 *  Between blows it is nobody's: the live line in strand.ts takes it over with the speed it had. */
import type { Player } from '../../sim/sim.ts';

import { heroMove } from '../../sim/combat/moves.ts';
import { BLOW_ACTS } from '../body/blows.ts';
import { mapped, takeAt } from '../body/takes.ts';
import { marksOf } from '../assets/index.ts';
import type { Led } from './strand.ts';

/** Where in the file a recording's chain begins, and how many pictures and points it has. */
interface Line { at: number; frames: number; points: number; fps: number }
let lines: Record<string, Line> = {}, data: Int16Array | null = null;
export const setChain = (l: Record<string, Line>, b: ArrayBuffer) => { lines = l; data = new Int16Array(b); };
const got: Led = { p: new Float32Array(0), n: 0 };

/** Where every point of the chain is now, about the man's own feet and facing as he does, in metres; or null, when it hangs free. */
export function ledBy(P: Player): Led | null {
  const A = P.act; if (!A || !data || P.state !== 'attack' && !(P.state === 'air' && P.sky)) return null; const act = BLOW_ACTS[`hero/${A.id}`]; if (!act) return null; const m = heroMove(A.id);
  // Past the moment at which the next blow might have begun, nothing more is asked of it.
  if (A.t > m.light + 0.03) return null; const k = act.takes[takeAt(act, A.t)]!, L = k.clip ? lines[k.clip] : undefined, M = k.clip ? marksOf(k.clip) : undefined; if (!L || !M) return null;
  const t = mapped(k, A.t, M); if (t === null) return null; const f = Math.max(0, Math.min(L.frames - 1.001, t * L.fps)), i = Math.floor(f), u = f - i, w = L.points * 3, a = L.at / 2 + i * w, b = a + w;
  if (got.p.length !== w) got.p = new Float32Array(w); got.n = L.points; for (let j = 0; j < w; j++) got.p[j] = (data[a + j]! + (data[b + j]! - data[a + j]!) * u) / 1000; return got;
}
/** The last of the chain, as an edge: a place two thirds of the way along it, and its end. For what follows a blade through the air and along the stone. */
export const TAIL_END = { on: false, e: [0, 0, 0, 0, 0, 0] as [number, number, number, number, number, number], tip: [0, 0, 0, 0, 0, 0] as [number, number, number, number, number, number] };
/** Metres before him at which a blow's end meets the ground, or null: it is a blade, and that is known elsewhere. */
export const lands = (id: string, reach: number): number | null => id === 'peel' || id === 'crash' ? reach - 0.2 : null;
