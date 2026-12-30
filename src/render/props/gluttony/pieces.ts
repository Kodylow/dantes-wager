import { Group, type Matrix4 } from 'three/webgpu';
import level from '../../../levels/gluttony.ts';
import { G } from '../../../levels/gluttony/plan.ts';
import { Copies, has, stood, type Dress } from '../pieces.ts';

type Spot = { x: number; z: number; yaw: number; s: number };
const onRoad = level.route.map(q => q.p).filter(q => q.y < 3 && q.y > -1);
/** How far from the way through the mire: what lies there is only seen, so nobody may have to wade through it. */
const off = (x: number, z: number) => { let d = Infinity; for (let i = 1; i < onRoad.length; i++) { const a = onRoad[i - 1]!, b = onRoad[i]!, u = b.x - a.x, w = b.z - a.z, t = Math.max(0, Math.min(1, ((x - a.x) * u + (z - a.z) * w) / (u * u + w * w || 1))); d = Math.min(d, Math.hypot(a.x + u * t - x, a.z + w * t - z)); } return d; };
const clear = (x: number, z: number, r: number) => !level.solids.some(s => !s.id.startsWith('mire') && s.c.y - s.h.y < 2 && s.c.y + s.h.y > -0.6 && Math.abs(s.c.x - x) < s.h.x + r && Math.abs(s.c.z - z) < s.h.z + r);

const WET: Dress = { grey: 0.25, tint: [0.62, 0.62, 0.6], rough: 0.75, grain: 0.9 }, BONE: Dress = { grey: 0.35, tint: [1, 1, 0.95], rough: 0.8 };
/** What the drain has left in the mire, and the kennel at the end of the nave: grown figures, set down wherever nobody has to walk. */
export function pieces(r: () => number): Group {
  const g = new Group(), lie: Spot[] = [], N = G.nave;
  for (let i = 0; i < 900 && lie.length < 64; i++) { const x = (r() * 2 - 1) * 31, z = -47 - r() * 228, s = 0.7 + r() * 0.8; if (off(x, z) > 2 + s * 2 && clear(x, z, s * 1.5) && !lie.some(q => Math.hypot(q.x - x, q.z - z) < 5)) lie.push({ x, z, yaw: r() * 6.283, s }); }
  const heaps = (k: number): Matrix4[] => lie.filter((_, i) => i % 2 === k).map(q => stood(k ? 'heap-b' : 'heap-a', [q.x, -0.16, q.z], [4.6 * q.s, 0.9 * q.s, 3.2 * q.s], q.yaw));
  if (has('heap-a', 'heap-b')) g.add(new Copies('heap-a', heaps(0), WET, 14, false), new Copies('heap-b', heaps(1), WET, 14, false));
  if (has('bones')) { const at = lie.filter((_, i) => i % 3 === 0).map(q => stood('bones', [q.x + Math.sin(q.yaw) * 0.5 * q.s, 0.32 * q.s, q.z + Math.cos(q.yaw) * 0.5 * q.s], [2.1 * q.s, 0.6 * q.s, 1.6 * q.s], q.yaw * 2.3));
    // And what he has done with, about the door of his kennel.
    for (const [x, z, s, yaw] of [[-9.6, -19.4, 1.2, 0.4], [3.4, -22, 1.4, 2.1], [-12.2, -23, 1.5, 4], [6.2, -24.2, 1.1, 5.2], [19, -23.5, 1.4, 1], [-22, -20, 1.3, 3.1], [22.5, 6, 1.2, 0.2], [-23, 11, 1.4, 2.6]] as const) at.push(stood('bones', [N.x + x, N.y - 0.04, N.z + z], [2.3 * s, 0.62 * s, 1.8 * s], yaw)); g.add(new Copies('bones', at, BONE, 12, false)); }
  if (has('kennel')) { const K = G.kennel; g.add(new Copies('kennel', [stood('kennel', [K.x, N.y - 0.1, K.z], [K.wide, K.high, K.deep], 0)], { grey: 0.45, tint: [1.15, 1.2, 1.2], foot: 0.9, grain: 1.2 }, 26)); }
  return g;
}
