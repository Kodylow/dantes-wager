import { Vector3, type BufferGeometry, type Object3D, type Scene, type SkinnedMesh } from 'three/webgpu';
import type { Enemy, Sim } from '../../sim/sim.ts';
import { B } from '../body/skel.ts';
import type { Edge } from './path.ts';

/** A weapon in a drawn hand: the bone that carries it, and how far along that bone's -Z its edge begins and ends. */
interface Blade { bone: Object3D; base: number; tip: number }
const spans = new WeakMap<BufferGeometry, number>(), v = new Vector3();
/** Length of what is bound to the hand's prop bone, measured once per shape. 0 when the hand is empty. */
function length(m: SkinnedMesh): number {
  let n = spans.get(m.geometry); if (n !== undefined) return n; const g = m.geometry, p = g.getAttribute('position'), si = g.getAttribute('skinIndex'), sw = g.getAttribute('skinWeight'), inv = m.skeleton.boneInverses[B.prop]; n = 0;
  if (si && sw && inv) for (let i = 0; i < p.count; i++) if (si.getX(i) === B.prop && sw.getX(i) > 0.9) n = Math.min(n, v.fromBufferAttribute(p, i).applyMatrix4(m.bindMatrix).applyMatrix4(inv).z);
  spans.set(g, n = -n); return n;
}
function bladeOf(root: Object3D): Blade | null {
  // A rig may say where its edge is; otherwise it is read from the shape in its hand.
  const said = root.userData.blade as Blade | undefined; if (said) return said; let found: Blade | null = null;
  root.traverse(o => { const m = o as SkinnedMesh; if (found || !m.isSkinnedMesh || !m.skeleton?.bones[B.prop]) return; const n = length(m); if (n > 0.45) found = { bone: m.skeleton.bones[B.prop], base: n * 0.34, tip: n * 0.985 }; });
  return found;
}
/** Finds the drawn weapon of each fighter and says where its edge is now. The rigs stand in the scene at exactly the places the sim gives them, which is how they are told apart. Reads only. */
export class Blades {
  private known = new Map<string, Blade | null>(); private tries = new Map<string, number>(); private scene: Scene;
  constructor(scene: Scene) { this.scene = scene; }
  private find(id: string, x: number, y: number, z: number, yaw: number, slack: number): Blade | null {
    const was = this.known.get(id); if (was !== undefined) return was; let b: Blade | null = null, d = slack;
    for (const o of this.scene.children) { if (!o.visible || (o as { isMesh?: boolean }).isMesh || Math.abs(o.rotation.y - yaw) > 1e-4) continue; const q = Math.hypot(o.position.x - x, o.position.y - y, o.position.z - z); if (q > d || q === d && b) continue; const f = bladeOf(o); if (f) { d = q; b = f; } }
    const n = (this.tries.get(id) ?? 0) + 1; this.tries.set(id, n); if (b || n > 30) this.known.set(id, b); return b;
  }
  private read(b: Blade | null, out: Edge): boolean {
    if (!b) return false; b.bone.updateWorldMatrix(true, false); v.set(0, 0, -b.base).applyMatrix4(b.bone.matrixWorld); out[0] = v.x; out[1] = v.y; out[2] = v.z; v.set(0, 0, -b.tip).applyMatrix4(b.bone.matrixWorld); out[3] = v.x; out[4] = v.y; out[5] = v.z; return true;
  }
  hero(sim: Sim, out: Edge) { const P = sim.player; return this.read(this.find('hero', P.p.x, P.p.y, P.p.z, P.yaw, 0.6), out); }
  foe(e: Enemy, out: Edge) { return this.read(this.find(e.id, e.p.x, e.p.y, e.p.z, e.yaw, 1e-3), out); }
}
