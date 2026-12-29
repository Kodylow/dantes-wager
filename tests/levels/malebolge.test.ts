import poem from '../../content/poem/longfellow.json';
import { describe, expect, it } from 'vitest';
import malebolge from '../../src/levels/malebolge.ts';
import { dikeTop, dikeZ, DITCHES, lieId, LIES, STOLEN } from '../../src/levels/malebolge/layout.ts';
import { VENEDICO } from '../../src/levels/malebolge/east.ts';
import { CLEFT } from '../../src/levels/malebolge/west.ts';
import { GRAPPLED, MALEBRANCHE } from '../../src/levels/malebolge/chase.ts';
import { Sim } from '../../src/sim/sim.ts';
import { World } from '../../src/sim/world.ts';
import { EXPERT, NOVICE, play } from '../../src/bot/bot.ts';
import type { Level, RoutePoint, V3 } from '../../src/sim/types.ts';
import { at, SAFE, zone } from '../../src/levels/kit.ts';

const world = new World(malebolge.solids);
/** The same place, entered at `spawn` and left at the end of `route`, with nobody in it. */
const detour = (route: RoutePoint[]): Level => { const e = route[route.length - 1].p, a = route[0].p; return { ...malebolge, spawn: a, route: route.slice(1), enemies: [], strikes: [], triggers: [{ id: 'there', zone: zone(e.x, e.y + 1, e.z, 3, 3, 3), actions: [{ do: 'next', level: 'end' }] }] }; };
const go = (...p: [number, number, number, RoutePoint['mode']?][]): RoutePoint[] => p.map(([x, y, z, mode = 'run']) => ({ p: at(x, y, z), mode }));
const walk = (r: RoutePoint[]) => play(new Sim(detour(r), 1), EXPERT, 1, 90);

