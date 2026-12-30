import { tsl, type N } from './nodes.ts';
const { abs, cos, float, Fn, If, interleavedGradientNoise, Loop, int, max, screenCoordinate, sin, smoothstep, sqrt, vec2, vec4 } = tsl;
/** Half the width of the largest disc, as a share of the picture: about a portrait lens at f/4 two metres off. At half of this a wood behind a face was only out of focus, and never a lens's work. */
const TAPS = 44, SPREAD = 0.0125;
/** Blur of a point at `dist` metres when `sharp` is in focus, 0..1. A long lens at portrait distance. */
export const coc = (dist: N, sharp: N): N => smoothstep(0.06, 1.1, abs(float(1).sub(sharp.div(max(dist, 0.1)))));
/** Gathers a disc of the picture. Sharp things in front keep their edge: a tap counts only if its own blur reaches here. Skipped whole when `on` is 0. */
export const blurAt = (tex: N, here: N, soft: N, softAt: (p: N) => N, p: N, on: N, aspect: N): N => Fn(() => {
  const out = vec4(here, 1).toVar();
  // The disc is turned a different way at every pixel, so a spark blurs to a soft round and not to a ring of dots.
  If(on.greaterThan(0.001), () => { const spin = interleavedGradientNoise(screenCoordinate.xy).mul(6.2832).toVar(); Loop({ start: int(0), end: int(TAPS), type: 'int', condition: '<' }, ({ i }: N) => {
    const k = sqrt(float(i).add(0.5).div(TAPS)).toVar(), a = float(i).mul(2.39996).add(spin), q = p.add(vec2(cos(a), sin(a).mul(aspect)).mul(k.mul(max(soft, on.mul(0.5))).mul(SPREAD))).toVar(), w = smoothstep(k.mul(0.8).sub(0.15), k.mul(0.8).add(0.1), softAt(q)).mul(max(soft, 0.12)).toVar();
    out.addAssign(vec4(tex.sample(q).rgb.max(0).min(6), 1).mul(w));
  }); });
  return out.xyz.div(out.w);
})();
const SWEEP = 8;
/**
 * What the shutter and the lens do in play, in one gathering. `streak`: how far this point crossed the picture while the shutter was open, as a share of the screen. `far`: softness of the distance, 0..1.
 * Only what lies as deep or deeper is gathered, so the world streams past behind him and never drags his edge along.
 */
export const swept = (tex: N, here: N, p: N, streak: N, far: N, z: N, zAt: (p: N) => N, aspect: N): N => Fn(() => {
  const out = vec4(here, 1).div(max(here.x, max(here.y, here.z)).max(0).add(1)).toVar(), size = vec2(tsl.textureSize(tex) as N), run = tsl.length(streak.mul(size)), haze = far.mul(0.0011).toVar();
  If(run.greaterThan(1.2).or(far.greaterThan(0.12)), () => { const seed = interleavedGradientNoise(screenCoordinate.xy).toVar(), n = run.greaterThan(1.2).select(int(SWEEP), int(4)).toVar(), nf = float(n); Loop({ start: int(0), end: n, type: 'int', condition: '<' }, ({ i }: N) => {
    const t = float(i).add(seed).div(nf).toVar(), a = float(i).mul(2.39996).add(seed.mul(6.2832)), q = p.add(streak.mul(t.sub(0.5))).add(vec2(cos(a), sin(a).mul(aspect)).mul(sqrt(t).mul(haze))).clamp(0.001, 0.999).toVar();
    // A spark counts for less the brighter it is, or its smear would stay as bright as itself and stand there as a slab.
    const got = tex.sample(q).rgb.max(0).min(4).toVar(); out.addAssign(vec4(got, 1).mul(smoothstep(z.mul(0.82), z.mul(0.93), zAt(q))).div(max(got.x, max(got.y, got.z)).add(1)));
  }); });
  return out.xyz.div(out.w);
})();
