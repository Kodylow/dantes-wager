import { RedFormat } from 'three/webgpu';
import { tsl, type N } from './nodes.ts';
const { dFdx, dFdy, Fn, float, interleavedGradientNoise, Loop, screenCoordinate, uv, vec2, vec4, cos, sin, max, min, sqrt, abs, cross, dot, normalize, exp, rtt, int } = tsl;
/**
 * Half-resolution ambient occlusion from depth alone: no normal pre-pass, so no second trip through the draw calls.
 * A spiral of taps asks how much nearby geometry rises above the surface plane. Noise is fixed to the pixel grid and blurred away in `aoAt`.
 */
export function makeAo(taps: number, viewAt: (p: N) => N, far: N, projY: N, aspect: N, radius: N) {
  const node = Fn(() => {
    const p: N = uv(), c = viewAt(p).toVar(), z = c.z.negate().toVar();
    const n = normalize(cross(dFdx(c), dFdy(c))).toVar(); n.assign(dot(n, c).greaterThan(0).select(n.negate(), n));
    const reach = min(float(radius).mul(projY).div(z).mul(0.5), 0.2).toVar(), spin = interleavedGradientNoise(screenCoordinate.xy).mul(6.2832).toVar();
    const sum = float(0).toVar();
    Loop({ start: int(0), end: int(taps), type: 'int', condition: '<' }, ({ i }: N) => {
      const k = float(i).add(0.5).div(taps).toVar(), a = k.mul(6.2832 * (taps > 10 ? 5 : 3)).add(spin).toVar(), r = reach.mul(k);
      const v = viewAt(p.add(vec2(cos(a), sin(a)).mul(vec2(r.div(aspect), r)))).sub(c).toVar();
      const d2 = dot(v, v), up = dot(v, n).sub(z.mul(0.004).add(0.02));
      const range = float(1).sub(d2.div(float(radius).mul(radius))).max(0);
      sum.addAssign(max(up, 0).div(sqrt(d2.add(0.01))).mul(range));
    });
    const fade = exp(z.div(-90)).mul(z.lessThan(far.mul(0.95)).select(1, 0));
    return vec4(float(1).sub(sum.div(taps).mul(2.4).mul(fade)).clamp(0, 1), 0, 0, 1);
  })();
  return rtt(node, null, null, { depthBuffer: false, format: RedFormat, resolutionScale: 0.5 } as never);
}
/** Depth-aware 3x3 blur of the half-resolution result, so occlusion never bleeds across a silhouette. */
export function aoAt(tex: N, zAt: (p: N) => N, p: N, z: N, px: N) {
  const sum = float(0).toVar(), wsum = float(0).toVar();
  for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) {
    const q = p.add(vec2(x * 2.6, y * 2.6).mul(px)), w = exp(abs(zAt(q).sub(z)).div(z).mul(-40)).toVar();
    sum.addAssign(tex.sample(q).r.mul(w)); wsum.addAssign(w);
  }
  return sum.div(wsum.max(0.001));
}
