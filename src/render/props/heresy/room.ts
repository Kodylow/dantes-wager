/** There is room for 320 flames in all (`MAX` in elements/hearth.ts), and what comes last gets none. The field alone has fifteen hundred: it once took every place, and the braziers, the fire in his hand and the fire Farinata
 *  rises in were gone. So the field burns only where it is nearest, dying down towards the edge, and leaves the rest free; beyond that stand the painted ones. */
export const ROOM = 200;
export function nearest(lit: { at: { x: number; y: number; z: number }; f: { power: number; great?: boolean }; full: number; great: boolean; d: number }[], P: { x: number; y: number; z: number }) {
  for (const q of lit) q.d = Math.hypot(q.at.x - P.x, q.at.y - P.y, q.at.z - P.z); lit.sort((a, b) => a.d - b.d); let used = 0;
  for (const q of lit) { q.f.great = q.great && q.d < 32; used += q.f.great ? 4 : 1; q.f.power = used > ROOM ? 0 : q.full * Math.min(1, (ROOM - used) / 40 + 0.05); }
}
