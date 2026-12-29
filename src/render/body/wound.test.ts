import { describe, expect, it } from 'vitest';
import { Wounds } from './wound.ts';

const F = 1 / 60;
describe('wounds', () => {
  it('throws the whole body within two frames, and holds it there while the game does', () => {
    const w = new Wounds(); w.take(0, 1, 'left', 1); w.step(F, true); const two = { ...w.step(F, true)! }; expect(two.bend).toBeGreaterThan(0.3); expect(two.nod).toBeGreaterThan(0.4); expect(two.twist).toBeLessThan(-0.4); expect(Math.max(...two.lift)).toBeGreaterThan(0.1);
    for (let i = 0; i < 9; i++) w.step(F, true); expect(w.step(F, true)!.bend).toBeCloseTo(two.bend);
  });
  it('comes to rest', () => { const w = new Wounds(); w.take(1, 0, 'right', 1); let j = w.step(F, false); for (let i = 0; i < 60; i++) j = w.step(F, false); expect(j).toBeNull(); });
  it('adds a second blow to the first', () => { const one = new Wounds(), two = new Wounds(); for (const w of [one, two]) { w.take(0, 1, 'left', 1); w.step(F, false); w.step(F, false); } two.take(0, 1, 'left', 1); one.step(F, false); two.step(F, false); one.step(F, false); two.step(F, false); expect(two.jar.bend).toBeGreaterThan(one.jar.bend + 0.3); });
});