describe('malebolge', () => {
  it('is finished on 20 of 20 seeds', () => { for (let s = 1; s <= 20; s++) { const r = play(new Sim(malebolge, s), EXPERT, s); expect(r.ok, JSON.stringify(r)).toBe(true); } }, 90_000);
  it('is finished by a poor fighter', () => { for (let s = 1; s <= 5; s++) { const r = play(new Sim(malebolge, s), NOVICE, s); expect(r.ok, JSON.stringify(r)).toBe(true); } }, 60_000);
  it('lies only where a true way stands within a leap', () => {
    expect(LIES.length).toBeGreaterThan(8);
    for (const [x, y, z] of LIES) { const own = malebolge.solids.find(s => s.id === lieId(x, z))!; expect(own.lie, own.id).toBeDefined();
      expect(malebolge.solids.some(s => !s.lie && s.h.y < 40 && Math.abs(s.c.y + s.h.y - y) < 8 && Math.hypot(Math.max(0, Math.abs(s.c.x - x) - s.h.x), Math.max(0, Math.abs(s.c.z - z) - s.h.z)) < 7), own.id).toBe(true); }
  });
  it('lets the player who sees through the false exit go on without a fight', () => { const r = play(new Sim(malebolge, 3), EXPERT, 3); expect(r.ok).toBe(true); const e = malebolge.triggers.find(t => t.id === 'exit')!; expect(e.cleared).toBeUndefined(); expect(malebolge.triggers.find(t => t.id === 'false-exit')!.lie).toBe(true); });
  it('lets whoever survives a fall climb out of every bed', () => {
    for (const d of DITCHES) for (const [zs, top] of [[d.za, d.outer], [d.zb, d.inner]]) {
      if (!world.ground((d.x0 + d.x1) / 2, (d.za + d.zb) / 2, d.floor + 0.5)) { expect([2, 5]).toContain(d.n); continue; }
      if (d.n === 6) continue;                                                                    // left by the ruin
      const ribs = malebolge.solids.filter(s => s.climb && Math.abs(s.c.z - zs) < 2.5 && Math.abs(s.c.y + s.h.y - top) < 0.1); expect(ribs.length, `ditch ${d.n} at ${zs}`).toBeGreaterThan(0);
    }
  });
  it('can be left through the ribs after a fall', () => {
    for (const n of [1, 3, 4, 7, 8, 9, 10]) { const d = DITCHES[n - 1], rib = malebolge.solids.find(s => s.climb && s.h.x === 2 && Math.abs(s.c.z - (d.zb + 0.5)) < 0.01)!, x = rib.c.x;
      const r = walk(go([x, d.floor, d.zb + 6], [x, d.inner, d.zb - 0.5, 'climb'], [x, d.inner, d.zb - 4])); expect(r.ok, `ditch ${n} ${JSON.stringify(r)}`).toBe(true); }
  });
  it('has a way on from the three places where the playtest lab gave up', () => {
    for (const r of [go([-10, -28, -98], [-18, -28, -112], [-26, -28, -116], [-26, -20, -121.5, 'climb'], [-26, -12, -123.5, 'climb']), go([-274, -44, -281], [-262, -44, -286], [-245, -44, -287], [-242, -37.5, -294, 'climb']), go([-290, -40, -229], [-300, -40, -243], [-321, -39, -243])]) { const o = walk(r); expect(o.ok, JSON.stringify(o)).toBe(true); }
  });
  it('has a second road over the first ditch', () => expect(walk(go([0, 1.6, -14], [4.5, -1, -21], [8, -2.4, -26.5], [6, -3.4, -32], [6, -4, -40]))).toMatchObject({ ok: true }));
  it('hides Guido behind an honest climb', () => { const r = dikeTop(7); expect(walk(go([-309, r + 8.4, -323.5], [-313, r + 7, -329], [-318.6, r + 13, -334, 'climb'], [-324, r + 14, -330], [-329.4, r + 24, -329, 'climb']))).toMatchObject({ ok: true }); });
  it('gives the Malebranche the ground they ask for', () => {
    const { path, betray, ledge, foot } = MALEBRANCHE, len = (a: number, b: number) => path.slice(a, b).reduce((n, p, i) => n + Math.hypot(path[a + i + 1].x - p.x, path[a + i + 1].z - p.z), 0);
    for (let i = 1; i < path.length; i++) { const d = Math.hypot(path[i].x - path[i - 1].x, path[i].z - path[i - 1].z); expect(d, `leg ${i}`).toBeGreaterThan(5.5); expect(d, `leg ${i}`).toBeLessThan(14.6); expect(path[i].y - path[i - 1].y).toBeLessThan(1.1); }
    for (const p of path) expect(world.ground(p.x, p.z, p.y + 0.4)!.y, JSON.stringify(p)).toBeCloseTo(p.y, 1);
    expect(len(0, betray)).toBeGreaterThan(40); expect(len(0, betray)).toBeLessThan(60); expect(len(betray, path.length - 1)).toBeGreaterThan(150); expect(len(betray, path.length - 1)).toBeLessThan(260);
    expect(ledge.c.y - foot.y).toBeGreaterThan(15); expect(dikeZ(5) - foot.z).toBeGreaterThan(10);
  });
  it('quotes the poem when two of the Ten go into the pitch', () => {
    const lines = (poem as unknown as Record<string, string[]>)['22'].slice(139, 141).join(' ');
    expect(lines.replace(/[^\w ]/g, '').toLowerCase()).toContain(GRAPPLED.replace(/[^\w ]/g, '').toLowerCase());
  });
  it('quotes Venedico', () => { const words = (t: string) => t.replace(/[^\w ]/g, '').toLowerCase(); expect(words((poem as unknown as Record<string, string[]>)['18'][51])).toContain(words(VENEDICO)); });
  it('carries whoever goes with the files, both ways, faster than they can run', () => {
    const lane = (from: V3, to: V3) => { const e = { ...malebolge, spawn: from, route: [{ p: to, mode: 'run' as const }], enemies: [], strikes: [], guardians: [], triggers: [{ id: 'there', zone: zone(to.x, to.y + 1, to.z, 3, 3, 9), actions: [{ do: 'next' as const, level: 'end' }] }] }; return play(new Sim(e, 1), EXPERT, 1, 90).time; };
    const y = DITCHES[0].floor; for (const [a, b, z] of [[-10, 24, -14.5], [28, -30, -28]]) expect(lane(at(a, y, z), at(b, y, z))).toBeLessThan(lane(at(b, y, z), at(a, y, z)) * 0.55);
  });
  it('parts the ninth floor by less than a leap, over a footing that catches', () => {
    expect(CLEFT * 2).toBeLessThan(SAFE.gap); const s = new Sim(malebolge, 1), halves = ['floor-1', 'floor1'].map(id => malebolge.solids.find(q => q.id === id)!), seam = (halves[0].c.x + halves[1].c.x) / 2, top = halves[0].c.y + halves[0].h.y;
    const low = world.ground(seam, halves[0].c.z, top - halves[0].h.y * 2 - 0.05); expect(top - low!.y).toBeLessThan(SAFE.drop); expect(halves.every(q => q.climb)).toBe(true); expect(s.movers.filter(m => m.solid.startsWith('floor')).every(m => !m.on)).toBe(true);
  });
  it('wakes the Malebranche at the truce and leaves them behind at the rim', () => {
    const s = new Sim(malebolge, 1), r = play(s, EXPERT, 1); expect(r.ok).toBe(true);
    for (const f of ['awake', 'betrayed', 'bank', 'won']) expect(s.guardians.has(`malebranche.${f}`), f).toBe(true);
    expect(s.seenScenes.has('malebolge-rim')).toBe(true);
  });
  it('moves the stolen stones so that each pair always has exactly one true stone', () => {
    const s = new Sim(malebolge, 1), pairs = STOLEN.map(([id, x, , z]) => [id, lieId(x, z)]), sound = () => pairs.filter(([t, l]) => s.isOn(t) !== s.isOn(l)).length;
    expect(sound()).toBe(pairs.length); const rows = new Map<number, number>(), count = () => { rows.clear(); for (const [id, x] of STOLEN) rows.set(x, (rows.get(x) ?? 0) + (s.isOn(id) ? 1 : 0)); return [...rows.values()]; };
    expect(count().every(n => n === 1)).toBe(true); const before = STOLEN.map(([id]) => s.isOn(id)); for (const t of malebolge.triggers.filter(t => t.id.startsWith('theft'))) for (const a of t.actions) if (a.do === 'switch') { if (a.on) (s as any).off.delete(a.id); else (s as any).off.add(a.id); }
    expect(sound()).toBe(pairs.length); expect(count().every(n => n === 1)).toBe(true); expect(STOLEN.filter(([id], i) => s.isOn(id) !== before[i]).length).toBeGreaterThanOrEqual(4);
  });
});
