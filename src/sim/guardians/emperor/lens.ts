import type { V3 } from '../../types.ts';
import { clamp, lerp, v } from '../../math.ts';
import type { CameraHint } from '../types.ts';
import type { Emperor } from '../emperor.ts';
import { K } from '../emperor.ts';
import { E } from './plan.ts';

/** Where the camera would stand. On the lake it stays low behind Dante and keeps the whole of him in the sky; on his body it is close, and turns with what Dante holds. */
const S = (u: number) => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); }, mix = (a: V3, b: V3, k: number) => v(lerp(a.x, b.x, k), lerp(a.y, b.y, k), lerp(a.z, b.z, k));
/** `at`: where Dante is, in the world. */
export function lens(g: Emperor, at: V3): CameraHint | null {
  if (g.won || g.phase === 'sleep') return null;
  const d = g.mine(at), a = g.act, face = v(0, E.heads.y + g.heave, 14), shot = (eye: V3, look: V3, fov: number, cut?: number, rider = false): CameraHint => ({ shot: { eye: g.world(eye), at: g.world(look), fov, cut, rider } });
  if (g.ride) {
    const R = g.ride, t = R.t + R.wait;
    if (R.id === 'bone') { if (R.step >= 4 && R.step <= 6) return shot(v(d.x + 6, d.y + 1.5, d.z + 7 + t * 0.6), mix(v(d.x, d.y + 1, d.z), face, 0.3), 52, 2, true); return shot(v(d.x + 5.5, d.y + 2.4, d.z + 5.5), v(d.x, d.y + 0.8, d.z), 50, 1, true); }
    if (R.id === 'lift') return shot(v(d.x - 5 - 2 * S(t / 2), d.y + 2.2, d.z + 8), mix(v(d.x, d.y + 1, d.z), face, 0.45), 62, 3, true);
    if (R.id === 'jaws') { const s = R.step, cut = s < 4 ? 4 : s < 7 ? 5 : s < 10 ? 6 : 7, o = [v(-8, 2, 9), v(-10, 5, -8), v(10, 1.5, 8), v(5, 1.5, 11)][cut - 4]; return shot(v(d.x + o.x, d.y + o.y, d.z + o.z), v(d.x, d.y + 1.2, d.z), 58, cut, true); }
    return { ...shot(v(d.x + 8, d.y + 1.5, d.z + 3), v(d.x, d.y + 1, d.z), 56, 9, true), roll: Math.PI * g.roll };
  }
  switch (g.phase) {
    case 'mill': return { look: g.world(v(0, 60, 0)), dist: 7, height: -0.3, fov: lerp(58, 68, S(g.pt / K.mill)) };
    case 'gales': return { look: g.world(v(0, 62, 0)), dist: g.wind > 0 ? 7.4 : 8.4, height: -0.2, fov: lerp(68, 78, g.wind) };
    case 'eyes': { const x = a && a.kind !== 'wings' && a.kind !== 'stars' ? g.hand.p.x * 0.4 : 0; return { look: g.world(v(x, a?.kind === 'slam' ? 34 : 56, 20)), dist: a ? 9.2 : 8.2, height: 0.2, fov: 78 }; }
    case 'beast': return { dist: 7.6, height: 1.2, fov: 78, look: a?.kind === 'claw' ? g.world(a.at) : undefined };
    case 'wound': return { dist: 7, height: 1.6, fov: 72, look: g.world(v(E.brow.c.x, E.brow.c.y + g.heave, E.brow.c.z)) };
    case 'descent': return shot(v(d.x + 8.5, d.y + 6.5, d.z), v(d.x - 0.6, d.y - 5, d.z), 74, 8, true);
  }
  return null;
}
