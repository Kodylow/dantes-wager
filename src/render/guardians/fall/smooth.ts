/** One of his spines as it is to be drawn now: the rules step sixty times a second and the picture whenever it likes, and he moves half a metre in a step. */
import { Vector3 } from 'three/webgpu';
import type { V3 } from '../../../sim/types.ts';
import type { Snake } from '../../../sim/guardians/fall/snake.ts';
const N = 37;
export class Smooth { p = Array.from({ length: N }, () => new Vector3()); up = Array.from({ length: N }, () => new Vector3(0, 1, 0)); private now: V3[] | null = null; private was: V3[] | null = null; private of: Snake | null = null; private ticks = 1; private a = new Vector3(); private b = new Vector3(); private c = new Vector3();
  update(s: Snake, k: number, passed: number) { if (s.p !== this.now) { this.was = this.of === s && passed < 5 ? this.now : null; this.now = s.p; this.of = s; this.ticks = Math.max(1, passed); } const w = this.was; for (let i = 0; i < N; i++) { const q = this.p[i].set(s.p[i].x, s.p[i].y, s.p[i].z), u = s.up[i]; this.up[i].set(u.x, u.y, u.z); if (w && Math.abs(w[i].x - q.x) + Math.abs(w[i].y - q.y) + Math.abs(w[i].z - q.z) < 6) { const e = (k - 1) / this.ticks; q.x += (q.x - w[i].x) * e; q.y += (q.y - w[i].y) * e; q.z += (q.z - w[i].z) * e; } } }
  /** To his right, up from his back, and toward his tail. */
  axes(i: number, x: Vector3, y: Vector3, z: Vector3) { const k = Math.max(0, Math.min(N - 2, Math.floor(i))), f = Math.max(0, Math.min(1, i - k)); z.subVectors(this.p[Math.min(N - 1, k + 1)], this.p[k]).lerp(this.a.subVectors(this.p[Math.min(N - 1, k + 2)], this.p[Math.min(N - 2, k + 1)]), f).normalize(); y.copy(this.up[k]).lerp(this.up[Math.min(N - 1, k + 1)], f); x.crossVectors(y, z).normalize(); y.crossVectors(z, x); }
  at(i: number, x: number, h: number, out: Vector3) { const k = Math.max(0, Math.min(N - 2, Math.floor(i))), f = Math.max(0, Math.min(1, i - k)); this.axes(i, this.a.clone(), this.b, this.c); const r = new Vector3().crossVectors(this.b, this.c); return out.copy(this.p[k]).lerp(this.p[k + 1], f).addScaledVector(r, x).addScaledVector(this.b, h); }
}
