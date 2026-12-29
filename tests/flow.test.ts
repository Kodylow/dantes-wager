import { describe, expect, test } from 'vitest';
import { Course } from '../src/sim/elements/flow.ts';
import { World } from '../src/sim/world.ts';
import { Kit, zone } from '../src/levels/kit.ts';
/** A trench 3 m wide and 30 m long that falls a metre, between banks, with a second way out to the side halfway down, half a metre higher. */
function trench() {
  const k = new Kit(); for (let i = 0; i < 15; i++) k.slab(0, -i / 15, -1 - i * 2, 3, 2, 3); for (const x of [-4, 4]) { k.slab(x, 1.4, -6.5, 5, 13, 4); k.slab(x, 1.4, -23.5, 5, 13, 4); } k.slab(-4, 1.4, -15, 5, 4, 4); k.slab(4, 0.35, -15, 5, 4, 2); k.slab(0, 1.4, 0.5, 13, 3, 4);
  return new Course({ id: 'race', zone: zone(0, 0, -15, 13, 6, 30), from: [{ p: { x: 0, y: 0, z: -2.5 }, rate: 1.2 }] }, new World(k.solids));
}
const run = (c: Course, s: number) => { for (let i = 0; i < s * 60; i++) c.step(); }, stones = [-1, 0, 1].map(x => ({ p: { x, y: -0.6, z: -20 }, r: 0.75, top: 0.9 }));
describe('running water', () => {
  test('it runs downhill, and settles', () => { const c = trench(), a = c.volume; expect(c.at(0, -20)!.vz).toBeLessThan(-0.5); run(c, 10); expect(Math.abs(c.volume - a)).toBeLessThan(a * 0.05); });
  test('it keeps to its bed until something is put in the way', () => { const c = trench(); expect(c.at(4, -15)).toBeNull(); });
  test('stones across it raise it, and send it out by the side', () => { const c = trench(), was = c.at(0, -17)!.y; c.dam(stones); run(c, 25); expect(c.at(0, -17)!.y).toBeGreaterThan(was + 0.4); expect(c.at(4, -15)!.vx).toBeGreaterThan(0.3); });
  test('when the dam goes a wave goes with it', () => { const c = trench(), usual = Math.hypot(c.at(0, -25)!.vz) * c.at(0, -25)!.deep; c.dam(stones); run(c, 25); c.dam([]); let most = 0; for (let i = 0; i < 240; i++) { c.step(); const q = c.at(0, -25); if (q) most = Math.max(most, -q.vz * q.deep); } expect(most).toBeGreaterThan(usual * 1.8); });
  test('it never makes a number that is not one, and is the same each time', () => { const [a, b] = [trench(), trench()]; for (const c of [a, b]) { c.dam(stones); run(c, 5); c.dam([]); run(c, 5); } expect(a.deep.every(Number.isFinite)).toBe(true); expect([...a.deep]).toEqual([...b.deep]); });
  test('it can be put back as it was', () => { const c = trench(), s = c.save(), v = c.volume; c.dam(stones); run(c, 10); c.load(s); expect(c.volume).toBeCloseTo(v, 5); });
});
