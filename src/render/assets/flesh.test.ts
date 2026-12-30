import { Group, Quaternion, Vector3 } from 'three/webgpu';
import { describe, expect, it } from 'vitest';
import { Flesh, nearest, twist } from './flesh.ts';

const X = new Vector3(1, 0, 0), about = (a: Vector3, t: number) => new Quaternion().setFromAxisAngle(a, t);
function arm() {
  const root = new Group(), add = (n: string, up: Group, x: number) => { const o = new Group(); o.name = n; o.position.set(x, 0, 0); up.add(o); return o; };
  const a = add('LeftArm', root, 0), f = add('LeftForeArm', a, 0.24), h = add('LeftHand', f, 0.27); return { root, a, f, h, ft: add('LeftForeTwist', f, 0), at: add('LeftArmTwist', a, 0), el: add('LeftElbow', a, 0.24) };
}
describe('flesh', () => {
  it('reads a turn round the arm apart from its swing', () => { expect(twist(about(X, 0.8), X)).toBeCloseTo(0.8); expect(twist(about(new Vector3(0, 1, 0), 1.2).multiply(about(X, 0.5)), X)).toBeCloseTo(0.5); });
  it('shares the turn of the hand along the forearm, and past half a turn does not jump', () => {
    const b = arm(), flesh = new Flesh(b.root); let was = 0;
    for (let i = 0; i <= 40; i++) { const t = i / 10; b.h.quaternion.copy(about(X, t)); flesh.update(); const now = nearest(twist(b.ft.quaternion, X), was); expect(Math.abs(now - was)).toBeLessThan(0.06); was = now; }
    expect(was).toBeCloseTo(2);
  });
  it('keeps the shoulder from turning with the arm', () => { const b = arm(), flesh = new Flesh(b.root); b.a.quaternion.copy(about(X, 1)); flesh.update(); expect(twist(b.a.quaternion.clone().multiply(b.at.quaternion), X)).toBeCloseTo(0.25); });
  it('puts the elbow halfway through its bend, and outwards', () => { const b = arm(), flesh = new Flesh(b.root); b.f.quaternion.copy(about(new Vector3(0, 0, 1), 2)); flesh.update(); expect(b.el.quaternion.angleTo(about(new Vector3(0, 0, 1), 1))).toBeCloseTo(0); expect(b.el.position.x).toBeGreaterThan(0.24); expect(b.el.position.y).toBeLessThan(0); });
});
