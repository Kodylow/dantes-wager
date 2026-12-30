import type { V3 } from '../types.ts';
import { angDiff, clamp, DT, v } from '../math.ts';

/** One hand on the camera for as long as a fight stages it. Every beat gives a mark: a place about Dante and what to look at from there. The operator walks to it on springs, so that a new mark is a move and never a cut, and what it gives back to play is where play begins. */
/** `az`: which side of Dante, degrees: 0 towards +Z, 90 towards +X. `el` above him, degrees; `far` in metres from his middle; `look` from his middle. `time`: about how long it takes to get there. */
export interface Mark { az: number; el: number; far: number; look: V3; fov: number; time: number; /** The same for the turn of the head, if it is not as slow. */ turn?: number; /** Go round this way if it is a long way round: 1 with rising `az`, -1 against it. */ way?: 1 | -1 }
interface Spring { x: number; v: number }
/** Dante's middle, above his feet. */ export const HUB = 1.1;
const rad = (a: number) => a * Math.PI / 180, deg = (a: number) => a * 180 / Math.PI, at = (x = 0): Spring => ({ x, v: 0 });
const go = (s: Spring, goal: number, time: number) => { const w = 2 / Math.max(0.02, time), e = Math.exp(-w * DT), d = s.x - goal, k = (s.v + w * d) * DT; s.v = (s.v - w * k) * e; s.x = goal + (d + k) * e; return s.x; };
/** How far behind it may trail, bent so that it never comes to a stop against its limit. */
const slack = (x: number, most: number) => x * most / (most + x);

/** From a place and a thing to look at, both in the fight's frame, to a mark about Dante. */
export function mark(d: V3, eye: V3, look: V3, fov: number, time: number, o: Partial<Mark> = {}): Mark {
  const x = eye.x - d.x, y = eye.y - d.y - HUB, z = eye.z - d.z, h = Math.hypot(x, z); return { az: deg(Math.atan2(x, z)), el: deg(Math.atan2(y, h)), far: Math.hypot(h, y), look: v(look.x - d.x, look.y - d.y - HUB, look.z - d.z), fov, time, ...o };
}
/** Where the play camera stands when it has settled on what a hint asks of it. */
export function play(d: V3, h: { look: V3; dist: number; height?: number; fov?: number }, time: number): Mark {
  const x = h.look.x - d.x, z = h.look.z - d.z, l = Math.hypot(x, z) || 1, up = clamp(Math.atan2(h.look.y - d.y - 1.5, l + h.dist) * 0.7, -0.5, 0.45), c = Math.cos(up), n = v(x / l * c, Math.sin(up), z / l * c), p = v(d.x - z / l * 0.46, d.y + 1.45 + (h.height ?? 0), d.z + x / l * 0.46), eye = v(p.x - n.x * h.dist, Math.max(d.y + 0.35, p.y - n.y * h.dist), p.z - n.z * h.dist);
  return mark(d, eye, v(eye.x + n.x * h.dist, eye.y + n.y * h.dist, eye.z + n.z * h.dist), h.fov ?? 62, time);
}
export class Operator {
  /** Has the picture now. */ live = false; /** Seconds since it was last given a mark. */ rest = 9;
  private az = at(); private el = at(); private far = at(); private look = [at(), at(), at()]; private fov = at(60); private body = [at(), at(), at()]; private was = v();
  /** Which way it looks at him from, degrees. */ get side() { return this.az.x; } /** How high over him it stands now, degrees, and how far off. */ get height() { return this.el.x; } get reach() { return this.far.x; }
  drop() { this.live = false; this.rest = 9; }
  /** One tick of its work. `from`: where the picture is taken from now, if it is not this operator's yet. `low`: no nearer the ground than this. */
  carry(d: V3, m: Mark, from: Mark | null, low = -Infinity): { eye: V3; at: V3; fov: number } {
    if (!this.live) { const q = from ?? m; this.az = at(q.az); this.el = at(q.el); this.far = at(q.far); this.look = [at(q.look.x), at(q.look.y), at(q.look.z)]; this.fov = at(q.fov); this.body = [at(d.x), at(d.y), at(d.z)]; this.live = true; this.was = { ...d }; }
    // Set down elsewhere by the rules, he takes the lens with him.
    if (Math.hypot(d.x - this.was.x, d.y - this.was.y, d.z - this.was.z) > 2) { this.body[0].x += d.x - this.was.x; this.body[1].x += d.y - this.was.y; this.body[2].x += d.z - this.was.z; } this.was = { ...d };
    let to = this.az.x + deg(angDiff(rad(m.az), rad(this.az.x))); if (m.way && (to - this.az.x) * m.way < -60) to += 360 * m.way;
    /* However far round it is, no faster than an eye can go with it. */ const T = m.time, L = m.turn ?? T * 0.8, az = rad(go(this.az, to, Math.max(T, Math.abs(to - this.az.x) * 0.0034))), el = rad(clamp(go(this.el, m.el, T), -80, 85)), far = Math.max(1.6, go(this.far, m.far, T)), look = v(go(this.look[0], m.look.x, L), go(this.look[1], m.look.y, L), go(this.look[2], m.look.z, L));
    // The camera has weight of its own: he who is flung gets away from it a little, and it comes after.
    const ex = go(this.body[0], d.x, 0.3) - d.x, ey = go(this.body[1], d.y, 0.3) - d.y, ez = go(this.body[2], d.z, 0.3) - d.z, e = Math.hypot(ex, ey, ez), k = e > 1e-6 ? slack(e, 0.3 * far) / e : 0, w = e > 1e-6 ? slack(e, 0.07 * far) / e : 0;
    const c = v(d.x, d.y + HUB, d.z), eye = v(c.x + Math.sin(az) * Math.cos(el) * far + ex * k, Math.max(low, c.y + Math.sin(el) * far + ey * k), c.z + Math.cos(az) * Math.cos(el) * far + ez * k);
    return { eye, at: v(c.x + look.x + ex * w, c.y + look.y + ey * w, c.z + look.z + ez * w), fov: go(this.fov, m.fov, 0.35) };
  }
}
