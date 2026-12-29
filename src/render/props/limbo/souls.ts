/** The people of the first circle. None of them ever turns to look at you. */
import type { Group } from 'three/webgpu';
import { APART, H, LAST, SEAT, DAIS, looks, pol, STAIR } from '../../../levels/limbo/castle.ts';
import { ORPHEUS } from '../../../levels/limbo/descent.ts';
import type { Rand } from './mass.ts';
import { throng, type Stance } from '../../assets/throng.ts';

/** Whether they stand, stoop, sit, or are children. How each of them holds himself is dealt below. */
type Kind = 'stand' | 'bowed' | 'child' | 'seated';
const HOW: Record<Kind, Stance[]> = { stand: ['stand', 'lifted', 'grieving', 'stand', 'lifted'], bowed: ['bowed', 'bowed', 'kneeling', 'stand'], child: ['stand', 'lifted'], seated: ['seated'] };
interface Spot { x: number; y: number; z: number; yaw: number; s: number; k: Kind }
export function souls(rand: Rand): Group {
  const spots: Spot[] = [], put = (x: number, y: number, z: number, yaw: number, k: Kind = 'stand', s = 0.94 + rand() * 0.14) => spots.push({ x, y, z, yaw, s: k === 'child' ? s * 0.6 : s, k });
  // The forest of thick-crowded ghosts (4.66), parted only where the road runs. All of them face the light.
  const free = (x: number, z: number) => Math.abs(x) > 2.1 + Math.max(0, z - 236) * 0.8 && !(Math.abs(x - STAIR.x) < 5.5 && z > 180 && z < 200) && !(x < 1 && x > STAIR.x - 4 && z > 193 && z < 203) && !(Math.abs(z - 232) < 1 && Math.abs(x - 1) < 5.4) && !(Math.abs(z - 214) < 1 && Math.abs(x + 2) < 5.9);
  for (let i = 0; i < 1500 && spots.length < 470; i++) { const x = (rand() + rand() - 1) * 56, z = 187 + rand() * 60; if (!free(x, z)) continue; if (spots.some(p => (p.x - x) ** 2 + (p.z - z) ** 2 < 0.8)) continue; const q = rand(); put(x, 0, z, (rand() - 0.5) * 0.7 + Math.atan2(x, z) * 1, q < 0.52 ? 'stand' : q < 0.86 ? 'bowed' : 'child'); }
  for (let i = 0; i < 130; i++) { const a = 25 + rand() * 310, r = 178 + rand() * 26, p = pol(a, r); put(p.x, 0, p.z, a * Math.PI / 180 + (rand() - 0.5) * 0.6, rand() < 0.5 ? 'stand' : 'bowed'); }
  // In the courts, in ones and twos, keeping to the outer walls.
  for (let ring = 1; ring <= 6; ring++) for (let i = 0; i < 15 - ring; i++) {
    const a = rand() * 360, r = [0, 143.5, 122.5, 101, 81, 61.6, 41.5][ring], p = pol(a, r); if (looks.some(l => l.style !== 'terrace' && l.style !== 'wall' && Math.hypot(l.s.c.x - p.x, l.s.c.z - p.z) < Math.max(l.s.h.x, l.s.h.z) + 1.4 && Math.abs(l.s.c.y - H[ring]) < l.s.h.y + 3)) continue;
    if (ring === 5 && Math.abs(((a - 346) % 360 + 540) % 360 - 180) < 30) continue;
    const yaw = a * Math.PI / 180 + (rand() - 0.5) * 1.5; put(p.x, H[ring], p.z, yaw); if (rand() < 0.6) { const q = pol(a, r, 1.05); put(q.x, H[ring], q.z, yaw + 0.5, rand() < 0.4 ? 'bowed' : 'stand'); }
  }
  // The meadow: four companies, each on its dais, and between them others in slow groups.
  const S = H[7], place = (c: keyof typeof DAIS, out: number, t: number, turn: number, kind: Kind = 'stand', size = 1, up = 0) => { const p = pol(DAIS[c], SEAT.r + out, t); put(p.x, SEAT.y + up, p.z, DAIS[c] * Math.PI / 180 + turn, kind, size); };
  place('heroes', 1.1, 0.1, 0.2, 'stand', 1.02); place('heroes', 1, -1.1, -0.5, 'stand', 1.1); place('heroes', 1.3, 1.2, 0.7, 'stand', 1.08); place('heroes', 0.4, -1.9, 0.1, 'stand', 1.1);
  place('others', 1.6, 0, 0, 'seated', 1.05); place('others', 1.6, 1.05, 0.15, 'seated', 0.92); place('others', 1.5, -1.6, -0.5, 'stand', 1.08); place('others', 0.6, -2, 0.4, 'stand', 1.04);
  place('makers', 1.4, -1.1, -1.2); place('makers', 1.5, 1.1, 1.3); place('makers', 0.5, -1.7, -0.9, 'bowed'); place('makers', 0.6, 1.9, 1.1); place('makers', 2.1, 0.3, 2.9);
  place('family', 1.5, 0, 0, 'seated', 1.12, 0.26); place('family', 0.9, -1.35, -2.1); place('family', 0.9, 1.35, 2.1); place('family', 1.2, -2.5, -1.9, 'seated'); place('family', 1.2, 2.6, 1.2, 'stand'); place('family', -0.1, -2.7, -2.4, 'seated');
  for (const [a, r, n] of [[20, 7.5, 4], [84, 21.8, 3], [112, 22, 3], [160, 22, 3], [235, 14, 4], [282, 8, 3], [346, 21.8, 3], [100, 7.5, 3]]) for (let i = 0; i < n; i++) { const q = i / n * Math.PI * 2 + rand(), p = pol(a, r), x = p.x + Math.sin(q) * (0.9 + rand() * 0.4), z = p.z + Math.cos(q) * (0.9 + rand() * 0.4); put(x, S, z, q, rand() < 0.75 ? 'stand' : 'seated'); }
  { const p = pol(ORPHEUS.a, ORPHEUS.r + 0.4, -0.3); put(p.x, ORPHEUS.y, p.z, ORPHEUS.a * Math.PI / 180 + Math.PI, 'seated', 1.05); }
  { const p = pol(APART.a, APART.r + 1.9, -0.9); put(p.x, APART.y, p.z, APART.a * Math.PI / 180 + Math.PI, 'seated', 1.05); } void LAST;
  return throng(spots.map(s => { const how = HOW[s.k]; return { x: s.x, y: s.y - 0.02, z: s.z, yaw: s.yaw, size: s.s, pose: how[Math.floor(rand() * how.length)] }; }), { cloth: 0xc4c8d6, dark: 0x8d8c98, glow: 1.6 });
}
