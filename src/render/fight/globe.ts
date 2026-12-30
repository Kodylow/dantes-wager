import { Vector3, type Scene } from 'three/webgpu';
import type { Drowned } from '../body/executions/kit.ts';
import { Water } from '../elements/matter.ts';

const clamp = (x: number) => Math.min(1, Math.max(0, x)), ease = (x: number) => { x = clamp(x); return x * x * (3 - 2 * x); }, STILL = { x: 0, y: 0, z: 0 }, DRY = { stamp() {}, flame() {}, lamp() {}, under: () => 0, floor: () => 0 };
/** Water that leaves his hand, climbs a man and shuts round his head. It is the elements' own loose water, in lumps, with a stain that can be let into it. Two draws' worth of nothing while there is none. */
export class Globe {
  private w: Water | null = null; private scene: Scene; private at = new Vector3(); private v = new Vector3(); private p = new Vector3(); private way = new Vector3(); private fall = 9; private live = 0; private state: { d: Drowned; t: number; hand: Vector3; chest: Vector3; head: Vector3; floor: number } | null = null; private burst = false; private time = 0; private floor = 0;
  constructor(scene: Scene) { this.scene = scene; }
  hold(d: Drowned, t: number, hand: Vector3, chest: Vector3, head: Vector3, floor: number) { if (t < d.from) { this.burst = false; return; } if (!this.w) { this.w = new Water(230); this.w.wild.value = 0.3; this.w.long = 9; this.scene.add(this.w.mesh, this.w.small); } if (t < d.shut && !this.state) this.at.copy(chest); this.state = { d, t, hand, chest, head, floor }; this.live = 2.5; }
  update(dt: number) {
    const w = this.w; if (!w || this.live <= 0) return; this.live -= dt; this.time += dt; const T = this.time; w.begin(); const s = this.state; this.state = null;
    if (s && s.t < s.d.burst) {
      const { d, t } = s, up = ease((t - d.from) / (d.shut - d.from)), size = 0.1 + 0.2 * up, red = clamp((t - d.red) / 0.55); w.stain.value = ease(red);
      // It lags behind the head it is on, and swings.
      this.p.copy(s.chest).lerp(s.head, up); this.p.y += 0.05 * up; this.v.copy(this.p).sub(this.at).multiplyScalar(1 - Math.exp(-dt * 16)); this.at.add(this.v); if (this.at.distanceTo(this.p) > 0.16) this.at.sub(this.p).setLength(0.16).add(this.p);
      const v = dt > 0 ? { x: this.v.x / dt * 0.7, y: this.v.y / dt * 0.7, z: this.v.z / dt * 0.7 } : STILL; w.put(this.at, size * (1 + 0.03 * Math.sin(T * 11)), v);
      // While it climbs, a rope of it runs from the hand over the breast.
      if (up < 1 || t < d.shut + 0.4) { const k = 1 - clamp((t - d.shut) / 0.4); const way = this.way.copy(this.at).sub(s.hand).normalize().multiplyScalar(26); for (let i = 0; i < 22; i++) { const u = (i / 22 + T * 1.7) % 1, a = i * 2.4 + T * 4; this.p.copy(s.hand).lerp(this.at, u); w.put({ x: this.p.x + Math.cos(a) * 0.09 * Math.sin(u * 3.14), y: this.p.y + Math.sin(a * 1.3) * 0.09 * Math.sin(u * 3.14), z: this.p.z + Math.sin(a) * 0.09 * Math.sin(u * 3.14) }, k * (0.018 + 0.028 * Math.sin(u * 3.14)), way, 0.1); } }
      // His breath, going out of him to the top of it; more of it, and then none.
      const air = t < d.red ? 0.4 + 0.6 * clamp((t - d.shut) / 1.2) : 0; for (let i = 0; i < 9 * air; i++) { const u = (i * 0.381 + T * (1.1 + 0.2 * (i % 3))) % 1, a = i * 2.4 + u * 3, r = size * (0.35 + 0.62 * Math.sin(u * 2.4)); w.put({ x: this.at.x + Math.cos(a) * r * 0.9, y: this.at.y - size * 0.35 + u * size * 1.25, z: this.at.z + Math.sin(a) * r * 0.9 }, 0.012 + 0.012 * (i % 3), STILL, 0.9); }
      for (let i = 0; i < 5; i++) { const a = T * (1.6 + i * 0.4) + i * 2.4, r = size * 1.22; w.put({ x: this.at.x + Math.cos(a) * r, y: this.at.y + Math.sin(a * 0.8 + i) * r * 0.6, z: this.at.z + Math.sin(a) * r }, size * 0.1 * up, STILL); }
      if (Math.sin(T * 9) > 0.7) w.fling({ x: this.at.x, y: this.at.y - size * 0.9, z: this.at.z }, 1, 0.12, 0.4, s.floor);
    } else if (!this.burst) { this.burst = true; this.fall = 0; this.floor = s?.floor ?? this.at.y - 1.2; for (let i = 0; i < 24; i++) { const a = i * 2.4, h = 1 - i / 11.5, r = 0.27 * Math.sqrt(Math.max(0, 1 - h * h)); w.fling({ x: this.at.x + Math.cos(a) * r, y: this.at.y + h * 0.27, z: this.at.z + Math.sin(a) * r }, 7, 0.045, 0.9, this.floor, { x: Math.cos(a) * 1.1, y: -1.4, z: Math.sin(a) * 1.1 }); } }
    // The weight of it comes straight down him in a sheet.
    if (this.burst && this.fall < 0.4) { this.fall += dt; const f = this.fall, k = 1 - f / 0.4, y = this.at.y - 0.1 - 6 * f * f - 1.2 * f; for (let i = 0; i < 9; i++) { const a = i * 2.4, r = 0.17 + 0.05 * (i % 3); w.put({ x: this.at.x + Math.cos(a) * r, y: Math.max(this.floor, y - 0.05 * (i % 4)), z: this.at.z + Math.sin(a) * r }, 0.085 * k, { x: 0, y: -32, z: 0 }); } }
    w.end(dt, DRY);
  }
  drop() { if (this.w) { this.scene.remove(this.w.mesh, this.w.small); this.w.dispose(); this.w = null; } this.live = 0; this.state = null; }
}
