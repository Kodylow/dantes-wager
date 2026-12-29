import { Matrix4, Vector3, type BufferGeometry, type Mesh, type Object3D, type Scene, type SkinnedMesh } from 'three/webgpu';
import type { Enemy, Sim } from '../../sim/sim.ts';
import { B } from '../body/skel.ts';
import type { V3 } from '../../sim/types.ts';
import type { Edge } from './path.ts';

/** A weapon in a drawn hand: the bone that carries it, and how far along that bone's -Z its edge begins and ends. */
interface Blade { bone: Object3D; base: number; tip: number; /** How far the middle of it stands off the straight line, across the bone. */ bow?: [number, number] }
const spans = new WeakMap<BufferGeometry, number>(), v = new Vector3();
/** Length of what is bound to the hand's prop bone, measured once per shape. 0 when the hand is empty. */
function length(m: SkinnedMesh): number {
  let n = spans.get(m.geometry); if (n !== undefined) return n; const g = m.geometry, p = g.getAttribute('position'), si = g.getAttribute('skinIndex'), sw = g.getAttribute('skinWeight'), inv = m.skeleton.boneInverses[B.prop]; n = 0;
  if (si && sw && inv) for (let i = 0; i < p.count; i++) if (si.getX(i) === B.prop && sw.getX(i) > 0.9) n = Math.min(n, v.fromBufferAttribute(p, i).applyMatrix4(m.bindMatrix).applyMatrix4(inv).z);
  spans.set(g, n = -n); return n;
}
/** Where the middle of the blade lies, across its length: 0, 0 for a sword, well to one side for a scythe. */
function bowOf(b: Blade): [number, number] {
  const mid = (b.base + b.tip) / 2, wide = (b.tip - b.base) * 0.06, s = { x: 0, y: 0, n: 0 }, add = () => { if (Math.abs(-v.z - mid) < wide) { s.x += v.x; s.y += v.y; s.n++; } }; b.bone.updateWorldMatrix(true, true); const inv = new Matrix4().copy(b.bone.matrixWorld).invert(), rel = new Matrix4();
  b.bone.traverse(o => { const m = o as Mesh; if (!m.isMesh || (m as SkinnedMesh).isSkinnedMesh) return; const p = m.geometry.getAttribute('position'); rel.multiplyMatrices(inv, m.matrixWorld); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(rel); add(); } });
  return s.n ? [s.x / s.n, s.y / s.n] : [0, 0];
}
function bladeOf(root: Object3D): Blade | null {
  // A rig may say where its edge is; otherwise it is read from the shape in its hand.
  const said = root.userData.blade as Blade | undefined; if (said) return { ...said }; if ('blade' in root.userData) return null; let found: Blade | null = null;
  root.traverse(o => { const m = o as SkinnedMesh; if (found || !m.isSkinnedMesh || !m.skeleton?.bones[B.prop]) return; const n = length(m); if (n > 0.45) found = { bone: m.skeleton.bones[B.prop], base: n * 0.34, tip: n * 0.985 }; });
  return found;
}
/** Finds the drawn weapon of each fighter and says where its edge is now. The rigs stand in the scene at exactly the places the sim gives them, which is how they are told apart. Reads only. */
export class Blades {
  /** The middle of the blade last read. */ readonly mid: V3 = { x: 0, y: 0, z: 0 }; private hands = new WeakMap<Object3D, [Object3D, Object3D] | null>(); private body: Object3D | null = null;
  private known = new Map<string, Blade | null>(); private tries = new Map<string, number>(); private scene: Scene;
  constructor(scene: Scene) { this.scene = scene; }
  private find(id: string, x: number, y: number, z: number, yaw: number, slack: number): Blade | null {
    const was = this.known.get(id); if (was !== undefined) return was; let b: Blade | null = null, d = slack;
    for (const o of this.scene.children) { if (!o.visible || (o as { isMesh?: boolean }).isMesh || Math.abs(o.rotation.y - yaw) > 1e-4) continue; const q = Math.hypot(o.position.x - x, o.position.y - y, o.position.z - z); if (q > d || q === d && b) continue; const f = bladeOf(o); if (f) { d = q; b = f; if (id === 'hero') this.body = o; } }
    const n = (this.tries.get(id) ?? 0) + 1; this.tries.set(id, n); if (b || n > 30) this.known.set(id, b); return b;
  }
  private read(b: Blade | null, out: Edge): boolean {
    if (!b) return false; b.bow ??= bowOf(b); b.bone.updateWorldMatrix(true, false); v.set(b.bow[0], b.bow[1], -(b.base + b.tip) / 2).applyMatrix4(b.bone.matrixWorld); this.mid.x = v.x; this.mid.y = v.y; this.mid.z = v.z; v.set(0, 0, -b.base).applyMatrix4(b.bone.matrixWorld); out[0] = v.x; out[1] = v.y; out[2] = v.z; v.set(0, 0, -b.tip).applyMatrix4(b.bone.matrixWorld); out[3] = v.x; out[4] = v.y; out[5] = v.z; return true;
  }
  /** What the hero's body last said of its blade: another weapon has another. */ private said: unknown;
  hero(sim: Sim, out: Edge) { const P = sim.player, now = this.body?.userData.blade; if (now !== this.said) { this.said = now; this.known.delete('hero'); this.tries.delete('hero'); } return this.read(this.find('hero', P.p.x, P.p.y, P.p.z, P.yaw, 0.6), out); }
  /** The hero's free hand: its palm, and the elbow behind it. False until his body has been found. */
  palm(out: V3, elbow: V3): boolean {
    const o = this.body; if (!o) return false; let h = this.hands.get(o);
    if (h === undefined) { const a = o.getObjectByName('LeftHand'), b = o.getObjectByName('LeftForeArm'); h = a && b ? [a, b] : null; if (!h) o.traverse(q => { const m = q as SkinnedMesh; if (!h && m.isSkinnedMesh && m.skeleton?.bones[B.prop]) h = [m.skeleton.bones[B.hand[0]], m.skeleton.bones[B.fore[0]]]; }); this.hands.set(o, h ?? null); }
    if (!h) return false; for (const b of h) b.updateWorldMatrix(true, false); v.setFromMatrixPosition(h[1].matrixWorld); elbow.x = v.x; elbow.y = v.y; elbow.z = v.z; v.setFromMatrixPosition(h[0].matrixWorld);
    // The palm is a hand's length beyond the wrist.
    const x = v.x - elbow.x, y = v.y - elbow.y, z = v.z - elbow.z, l = Math.hypot(x, y, z) || 1; out.x = v.x + x / l * 0.13; out.y = v.y + y / l * 0.13 + 0.04; out.z = v.z + z / l * 0.13; return true;
  }
  foe(e: Enemy, out: Edge) { return this.read(this.find(e.id, e.p.x, e.p.y, e.p.z, e.yaw, 1e-3), out); }
}
