import { describe, expect, test } from 'vitest';
import { LEVELS } from '../src/levels/index.ts';
import { HERE, RIM, type Furnished } from '../src/levels/springs.ts';
import type { Spring } from '../src/sim/elements/matter.ts';
/** Whatever the hand can take has to stand on something, clear of walls, where the picture shows it. */
describe.each(Object.keys(HERE) as Furnished[])('what the hand finds in %s', id => {
  const l = LEVELS[id], solids = l.solids.filter(s => !s.id.startsWith('stand-')), all: Spring[] = HERE[id];
  const local = (s: typeof solids[number], x: number, z: number) => { const dx = x - s.c.x, dz = z - s.c.z, c = Math.cos(s.yaw), n = Math.sin(s.yaw); return [Math.abs(dx * c - dz * n) - s.h.x, Math.abs(dx * n + dz * c) - s.h.z]; };
  test.each(all.filter(s => s.p).map(s => [s.id, s] as const))('%s stands on the floor, out of every wall', (_, s) => {
    const y = s.p!.y - (s.kind === 'fire' ? RIM : 0), under = solids.filter(q => Math.max(...local(q, s.p!.x, s.p!.z)) < -0.3 && Math.abs(q.c.y + q.h.y - y) < 0.12); expect(under.length, 'a floor').toBeGreaterThan(0);
    const inside = solids.filter(q => Math.max(...local(q, s.p!.x, s.p!.z)) < 0.45 && q.c.y + q.h.y > y + 0.15 && q.c.y - q.h.y < y + 1.8); expect(inside.map(q => q.id), 'nothing in the way').toEqual([]);
  });
  test('it is nobody’s first footing', () => { for (const s of all) if (s.p) for (const e of l.enemies) expect(Math.hypot(e.p.x - s.p.x, e.p.z - s.p.z) > 1.2 || Math.abs(e.p.y - s.p.y) > 3, `${s.id} ${e.id}`).toBe(true); });
});
