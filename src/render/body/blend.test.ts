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

it('does not let a limb turn over in one picture', () => {
  const b = new Blend(2, [0, -1]), shown = [new Quaternion(), new Quaternion()], hips = new Vector3(), out = new Vector3(), dt = 1 / 120; let last = 0, most = 0;
  for (let i = 0; i < 80; i++) { const a = i * 0.01 + (i > 20 ? 3 : 0); b.step([y(a), y(0)], hips, shown, out, dt); const now = ang(shown[0]); if (i) most = Math.max(most, Math.abs(Math.atan2(Math.sin(now - last), Math.cos(now - last)))); last = now; }
  expect(most).toBeLessThan(0.4); expect(last).toBeCloseTo(ang(y(79 * 0.01 + 3)), 1);
});
it('leaves a fast blow alone', () => { const b = new Blend(1, [0]), shown = [new Quaternion()], hips = new Vector3(), out = new Vector3(); let a = 0; for (const d of [0.02, 0.1, 0.3, 0.7, 1.2, 0.6, 0.2]) { a += d; b.step([y(a)], hips, shown, out, 1 / 60); expect(shown[0].angleTo(y(a))).toBeLessThan(1e-6); } });
