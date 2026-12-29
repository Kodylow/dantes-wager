import { describe, expect, it } from 'vitest';
import { LEVELS } from '../../levels/index.ts';
import type { Level, Solid } from '../../sim/types.ts';
import { lay } from './lay.ts';

const box = (id: string, x: number, y: number, z: number, hx: number, hy: number, hz: number, yaw = 0, skin = 'rock'): Solid => ({ id, c: { x, y, z }, h: { x: hx, y: hy, z: hz }, yaw, skin });
const level = (...solids: Solid[]) => ({ ...LEVELS.gym, solids }) as Level;
const much = { high: 0.6, stones: 2, strewn: 0.4, big: 0.3 }, still = new Set<string>();

describe('ground', () => {
  const floor = box('floor', 0, -1, 0, 20, 1, 20);
  it('heaps dirt against a turned wall, facing up, and never far from it', () => {
    const cells = lay(level(floor, box('wall', 3, 2, -4, 5, 2, 1, 0.6)), still, much); let tris = 0;
    for (const { bank: { p, ix } } of cells) {
      for (let i = 0; i < p.length; i += 3) { const X = p[i] - 3, Z = p[i + 2] + 4, lx = X * Math.cos(0.6) - Z * Math.sin(0.6), lz = X * Math.sin(0.6) + Z * Math.cos(0.6); expect(Math.max(Math.abs(lx) - 5, Math.abs(lz) - 1)).toBeLessThan(2.6); expect(p[i + 1]).toBeLessThan(1.6); }
      for (let i = 0; i < ix.length; i += 3) { const [a, b, c] = [ix[i] * 3, ix[i + 1] * 3, ix[i + 2] * 3]; expect((p[b + 2] - p[a + 2]) * (p[c] - p[a]) - (p[b] - p[a]) * (p[c + 2] - p[a + 2])).toBeGreaterThan(0); tris++; }
    }
    expect(tris).toBeGreaterThan(100);
  });
  it('leaves alone what hangs, what moves and what is only a step', () => {
    for (const s of [box('hang', 0, 6, 0, 3, 1, 3), box('step', 0, 0, 0, 3, 0.2, 3)]) expect(lay(level(floor, s), still, much).every(c => !c.bank.ix.length)).toBe(true);
    expect(lay(level(floor, box('door', 0, 2, 0, 3, 2, 0.5)), new Set(['door']), much).every(c => !c.bank.ix.length)).toBe(true);
  });
  it('keeps off mire, off what burns whoever is in it, and off places named bare', () => {
    const wall = box('wall', 0, 2, 0, 4, 2, 1), zone = { c: { x: 0, y: 0, z: 5 }, h: { x: 20, y: 1, z: 5 } }, dirty = (l: Level, clear = []) => lay(l, still, much, () => true, clear).some(c => c.stones.some(s => s.y < 1 && s.z > 1 && s.z < 9));
    expect(dirty(level(floor, wall))).toBe(true); expect(dirty({ ...level(floor, wall), surfaces: [{ id: 'm', kind: 'mire', zone }] })).toBe(false);
    expect(dirty({ ...level(floor, wall), hazards: [{ id: 'b', kind: 'sand', zone, ground: false, warn: 0, on: 1, rest: 0, phase: 0, dps: 9 }] })).toBe(false); expect(dirty(level(floor, wall), [[0, 5, 20, 5]] as never)).toBe(false);
  });
  it('lies the same every time, and puts no stone inside a wall', () => {
    const l = level(floor, box('wall', 0, 2, 0, 4, 2, 2)), a = lay(l, still, much); expect(lay(l, still, much)).toEqual(a);
    for (const c of a) for (const s of c.stones) if (s.y < 1) expect(Math.abs(s.x) < 4 && Math.abs(s.z) < 2).toBe(false);
  });
});
