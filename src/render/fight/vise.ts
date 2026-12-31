import { BufferGeometry, Group, Mesh, Quaternion, Vector3, type Scene } from 'three/webgpu';
import type { Vised } from '../body/executions/kit.ts';
import { broken, stoneSkin } from '../elements/stone.ts';

const TALL = 3.2, DEEP = 1.0, THICK = 0.85, UNDER = 0.75, mix = (a: number, b: number, u: number) => a + (b - a) * u, ease = (x: number) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
/** Half of a boulder split down the middle: the split face is at x = 0 and the rest lies along +X, its foot at y = 0. */
function half(seed: number): BufferGeometry {
  const g = broken(seed); g.computeBoundingBox(); const b = g.boundingBox!, c = b.getCenter(new Vector3()), s = b.getSize(new Vector3()), p = g.getAttribute('position'), cut = 0.06, lump = (y: number, z: number) => 0.018 * Math.sin(y * 11 + seed) * Math.sin(z * 9 + 2) + 0.01 * Math.sin(y * 27) * Math.sin(z * 23 + seed);
  for (let i = 0; i < p.count; i++) { const x = (p.getX(i) - c.x) / s.x + cut, y = (p.getY(i) - b.min.y) / s.y, z = (p.getZ(i) - c.z) / s.z; p.setXYZ(i, Math.max(x, lump(y * TALL, z * DEEP) * 0.6) * THICK * 1.9, y * TALL, z * DEEP * (x <= 0 ? 0.96 : 1)); }
  g.computeVertexNormals(); g.computeBoundingSphere(); return g;
}
/** Two slabs that come up out of the floor on either side of a man and shut. They belong to the stage, and go down again by themselves if nobody holds them. */
export class Vise {
  private root = new Group(); private two: Mesh[] = []; private scene: Scene; private held = 0; private rise = 0; private y = 0; private q = new Quaternion();
  constructor(scene: Scene) { this.scene = scene; }
  hold(v: Vised, t: number, stage: Vector3, turn: Quaternion, floor: number) {
    if (t < v.keys[0][0]) return; if (!this.two.length) for (const [i, s] of [1, -1].entries()) { const m = new Mesh(half(i + 1), stoneSkin()); m.castShadow = m.receiveShadow = true; if (s < 0) m.rotation.y = Math.PI; this.two.push(m); this.root.add(m); }
    if (!this.root.parent) this.scene.add(this.root); let i = 0; while (i < v.keys.length - 2 && t > v.keys[i + 1][0]) i++; const a = v.keys[i], b = v.keys[i + 1], u = ease((t - a[0]) / (b[0] - a[0])), gap = mix(a[2], b[2], u); this.rise = mix(a[1], b[1], u);
    this.root.position.set(v.at[0], 0, v.at[1]).applyQuaternion(turn).add(stage); this.y = floor; this.root.quaternion.copy(this.q.copy(turn)); this.held = 0.1;
    // They lean in at the top while they are apart, and shake as they grind.
    for (const [j, s] of [1, -1].entries()) { const m = this.two[j]; m.position.set(s * gap, 0, 0.006 * Math.sin(t * 61 + j * 2) * Math.min(1, gap * 4)); m.rotation.z = (s > 0 ? 1 : -1) * Math.min(0.09, gap * 0.12); } this.set();
  }
  private set() { this.root.position.y = this.y - UNDER - (1 - this.rise) * TALL; this.root.visible = this.rise > 0.01; }
  update(dt: number) { if (!this.root.parent) return; if ((this.held -= dt) > 0) return; this.rise -= dt * 0.8; if (this.rise <= 0) { this.root.removeFromParent(); this.rise = 0; return; } this.set(); }
  drop() { this.root.removeFromParent(); for (const m of this.two) m.geometry.dispose(); this.two = []; this.root.clear(); }
}
