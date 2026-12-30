import { Color, Vector3 } from 'three/webgpu';
import type { Mood } from '../../sim/types.ts';
import { uniform } from 'three/tsl';
import { tsl, type N } from './nodes.ts';
const { dot, exp, float, max, mix, smoothstep, vec3 } = tsl;
export const LUMA = [0.2126, 0.7152, 0.0722] as const;
export const luma = (c: N): N => dot(c, vec3(...LUMA));
const grey = (c: Color) => c.r * LUMA[0] + c.g * LUMA[1] + c.b * LUMA[2];
/** A colour's hue with its brightness divided out, pulled `k` of the way from white. Bounded, so near-black moods stay sane. */
function tint(c: Color, k: number): Color { const l = Math.max(grey(c), 1e-4), f = (v: number) => 1 + (Math.min(2.2, v / l) - 1) * k, t = new Color(f(c.r), f(c.g), f(c.b)); return t.multiplyScalar(1 / Math.max(0.2, grey(t))); }
/** A place whose light changes while it is played says so here, and the picture is graded to this and not to the level's own mood. `tint`: how much more of its hue the shadows and lights take. */
export const MOOD: { now: Mood | null; tint: number; moved: boolean; /** How much of the ground's mist lies where he is just now, 1 as the level has it. Whoever sets it puts it back. */ mist: number } = { now: null, tint: 0, moved: false, mist: 1 };
/** Per-level grade, derived from Level.mood so authors set colours in one place. */
export class Grade {
  shadow = uniform(new Color(1, 1, 1)); light = uniform(new Color(1, 1, 1)); haze = uniform(new Color(0, 0, 0)); glow = uniform(new Color(0, 0, 0)); beam = uniform(new Color(0, 0, 0)); sun = uniform(new Vector3(0, 1, 0)); density = uniform(0); exposure = uniform(1);
  set(m: Mood) {
    const fog = new Color(m.fog), key = new Color(m.key);
    this.shadow.value.copy(tint(new Color(m.ambient), 0.08 + MOOD.tint)); this.light.value.copy(tint(key, 0.05 + MOOD.tint * 0.6)); this.haze.value.copy(fog); this.glow.value.copy(key).multiplyScalar(0.12);
    const air = fog.clone().lerp(key, 0.55); this.beam.value.copy(air).multiplyScalar(0.34 * Math.min(1, m.fogDensity / 0.007 + 0.35) * Math.min(1.3, (m.sun ?? 3.4) / 3.4)); this.sun.value.set(m.keyDir.x, m.keyDir.y, m.keyDir.z).normalize(); this.density.value = m.fogDensity;
  }
  /** Linear HDR in, linear display 0..1 out: film-like shoulder and a short toe (these scenes live near black, a deep toe would eat the ledges), partly corrected back to the source hue, then split toning. */
  tone(c: N): N {
    const x = c.max(0).mul(this.exposure).toVar(), curve = (v: N) => { const y = float(1).sub(exp(v.mul(-1.2))); return y.mul(y).div(y.add(0.01)); };
    const l = luma(x).max(1e-5).toVar(), rgb = curve(x), hue = (x.mul(curve(l).div(l))).toVar(), y = mix(rgb, hue.div(max(hue.r, hue.g, hue.b, 1)), 0.5).toVar();
    return y.mul(mix(this.shadow, this.light, smoothstep(0.02, 0.4, luma(y)))).clamp(0, 1);
  }
}
