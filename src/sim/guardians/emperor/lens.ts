import type { V3 } from '../../types.ts';
import { clamp, hdist, lerp, v } from '../../math.ts';
import type { CameraHint } from '../types.ts';
import type { Emperor } from '../emperor.ts';
import { K, RIDES } from '../emperor.ts';
import { E, FLOES, ROAD } from './plan.ts';

/** Where the camera would stand. On the lake it is low behind Dante, with a long lens, so that he fills the sky; on his body it goes far enough out for a man to be a speck on a mountain, and comes back. */
const S = (u: number) => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); }, mix = (a: V3, b: V3, k: number) => v(lerp(a.x, b.x, k), lerp(a.y, b.y, k), lerp(a.z, b.z, k)), off = (a: V3, x: number, y: number, z: number) => v(a.x + x, a.y + y, a.z + z);
const elbow = ROAD.reduce((a, s) => s.p.y < a.p.y ? s : a).i;
/** How far round he has gone about the hair, 0 to 1. His strength brings him a third of the way; the rest is the weight of what turns, and slow. */
export const turned = (g: Emperor) => { const R = g.ride; return R?.id !== 'turn' || !R.step ? 0 : R.step === 1 ? R.go ? 0.32 + 0.68 * S((R.t - 0.1) / (RIDES.turn[1].dur - 0.5)) : 0.32 * R.n / (RIDES.turn[1].n ?? 8) : 1; };
/** `at`: where Dante is, in the world. */
export function lens(g: Emperor, at: V3): CameraHint | null {
  if (g.phase === 'sleep' || g.won) return null;
  const d = g.mine(at), a = g.act, face = v(0, E.heads.y + g.heave, 14), low = (q: V3): V3 => g.phase === 'eyes' ? v(q.x, Math.max(0.9, q.y), q.z) : q, shot = (eye: V3, look: V3, fov: number, cut?: number, rider = false, roll?: number): CameraHint => ({ shot: { eye: g.world(low(eye)), at: g.world(look), fov, cut, rider, roll } });
  /** Towards a place, no higher than the boom can go down behind him before it meets the ground: a wide lens finds the rest of the sky. */
  const level = (x: number, z: number, rise: number) => g.world(v(x, d.y + 1.5 + Math.hypot(x - d.x, z - d.z) * rise, z));
  if (g.ride) {
    const R = g.ride, t = R.t + Math.max(0, R.wait);
    if (R.id === 'bone') {
      if (R.step >= 4 && R.step <= 6) { const up = R.step === 6 ? S((t - 0.95) / 0.8) : R.step === 4 ? 0.35 : 0.1, near = R.step === 6 ? 1 - up : 0; return shot(off(d, -2.6 + 0.8 * near, 1.4 + 1.6 * up - 0.5 * near, 3.9 + 0.7 * up - near), mix(off(d, 0, lerp(1.1, 0.7, up), 0), face, lerp(0.05, 0.022, near)), 64, R.step === 6 ? 21 : 2, true); }
      // Three tears, three cuts, each low along the fingers; in the last the head has turned, and looks.
      if (R.step === 2 && (R.n || R.go)) { const n = R.go ? 3 : R.n; return n === 1 ? shot(off(d, -1.9, 0.5, 2.7), off(d, 0.1, 1, 0), 50, 11, true) : n === 2 ? shot(off(d, 2.8, 0.45, 1.2), off(d, 0, 1.05, 0), 54, 12, true) : shot(off(d, 1.1, 0.5, 3.2), mix(off(d, 0, 1.4, 0), face, 0.035), 62, 13, true); }
      return shot(off(d, 2.5, R.step === 3 ? 1.5 : 0.8, 3.4), mix(off(d, 0, 0.9, 0), face, 0.034), 64, 1, true);
    }
    // One breath: from his feet on the palm, out until he is a speck on a mountain, and in again before the fingers. No cut.
    if (R.id === 'lift') {
      const dur = RIDES.lift[1].dur, feet = off(d, -1.9, 0.75, 4.6), out = S((R.t - 0.1) / 1.7), wide = R.step === 1 && R.t < dur - 1.15;
      // Straight back off the ends of the fingers first, then round and up: never through the arm.
      if (R.step === 0 || wide) { const k = R.step ? out : 0, a = mix(feet, off(E.laid, 18, 13, 5), S(k * 2)), eye = mix(a, v(8, 56, 188), S(k * 2 - 1) * 0.5 + 0.5 * k * k); return shot(eye, mix(mix(off(d, 0, 1, 0), face, 0.035), mix(v(-7, 72, 26), d, 0.5), k), lerp(58, 50, k), 3, k < 0.3); }
      return shot(off(d, -3.4, 1.1, 6.2), mix(off(d, 0, 1, 0), face, R.step === 1 ? 0.22 : 0.3), 58, 31, true);
    }
    if (R.id === 'jaws') {
      // First the whole mouth and whose legs those are, with Dante a hand's breadth high in it; then slowly in to him. Each face has its own way out and its own side.
      const s = R.step, push = S(t / 2), from = (p: V3, out: [number, number], far: number, side: number, up: number) => v(p.x + out[0] * far + out[1] * side, p.y + up, p.z + out[1] * far - out[0] * side), pale: [number, number] = [-0.68, 0.73], black: [number, number] = [0.81, 0.58], red: [number, number] = [0.25, 0.97];
      const go = R.go ? R.t : 0;
      // Up out of the arm behind him, with the mouth he is thrown at beyond him.
      if (s === 0) return shot(mix(off(d, -5.5, 0.4, 5.5), from(d, pale, 6, -2, 0.4), S((go / RIDES.jaws[0].dur - 0.7) / 0.3)), mix(off(d, 0, 1.2, 0), v(-11, 80, 9), 0.1), 58, 4, true);
      // Cassius: from below and outside, past the lip; then inside along the row, where the sword stands between two teeth; and out again for the blow.
      if (s === 1) return shot(from(d, pale, lerp(4.8, 4, S(go / 0.3)), -2.4, -0.7), off(d, 0, 1.15, 0), 52, 4, true);
      if (s === 2) return shot(from(d, pale, lerp(1.7, 1, push), lerp(4, 3.5, push), 2), off(d, 0, 1.35, 0), 52, 41, true);
      if (s === 3 || s === 4 && go < 0.16) return shot(from(d, pale, 3.4, -0.3, lerp(0.2, 1.2, go)), off(d, 0, 1, 0), 56, 42, true);
      // The teeth shut on the lens. When it sees again it is behind him on the wing, that beats away under it with the head beyond.
      if (s < 7 && !(s === 6 && go > 0.9)) { const w = v(-6, 74, -30), y = d.y - w.y, on = s === 4 ? S(go / 1.3) : s === 6 ? 1 - S(go / 0.8) : 1; return shot(v(w.x - lerp(11, 5.2, on), w.y + 9 + Math.max(0.35 * y, y - 6.4), w.z - lerp(9, 6.4, on)), mix(v(1, 82, 0), off(d, 1.2, 1, 2), 0.72), 64, 5, false); }
      // Brutus: from down in the throat, out past the teeth, at him and the red sky behind him.
      if (s < 10) { const k = s === 9 ? S((t + 0.3 * R.n) / 0.8) : 0; return shot(from(d, black, lerp(-2.7, -1.6, k), lerp(2.6, 3.1, k), lerp(0.8, 2.4, k)), off(d, 0, lerp(1.25, 1, k), 0), 56, s === 9 ? 61 : 6, true); }
      // Judas: over his shoulder, at what he has to climb.
      if (s === 10) return shot(from(d, red, 4, 0.4, 2), off(d, 0, 1.3, 0), 54, 7, true);
      if (s < 13) { const k = s === 12 || go > 0.85 ? 1 : 0; return shot(from(d, red, lerp(3, 6.6, k), lerp(-1.2, 0.2, k), lerp(1.7, 4.2, k)), off(d, -0.1, 1.4, -0.4), lerp(54, 47, k), k ? 72 : 7, true); }
      return s === 13 ? shot(from(d, red, lerp(2.8, 4.4, S(t / 2.6)), lerp(1.4, 2.4, S(t / 2.6)), lerp(0.4, 1, push)), off(d, 0, 1.5, 0), 58, 71, true) : shot(from(d, red, 7, 3.4, lerp(0.2, 2.8, S(go / 0.9))), off(d, 0, 1, 0), 54, 71, true);
    }
    // Where the thigh turns on the haunch (34.76-81): back until the hip and the ground and the sky are all in it, and then all of it goes over, once, about him. He comes out of it upright, and what was under him is overhead.
    const u = turned(g), wide = Math.sin(Math.PI * u) ** 0.7, to = R.step === 2 ? S(R.t / 2.4) : 0, eye = off(d, lerp(5.4, 7.6, wide), lerp(-0.8, -2.4, wide), lerp(3.4, 7.2, wide));
    return shot(mix(eye, off(d, 4.6, 2.3, 2.9), to), off(d, 0, lerp(lerp(0.6, 0.2, u), -1.05, to), 0), lerp(lerp(62, 78, wide), 58, to), R.step ? 91 : 9, true, Math.PI * u);
  }
  switch (g.phase) {
    case 'mill': return { look: level(0, 0, 0.03), dist: 9.6, height: 0.2, fov: lerp(62, 50, S(g.pt / K.mill)) };
    case 'gales': {
      // A floe that has risen at his back would hide him from it: then it looks over that, down on him and on what comes at him.
      let over = 0; for (const f of FLOES) { const z = f.p.z - d.z; if (z > 0 && z < 18 && Math.abs(f.p.x - d.x) < 11) over = Math.max(over, S(g.floes.get(f.id)!.up * 2.2) * S((18 - z) / 3)); }
      // While the slab before him goes up it would push the boom in on to his neck: for that moment the lens stands by itself, as far off as it was.
      if (g.beat === 'opening' && FLOES.some(f => { const w = d.z - f.p.z - 6; return g.floes.get(f.id)!.up > 0.01 && w > -3 && w < 3.5 && Math.abs(f.p.x - d.x) < 8.5; })) return shot(off(d, 0.4, lerp(1.9, 5.6, over), 8.6), v(d.x * 0.7, 1.5 + (d.z - 180) * 0.035, 180), 62);
      return { look: level(0, 0, 0.035), dist: lerp(lerp(10.4, 8.2, g.wind), 8.4, over), height: lerp(0.3, 4.6, over), fov: g.beat === 'opening' ? 58 : lerp(50, 66, g.wind) };
    }
    case 'eyes': {
      // A star that lies burning behind him would drive the lens on to his back: it goes over it.
      const behind = g.embers.some(e => e.p.z > d.z - 1 && e.p.z < d.z + 12 && Math.abs(e.p.x - d.x) < 4);
      // The hand is down: over the back of it to Dante, wherever he has got to, and beyond him the face. To the side the arm does not come from.
      if (a?.kind === 'slam' && a.hit) {
        // Outside of Dante as he stands at the edge of the hand, and between that and the shore: the hand beside him, the face over them both. Never where the hand is, for it is where he is not.
        const h = g.hand, fx = Math.sin(h.yaw), fz = Math.cos(h.yaw), k = clamp((d.x - h.p.x) * fx + (d.z - h.p.z) * fz, -4, 16), nx = d.x - h.p.x - fx * k, nz = d.z - h.p.z - fz * k, n = Math.hypot(nx, nz) || 1, w = Math.hypot(d.x, d.z - 14) || 1, ex = nx / n * 0.9 + d.x / w, ez = nz / n * 0.9 + (d.z - 14) / w, l = Math.hypot(ex, ez) || 1, /* Between his two hands there is only the way up. */ up = S((14 - Math.abs(d.x + ex / l * 8.5 + 32)) / 5) * S((186 - d.z - ez / l * 8.5) / 5), far = lerp(8.5, 1.5, up);
        /* And if he stands there by the wrist, under the ball of the thumb, it is seen from the landward side of it. */ if (up > 0.5 && k < 1 && Math.abs(fz) > 0.6) { const q = shot(off(d, -1.2, 5.2, -7.5), off(d, 0.6, 1, 0), 72, 81); q.shot!.glance = true; return q; }
        return shot(v(d.x + ex / l * far, lerp(3.7, 14, up), d.z + ez / l * far + 4.5 * up), mix(mix(off(d, 0, 1.3, 0), v(h.p.x + fx * 4, 2.6, h.p.z + fz * 4), 0.18 * (1 - 0.6 * up)), v(0, 78, 14), 0.042 * (1 - up)), 76, 8);
      }
      // Beside his other hand, where Dante gets on it: the boom would run into it, so the lens stands clear of its edge, with the face over it.
      if (d.x > -42 && d.x < -17 && d.z > 138 && d.z < 184) { const left = d.x < -33; return shot(v(left ? Math.min(d.x - 7, -43) : Math.max(d.x + 7.5, -17), 2.6, d.z + 7), mix(off(d, 0, 1.2, 0), v(0, 78, 14), 0.075), 70); }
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
    case 'wound': return { dist: a ? 5.4 : 7, height: 0.5, fov: 70, look: g.world(v(E.brow.c.x, E.brow.c.y + g.heave + 3, E.brow.c.z)) };
    case 'descent': {
      // It looks down first, at what is under him; then it falls with him, close, the wider the faster. When the hand comes it stands to one side and sees it over him.
      const D = g.drop, t = 1 - S((g.pt - 2.5) / 2), fast = clamp(-D.vy / 22, 0, 1), n = D.snatch, up = n >= 0 && n < 9 ? S(n / 0.25) * (1 - S((n - 1.35) / 0.4)) : 0;
      return shot(mix(off(d, 5.4 + 1.6 * t, 3.3 + 1.6 * t, 1.6), off(d, 4.4, -2.6, 2.4), up), mix(off(d, -0.4 + t, -1.6 - 2.8 * t, 0), off(d, 0.2, 2.6, 0), up), lerp(68, 84, Math.max(fast, up * 0.8)), 10, true);
    }
  }
  return null;
}
