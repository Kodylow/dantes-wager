import { expect, test } from 'vitest';
import { across } from './gobo.ts';
const dot = (a: { x: number; y: number; z: number }, b: typeof a) => a.x * b.x + a.y * b.y + a.z * b.z;
test('the cloud pattern is constant along the light, so a shaft lands on its own pool', () => {
  for (const d of [{ x: 0.25, y: 0.5, z: -0.83 }, { x: -0.62, y: 0.62, z: 0.48 }, { x: 0, y: 1, z: 0 }, { x: 1, y: 0, z: 0 }]) {
    const { r, u } = across(d); expect(dot(r, d)).toBeCloseTo(0); expect(dot(u, d)).toBeCloseTo(0); expect(dot(r, u)).toBeCloseTo(0); expect(dot(r, r)).toBeCloseTo(1); expect(dot(u, u)).toBeCloseTo(1);
  }
});
