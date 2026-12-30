import { describe, expect, it } from 'vitest';
import { FOE, HERO, type Hit } from '../../sim/combat/moves.ts';
import { T } from '../../sim/tuning.ts';
import { along, bladeAt, glint, LEAD, PEAK, TAIL, through, weight, type Edge } from './path.ts';
const O = { x: 0, y: 0, z: 0 }, at = (h: Hit, u: number, yaw = 0): Edge => bladeAt(h, u, 0, 1, O, yaw, [0, 0, 0, 0, 0, 0]);
const hits = (way: string) => [...Object.values(HERO), ...Object.values(FOE.umbra)].flatMap(m => m.hits as readonly Hit[]).filter(h => h.way === way);
describe('the drawn swing', () => {
  it('travels the way the data says, seen by whoever holds it', () => {
    for (const h of hits('left')) expect(at(h, 0.1)[3]).toBeGreaterThan(at(h, 0.9)[3]);
    for (const h of hits('right')) expect(at(h, 0.1)[3]).toBeLessThan(at(h, 0.9)[3]);
    for (const h of hits('down')) expect(at(h, 0.2)[4]).toBeGreaterThan(at(h, 0.9)[4]);
    for (const h of hits('up')) expect(at(h, 0.1)[4]).toBeLessThan(at(h, 0.7)[4]);
    for (const h of hits('thrust')) expect(at(h, 0.1)[5]).toBeGreaterThan(at(h, 0.9)[5]);
  });
  it('is in front of the body, in the middle of its travel, on the tick it bites', () => {
    for (const m of Object.values(HERO)) for (const h of m.hits as readonly Hit[]) { const u = through(h, h.from); expect(u).toBeGreaterThan(0.4); expect(u).toBeLessThan(0.7); if (h.arc < 3) expect(at(h, u)[5]).toBeLessThan(0); }
    const h = HERO.light1.hits[0]; expect(through(h, h.from - LEAD - 0.01)).toBeLessThan(0); expect(through(h, h.to + TAIL + 0.01)).toBeGreaterThan(1);
  });
  it('never reaches further than the blow, nor under the floor', () => { for (const m of Object.values(HERO)) for (const h of m.hits as readonly Hit[]) for (let u = 0; u <= 1; u += 0.05) { const e = at(h, u, 1.1); expect(Math.hypot(e[3], e[5])).toBeLessThanOrEqual(h.reach); expect(e[4]).toBeGreaterThan(0); } });
  it('throws what it meets along the blow and away from the striker', () => { for (const w of ['left', 'right', 'down', 'up', 'thrust', 'round'] as const) expect(along(w, 0).z).toBeLessThan(0); expect(along('left', 0).x).toBeLessThan(0); expect(along('right', 0).x).toBeGreaterThan(0); });
});
describe('the tell', () => {
  it('is brightest when a press would work, for parry and for dodge', () => {
    for (const k of ['white', 'red'] as const) { let best = 0, when = 0; for (let l = 0; l < 1.2; l += 1 / 240) if (glint(l, k) > best) { best = glint(l, k); when = l; } expect(when).toBeCloseTo(PEAK, 1); expect(glint(0.7, k)).toBe(0); }
    expect(PEAK).toBeLessThan(T.parryWin); expect(PEAK).toBeLessThanOrEqual(T.fine); expect(PEAK).toBeGreaterThan(T.iFrom);
  });
});
it('weighs a gathered blow over a cut', () => { const w = (h: Hit) => weight(h.stop, h.push); expect(w(HERO.gathered.hits[0])).toBeGreaterThan(w(HERO.heavy.hits[0])); expect(w(HERO.heavy.hits[0])).toBeGreaterThan(w(HERO.light1.hits[0]) * 2); });
