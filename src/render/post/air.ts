import { tsl, type N } from './nodes.ts';
const { abs, exp, float, floor, Fn, fract, rtt, textureSize, uv, vec2, vec4 } = tsl;
/**
 * What is worked out at less than full size (occlusion, mist, shafts of light) and laid over the picture. Each small pixel keeps its own depth beside its values, so that
 * smoothing and enlarging read one picture, not the values here and the depth there. Smoothing is done while the picture is small, where nine looks cost a quarter or a sixteenth.
 * Channels: r and b hold values, g the depth in metres.
 */
const alike = (a: N, z: N, tight: number, near: number): N => exp(abs(a.sub(z)).div(z.add(near)).mul(-tight));
/** Draws `make(p)` at `scale` of the picture. */
export const small = (make: (p: N) => N, scale: number): N => rtt(Fn(() => make(uv() as N))(), null, null, { depthBuffer: false, resolutionScale: scale } as never) as N;
/** Smooths over three by three small pixels, never across a silhouette. */
export function smoothed(tex: N, scale: number, tight: number, near = 0, reach = 1): N {
  return small(p => {
    const one = vec2(1).div(vec2(textureSize(tex) as N)).mul(reach).toVar(), mid = tex.sample(p).toVar(), sum = mid.rb.toVar(), all = float(1).toVar();
    for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) if (x || y) { const s = tex.sample(p.add(one.mul(vec2(x, y)))).toVar(), w = alike(s.g, mid.g, tight, near).toVar(); sum.addAssign(s.rb.mul(w)); all.addAssign(w); }
    const v = sum.div(all).toVar(); return vec4(v.x, mid.g, v.y, 1);
  }, scale);
}
/** Reads a small picture at `p` of the great one, where what is seen lies `z` metres deep: the four small pixels about it, each for as much as it is near in place and in depth. */
export function enlarged(tex: N, p: N, z: N, tight: number, near = 0): N {
  const size = vec2(textureSize(tex) as N).toVar(), g = p.mul(size).sub(0.5).toVar(), at = floor(g).toVar(), f = fract(g).toVar(), sum = vec2(0).toVar(), all = float(0).toVar();
  for (const [x, y] of [[0, 0], [1, 0], [0, 1], [1, 1]] as const) {
    const s = tex.sample(at.add(vec2(x + 0.5, y + 0.5)).div(size)).toVar(), w = (x ? f.x : f.x.oneMinus()).mul(y ? f.y : f.y.oneMinus()).add(0.02).mul(alike(s.g, z, tight, near).add(1e-4)).toVar(); sum.addAssign(s.rb.mul(w)); all.addAssign(w);
  }
  return sum.div(all).toVar();
}
