import type { Camera, PerspectiveCamera } from 'three/webgpu';
import type { Sim } from '../../../sim/sim.ts';
import type { V3 } from '../../../sim/types.ts';
import story from '../../../story/styx.ts';

/** What the dressing needs to know about the story: which shot is on screen, how far through it is, and which scenes are over.
 *  The sim says which scene; the shot is read from where the camera stands, so a photographed shot looks as it plays. */
export class Cue {
  id = ''; shot = -1; u = 0; seen = new Set<string>(); cam: Camera | null = null; private strict = true;
  update(sim?: Sim) {
    const cam = this.cam as PerspectiveCamera | null, was = this.id; if (sim) { this.strict = false; for (const s of sim.seenScenes) this.seen.add(s); }
    let id = '', shot = -1, u = 0;
    if (cam && !(sim && !sim.cutscene)) {
      let best = this.strict ? 0.03 : 1.5;
      for (const s of story) if (!sim || s.id === sim.cutscene) s.shots.forEach((h, i) => {
        if (this.strict && Math.abs(cam.fov - (h.fov ?? 42)) > 0.05) return;
        const e = along(cam.position, h.from, h.to ?? h.from); if (e.d < best) { best = e.d; id = s.id; shot = i; u = 0.5 - Math.sin(Math.asin(1 - 2 * e.k) / 3); }
      });
    }
    if (was && was !== id) this.seen.add(was);
    this.id = id; this.shot = shot; this.u = u;
  }
  /** Progress through shot `n` of a scene: 0 before it, 1 after it (or once the scene is over). */
  at(id: string, n: number): number { return this.id === id ? this.shot > n ? 1 : this.shot < n ? 0 : this.u : this.seen.has(id) ? 1 : 0; }
}
function along(p: V3, a: V3, b: V3) {
  const x = b.x - a.x, y = b.y - a.y, z = b.z - a.z, l = x * x + y * y + z * z || 1, k = Math.min(1, Math.max(0, ((p.x - a.x) * x + (p.y - a.y) * y + (p.z - a.z) * z) / l));
  return { k, d: Math.hypot(p.x - a.x - x * k, p.y - a.y - y * k, p.z - a.z - z * k) };
}
export const ease = (u: number, a = 0, b = 1) => { const t = Math.min(1, Math.max(0, (u - a) / (b - a))); return t * t * (3 - 2 * t); };
