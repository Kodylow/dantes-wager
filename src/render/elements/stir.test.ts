import { describe, expect, it } from 'vitest';
import { CELL, N, Stir } from './stir.ts';

const cell = (s: Stir, x: number, z: number) => { const f = s.frame.value; return Math.round((z - f.y) / CELL - 0.5) * N + Math.round((x - f.x) / CELL - 0.5); };
describe('mist that is walked through', () => {
  it('opens where a man has gone, stays where nobody has, and closes again', () => {
    const s = new Stir(); s.follow(0, 0); for (let i = 0; i < 60; i++) { s.push(-2 + i / 15, 0, 4, 0, 0.35, 0.3); s.step(1 / 60); }
    expect(s.d[cell(s, 1, 0)]).toBeLessThan(0.6); expect(s.d[cell(s, 0, 7)]).toBeGreaterThan(0.97); for (let i = 0; i < 1800; i++) s.step(1 / 60); expect(s.d[cell(s, 1, 0)]).toBeGreaterThan(0.9);
  });
  it('is driven off on all sides by a fall, and stays a number', () => {
    const s = new Stir(); s.follow(0, 0); s.fall(0, 0, 0.7, 2.5); for (let i = 0; i < 6; i++) s.step(1 / 60); expect(s.u[cell(s, 1.2, 0)]).toBeGreaterThan(0.1); expect(s.u[cell(s, -1.2, 0)]).toBeLessThan(-0.1); expect(s.v[cell(s, 0, 1.2)]).toBeGreaterThan(0.1); for (let i = 0; i < 20; i++) s.step(1 / 60); expect(s.d[cell(s, 0, 0)]).toBeLessThanOrEqual(1.001); for (let i = 0; i < 600; i++) s.step(1 / 30); expect(s.d.every(Number.isFinite) && s.u.every(x => Math.abs(x) < 5)).toBe(true);
  });
  it('stays where it is on the ground when he walks on', () => { const s = new Stir(); s.follow(0, 0); for (let i = 0; i < 10; i++) s.push(1, 1, 0, 0, 0.4, 0.4); const was = s.d[cell(s, 1, 1)]; s.follow(3, -2); expect(s.d[cell(s, 1, 1)]).toBeCloseTo(was, 5); });
});
