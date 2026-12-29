import { tsl, type N } from './nodes.ts';
const { abs, ceil, dFdx, dFdy, dot, exp2, float, length, log2, max, mix, mod, round, sin, smoothstep, vec2, vec3 } = tsl;
/**
 * Engraved lines, fixed to the world. Each set is the surface cut by a stack of parallel oblique planes, so lines follow form
 * the way a burin does, need no UVs or normals, and never swim when the camera moves.
 *
 * Spacing is a power of two in metres, picked from how much world one pixel covers. Every other line thins to nothing before
 * the spacing doubles and its neighbours take up the ink, so distance changes are continuous: no popping, no moire.
 * Returns x: ink 0..1, y: the average ink, which callers subtract to keep the overall tone (and so readability) unchanged.
 */
function lines(coord: N, footprint: N, shade: N, pitch: N): N {
  const lod = log2(footprint.mul(pitch)).toVar(), n = ceil(lod).toVar(), step = exp2(n).toVar(), f = n.sub(lod).toVar();
  const c = coord.div(step).toVar(), id = round(c).toVar(), odd = mod(abs(id), 2).greaterThan(0.5).select(1, 0);
  const dist = abs(c.sub(id)).mul(step).div(footprint), gap = step.div(footprint);
  const w = shade.mul(0.3).mul(gap).mul(mix(float(2).sub(f), f, odd)).toVar();
  return vec2((float(1).sub(smoothstep(w.sub(0.7), w.add(0.7), dist))).mul(w.div(0.7).clamp(0, 1)), shade.mul(0.6));
}
const pixels = (coord: N, least: N): N => max(length(vec2(dFdx(coord), dFdy(coord))), least);
export const A = [0.26, 0.9, 0.35] as const, B = [0.72, -0.52, 0.46] as const;
/** `w` world position, `least` smallest believable pixel footprint in metres, `tone` display brightness 0..1. */
export function engrave(w: N, least: N, tone: N, pitch: N, cross: boolean): N {
  // A slow wander, so the lines look cut by hand and not ruled.
  const wander = sin(dot(w, vec3(1.3, 0.7, 1.9))).mul(0.018).add(sin(dot(w, vec3(-0.31, 0.43, 0.27))).mul(0.09)).toVar();
  // Strokes swell and taper along their length and break off in the light, as a burin does when the hand lifts.
  const hand = sin(dot(w, vec3(2.3, 0.4, -1.7))).mul(sin(dot(w, vec3(-0.9, 1.1, 1.4)).add(1.7))).mul(0.07).toVar(), t = tone.add(hand.mul(smoothstep(0.02, 0.2, tone)));
  const a = dot(w, vec3(...A)).add(wander).toVar(), one = lines(a, pixels(a, least), smoothstep(0.38, 0.07, t), pitch).toVar();
  if (!cross) return one;
  const b = dot(w, vec3(...B)).sub(wander).toVar(), two = lines(b, pixels(b, least), smoothstep(0.21, 0.04, t).mul(0.75), pitch.mul(1.15)).toVar();
  // Where sets cross, ink covers ink: combine as coverage, not as a sum.
  return float(1).sub((float(1).sub(one)).mul(float(1).sub(two)));
}
/** The same lines ruled on the page. Used on bodies, which would otherwise swim through lines fixed to the world. */
export function hatchPage(xy: N, tone: N, pitch: N): N { return lines(xy.x.mul(0.5).add(xy.y.mul(0.866)), float(1), smoothstep(0.32, 0.03, tone), pitch.mul(0.8)); }
