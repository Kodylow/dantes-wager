import { Quaternion, Vector3 } from 'three/webgpu';
import { expect, it } from 'vitest';
import { Blend, ofTurn, turnOf } from './blend.ts';

const y = (a: number) => ofTurn(new Vector3(0, a, 0), new Quaternion()), ang = (q: Quaternion) => turnOf(q, new Vector3()).y;
it('keeps the speed of a turn through a cut and is on the new motion soon after', () => {
  const b = new Blend(1), dt = 1 / 60, shown = [y(0)], hs = new Vector3(), h = new Vector3(); for (let i = 0; i < 10; i++) b.step([y(0.15 * i)], h, shown, hs, dt); const last = ang(shown[0]);
  b.before([y(2)], h); b.cut(shown, hs, [y(2)], h, 0.14, dt); b.step([y(2)], h, shown, hs, dt); const first = ang(shown[0]) - last; expect(first).toBeGreaterThan(0.12); expect(first).toBeLessThan(0.35);
  let at = 0; for (let i = 0; i < 12; i++) { b.step([y(2)], h, shown, hs, dt); at = ang(shown[0]); } expect(Math.abs(at - 2)).toBeLessThan(0.02);
});
it('does not move in a hold', () => { const b = new Blend(1), shown = [y(1)], hs = new Vector3(), h = new Vector3(); b.cut(shown, hs, [y(0)], h, 0.1, 0); b.step([y(0)], h, shown, hs, 0); expect(ang(shown[0])).toBeCloseTo(1); });
