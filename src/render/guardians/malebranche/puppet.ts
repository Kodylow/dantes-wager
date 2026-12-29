import { Bone, Quaternion, Vector3 } from 'three/webgpu';
import type { BoneDef } from '../sculpt.ts';
/** Poses bones by where they point in the body's own space, so that a limb can be told "reach there" and not "turn by so much". */
const inv = new Quaternion(), t1 = new Vector3(), t2 = new Vector3(), Z = new Vector3(0, 0, 1);
export class Puppet {
  q: Record<string, Quaternion> = {}; p: Record<string, Vector3> = {}; bone: Record<string, Bone> = {}; roots: Bone[] = []; list: Bone[] = []; private rest: Record<string, Vector3> = {}; private up: Record<string, string | undefined> = {}; private dirs: Record<string, Vector3> = {}; len: Record<string, number> = {};
  constructor(defs: BoneDef[]) { for (const b of defs) { const o = new Bone(), pa = b.parent ? defs.find(d => d.name === b.parent)! : null, r = new Vector3(b.at[0] - (pa?.at[0] ?? 0), b.at[1] - (pa?.at[1] ?? 0), b.at[2] - (pa?.at[2] ?? 0)); o.name = b.name; o.position.copy(r); this.rest[b.name] = r.clone(); this.up[b.name] = b.parent; this.q[b.name] = new Quaternion(); this.p[b.name] = new Vector3(...b.at); this.bone[b.name] = o; this.list.push(o); if (pa) this.bone[pa.name].add(o); else this.roots.push(o); } }
  /** The way a bone lies at rest, and its length, from its joint to a point given in body space. */
  axis(name: string, from: readonly number[], to: readonly number[]) { const v = new Vector3(to[0] - from[0], to[1] - from[1], to[2] - from[2]); this.len[name] = v.length(); this.dirs[name] = v.normalize(); }
  private place(name: string) { const u = this.up[name]; if (u) this.p[name].copy(this.rest[name]).applyQuaternion(this.q[u]).add(this.p[u]); return u; }
  /** Body-space attitude; `at` moves a root bone. */
  set(name: string, q: Quaternion, at?: Vector3) { const u = this.place(name), b = this.bone[name]; this.q[name].copy(q); if (u) b.quaternion.copy(inv.copy(this.q[u]).invert()).multiply(q); else { b.quaternion.copy(q); if (at) { this.p[name].copy(at); b.position.copy(at); } } }
  /** Turn relative to the parent. */
  bend(name: string, local: Quaternion) { const u = this.place(name); this.q[name].copy(u ? this.q[u] : inv.identity()).multiply(local); this.bone[name].quaternion.copy(local); }
  /** Point a bone along `d` (body space), rolling no more than it must. */
  aim(name: string, d: Vector3) { const u = this.place(name), base = u ? this.q[u] : inv.identity(); t1.copy(this.dirs[name]).applyQuaternion(base); const q = new Quaternion().setFromUnitVectors(t1, t2.copy(d).normalize()).multiply(base); this.set(name, q); }
  /** The way a bone lies at rest. */
  dir(name: string) { return this.dirs[name]; }
  /** Turn a fist so that the shaft `n` lies across its palm. */
  aim2(name: string, n: Vector3) { const u = this.place(name)!; t1.copy(Z).applyQuaternion(this.q[u]); t2.copy(n); if (t1.dot(t2) < 0) t2.negate(); this.set(name, new Quaternion().setFromUnitVectors(t1, t2.normalize()).multiply(this.q[u])); }
  /** Two bones reaching from the joint of `a` to `to`, the middle joint thrown toward `pole`. */
  reach(a: string, b: string, to: Vector3, pole: Vector3) { this.place(a); const s = this.p[a], l1 = this.len[a], l2 = this.len[b], n = to.clone().sub(s), d = Math.min(l1 + l2 - 1e-3, Math.max(Math.abs(l1 - l2) + 1e-3, n.length())); n.normalize(); const x = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - x * x)), side = pole.clone().addScaledVector(n, -pole.dot(n)).normalize(), mid = n.clone().multiplyScalar(x).addScaledVector(side, h); this.aim(a, mid); this.aim(b, n.multiplyScalar(d).sub(mid)); }
}
