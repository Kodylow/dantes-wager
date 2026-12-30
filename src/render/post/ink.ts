import { tsl, type N } from './nodes.ts';
const { abs, ceil, dFdx, dFdy, dot, exp2, float, length, log2, max, mix, mod, round, sin, smoothstep, uniform, vec2, vec3 } = tsl;
/** The engraving is off since 29 December: side by side it hid the form of cloth, stone and sky. Left out of the shaders entirely, which also build faster, unless the page is opened with `?ink`. */
export const ENGRAVE = typeof location !== 'undefined' && /[?&]ink\b/.test(location.search);
/** Strength of all engraving, on stone and in the sky, where it is built in. */
export const engraved = uniform(ENGRAVE ? 1 : 0) as N;
/**
 * Engraved lines, fixed to the world. Each set is the surface cut by a stack of parallel oblique planes, so lines follow form
 * the way a burin does, need no UVs or normals, and never swim when the camera moves.
 *
 * Spacing is a power of two in metres, picked from how much world one pixel covers. Every other line thins to nothing before
 * the spacing doubles and its neighbours take up the ink, so distance changes are continuous: no popping, no moire.
 * Returns x: ink 0..1, y: the average ink, which callers subtract to keep the overall tone (and so readability) unchanged.
 */
export function lines(coord: N, footprint: N, shade: N, pitch: N): N {
  const lod = log2(footprint.mul(pitch)).toVar(), n = ceil(lod).toVar(), step = exp2(n).toVar(), f = n.sub(lod).toVar();
  const c = coord.div(step).toVar(), id = round(c).toVar(), odd = mod(abs(id), 2).greaterThan(0.5).select(1, 0);
  const dist = abs(c.sub(id)).mul(step).div(footprint), gap = step.div(footprint);
  const w = shade.mul(FULL / 2).mul(gap).mul(mix(float(2).sub(f), f, odd)).toVar();
  return vec2((float(1).sub(smoothstep(w.sub(0.7), w.add(0.7), dist))).mul(w.div(0.7).clamp(0, 1)), shade.mul(FULL));
}
/** Share of the paper one set covers at full shade. The rest is the glint of light between cuts. */
const FULL = 0.62;
const pixels = (coord: N, least: N): N => max(length(vec2(dFdx(coord), dFdy(coord))), least);
export const A = [0.42, 0.74, 0.53] as const, B = [0.72, -0.52, 0.46] as const;
/**
 * `w` world position, `least` smallest believable pixel footprint in metres.
 * `t` is brightness judged against the picture around it, 0..1 with 0.5 the local middle: a dark level must not turn into one flat weave.
 * One set carries every tone below the lights, from a hair to a bold stroke. The second only crosses it where shade is deep.
 */
export function engrave(w: N, least: N, t: N, pitch: N, cross: boolean): N {
  // A slow wander, so the lines look cut by hand and not ruled.
  const wander = sin(dot(w, vec3(1.3, 0.7, 1.9))).mul(0.022).add(sin(dot(w, vec3(-0.31, 0.43, 0.27))).mul(0.13)).add(sin(dot(w, vec3(0.11, 0.09, -0.13))).mul(0.3)).add(sin(dot(w, vec3(0.62, 0.35, -0.81))).mul(sin(dot(w, vec3(0.4, -0.2, 0.33)))).mul(0.07)).toVar();
  // Strokes swell and taper along their length and break off in the light, as a burin does when the hand lifts.
  const hand = sin(dot(w, vec3(2.3, 0.4, -1.7))).mul(sin(dot(w, vec3(-0.9, 1.1, 1.4)).add(1.7))).mul(0.1).add(sin(dot(w, vec3(0.7, -0.5, 0.9)).add(sin(dot(w, vec3(-0.4, 0.8, 0.5))).mul(1.6))).mul(0.09)).toVar(), k = t.add(hand).toVar();
  const a = dot(w, vec3(...A)).add(wander).toVar(), one = lines(a, pixels(a, least), smoothstep(0.62, 0.1, k), pitch).toVar();
  if (!cross) return one;
  const b = dot(w, vec3(...B)).sub(wander).toVar(), two = lines(b, pixels(b, least), smoothstep(0.24, 0.05, k).mul(0.7), pitch.mul(1.2)).toVar();
  // Where sets cross, ink covers ink: combine as coverage, not as a sum.
  return float(1).sub((float(1).sub(one)).mul(float(1).sub(two)));
}
/** The same lines ruled on the page. Used on bodies, which would otherwise swim through lines fixed to the world. */
export function hatchPage(xy: N, t: N, pitch: N): N { return lines(xy.x.mul(0.5).add(xy.y.mul(0.866)), float(1), smoothstep(0.42, 0.05, t), pitch.mul(0.8)); }
