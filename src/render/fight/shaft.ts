import { BufferGeometry, ConeGeometry, CylinderGeometry, Float32BufferAttribute, Mesh, MeshStandardNodeMaterial, PlaneGeometry, Quaternion, Vector3, type Object3D, type Scene } from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Binder } from '../body/bind.ts';

/** An archer's own arrows, in seconds of the finisher. */
export interface Shot {
  /** The first is let go; his blade turns it. */ loose: number; turned: number; /** A second is on the string from here to here, and never flies. */ nocked: readonly [number, number];
  /** His left hand has one out of the quiver; it is in under the jaw; the notch is struck, and it goes on through. */ take: number; in: number; driven: number;
}
/** What its bow does at a second: how far drawn, and whether there is nothing on the string. */
export const bowed = (s: Shot, t: number) => ({ draw: t < s.loose ? 1 : t > s.nocked[0] && t < s.nocked[1] ? 0.25 * Math.min(1, (t - s.nocked[0]) / 0.15) : 0, spent: !(t < s.loose || t > s.nocked[0] && t < s.nocked[1]) });
const LONG = 0.8, ease = (x: number) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); }, AHEAD = new Vector3(0, 0, -1), A = new Vector3(), B = new Vector3(), D = new Vector3(), Q = new Quaternion(), R = new Quaternion();
/** Where it goes in, from the joint of the neck, and which way: up through the jaw and out at the back of the skull. */ const WOUND = new Vector3(0, 0.035, -0.075), WAY = new Vector3(0, 0.40, 0.92).normalize();
/** The point is at the origin and the notch behind it, at +Z. */
function arrow(): BufferGeometry {
  const tint = (g: BufferGeometry, c: [number, number, number], m: number) => { const n = g.attributes.position.count, k = new Float32Array(n * 3), u = new Float32Array(n * 2); for (let i = 0; i < n; i++) { k.set(c, i * 3); u.set([m, 0], i * 2); } g.setAttribute('color', new Float32BufferAttribute(k, 3)); g.setAttribute('uv', new Float32BufferAttribute(u, 2)); return g; };
  const shaft = tint(new CylinderGeometry(0.0055, 0.0055, LONG - 0.07, 7).rotateX(Math.PI / 2).translate(0, 0, 0.07 + (LONG - 0.07) / 2), [0.062, 0.042, 0.027], 0), head = tint(new ConeGeometry(0.0145, 0.09, 4).rotateX(-Math.PI / 2).translate(0, 0, 0.045), [0.2, 0.2, 0.21], 1);
  const vanes = [0, 1, 2].map(i => tint(new PlaneGeometry(0.024, 0.15).rotateX(Math.PI / 2).translate(0.016, 0, LONG - 0.1).rotateZ(i * 2.094), [0.05, 0.035, 0.03], 0)); return mergeGeometries([shaft, head, ...vanes])!;
}
/** Two arrows, made with the level: the one that is turned aside, and the one that comes home. */
export class Shaft {
  private m: Mesh[]; private warm = 40; private lies = 0; private at: Object3D | null = null; private hit: Vector3 | null = null; private n = { p: new Vector3(), q: new Quaternion() };
  constructor(scene: Scene) { const mat = new MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.15, side: 2 }), g = arrow(); this.m = [0, 1].map(() => { const o = new Mesh(g, mat); o.castShadow = true; o.frustumCulled = false; o.scale.setScalar(1e-4); scene.add(o); return o; }); }
  private put(o: Mesh, p: Vector3, way: Vector3) { o.visible = true; o.scale.setScalar(1); o.position.copy(p); o.quaternion.setFromUnitVectors(AHEAD, D.copy(way).normalize()); }
  hold(s: Shot, t: number, bind: Binder, floor: number) {
    const [a, b] = this.m, at = (n: string, o: Vector3) => bind.point(n, o); this.lies = 9; a.visible = b.visible = false; if (t < s.loose) { this.hit = null; this.at = null; }
    if (t >= s.loose && t < s.turned) { const from = at('foe.RightHand', new Vector3()), hilt = at('hero.hilt', new Vector3()), to = at('hero.tip', new Vector3()).lerp(hilt, 0.45), u = (t - s.loose) / (s.turned - s.loose), way = to.clone().sub(from).normalize(); this.put(a, from.lerp(to, u), way); this.hit = to.clone(); }
    else if (t >= s.turned && this.hit) { /* Off the flat of the blade, over and over, and down. */ const u = t - s.turned, v = bind.dir([1.9, 1.7, 3.4], new Vector3()), p = this.hit.clone().addScaledVector(v, u); p.y -= 4.9 * u * u; const low = p.y < floor + 0.02; if (low) { const w = (v.y + Math.sqrt(v.y * v.y + 19.6 * (this.hit.y - floor - 0.02))) / 9.8; p.copy(this.hit).addScaledVector(v, w); p.y = floor + 0.02; } const spin = low ? 0 : u * 17, side = bind.dir([0.5, 0, 0.86], new Vector3()); this.put(a, p, A.set(side.x * Math.cos(spin), low ? 0 : Math.sin(spin), side.z * Math.cos(spin))); }
    if (t < s.take) return; bind.frame('foe.Neck1', B, Q); const S = bind.foe.s, wound = WOUND.clone().multiplyScalar(S).applyQuaternion(Q).add(B), way = WAY.clone().applyQuaternion(Q);
    if (t < s.in) { // Out of the quiver by the notch, point down; turned in his hand; and in.
      const fist = at('hero.LeftGrip', new Vector3()), u = ease((t - s.take - 0.08) / (s.in - s.take - 0.16)), aim = way.clone().lerp(wound.clone().sub(fist).normalize(), 0.35 * (1 - ease((t - s.in + 0.08) / 0.08))).normalize(), d = new Vector3(0, -1, 0).lerp(aim, u).normalize(), p = fist.addScaledVector(d, LONG * 0.72), near = ease((t - s.in + 0.07) / 0.07); p.lerp(wound.clone().addScaledVector(way, 0.10), near); this.put(b, p, d); return;
    }
    const deep = 0.10 + 0.30 * ease((t - s.driven) / 0.045); this.put(b, wound.addScaledVector(way, deep), way); this.at = bind.foe.bone('Neck1') ?? null; if (this.at) { this.at.updateWorldMatrix(true, false); this.n.p.copy(this.at.worldToLocal(A.copy(b.position))); this.at.getWorldQuaternion(R); this.n.q.copy(R.invert()).multiply(b.quaternion); }
  }
  /** It stays in the dead man, and goes when he does. */
  update(dt: number) { if (this.warm > 0 && --this.warm === 0) for (const o of this.m) { o.frustumCulled = true; if (this.lies <= 0) o.visible = false; } if (this.lies <= 0) return; this.lies -= dt; if (this.lies < 8.9 && this.at) { const b = this.m[1]; this.at.updateWorldMatrix(true, false); b.position.copy(this.at.localToWorld(A.copy(this.n.p))); this.at.getWorldQuaternion(R); b.quaternion.copy(R).multiply(this.n.q); } if (this.lies <= 0 || this.lies < 6 && this.at && !this.at.parent) { this.lies = 0; for (const o of this.m) o.visible = false; } }
  drop() { for (const o of this.m) o.removeFromParent(); this.m[0].geometry.dispose(); (this.m[0].material as MeshStandardNodeMaterial).dispose(); }
}
