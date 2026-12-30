/** Living rock: the shelf where he comes down out of the thunder, and the crag of the one who sits "alone, apart" (4.129). The scanned cliffs are the Dark Wood's (PR 274), without its moss. */
import { type Group, Vector2, Vector3 } from 'three/webgpu';
import { looks } from '../../../levels/limbo/castle.ts';
import { tsl } from '../../post/nodes.ts';
import { Crags, loadCrags, type Slab } from '../wood/crags.ts';
import { gaze, open } from './view.ts';
import type { Rand } from './mass.ts';
import type { Tick } from '../types.ts';

export function verge(rand: Rand): Group {
  const own = looks.filter(l => l.style === 'verge' || l.style === 'apart'), crags = new Crags(own.map(l => ({ s: l.s, held: !!l.s.climb || l.s.h.x < 4, earth: false })), own.map(l => ({ s: l.s, form: '' })), () => -9, rand, { tint: [0.62, 0.66, 0.74], grey: 0.75, lit: tsl.float(0.7) });
  // Where it breaks through the earth of the shelf, thickest at the sides and at the brink, and never on his way.
  const beds: Slab[] = []; for (let i = 0; i < 46; i++) { const x = (rand() - 0.5) * 56, z = 281 + rand() ** 1.6 * 34; beds.push({ x, z, y: 12, gx: 0, gz: 0, s: 0.55 + rand() * 0.75, out: Math.abs(x) > 7 && z > 286 ? 0.2 + rand() * 0.25 : 0.07 }); }
  // The small tops are nothing but rock: slab against slab, a hand's breadth of relief, broken at the rim.
  for (const { s } of own) { if (s.h.x > 4.6) continue; const k = Math.min(0.52, Math.min(s.h.x, s.h.z) * 0.42), step = k * 1.7, nx = Math.max(1, Math.round((2 * s.h.x - k * 4.5) / step) + 1), nz = Math.max(1, Math.round((2 * s.h.z - k * 4.5) / step) + 1), c = Math.cos(s.yaw), n = Math.sin(s.yaw);
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const u = (nx > 1 ? i / (nx - 1) * 2 - 1 : 0) * Math.max(0, s.h.x - k * 2.5) + (rand() - 0.5) * 0.12, v = (nz > 1 ? j / (nz - 1) * 2 - 1 : 0) * Math.max(0, s.h.z - k * 2.5) + (rand() - 0.5) * 0.12; beds.push({ x: s.c.x + u * c + v * n, z: s.c.z - u * n + v * c, y: s.c.y + s.h.y, gx: 0, gz: 0, s: k * (0.9 + rand() * 0.15), out: 0.09 }); } }
  crags.lay(beds, rand); const g = crags.root, look = new Vector2(), { eye, dir } = gaze, was = new Vector3(1e6, 0, 0); let turn = 9, full = false; g.name = 'limbo:rock';
  g.userData.ready = loadCrags().then(s => { crags.fill(s); full = true; });
  const tick: Tick = () => {
    if (!full) return; g.visible = open.value < 0.5; if (!g.visible) return; // seen from above the whole castle, it is out in the dark
    const a = Math.atan2(dir.x, dir.z); if (eye.distanceToSquared(was) < 1 && Math.abs(a - turn) < 0.08) return; was.copy(eye); turn = a; look.set(dir.x, dir.z); if (look.lengthSq() > 1e-6) look.normalize(); crags.share(eye.x, eye.z, look, 0.45, 125, 1);
  };
  g.userData.tick = tick; return g;
}
