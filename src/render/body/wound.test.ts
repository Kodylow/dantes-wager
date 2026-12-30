import { describe, expect, it } from 'vitest';
import { Wounds, stepsOn } from './wound.ts';

const F = 1 / 60;
describe('wounds', () => {
  it('throws the whole body within two frames, and holds it there while the game does', () => {
    const w = new Wounds(); w.take(0, 1, 'left', 1); w.step(F, true); const two = { ...w.step(F, true)! }; expect(two.bend).toBeGreaterThan(0.3); expect(two.nod).toBeGreaterThan(0.4); expect(two.twist).toBeLessThan(-0.4); expect(Math.max(...two.lift)).toBeGreaterThan(0.1);
    for (let i = 0; i < 9; i++) w.step(F, true); expect(w.step(F, true)!.bend).toBeCloseTo(two.bend);
  });
  it('comes to rest', () => { const w = new Wounds(); w.take(1, 0, 'right', 1); let j = w.step(F, false); for (let i = 0; i < 60; i++) j = w.step(F, false); expect(j).toBeNull(); });
  it('adds a second blow to the first', () => { const one = new Wounds(), two = new Wounds(); for (const w of [one, two]) { w.take(0, 1, 'left', 1); w.step(F, false); w.step(F, false); } two.take(0, 1, 'left', 1); one.step(F, false); two.step(F, false); one.step(F, false); two.step(F, false); expect(two.jar.bend).toBeGreaterThan(one.jar.bend + 0.3); });
  const run = (way: 'left' | 'right' | 'down' | 'up', x: number, z: number) => { const w = new Wounds(); w.take(x, z, way, 1, true); return Array.from({ length: 80 }, () => { const j = w.step(F, false); return j ? { ...j } : null; }); };
  it('a demon gives way to the blade: not at once, deepest between 0.12 and 0.3 s, and never by a jerk', () => {
    const j = run('left', 0, -1), bend = j.map(q => q?.bend ?? 0), deep = bend.indexOf(Math.max(...bend)) / 60; expect(bend[1]).toBeLessThan(0.2 * Math.max(...bend)); expect(deep).toBeGreaterThanOrEqual(0.12); expect(deep).toBeLessThanOrEqual(0.3);
    for (const k of ['bend', 'twist', 'roll', 'nod', 'turn', 'tilt'] as const) for (let i = 1; i < 80; i++) expect(Math.abs((j[i]?.[k] ?? 0) - (j[i - 1]?.[k] ?? 0)), `${k} ${i}`).toBeLessThan(0.1); expect(j.at(-1)).toBeNull();
  });
  it('he folds over a cut from the front with his hips driven back, is bowed by one from behind, and goes round with the blade', () => {
    const at = (r: ReturnType<typeof run>) => r[12]!, front = at(run('left', 0, -1)), back = at(run('left', 0, 1)), other = at(run('right', 0, -1)), up = at(run('up', 0, -1));
    expect(front.bend).toBeGreaterThan(0.3); expect(front.hz).toBeLessThan(-0.1); expect(back.bend).toBeLessThan(-0.3); expect(back.hz).toBeGreaterThan(0.1); expect(front.twist * other.twist).toBeLessThan(0); expect(front.roll * other.roll).toBeLessThan(0); expect(up.bend).toBeLessThan(-0.2);
  });
  it('one whose blade is beaten aside is thrown open, not folded', () => { const w = new Wounds(); w.take(0, -1, 'left', 1, true, true); let j = w.step(F, false)!; for (let i = 0; i < 12; i++) j = w.step(F, false)!; expect(j.bend).toBeLessThan(-0.15); expect(j.hz).toBeLessThan(-0.05); expect(j.fling).toBeGreaterThan(0.5); expect(Math.max(...j.lift)).toBe(0); });
  it('begins only when the blow lets go of him, however long it holds', () => {
    const w = new Wounds(); w.take(0, -1, 'left', 1, true); for (let i = 0; i < 12; i++) { const j = w.step(1 / 60, true)!; expect(Math.abs(j.bend) + Math.abs(j.nod) + Math.abs(j.hz)).toBe(0); }
    let most = 0, at = 0; for (let i = 1; i < 30; i++) { const b = Math.abs(w.step(1 / 60, false)!.bend); if (b > most) { most = b; at = i / 60; } } expect(most).toBeGreaterThan(0.3); expect(at).toBeGreaterThan(0.1); expect(at).toBeLessThan(0.25);
  });
  it('lets a foot be lifted only while the other one stands', () => { expect(stepsOn(0)).toBe(1); expect(stepsOn(0.05)).toBe(1); expect(stepsOn(0.1)).toBe(0); expect(stepsOn(0.3)).toBe(0); });
});
