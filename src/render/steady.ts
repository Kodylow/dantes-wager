import type { Light, Object3D, Scene, WebGPURenderer } from 'three/webgpu';
/** Keeps every light of a level in every shader, shining or not.
 *  three.js writes the list of visible lights into each lit shader, so a lamp that comes or goes with a guardian or a gate makes the card build
 *  the whole level's shaders again: up to ten seconds of standing still. A hidden light is counted here, at no strength, and the list never changes. */
export class Steady {
  private lights: Light[] = [];
  constructor(r: WebGPURenderer, scene: Scene) {
    scene.traverse(o => { if ((o as Light).isLight) this.lights.push(o as Light); });
    const node = r.lighting.getNode(scene) as unknown as { setLights(l: Light[]): unknown }, set = node.setLights.bind(node);
    node.setLights = l => { if (!l.length) return set(l); for (const x of l) if (!this.lights.includes(x)) this.lights.push(x); return set([...this.lights]); };
  }
  /** Runs `draw` with the hidden lights at no strength. */
  during(draw: () => void) {
    const out: [Light, number][] = []; for (const l of this.lights) { let o: Object3D | null = l; while (o?.visible && o.parent) o = o.parent; if (!o?.visible || !(o as Scene).isScene) { out.push([l, l.intensity]); l.intensity = 0; } }
    try { draw(); } finally { for (const [l, v] of out) l.intensity = v; }
  }
}
