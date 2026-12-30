/** The people of the first circle. None of them ever turns to look at you. */
import { Group, type Matrix4, Object3D } from 'three/webgpu';
import { APART, H, LAST, looks, pol, STAIR } from '../../../levels/limbo/castle.ts';
import { ORPHEUS } from '../../../levels/limbo/descent.ts';
import type { Rand } from './mass.ts';
import type { Tick } from '../types.ts';
import { strangers, WHO, type Who } from './shades.ts';
import { throng, type Stance } from '../../assets/throng.ts';

/** Whether they stand, stoop, sit, or are children. How each of them holds himself is dealt below. */
type Kind = 'stand' | 'bowed' | 'child' | 'seated';
const HOW: Record<Kind, Stance[]> = { stand: ['stand', 'lifted', 'grieving', 'stand', 'lifted'], bowed: ['bowed', 'bowed', 'kneeling', 'stand'], child: ['stand', 'lifted'], seated: ['seated'] };
interface Spot { x: number; y: number; z: number; yaw: number; s: number; k: Kind }
export function souls(rand: Rand): Group {
  const spots: Spot[] = [], put = (x: number, y: number, z: number, yaw: number, k: Kind = 'stand', s = 0.94 + rand() * 0.14) => spots.push({ x, y, z, yaw, s: k === 'child' ? s * 0.6 : s, k });
  // The forest of thick-crowded ghosts (4.66), parted only where the road runs. All of them face the light.
  const free = (x: number, z: number) => Math.abs(x) > 2.1 + Math.max(0, z - 236) * 0.8 && !(Math.abs(x - STAIR.x) < 5.5 && z > 180 && z < 200) && !(x < 1 && x > STAIR.x - 4 && z > 193 && z < 203) && !(Math.abs(z - 232) < 1 && Math.abs(x - 1) < 5.4) && !(Math.abs(z - 214) < 1 && Math.abs(x + 2) < 5.9);
  // They stand as they once lived, in households: the old one a little apart, one bent over another, children held close in front. "The crowds, which many were and great, of infants and of women and of men" (4.29-30).
  const clear = (x: number, z: number, d = 0.55) => free(x, z) && !spots.some(p => (p.x - x) ** 2 + (p.z - z) ** 2 < d * d);
  for (let i = 0; i < 4000 && spots.length < 510; i++) {
    const cx = (rand() + rand() - 1) * 56, cz = 187 + rand() * 60; if (!clear(cx, cz, 1.5)) continue; const home = Math.atan2(cx, cz), n = rand() < 0.3 ? 1 : 2 + Math.floor(rand() * rand() * 6);
    for (let j = 0; j < n; j++) { const q = rand() * 6.283, r = n === 1 ? 0 : 0.45 + rand() * 0.32 * n, x = cx + Math.sin(q) * r, z = cz + Math.cos(q) * r; if (!clear(x, z)) continue; const inward = Math.atan2(x - cx, z - cz), yaw = n > 1 && rand() < 0.4 ? inward : home + (rand() - 0.5) * 0.8, k = rand(); put(x, 0, z, yaw, k < 0.5 ? 'stand' : k < 0.78 ? 'bowed' : 'child', k < 0.78 ? 0.86 + rand() * 0.24 : 0.8 + rand() * 0.45);
      if (k < 0.5 && rand() < 0.35) { const f = 0.42, X = x - Math.sin(yaw) * f + Math.cos(yaw) * 0.12, Z = z - Math.cos(yaw) * f; if (free(X, Z)) put(X, 0, Z, yaw + Math.PI + (rand() - 0.5), 'child', 0.85 + rand() * 0.25); } }
  }
  for (let i = 0; i < 130; i++) { const a = 25 + rand() * 310, r = 178 + rand() * 26, p = pol(a, r); put(p.x, 0, p.z, a * Math.PI / 180 + (rand() - 0.5) * 0.6, rand() < 0.5 ? 'stand' : 'bowed'); }
  // In the courts, in ones and twos, keeping to the outer walls.
  for (let ring = 1; ring <= 6; ring++) for (let i = 0; i < 15 - ring; i++) {
    const a = rand() * 360, r = [0, 143.5, 122.5, 101, 81, 61.6, 41.5][ring], p = pol(a, r); if (looks.some(l => l.style !== 'terrace' && l.style !== 'wall' && Math.hypot(l.s.c.x - p.x, l.s.c.z - p.z) < Math.max(l.s.h.x, l.s.h.z) + 1.4 && Math.abs(l.s.c.y - H[ring]) < l.s.h.y + 3)) continue;
    if (ring === 5 && Math.abs(((a - 346) % 360 + 540) % 360 - 180) < 30) continue;
    const yaw = a * Math.PI / 180 + (rand() - 0.5) * 1.5; put(p.x, H[ring], p.z, yaw); if (rand() < 0.6) { const q = pol(a, r, 1.05); put(q.x, H[ring], q.z, yaw + 0.5, rand() < 0.4 ? 'bowed' : 'stand'); }
  }
  { const p = pol(ORPHEUS.a, ORPHEUS.r + 0.4, -0.3); put(p.x, ORPHEUS.y, p.z, ORPHEUS.a * Math.PI / 180 + Math.PI, 'seated', 1.05); }
  { const p = pol(APART.a, APART.r + 1.9, -0.9); put(p.x, APART.y, p.z, APART.a * Math.PI / 180 + Math.PI, 'seated', 1.05); } void LAST;
  // By the road, and among those alone in the courts, some are figures of another cutting: the seven of the summit, long before they came there.
  const carved = new Map<Who, Matrix4[]>(), o = new Object3D(), kept: Spot[] = []; for (const s of spots) {
    const road = s.z > 180 && Math.abs(s.x) < 13 && s.k !== 'child' && s.k !== 'seated', court = s.y > 1 && s.y < 60 && s.k === 'stand'; if (!(road && rand() < 0.42 || court && rand() < 0.4)) { kept.push(s); continue; }
    const w = WHO[Math.floor(rand() * WHO.length)]; o.position.set(s.x, s.y - 0.02, s.z); o.rotation.set((rand() - 0.5) * 0.05, s.yaw + Math.PI, (rand() - 0.5) * 0.05); o.scale.set(s.s, s.s * (0.95 + rand() * 0.08), s.s); if (w === 'master') { kept.push(s); continue; } o.updateMatrix(); carved.set(w, [...carved.get(w) ?? [], o.matrix.clone()]);
  }
  const old = strangers(carved), g = new Group(), crowd = throng(kept.map(s => { const how = HOW[s.k]; return { x: s.x, y: s.y - 0.02, z: s.z, yaw: s.yaw, size: s.s, pose: how[Math.floor(rand() * how.length)] }; }), { cloth: 0xd6cfc4, dark: 0x87838c, glow: 1.9, most: [9, 48] }); g.add(crowd, old);
  g.userData.ready = old.userData.ready; g.userData.tick = ((t, dt, sim, scene) => { (crowd.userData.tick as Tick | undefined)?.(t, dt, sim, scene); (old.userData.tick as Tick)(t, dt, sim, scene); }) satisfies Tick; return g;
}
