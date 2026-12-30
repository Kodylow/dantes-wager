/** What a man throws up who comes down in a heap from a great height: leaves by the hundred, or snow, straw, dust. Each piece flies as such a thing flies: thrown hard, stopped at once by the air, and then down slowly, turning over and sliding from side to side, until it lies.
 *  Picture only. One mesh, one draw call, and nothing at all is drawn when nothing flies. */
import { BufferAttribute, BufferGeometry, Color, DoubleSide, DynamicDrawUsage, InstancedMesh, Matrix4, MeshStandardNodeMaterial, Quaternion, Vector3 } from 'three/webgpu';
import { positionView } from 'three/tsl';
import type { Leap, V3 } from '../../sim/types.ts';
export type Into = NonNullable<Leap['into']>;
const MOST = 640, X = new Vector3(1, 0, 0), Y = new Vector3(0, 1, 0), a = new Vector3(), b = new Vector3(), q = new Quaternion(), q2 = new Quaternion(), M = new Matrix4(), C = new Color();
/** Colours, length and width in metres, how fast it sinks, how far it slides as it falls. */
const KINDS: Record<Exclude<Into, 'water'>, { tints: number[]; long: [number, number]; wide: number; sink: number; sway: number }> = {
  leaves: { tints: [0xb07a34, 0x8a4c1c, 0xc09048, 0x9c6a2a, 0x5a3218, 0xa86a28], long: [0.07, 0.15], wide: 0.62, sink: 1.5, sway: 1.5 },
  straw: { tints: [0xb8964e, 0xcfb066, 0x8f7238], long: [0.14, 0.3], wide: 0.06, sink: 2.6, sway: 0.5 },
  snow: { tints: [0xdfe8f2, 0xc6d4e4], long: [0.025, 0.07], wide: 0.9, sink: 2.2, sway: 0.4 },
  ash: { tints: [0x8c8885, 0xa8a4a0, 0x5e5a58, 0x3c3836], long: [0.02, 0.075], wide: 0.85, sink: 0.9, sway: 1.1 },
  dust: { tints: [0x5c5248, 0x453d36, 0x73675a], long: [0.02, 0.07], wide: 0.8, sink: 5, sway: 0.1 },
};
interface Bit { x: number; y: number; z: number; vx: number; vy: number; vz: number; q: Quaternion; ax: Vector3; w: number; p: number; f: number; sink: number; sway: number; l: number; s: number; age: number; life: number; floor: number; down: number }
/** A leaf bent along its rib and up at the tip: flat ones are lost whenever they turn their edge to the eye. */
const leaf = () => { const g = new BufferGeometry(), n = 5, p: number[] = [], ix: number[] = []; for (let i = 0; i <= n; i++) { const u = i / n, w = Math.sin(Math.PI * Math.min(1, u * 0.94 + 0.05)) ** 0.8 * 0.5, y = 0.22 * (u - 0.45) ** 2 * 4; p.push(-w, y + w * 0.35, u - 0.5, 0, y, u - 0.5, w, y + w * 0.35, u - 0.5); if (i) { const k = i * 3; ix.push(k - 3, k - 2, k, k - 2, k + 1, k, k - 2, k - 1, k + 1, k - 1, k + 2, k + 1); } } g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3)); g.setIndex(ix); g.computeVertexNormals(); return g; };

