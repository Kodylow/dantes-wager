import type { V3 } from './types.ts';
import { clamp, yawOf } from './math.ts';

/** A polyline measured in metres along its length. Before the start it runs on straight back. */
export class Path {
  readonly length: number; private pts: V3[]; private cum: number[] = [0];
  constructor(pts: V3[]) { this.pts = pts; for (let i = 1; i < pts.length; i++) this.cum.push(this.cum[i - 1] + Math.max(1e-6, Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y, pts[i].z - pts[i - 1].z))); this.length = this.cum[this.cum.length - 1]; }
  private leg(s: number) { let i = 1; while (i < this.pts.length - 1 && s > this.cum[i]) i++; return i; }
  at(s: number): V3 { const i = this.leg(s), a = this.pts[i - 1], b = this.pts[i], u = Math.min(1, (s - this.cum[i - 1]) / (this.cum[i] - this.cum[i - 1])); return { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u, z: a.z + (b.z - a.z) * u }; }
  yaw(s: number) { const i = this.leg(s), a = this.pts[i - 1], b = this.pts[i]; return yawOf(b.x - a.x, b.z - a.z); }
  /** Distance along the path of its closest point to `p`, looking only between `from` and `to` so that switchbacks do not confuse it. */
  near(p: V3, from = -Infinity, to = Infinity): number {
    let best = clamp(from, 0, this.length), bd = Infinity;
    for (let i = 1; i < this.pts.length; i++) {
      if (this.cum[i] < from || this.cum[i - 1] > to) continue;
      const a = this.pts[i - 1], b = this.pts[i], x = b.x - a.x, y = b.y - a.y, z = b.z - a.z, L = this.cum[i] - this.cum[i - 1];
      const u = clamp(((p.x - a.x) * x + (p.y - a.y) * y + (p.z - a.z) * z) / (L * L), clamp((from - this.cum[i - 1]) / L, 0, 1), clamp((to - this.cum[i - 1]) / L, 0, 1));
      const d = Math.hypot(a.x + x * u - p.x, a.y + y * u - p.y, a.z + z * u - p.z); if (d < bd) { bd = d; best = this.cum[i - 1] + L * u; }
    }
    return best;
  }
  /** Sideways distance from the path at `s`. */
  off(p: V3, s: number) { const q = this.at(s); return Math.hypot(p.x - q.x, p.z - q.z); }
}
