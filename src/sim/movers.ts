import type { Mover, Solid, V3 } from './types.ts';
import { v } from './math.ts';

/** Live state of one mover. Renderers: draw solid `solid` at `c`, blending from `prev` between ticks. */
export interface MoverState {
  id: string; solid: string; mover: Mover;
  /** Centre of the solid now, and one tick ago. */
  c: V3; prev: V3;
  /** Metres per second. */
  vel: V3;
  /** Metres travelled in total: divide by the radius for the angle of a rolling weight. */
  travel: number;
  on: boolean; clock: number;
}
export class Track {
  /** Seconds for one full schedule (infinite for once). */
  readonly period: number; readonly m: Mover; readonly home: V3;
  private legs: { a: V3; b: V3; t: number }[] = [];
  private pause: number; private ease: boolean;
  constructor(m: Mover, s: Solid) {
    this.m = m; this.home = { ...s.c }; this.pause = m.pause ?? 0; this.ease = m.ease ?? (m.mode === 'pingpong' || m.mode === 'once');
    const pts = m.mode === 'pingpong' ? [...m.path, ...m.path.slice(0, -1).reverse()] : m.mode === 'loop' ? [...m.path, m.path[0]] : m.path;
    for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i]; this.legs.push({ a, b, t: Math.max(1e-3, Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z) / m.speed) }); }
    this.period = this.legs.reduce((n, l) => n + l.t + this.pause, 0);
  }
  /** Which repetition a clock value falls in: a change means a `reset` mover has jumped home. */
  lap(clock: number) { return this.m.mode === 'once' ? 0 : Math.floor(clock / this.period); }
  /** Centre of the solid at a clock value. Pure, so leaps can be aimed at where a platform will be. */
  at(clock: number): V3 {
    let t = this.m.mode === 'once' ? Math.min(clock, this.period) : clock % this.period, o: V3 = this.m.path[0] ?? v();
    for (const l of this.legs) {
      if (t < this.pause) { o = l.a; break; } t -= this.pause;
      if (t < l.t) { let u = t / l.t; if (this.ease) u = u * u * (3 - 2 * u); o = { x: l.a.x + (l.b.x - l.a.x) * u, y: l.a.y + (l.b.y - l.a.y) * u, z: l.a.z + (l.b.z - l.a.z) * u }; break; }
      t -= l.t; o = l.b;
    }
    return { x: this.home.x + o.x, y: this.home.y + o.y, z: this.home.z + o.z };
  }
}
