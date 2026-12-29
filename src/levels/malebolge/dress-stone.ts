import type { Solid } from '../../sim/types.ts';
import { DEPTH, DITCH, dikeTop, dikeZ } from './layout.ts';
import type { Build } from './parts.ts';
/** Every playable solid as authored. The level draws its own merged stone from this list, so the originals are left invisible. */
export const STONES: Solid[] = [];
/** Masonry that rises, sinks or slides. */
export const MOVED: Solid[] = [];
/** Those of them that wait far below until they are called. */
export const RISES = new Set<string>();
/** Lies dressed as plain dull stone, as `x,z`: from the tenth ditch, where the fair stone is the true one. */
export const PLAIN = new Set<string>();
/** The slope of the pendent rock (23.43-45): ten small steps to the foot, one tongue of rock to the eye. Its middle, at the height and the edge of the dike it hangs from. */
export const PENDENT = { x: -290, y: dikeTop(5), z: dikeZ(5) - 7 };
const hangs = (s: Solid) => Math.abs(s.h.z - 0.475) < 1e-6 && Math.abs(s.c.x - PENDENT.x) < 1 && s.c.z < PENDENT.z && s.c.z > PENDENT.z - 9;
/** One unbroken cliff along the side of a strip: its inner face stands at `x` and it goes back toward `e`. `floor` lists what it stands on, outermost first. */
export interface Cliff { x: number; e: number; floor: { z0: number; z1: number; y: number }[]; deep: number }
export const CLIFFS: Cliff[] = []; export const ENDS: Solid[] = [];
/** Least height of the cliff at `z`: over any dike beside it, by more than anyone can climb. */
export const crest = (z: number) => 12 - 4 * Math.min(10, Math.max(0, Math.floor((-6 - z + 14.5) / 44)));
/** Cliffs shut the open sides of every dike and bed, just outside the ground they close. A dike that carries the road on is left open. */
function closeEnds(k: Build) {
  CLIFFS.length = ENDS.length = 0; const ground = k.solids.filter(s => s.h.x >= 40 && s.h.z >= 5 && s.h.y <= 40 && !s.yaw && s.skin !== 'none').map(s => ({ c: s.c, h: s.h, of: s as Solid | null })).concat(k.spans.map(s => ({ ...s, of: null }))).sort((a, b) => b.c.z - a.c.z);
  for (const e of [-1, 1]) for (const s of ground) {
    const x = s.c.x + e * s.h.x, top = s.c.y + s.h.y, z0 = s.c.z + s.h.z, z1 = s.c.z - s.h.z;
    if (k.solids.some(q => q !== s.of && s.of && q.h.x < 40 && Math.abs(q.c.x - x) < q.h.x + 8 && Math.abs(q.c.z - s.c.z) < 6 && Math.abs(q.c.y + q.h.y - top) < 1.5 && (q.c.x - s.c.x) * e > s.h.x)) continue;     // the road goes on here
    const last = CLIFFS.find(c => c.e === e && Math.abs(c.x - x) < 1 && c.floor[c.floor.length - 1].z1 - z0 < DITCH + 1);
    if (!last) { CLIFFS.push({ x, e, floor: [{ z0, z1, y: top }], deep: z0 > 0 ? 14 : 6 }); continue; }
    const f = last.floor, gap = f[f.length - 1].z1; if (gap - z0 > 1) f.push({ z0: gap, z1: z0, y: top - DEPTH + 8 });                  // over the pitch and the filth, which have no bed
    f.push({ z0, z1, y: top });
  }
  for (const [i, c] of CLIFFS.entries()) for (const [j, f] of c.floor.entries()) {
    const top = crest(Math.min(f.z0, f.z1 + 1) - 0.01) + 4, low = f.y - 6;
    ENDS.push(k.slab(c.x + c.e * (c.deep / 2 - 0.1), top, (f.z0 + f.z1) / 2, c.deep, f.z0 - f.z1 + 1, top - low, { id: `end${i}-${j}` }));
  }
}
export function dressStone(k: Build) {
  closeEnds(k);
  STONES.length = 0; PLAIN.clear(); for (const p of k.props) if (p.kind === 'malebolge:lie-plain') PLAIN.add(`${p.p.x},${p.p.z}`);
  const live = new Set(k.movers.map(m => m.solid));                          // what moves is drawn by the game, where it is
  for (const s of k.solids) { if (live.has(s.id) || s.hidden || s.skin === 'none') continue; if (!ENDS.includes(s) && !hangs(s)) STONES.push({ ...s }); s.hidden = true; }
  RISES.clear(); for (const m of k.movers) if (m.path.some(q => q.y > 15)) RISES.add(m.solid);
  MOVED.length = 0; for (const s of k.solids) if (live.has(s.id) && s.skin === 'masonry') MOVED.push({ ...s });
  k.prop('malebolge:stone', 0, 0, 0); k.prop('malebolge:vista', 0, 0, 0); k.prop('malebolge:sinks', 0, 0, 0);
}
