import { A, PASSAGE } from '../../../sim/guardians/asterion/plan.ts';
import { mx_noise_float } from '../../noise.ts';
import { slip, T, type Q } from './place-stuff.ts';
const { abs, float, floor, max, mix, mx_worley_noise_float, select, sin, smoothstep, uniform, vec2, vec3 } = T, SL = A.slide;

/** Where Dante is down the slope, where the front of the fall is, and how far the stones have run. All in metres of -Z. */
export const here = uniform(0) as Q, front = uniform(0) as Q, run = uniform(0) as Q, /** How hard the palace is overtaking him, on his left and on his right, 0 to 1. */ surgeL = uniform(0) as Q, surgeR = uniform(0) as Q;
/** The middle of the way, as in the plan. */
export const way = (z: Q) => { const u = max(float(SL.z0).sub(z).div(SL.stride), 0); return vec3(sin(u.mul(0.11)).mul(6), u.mul(-SL.drop), z); };
/** How many metres the fall is ahead of its own middle, `v` metres to one side: it comes round him in two horns. */
export const lead = (v: Q) => { const a = abs(v); return max(0, a.sub(17)).mul(0.7).min(26).mul(smoothstep(1, 5, slip)).add(smoothstep(11, 21, a).mul(select(v.greaterThan(0), surgeR, surgeL)).mul(44)); };
/** The bed of the slide: one gulf from side to side, with the flanks of the mountain beyond it. All of it runs; and behind the bull it stands up as high as a cathedral. */
export const bed = (v: Q, z: Q): Q => {
  const a = abs(v), w = way(z), prof = float(-20.5) /* Under the islands there is only the fire, and what rolls in it. */.add(smoothstep(27, 40, a).mul(select(v.greaterThan(0), float(27.5), float(3.5)))).add(smoothstep(40, 100, a).mul(select(v.greaterThan(0), float(34), float(-16)))), still = mx_noise_float(vec3(v.mul(0.045), 3, z.mul(0.03))).mul(7).mul(smoothstep(8, 30, a)), live = mx_noise_float(vec3(v.mul(0.11), 9, z.add(run).mul(0.085))).mul(3), chop = mx_worley_noise_float(vec2(v.mul(0.2), z.add(run).mul(0.2))).oneMinus().mul(3).add(mx_worley_noise_float(vec2(v.mul(0.071), z.add(run).mul(0.071)).add(5)).oneMinus().mul(smoothstep(12, 30, a)).mul(6)).sub(2);
  // The far flanks stand still, and are broken into buttresses and shelves.
  const cg = mx_noise_float(vec3(v.mul(0.055), 21, z.mul(0.05))).abs().oneMinus(), crags = cg.mul(cg).mul(15).sub(8).add(floor(mx_noise_float(vec3(v.mul(0.09), 33, z.mul(0.075))).mul(4)).mul(2.6)).mul(smoothstep(26, 46, a));
  const F = z.sub(front).add(lead(v)), up = smoothstep(0, 34, F).mul(smoothstep(-0.2, 1.7, slip)), crest = mx_noise_float(vec3(v.mul(0.06), 1, z.add(run).mul(0.05))).mul(7).add(30);
  return vec3(w.x.add(v), mix(w.y.add(prof), w.y.add(crest), up.mul(smoothstep(125, 80, a))).add(still).add(live).add(chop).add(crags), z);
};
/** How far the fire under the mountain is open, 0 to 1. */ export const heat = uniform(0) as Q;
/** Where the fire stands between the islands, `v` metres to one side; at the foot of the slope it is the river, and lies level. */
const RIVER = PASSAGE.p.y - 13; export const fire = (v: Q, z: Q): Q => { const y = way(z).y.sub(17).sub(RIVER), k = y.mul(0.25); return max(y, 0).add(T.exp(abs(k).negate())).add(RIVER).add(mx_noise_float(vec3(v.mul(0.07), z.add(run).mul(0.07), 4)).mul(1.6)); };
/** Its light on what is near it. */ export const glow = (p: Q, v: Q): Q => { const q = smoothstep(16, 0, p.y.sub(fire(v, p.z))); return q.mul(q).mul(heat); };
/** Shade of the wave upon what lies before it: the evening is behind it, and its towers reach out over the slabs ahead of him. */
export const dusk = (p: Q) => { const x = p.x.add(p.z.mul(0.16)), tower = sin(floor(x.div(5.5)).mul(12.9)).mul(43.7).fract().abs(), tooth = sin(floor(x.div(1.7)).mul(7.7)).mul(91.3).fract().abs(), reach = tower.mul(30).add(tooth.mul(6)).add(15); return smoothstep(-0.6, 1.2, p.z.sub(front.sub(reach))).mul(smoothstep(0.4, 2, slip)); };
