import { tsl, type N } from './nodes.ts';
const { abs, cos, float, Fn, If, interleavedGradientNoise, Loop, int, max, screenCoordinate, sin, smoothstep, sqrt, vec2, vec4 } = tsl;
const TAPS = 28, SPREAD = 0.013;
/** Blur of a point at `dist` metres when `sharp` is in focus, 0..1. A long lens at portrait distance. */
export const coc = (dist: N, sharp: N): N => smoothstep(0.06, 1.1, abs(float(1).sub(sharp.div(max(dist, 0.1)))));
/** Gathers a disc of the picture. Sharp things in front keep their edge: a tap counts only if its own blur reaches here. Skipped whole when `on` is 0. */
export const blurAt = (tex: N, here: N, soft: N, softAt: (p: N) => N, p: N, on: N, aspect: N): N => Fn(() => {
  const out = vec4(here, 1).toVar();
  // The disc is turned a different way at every pixel, so a spark blurs to a soft round and not to a ring of dots.
  If(on.greaterThan(0.001), () => { const spin = interleavedGradientNoise(screenCoordinate.xy).mul(6.2832).toVar(); Loop({ start: int(0), end: int(TAPS), type: 'int', condition: '<' }, ({ i }: N) => {
    const k = sqrt(float(i).add(0.5).div(TAPS)).toVar(), a = float(i).mul(2.39996).add(spin), q = p.add(vec2(cos(a), sin(a).mul(aspect)).mul(k.mul(max(soft, on.mul(0.5))).mul(SPREAD))).toVar(), w = smoothstep(k.mul(0.8).sub(0.15), k.mul(0.8).add(0.1), softAt(q)).mul(max(soft, 0.12)).toVar();
    out.addAssign(vec4(tex.sample(q).rgb.max(0).min(2.5), 1).mul(w));
  }); });
  return out.xyz.div(out.w);
})();
