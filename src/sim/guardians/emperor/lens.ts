import type { V3 } from '../../types.ts';
import { clamp, hdist, lerp, v } from '../../math.ts';
import type { CameraHint } from '../types.ts';
import type { Emperor } from '../emperor.ts';
import { K } from '../emperor.ts';
import { E, ROAD } from './plan.ts';

/** Where the camera would stand. On the lake it is low behind Dante, with a long lens, so that he fills the sky; on his body it goes far enough out for a man to be a speck on a mountain, and comes back. */
const S = (u: number) => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); }, mix = (a: V3, b: V3, k: number) => v(lerp(a.x, b.x, k), lerp(a.y, b.y, k), lerp(a.z, b.z, k)), off = (a: V3, x: number, y: number, z: number) => v(a.x + x, a.y + y, a.z + z);
const elbow = ROAD.reduce((a, s) => s.p.y < a.p.y ? s : a).i;
/** `at`: where Dante is, in the world. */
export function lens(g: Emperor, at: V3): CameraHint | null {
  if (g.phase === 'sleep') return null;
  const d = g.mine(at), a = g.act, face = v(0, E.heads.y + g.heave, 14), low = (q: V3): V3 => g.phase === 'eyes' ? v(q.x, Math.max(0.9, q.y), q.z) : q, shot = (eye: V3, look: V3, fov: number, cut?: number, rider = false, roll?: number): CameraHint => ({ shot: { eye: g.world(low(eye)), at: g.world(look), fov, cut, rider, roll } });
  if (g.ride) {
    const R = g.ride, t = R.t + Math.max(0, R.wait);
    if (R.id === 'bone') {
      if (R.step >= 4 && R.step <= 6) return shot(off(d, 7.5, 0.6, 10 + t * 0.9), mix(off(d, -1, 1, 0), face, 0.2), 54, 2, true);
      return shot(off(d, 4.6, 1.5, 6.6), mix(off(d, 0, 0.9, 0), face, 0.05), 52, 1, true);
    }
    // One breath: from his feet on the palm, out until he is a speck on a mountain, and in again before the fingers. No cut.
    if (R.id === 'lift') {
      const feet = off(d, -1.9, 0.75, 4.6), back = off(d, -5.5, 2.6, 9), far = v(70, 34, 205), k = R.step === 0 ? 0 : R.step === 1 ? S((R.t - 0.1) / 1.75) : R.step === 2 ? 1 - S((R.go ? 9 : t - 0.25) / 1.5) : 0, near = R.step < 2 ? feet : back, eye = mix(near, far, k); eye.y += Math.sin(k * Math.PI) * 9;
      return shot(eye, mix(mix(off(d, 0, 1, 0), face, R.step < 2 ? 0.1 : 0.3), v(-4, 66, 22), k), lerp(R.step < 2 ? 58 : 60, 46, k), 3, k < 0.02);
    }
    if (R.id === 'jaws') {
      const s = R.step, push = Math.min(1, t / 1.6);
      if (s === 0) return shot(off(v(-11, 78, 9), -24, 1 - push, 17), v(-9, 79, 6), 50, 4);
      if (s < 4) return shot(off(v(-11, 78, 9), -17 + push * 1.5, 0.4, 12.5), v(-10, 79, 7), 50, 4);
      if (s < 7) return shot(off(d, -13, 5, 7), off(d, 1, 0.5, 0), 56, 5, true);
      if (s < 10) return shot(off(v(12, 78, 8), 17 - push * 1.5, 0.2, 12), v(11, 79, 6), 50, 6);
      if (s < 13) return shot(v(6, 74.5, 38 - push * 1.5), v(1.5, 77.5, 14), 50, 7);
      return shot(v(9 - push, 87.5, 34), v(2, 89.5, 14), 50, 8);
    }
    // Where the thigh turns on the haunch (34.76-81): the horizon goes over once, slowly, and what it comes to rest on is the sky.
    const up = R.step === 2 ? S(R.t / 1.9) : 0; return shot(off(d, 8.5, 1.4, 2.5), mix(off(d, 0, 0.9, 0), off(d, -9, 11, 5), up), lerp(54, 62, up), 9, true, Math.PI * 2 * S(g.roll));
  }
  switch (g.phase) {
    case 'mill': return { look: g.world(v(0, 50, 0)), dist: 9.6, height: -0.5, fov: lerp(62, 48, S(g.pt / K.mill)) };
    case 'gales': return { look: g.world(v(0, 46, 0)), dist: g.wind > 0 ? 9.2 : 10.4, height: -0.45, fov: g.beat === 'opening' ? 46 : lerp(48, 58, g.wind) };
    case 'eyes': {
      // Under the hand as it comes: the lens goes to the ice and looks up at it.
      if (a?.kind === 'slam' && !a.hit) { const k = S(a.t / 0.4); return { look: g.world(mix(v(a.at.x * 0.5, 50, 40), v(g.hand.p.x, g.hand.p.y + 5, g.hand.p.z - 6), 0.62 * k)), dist: 8.4, height: -0.9, fov: 82 }; }
      if (a?.kind === 'slam') return { look: g.world(v(g.hand.p.x * 0.8, 9, g.hand.p.z - 8)), dist: 8.6, height: -0.1, fov: 74 };
      if (a?.kind === 'sweep') return { look: g.world(v(g.hand.p.x * 0.35, 30, 40)), dist: 9.6, height: 0.1, fov: 78 };
      return { look: g.world(v(0, a?.kind === 'stars' ? 62 : 48, 20)), dist: a ? 9 : 8.6, height: -0.35, fov: a?.kind === 'stars' ? 80 : 72 };
    }
    case 'beast': {
      // Down to the elbow the lake lies open under him; from there the head hangs over the end of the road.
      const i = ROAD.reduce((b, s) => { const l = hdist(s.p, d); return l < b.l ? { l, i: s.i } : b; }, { l: 1e9, i: 0 }).i, on = S((i - elbow + 7) / 10); if (a?.kind === 'claw' && !a.hit) return { dist: 9.6, height: 0.9, fov: 74, look: g.world(off(a.at, 0, 5, 0)) };
      const ahead = ROAD[Math.min(ROAD.length - 1, i + 9)].p; return { dist: lerp(10.5, 10, on), height: lerp(2.6, -0.1, on), fov: 68, look: g.world(mix(off(ahead, 9, -13, 6), v(-16, 74, -6), on)) };
    }
    case 'wound': return { dist: 8, height: 0.5, fov: 70, look: g.world(v(E.brow.c.x, E.brow.c.y + g.heave + 3, E.brow.c.z)) };
    case 'descent': return shot(off(d, 7.6, 5, 0.8), off(d, -0.6, -2.6, 0), 66, 10, true);
    // His legs stand up into the night (34.88-90), and then there is only the way out.
    case 'won': return g.pt < 3.6 ? shot(v(E.flank.x + 5, E.hip - 5.1, 47 + g.pt * 0.5), v(16, E.hip + 22 + g.pt * 2, 0), 62, 11) : g.pt < 9 ? { dist: 7, height: -0.3, fov: 60 } : null;
  }
  return null;
}
