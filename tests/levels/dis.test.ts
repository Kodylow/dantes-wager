import { describe, expect, it } from 'vitest';
import dis from '../../src/levels/dis.ts';
import { CENTRE } from '../../src/levels/dis/shape.ts';
import { trial } from '../../src/sim/guardians/trial.ts';
import { GuardedSim } from '../../src/sim/guardians/index.ts';
import poem from '../../content/poem/longfellow.json';

const flat = (s: string) => s.replace(/[“”"‘’'—–/-]/g, ' ').replace(/\s+/g, ' ').trim().toLowerCase();
describe('dis', () => {
  it('is finished under his wind and through the turn', () => { for (let s = 1; s <= 5; s++) { const r = trial(dis, s); expect(r.ok, JSON.stringify(r)).toBe(true); expect(r.beats.map(b => b[0])).toContain('turned'); } });
  it('quotes the poem truly in its hints', () => {
    for (const t of dis.triggers) for (const a of t.actions) if (a.do === 'hint') { const m = /“(.+)” \((\d+)\.(\d+)(?:–(\d+))?\)/.exec(a.text); if (m) expect(flat((poem as Record<string, string[]>)[m[2]].slice(+m[3] - 1, +(m[4] ?? m[3])).join(' '))).toContain(flat(m[1])); else expect(a.text).not.toMatch(/[“”]/); }
  });
  it('leaves the shelf where it was when the world turns over', () => { const s = dis.solids.find(q => q.id.startsWith('c:fell') && q.c.x === 0)!; expect(s.c.y).toBeCloseTo(CENTRE); });
  it('turns every stone near the centre onto its twin, so what is seen is solid before and after', () => {
    const near = dis.solids.filter(s => s.id.startsWith('c:'));
    for (const s of near) expect(near.some(t => Math.abs(t.c.x + s.c.x) < 1e-6 && Math.abs(t.c.y - (2 * CENTRE - s.c.y)) < 1e-6 && Math.abs(t.c.z - s.c.z) < 1e-6 && Math.abs(t.h.x - s.h.x) < 1e-6), s.id).toBe(true);
  });
  it('has lee from the wind along the whole lake', () => { const s = new GuardedSim(dis, 1); let run = 0, worst = 0; const g = s.guardians.all[0] as unknown as { spec: { gusts: { zone: { c: { z: number }; h: { z: number } } }[] } }; expect(g.spec.gusts.length).toBe(3);
    for (const r of dis.route.filter(p => p.p.z > 200)) { const lee = dis.solids.some(q => q.c.y + q.h.y > r.p.y + 1 && q.c.y - q.h.y < r.p.y + 1 && Math.abs(q.c.x - r.p.x) < q.h.x && r.p.z - q.c.z > 0 && r.p.z - q.c.z < 5 + q.h.z); if (lee) run = r.p.z; else worst = Math.max(worst, (run || 344) - r.p.z); } expect(worst).toBeLessThan(36); });
  it('bars the way past the centre until he has turned, and keeps the cave from catching anyone on the way down', () => {
    const s = new GuardedSim(dis, 1), turned = dis.triggers.find(t => t.id === 'turned')!; expect(turned.after).toBe('lucifer.turned');
    expect(s.world.ray({ x: 3, y: CENTRE + 2, z: 31 }, { x: 11, y: CENTRE + 2, z: 31 })).toBeLessThan(1); expect(s.world.ground(-50, 0, -40)).toBeNull();
    for (const a of turned.actions) if (a.do === 'switch') expect(a.on, a.id).toBe(a.id !== 'bar' && !a.id.startsWith('a:'));
  });
  it('lets the slow road over the spines be finished as well as the quick one on the rim', () => {
    const p = (mode: 'run' | 'climb', x: number, y: number, z: number) => ({ mode, p: { x, y, z }, r: 1.5 }), rim = dis.route.findIndex(q => q.p.x === 11.4 && q.p.z === 33), knee = dis.route.findIndex(q => q.p.x === -49 && q.p.z === 23); expect(rim).toBeGreaterThan(0); expect(knee).toBeGreaterThan(rim);
    const over = [p('run', 16, -46, 50), p('run', 8.6, -45.2, 58), p('climb', 4, -41, 58), p('run', -0.6, -43.5, 58), p('run', -4, -46, 58), p('run', -18, -46, 56), p('run', -34.8, -45.2, 50.3), p('climb', -38, -38.5, 47), p('run', -41.2, -42.25, 43.7), p('run', -43.6, -46, 41.3), p('run', -50, -46, 32)];
    const r = trial({ ...dis, route: [...dis.route.slice(0, rim), ...over, ...dis.route.slice(knee)] }, 1); expect(r.ok, JSON.stringify(r)).toBe(true);
  });
});
