/** What steel leaves in him: a slit that runs behind the point as it is dragged, narrow at the blade and gaping where the blade has been. */
import { Vector3, Vector4 } from 'three/webgpu';
import { fog, near, ramp, sm, tsl, type N } from './body-kit.ts';
const { float, length, mix, uniformArray, vec3 } = tsl;

export class Gashes {
  /** Where each begins and how deep it has gone; where the blade is now and how far the slit has opened. */
  private a: Vector4[]; private b: Vector4[]; private A: N; private B: N; private n: number; private used: boolean[]; private flat: number; private wide: number; private t = new Vector3();
  /** `flat`: how much height counts (on the hand the hide lies in folds over the bone). `wide`: half a slit, in metres. */
  constructor(n: number, wide: number, flat = 1) { this.n = n; this.wide = wide; this.flat = flat; this.a = Array.from({ length: n }, () => new Vector4(0, -999, 0, 0)); this.b = Array.from({ length: n }, () => new Vector4(0, -999, 0, 0)); this.A = uniformArray(this.a, 'vec4') as N; this.B = uniformArray(this.b, 'vec4') as N; this.used = new Array<boolean>(n).fill(false); }
  /** The point is in him at `p`. */
  run(i: number, p: Vector3, dt: number) { const a = this.a[i], b = this.b[i]; if (!this.used[i]) { this.used[i] = true; a.set(p.x, p.y, p.z, 0); b.set(p.x, p.y, p.z, 0); } b.x = p.x; b.y = p.y; b.z = p.z; const l = this.t.set(b.x - a.x, (b.y - a.y) * this.flat, b.z - a.z).length(); a.w += (1 - a.w) * near(dt, 40); b.w = Math.max(b.w, sm(l / 0.5)); }
  clear() { for (let i = 0; i < this.n; i++) if (this.used[i]) { this.used[i] = false; this.a[i].set(0, -999, 0, 0); this.b[i].set(0, -999, 0, 0); } }
  /** Lays them on a skin: raised pale lips, and between them wet dark meat. `k`: how much of them shows. */
  over(o: { c: N; rough: N; glow?: N; p: N }, k: N = float(1), meat: N = vec3(0.05, 0.008, 0.008), /** What burns at the bottom of him. */ ember: N = vec3(1.7, 0.95, 0.35)) {
    const s = vec3(1, this.flat, 1), torn = fog(o.p.xz.mul(0.9).add(o.p.yy.mul(0.7))).g.sub(0.5).mul(0.5).toVar(); let cut: N = float(0), lip: N = float(0), core: N = float(0);
    for (let i = 0; i < this.n; i++) {
      const a = this.A.element(i) as N, b = this.B.element(i) as N, ab = b.xyz.sub(a.xyz).mul(s), ap = o.p.sub(a.xyz).mul(s), h = ap.dot(ab).div(ab.dot(ab).max(1e-4)).clamp(0, 1), d = length(ap.sub(ab.mul(h)));
      // Widest a third of the way along; at the blade no wider than the blade.
      const w = mix(float(0.05), h.mul(2.6).min(h.oneMinus().mul(1.2).add(0.25)).clamp(0.22, 1).mul(this.wide), b.w).mul(torn.add(1)).mul(a.w).toVar();
      cut = cut.max(ramp(1, 0.7, d.div(w.max(1e-3))).mul(a.w)); lip = lip.max(ramp(1.75, 1.0, d.div(w.max(1e-3))).mul(a.w)); core = core.max(ramp(0.36, 0.05, d.div(w.max(1e-3))).mul(a.w).mul(b.w));
    }
    const C = cut.mul(k).toVar(), Q = lip.mul(k).sub(C).max(0).toVar();
    o.c.assign(mix(o.c, mix(vec3(0.2, 0.05, 0.045), vec3(0.42, 0.34, 0.32), torn.add(0.5)), Q.mul(0.85))); o.c.assign(mix(o.c, meat, C)); o.rough.assign(mix(o.rough, float(0.16), C.max(Q.mul(0.7)))); o.glow?.addAssign(ember.mul(core).mul(ramp(0.5, 0.68, fog(o.p.xz.mul(0.83).add(o.p.yy.mul(1.1))).r)).mul(k).mul(0.3));
  }
}
/** On the back of the hand he cuts open, and on the faces he climbs. */
export const GASH = { hand: new Gashes(4, 0.23, 0.12), face: new Gashes(4, 0.17) };
