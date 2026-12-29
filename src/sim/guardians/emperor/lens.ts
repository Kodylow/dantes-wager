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
  if (g.phase === 'sleep' || g.won) return null;
  const d = g.mine(at), a = g.act, face = v(0, E.heads.y + g.heave, 14), low = (q: V3): V3 => g.phase === 'eyes' ? v(q.x, Math.max(0.9, q.y), q.z) : q, shot = (eye: V3, look: V3, fov: number, cut?: number, rider = false, roll?: number): CameraHint => ({ shot: { eye: g.world(low(eye)), at: g.world(look), fov, cut, rider, roll } });
  /** Towards a place, no higher than the boom can go down behind him before it meets the ground: a wide lens finds the rest of the sky. */
  const level = (x: number, z: number, rise: number) => g.world(v(x, d.y + 1.5 + Math.hypot(x - d.x, z - d.z) * rise, z));
  if (g.ride) {
    const R = g.ride, t = R.t + Math.max(0, R.wait);
    if (R.id === 'bone') {
      if (R.step >= 4 && R.step <= 6) return shot(off(d, 7.5, 0.6, 10 + t * 0.9), mix(off(d, -1, 1, 0), face, 0.2), 54, 2, true);
      return shot(off(d, 4.6, 1.5, 6.6), mix(off(d, 0, 0.9, 0), face, 0.05), 52, 1, true);
    }
    // One breath: from his feet on the palm, out until he is a speck on a mountain, and in again before the fingers. No cut.
    if (R.id === 'lift') {
      const feet = off(d, -1.9, 0.75, 4.6), back = off(d, -5.5, 2.6, 9), far = v(38, 58, 146), k = R.step === 0 ? 0 : R.step === 1 ? S((R.t - 0.1) / 1.75) : R.step === 2 ? 1 - S((R.go ? 9 : t - 0.25) / 1.5) : 0, near = R.step < 2 ? feet : back, eye = mix(near, far, k); eye.y += Math.sin(k * Math.PI) * 9;
      return shot(eye, mix(mix(off(d, 0, 1, 0), face, R.step < 2 ? 0.035 : 0.3), v(-7, 72, 26), k), lerp(R.step < 2 ? 58 : 60, 48, k), 3, k < 0.02);
    }
    if (R.id === 'jaws') {
      // First the whole mouth and whose legs those are, with Dante a hand's breadth high in it; then slowly in to him.
      const s = R.step, push = S(t / 2);
      if (s < 4) { const k = s === 0 ? 0 : s === 1 ? 0.35 * push : 0.35 + 0.65 * (s === 2 ? push : 1); return shot(mix(v(-29, 78.6, 22), v(-19.6, 81.8, 15.4), k), mix(v(-10, 79, 7), v(-12, 80, 8), k), 50, 4); }
      if (s < 7) return shot(off(d, 2, 4.6, -9), off(d, 0, 1.6, 5), 60, 5, true);
      if (s < 10) return shot(mix(v(25, 79.4, 19), v(19.5, 80.2, 14.6), s === 7 ? push * 0.4 : 0.4 + 0.6 * (s === 9 ? push : 0)), v(12, 78.8, 7.6), 50, 6);
      if (s < 13) return shot(mix(v(9, 75, 32), v(6.8, 75.2, 25), s === 10 ? 0 : push), v(2, 75.5, 16.5), 50, 7);
      return shot(mix(v(6.5, 83, 30), v(6, 87.2, 27.5), S(t / 2)), mix(v(3.6, 84, 16.5), v(2.6, 88.6, 15), S(t / 2)), 50, 8);
    }
    // Where the thigh turns on the haunch (34.76-81): the horizon goes over once, slowly, and what it comes to rest on is the sky.
    // Then it goes in to the one point of light at the bottom, that is now overhead, until there is nothing else.
    const to = R.step === 2 ? S(R.t / 2.1) : 0, star = v(E.flank.x - 0.8, E.hip - 4, E.flank.z); return shot(mix(off(d, 7, -0.2, 2), v(star.x + 1.5, star.y + 0.25, star.z + 0.3), to), mix(off(d, 0, 0.2, 0), star, S(to * 1.6)), 58, 9, true, Math.PI * 2 * S(g.roll));
  }
  switch (g.phase) {
    case 'mill': return { look: level(0, 0, 0.03), dist: 9.6, height: 0.2, fov: lerp(62, 50, S(g.pt / K.mill)) };
    case 'gales': return { look: level(0, 0, 0.035), dist: 10.4, height: 0.3, fov: g.beat === 'opening' ? 58 : lerp(50, 66, g.wind) };
    case 'eyes': {
      // A star that lies burning behind him would drive the lens on to his back: it goes over it.
      const behind = g.embers.some(e => e.p.z > d.z - 1 && e.p.z < d.z + 12 && Math.abs(e.p.x - d.x) < 4);
      // The hand is down: over the back of it to Dante, wherever he has got to, and beyond him the face. To the side the arm does not come from.
      if (a?.kind === 'slam' && a.hit) { const h = g.hand.p, near = S((d.z - h.z + 2) / 5), x = Math.min(d.x, h.x) - 2.5; return shot(v(x, lerp(8.6, 4.6, near), Math.max(h.z + 5.5, d.z + 8.5)), v(x + 1.5, lerp(7.4, 5.4, near), h.z - 24), 74); }
      // Under the hand as it comes: the lens goes to the ice and looks up at it.
      if (a?.kind === 'slam') { const k = S(a.t / 0.4); return { look: level(g.hand.p.x * lerp(0.25, 0.4, k), 30, lerp(0.05, 0.08, k)), dist: lerp(8.8, 7.2, k), height: behind ? 3 : lerp(0.4, 0.1, k), fov: lerp(76, 88, k) }; }
      if (a?.kind === 'sweep') return { look: level(g.hand.p.x * 0.3, 40, 0.06), dist: 9.6, height: behind ? 3 : 0.4, fov: 78 };
      return { look: level(0, 20, 0.055), dist: 8.8, height: behind ? 3 : 0.35, fov: a?.kind === 'stars' ? 82 : 76 };
    }
    case 'beast': {
      // Down to the elbow the lake lies open under him; from there the head hangs over the end of the road.
      const i = ROAD.reduce((b, s) => { const l = hdist(s.p, d); return l < b.l ? { l, i: s.i } : b; }, { l: 1e9, i: 0 }).i, on = S((i - elbow + 4) / 8), ahead = ROAD[Math.min(ROAD.length - 1, i + 9)].p, claw = a?.kind === 'claw' && !a.hit ? 0.5 : 0;
      const down = mix(off(ahead, 9, -13, 6), off(a?.at ?? ahead, 0, -8, 0), claw), up = level(lerp(-16, a?.at.x ?? 0, claw), lerp(-6, a?.at.z ?? 0, claw), 0.23); return { dist: lerp(10.5, 9.4, on), height: lerp(2.6, 0.5, on), fov: lerp(68, 76, on), look: mix(g.world(down), up, on) };
    }
    case 'wound': return { dist: 8, height: 0.5, fov: 70, look: g.world(v(E.brow.c.x, E.brow.c.y + g.heave + 3, E.brow.c.z)) };
    case 'descent': { const t = 1 - S((g.pt - 2.5) / 2); return shot(off(d, 7.6, 5 + 0.8 * t, 0.8), off(d, -0.6 + 1.2 * t, -2.6 - 2.2 * t, 0), 66 + 6 * t, 10, true); } // It looks down first, at what is under him.
  }
  return null;
}
