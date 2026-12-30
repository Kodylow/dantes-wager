import { uniform } from 'three/tsl';
import type { Mood } from '../../sim/types.ts';
import { noise } from '../fx/env.ts';
import { STIR } from '../elements/stir.ts';
import { tsl, type N } from './nodes.ts';
const { abs, dot, exp, float, interleavedGradientNoise, min, mix, pow, screenCoordinate, select, smoothstep, vec2 } = tsl as unknown as Record<string, N>;

/** How much thicker the skin on the ground is than the layer above it. */
const LOW = 14;
/**
 * Mist that lies on the ground. A few steps are taken through the air to the first thing seen, and each reads how deep it stands in a layer that follows
 * the floor the traveller is on, torn into banks that drift. So what is near stays clear, feet go soft, and the far court stands in it to the knees.
 */
export class Mist {
  readonly clock = uniform(0); readonly much = uniform(0); /** And how much of that where he is just now. */ readonly here = uniform(1);
  /** Height the mist lies at. It waits while the traveller is in the air, and is with him soon after he lands. */ readonly floor = uniform(0); private at0: number | null = null;
  follow(y: number, lands: boolean, dt: number) { const h = this.at0; this.at0 = h === null || Math.abs(h - y) > 25 ? y : h + (y - h) * (1 - Math.exp(-dt * (lands ? 3.5 : y < h ? 1.2 : 0.15))); this.floor.value = this.at0; }
  /** Thicker where the level's own air is thick; torn thin by storms. */
  set(m: Mood) { this.much.value = Math.min(1, 0.45 + m.fogDensity * 45) * (m.weather === 'storm' ? 0.7 : 1) * (m.mist ?? 1); }
  /** How much of what lies behind is hidden, 0 to 1, and how far towards the light the lit part of it stands. */
  at(eye: N, ray: N, dist: N, steps: number): N {
    const floor = this.floor as N;
    const reach = min(dist, 62).toVar(), n = noise() as N, wander = interleavedGradientNoise(screenCoordinate.xy).sub(0.5).mul(0.08).toVar(), sum = float(0).toVar(), fall = float(1.25), fill = (y: N): N => y.max(0).div(fall).negate().exp();
    for (let i = 0; i < steps; i++) {
      // Steps grow with distance, so the first metres are not wasted on. Depth in the layer is summed exactly along each step, so that few steps leave no grain.
      const a = (i / steps) ** 2, b = ((i + 1) / steps) ** 2, mid = reach.mul(float((a + b) / 2).add(wander.mul(b - a))), p = eye.add(ray.mul(mid)), y = p.y.sub(floor), y0 = eye.y.add(ray.y.mul(reach).mul(a)).sub(floor).max(0), y1 = eye.y.add(ray.y.mul(reach).mul(b)).sub(floor).max(0), gap = y1.sub(y0).toVar();
      const layer = select(abs(gap).lessThan(0.02), fill(y), fill(y0).sub(fill(y1)).mul(fall).div(gap)).clamp(0, 1), drift = vec2(this.clock.mul(0.0035), this.clock.mul(0.0016));
      const wide = n.sample(p.xz.mul(0.0105).add(drift)).level(0).r, fine = n.sample(p.xz.mul(0.043).add(vec2(y.mul(0.03), 0)).sub(drift.mul(3))).level(0).g, bank = smoothstep(0.38, 0.7, wide.mul(0.62).add(fine.mul(0.38)));
      // Near him it is a sheet of air that is pushed about by all who move in it: there it may come close, since it parts.
      const on = STIR.frame as unknown as N, q = p.xz.sub(on.xy).mul(on.z).toVar(), rim = q.sub(0.5).abs().mul(2), here = smoothstep(1, 0.75, rim.x.max(rim.y)).mul(on.w).toVar(), air = (STIR.pic as unknown as N).sample(q.clamp(0, 1)).level(0).toVar(), stood = mix(float(1), air.r.mul(2), here).toVar();
      // And it lies thickest at the ankles, in a skin of its own a foot deep, torn where the air is quick.
      const skin = (h: N): N => h.max(0).div(0.34).negate().exp(), deep = select(abs(gap).lessThan(0.02), skin(y), skin(y0).sub(skin(y1)).mul(0.34).div(gap)).clamp(0, 1), curl = n.sample(p.xz.mul(0.085).sub(drift.mul(5)).add(air.g.mul(0.03))).level(0).toVar(), shred = smoothstep(0.44, 0.7, n.sample(p.xz.mul(0.31).add(curl.rg.mul(0.35)).sub(drift.mul(9))).level(0).b.mul(0.45).add(curl.b.mul(0.55)));
      /* Over a drop there is no ground for it to lie on: without this it hung down the far wall like a wet curtain. */ sum.addAssign(stood.pow(3).mul(deep).mul(smoothstep(-0.9, -0.2, y)).mul(shred).mul(here).mul(reach).mul(b - a).mul(smoothstep(0.8, 3, mid)).mul(LOW));
      sum.addAssign(stood.mul(stood).mul(layer).mul(smoothstep(-1.8, -0.2, y).mul(0.88).add(0.12)).mul(mix(bank, bank.mul(0.6).add(0.4), here).mul(0.92).add(0.08)).mul(reach).mul(b - a).mul(mix(smoothstep(2.5, 8, mid), smoothstep(0.8, 4, mid), here)));
    }
    return exp(sum.mul(this.much).mul(this.here).mul(-0.2)).oneMinus().mul(0.66);
  }
  /** Colour of the mist: the level's air, brighter towards the light that stands behind it. */
  colour(haze: N, beam: N, ray: N, sun: N): N { return haze.mul(1.7).add(beam.mul(pow(dot(ray, sun).mul(0.5).add(0.5), 4).mul(0.7).add(0.22))); }
}
