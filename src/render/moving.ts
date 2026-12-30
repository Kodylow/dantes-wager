import { Group } from 'three/webgpu';
import type { Sim } from '../sim/sim.ts';
import type { Level } from '../sim/types.ts';
import { buildSolids } from './stage.ts';

/** Solids that can move, open, crumble or appear: these cannot be merged into the static world. */
export function movingIds(l: Level): Set<string> {
  const ids = new Set(l.movers?.map(m => m.solid));
  for (const s of l.solids) if (s.off || s.lie) ids.add(s.id);
  for (const t of l.triggers) for (const a of t.actions) if (a.do === 'switch') ids.add(a.id);
  return ids;
}
/** Draws those solids where the simulation has them now, blended between ticks. */
export class Moving {
  root = new Group(); private parts = new Map<string, { g: Group; x: number; y: number; z: number }>();
  constructor(l: Level) {
    const ids = movingIds(l);
    for (const s of l.solids) if (ids.has(s.id) && s.skin !== 'none' && !s.hidden) { const g = buildSolids({ ...l, solids: [s] }, 1); g.traverse(o => { o.matrixAutoUpdate = true; }); this.root.add(g); this.parts.set(s.id, { g, ...s.c }); }
  }
  update(sim: Sim, k: number, time: number) {
    for (const [id, { g }] of this.parts) { g.visible = !sim.hidden.has(id); const c = sim.crumbling.get(id) ?? 0; g.position.set(Math.sin(time * 71) * 0.04 * c, Math.sin(time * 53) * 0.03 * c, Math.sin(time * 61) * 0.04 * c); }
    for (const m of sim.movers) { const p = this.parts.get(m.solid); if (p) { p.g.position.x += m.prev.x + (m.c.x - m.prev.x) * k - p.x; p.g.position.y += m.prev.y + (m.c.y - m.prev.y) * k - p.y; p.g.position.z += m.prev.z + (m.c.z - m.prev.z) * k - p.z; } }
  }
}