export class Leaves {
  readonly mesh: InstancedMesh; private all: Bit[] = []; private seed = 7; private owed = 0;
  constructor() { const m = new MeshStandardNodeMaterial({ side: DoubleSide, roughness: 0.82, metalness: 0 }); /* One that sails into the lens is a brown wall and no leaf. */ m.maskNode = positionView.z.negate().greaterThan(1.1); this.mesh = new InstancedMesh(leaf(), m, MOST); this.mesh.instanceMatrix.setUsage(DynamicDrawUsage); this.mesh.setColorAt(0, C.set(0xffffff)); this.mesh.frustumCulled = false; this.mesh.castShadow = false; this.mesh.receiveShadow = true; this.mesh.count = 0; this.mesh.visible = false; }
  private r() { this.seed = this.seed * 16807 % 2147483647; return this.seed / 2147483647; }
  private one(kind: Exclude<Into, 'water'>, x: number, y: number, z: number, vx: number, vy: number, vz: number, floor: number) {
    const K = KINDS[kind], l = K.long[0] + this.r() * (K.long[1] - K.long[0]), at = this.all.length < MOST ? this.all.length : Math.floor(this.r() * MOST), o: Bit = { x, y, z, vx, vy, vz, q: new Quaternion().setFromAxisAngle(a.set(this.r() - 0.5, this.r() - 0.5, this.r() - 0.5).normalize(), this.r() * 6.283), ax: new Vector3(this.r() - 0.5, (this.r() - 0.5) * 0.5, this.r() - 0.5).normalize(), w: 5 + this.r() * 11, p: this.r() * 6.283, f: 2.2 + this.r() * 2.4, sink: K.sink * (0.7 + this.r() * 0.6), sway: K.sway * (0.5 + this.r()), l, s: l * K.wide, age: 0, life: 5 + this.r() * 5, floor: floor + 0.01 + this.r() * 0.05, down: 0 };
    this.all[at] = o; this.mesh.setColorAt(at, C.set(K.tints[Math.floor(this.r() * K.tints.length)]).multiplyScalar(0.75 + this.r() * 0.5)); this.mesh.instanceColor!.needsUpdate = true;
  }
  /** He goes in, `hard` metres a second: a crown thrown out all round, and a tall sheaf up out of the hole he has made, leaning on the way he went. `top`: metres from the floor to the top of the heap. */
  crash(kind: Into, p: V3, way: { x: number; z: number }, hard: number, top = 0.95) {
    if (kind === 'water') return; const k = Math.min(1.3, 0.55 + hard / 34), n = Math.round(420 * Math.min(1, k));
    for (let i = 0; i < n; i++) { const t = this.r() * 6.283, up = i % 3 === 0, w = up ? this.r() * 0.45 : 0.5 + this.r() * 0.6, v = up ? 1 + this.r() * 1.4 : 3 + this.r() * 4.4, c = Math.cos(t), s = Math.sin(t); this.one(kind, p.x + c * w, p.y + top * (0.95 + this.r() * 0.3), p.z + s * w, (c * v + way.x * (up ? 1.6 : 1.1)) * k, (up ? 6.5 + this.r() * 6.5 : 2.4 + this.r() * 4.6) * k, (s * v + way.z * (up ? 1.6 : 1.1)) * k, p.y); }
  }
  /** He gets up out of it, and it pours off him. */
  rise(kind: Into, p: V3, way: { x: number; z: number }) { if (kind === 'water') return; for (let i = 0; i < 90; i++) { const t = this.r() * 6.283, w = this.r() * 0.5; this.one(kind, p.x + Math.cos(t) * w, p.y + 0.7 + this.r() * 0.8, p.z + Math.sin(t) * w, Math.cos(t) * (0.6 + this.r() * 2) + way.x * 1.8, 1.2 + this.r() * 3.4, Math.sin(t) * (0.6 + this.r() * 2) + way.z * 1.8, p.y); } }
  /** He goes out of it running, and draws it after him. */
  drag(kind: Into, p: V3, v: V3, dt: number, share: number) { if (kind === 'water') return; for (this.owed += dt * 190 * share; this.owed >= 1; this.owed--) { const t = this.r() * 6.283, w = this.r() * 0.4; this.one(kind, p.x + Math.cos(t) * w, p.y + 0.2 + this.r() * 1.1, p.z + Math.sin(t) * w, v.x * (0.35 + this.r() * 0.6) + Math.cos(t) * 1.4, 0.8 + this.r() * 3, v.z * (0.35 + this.r() * 0.6) + Math.sin(t) * 1.4, p.y); } }
  update(dt: number, warm = false) {
    const all = this.all; let n = 0;
    for (let i = 0; i < all.length; i++) {
      const o = all[i]; o.age += dt; if (o.age > o.life) { const l = all.pop()!; if (l !== o) { all[i] = l; this.mesh.getColorAt(all.length, C); this.mesh.setColorAt(i, C); this.mesh.instanceColor!.needsUpdate = true; i--; } continue; }
      if (!o.down) {
        const sp = Math.hypot(o.vx, o.vy, o.vz), g = 9.8, /* Thrown by the armful they take the air along with them, and only then does it stop them. */ near = Math.min(1, o.age / 0.75), d = g / (o.sink * o.sink) * sp * (0.045 + 0.955 * near * near * near), h = Math.min(1, d * dt); o.vx -= o.vx * h; o.vz -= o.vz * h; o.vy += -g * dt - o.vy * h; const slow = Math.max(0, 1 - sp / 6), w = o.age * o.f + o.p, side = Math.cos(w) * o.sway * slow; a.copy(X).applyAxisAngle(Y, o.p);
        o.x += (o.vx + a.x * side) * dt; o.z += (o.vz + a.z * side) * dt; o.y += (o.vy + Math.abs(Math.sin(w)) * 0.5 * slow) * dt; o.q.premultiply(q.setFromAxisAngle(o.ax, o.w * (0.3 + Math.min(1, sp / 5)) * dt)); if (o.y < o.floor) { o.y = o.floor; o.down = o.age; }
      } else { b.copy(Y).applyQuaternion(o.q); if (b.y < 0) b.negate(); q.slerpQuaternions(q2.identity(), q.setFromUnitVectors(b, Y), 1 - Math.exp(-dt * 12)); o.q.premultiply(q); }
      const s = Math.min(1, (o.life - o.age) / 0.8); M.compose(a.set(o.x, o.y, o.z), o.q, b.set(o.s * s, o.l * s, o.l * s)); this.mesh.setMatrixAt(n++, M);
    }
    this.mesh.count = Math.max(n, warm ? 1 : 0); if (warm && !n) this.mesh.setMatrixAt(0, M.makeScale(0, 0, 0)); this.mesh.visible = this.mesh.count > 0; if (this.mesh.visible) this.mesh.instanceMatrix.needsUpdate = true;
  }
  dispose() { this.mesh.geometry.dispose(); (this.mesh.material as MeshStandardNodeMaterial).dispose(); this.mesh.dispose(); }
}
