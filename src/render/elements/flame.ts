import { tsl, type N } from '../post/nodes.ts';
import { noiseTexture } from '../fx/noise.ts';
import { ramp } from './gpu.ts';
import type { Fluid } from './fluid.ts';
const { exp, float, Fn, If, Loop, int, max, min, texture, vec2, vec3, vec4 } = tsl;

/** Colour and brightness of burning gas by heat, in linear light: dull red, orange, straw, never quite white. */
export const glow = (h: N): N => vec3(ramp(0.05, 0.62, h).pow(1.4).mul(2.9), ramp(0.14, 0.95, h).pow(2.1).mul(1.25), ramp(0.38, 1.35, h).pow(2.8).mul(0.5));

/** Marches a ray through the gas. `eye` and `dir` in world metres, `from` and `to` along the ray. Returns premultiplied light and cover. */
export const march = (f: Fluid, steps: number, tint: N = vec3(1), air: N = vec3(0.012)): N => Fn(([eye, dir, from, to, jitter, clock]: N[]) => {
  const len = max(to.sub(from), 0).div(steps).toVar(), light = vec3(0).toVar(), clear = float(1).toVar();
  Loop({ start: int(0), end: int(steps), type: 'int', condition: '<' }, ({ i }: N) => {
    If(clear.lessThan(0.02), () => { tsl.Break(); });
    const w = eye.add(dir.mul(from.add(float(i).add(jitter).mul(len)))).toVar();
    // The grid holds the shape of the fire. Its fine tatters ride upwards on the gas.
    const n = texture(noiseTexture(), vec2(w.x.add(w.z.mul(0.73)).mul(0.33), w.y.mul(0.17).sub(clock.mul(0.42)))).toVar(), m = texture(noiseTexture(), vec2(w.z.sub(w.x.mul(0.61)).mul(0.71), w.y.mul(0.31).sub(clock.mul(0.71)))).toVar();
    const p = f.box(w).toVar(), rag = vec3(n.r.sub(0.5), m.g.sub(0.5).mul(0.6), n.g.sub(0.5)).mul(ramp(0, 0.25, p.y).mul(0.1).add(0.02)), s = f.gasAt(p.add(rag)).toVar();
    const h = s.x.sub(m.r.sub(0.3).max(0).mul(0.5).mul(ramp(1.25, 0.3, s.x))).max(0).toVar(), soot = s.y.mul(n.g.mul(1.1).add(0.35)).toVar();
    // Flame is thin: it glows and hides little. Soot hides, and is lit from the fire under it. Clear air is passed over, and clean flame does not look for that light.
    const dens = h.mul(1.5).add(soot.mul(2.6)).toVar();
    If(dens.greaterThan(0.004), () => {
    const a = exp(dens.mul(len).negate()).oneMinus().toVar(), below = float(0).toVar(); If(soot.greaterThan(0.004), () => { below.assign(f.gasAt(p.sub(vec3(0, 0.12, 0))).x.mul(0.55).add(f.gasAt(p.sub(vec3(0, 0.3, 0))).x.mul(0.35))); });
    const lit = glow(h).mul(ramp(0.03, 0.2, h)).mul(h.mul(1.5)).add(soot.mul(2.6).mul(air.add(vec3(0.9, 0.24, 0.05).mul(below))));
    light.addAssign(lit.div(max(dens, 0.001)).mul(a).mul(clear)); clear.mulAssign(a.oneMinus()); });
  });
  return vec4(light.mul(tint), clear.oneMinus());
});
/** Where a ray enters and leaves the box: x and y along the ray, y less than x when it misses. */
export const crosses = Fn(([eye, dir, lo, hi]: N[]) => { const a = lo.sub(eye).div(dir), b = hi.sub(eye).div(dir), n = min(a, b), f = max(a, b); return vec2(max(max(n.x, n.y), max(n.z, 0)), min(f.x, min(f.y, f.z))); });
