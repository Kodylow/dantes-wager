import { tsl, type N } from './nodes.ts';
const { dFdx, dFdy, float, interleavedGradientNoise, Loop, screenCoordinate, vec2, cos, sin, max, min, sqrt, cross, dot, normalize, exp, int } = tsl;
/**
 * Ambient occlusion from depth alone, for a pixel of the half-size picture: no normal pre-pass, so no second trip through the draw calls. `c` is what is seen at `p`, in the eye's space.
 * A spiral of taps asks how much nearby geometry rises above the surface plane. Noise is smoothed away in air.ts, and by past frames: `turn` gives each its own.
 */
export function occlusion(taps: number, p: N, c: N, viewAt: (p: N) => N, far: N, projY: N, aspect: N, radius: N, turn: N): N {
  const z = c.z.negate().toVar();
  const n = normalize(cross(dFdx(c), dFdy(c))).toVar(); n.assign(dot(n, c).greaterThan(0).select(n.negate(), n));
  const reach = min(float(radius).mul(projY).div(z).mul(0.5), 0.2).toVar(), spin = interleavedGradientNoise(screenCoordinate.xy.add(turn.mul(5.588238))).mul(6.2832).toVar();
  const sum = float(0).toVar();
  Loop({ start: int(0), end: int(taps), type: 'int', condition: '<' }, ({ i }: N) => {
    const k = float(i).add(0.5).div(taps).toVar(), a = k.mul(6.2832 * (taps > 10 ? 5 : 3)).add(spin).toVar(), r = reach.mul(k);
    const v = viewAt(p.add(vec2(cos(a), sin(a)).mul(vec2(r.div(aspect), r)))).sub(c).toVar();
    const d2 = dot(v, v), up = dot(v, n).sub(z.mul(0.004).add(0.02));
    const range = float(1).sub(d2.div(float(radius).mul(radius))).max(0);
    sum.addAssign(max(up, 0).div(sqrt(d2.add(0.01))).mul(range));
  });
  const fade = exp(z.div(-90)).mul(z.lessThan(far.mul(0.95)).select(1, 0));
  return float(1).sub(sum.div(taps).mul(2.4).mul(fade)).clamp(0, 1);
}
/** Shadow where things touch: a short walk from what is seen towards the great light, finer than any shadow map. 1 clear, 0 covered. All in the eye's space. `toward`: the way to the light. */
export function contact(steps: number, c: N, toward: N, zAt: (p: N) => N, project: (v: N) => N, turn: N): N {
  const z = c.z.negate().toVar(), reach = min(z.mul(0.09).add(0.12), 0.7).toVar(), seed = interleavedGradientNoise(screenCoordinate.xy.add(turn.mul(5.588238))).toVar(), dark = float(0).toVar();
  Loop({ start: int(0), end: int(steps), type: 'int', condition: '<' }, ({ i }: N) => {
    const k = float(i).add(seed.mul(0.9)).add(0.25).div(steps).toVar(), q = c.add(toward.mul(reach.mul(k).mul(k.mul(0.6).add(0.4)))).toVar(), behind = q.z.negate().sub(zAt(project(q))).toVar();
    dark.assign(max(dark, tsl.smoothstep(z.mul(0.0025).add(0.008), z.mul(0.006).add(0.03), behind).mul(tsl.smoothstep(0.55, 0.3, behind)).mul(float(1).sub(k.mul(0.75)))));
  });
  return float(1).sub(dark.mul(exp(z.div(-28))));
}
