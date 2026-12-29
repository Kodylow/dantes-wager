import type { Solid } from '../../sim/types.ts';
import type { Build } from './parts.ts';
/** Every playable solid as authored. The level draws its own merged stone from this list, so the originals are left invisible. */
export const STONES: Solid[] = [];
/** Lies dressed as plain dull stone, as `x,z`: from the tenth ditch, where the fair stone is the true one. */
export const PLAIN = new Set<string>();
/** Crags shut the open end of every dike and bed: too high to climb, and set just outside the ground they close. */
function closeEnds(k: Build) {
  const deep = 5, r = (i: number) => Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1; let n = 0;
  for (const s of [...k.solids]) {
    if (s.h.x < 40 || s.h.z < 5 || s.h.y > 40 || s.yaw || s.skin === 'none') continue;
    const bed = s.skin === 'earth', top = s.c.y + s.h.y, z0 = s.c.z + s.h.z, len = s.h.z * 2, cuts = Math.max(2, Math.round(len / 7));
    for (const e of [-1, 1]) {
      const x = s.c.x + e * (s.h.x + deep / 2 - 0.1);
      if (k.solids.some(q => q !== s && !q.id.startsWith('end') && q.h.x < 40 && Math.abs(q.c.x - x) < q.h.x + 6 && Math.abs(q.c.z - s.c.z) < 6 && Math.abs(q.c.y + q.h.y - top) < 1.5 && (q.c.x - s.c.x) * e > s.h.x)) continue;     // the road goes on here
      for (let i = 0; i < cuts; i++, n++) { const w = len / cuts, h = bed ? 12.2 + r(n) * 2 : 12.5 + r(n) * 6; k.slab(x + e * r(n + 50) * 0.8, top + h, z0 - (i + 0.5) * w, deep + r(n + 90) * 1.5, w + 0.3, h + (bed ? 3 : 26), { id: `end${n}` }); }
    }
  }
}
export function dressStone(k: Build) {
  closeEnds(k);
  STONES.length = 0; PLAIN.clear(); for (const p of k.props) if (p.kind === 'malebolge:lie-plain') PLAIN.add(`${p.p.x},${p.p.z}`);
  for (const s of k.solids) { if (s.hidden || s.skin === 'none') continue; STONES.push({ ...s }); s.hidden = true; }
  k.prop('malebolge:stone', 0, 0, 0); k.prop('malebolge:vista', 0, 0, 0); k.prop('malebolge:sinks', 0, 0, 0);
}
