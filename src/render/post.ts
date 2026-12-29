import { RenderPipeline, type Camera, type Scene, type WebGPURenderer } from 'three/webgpu';
import { pass } from 'three/tsl';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import type { Sim } from '../sim/sim.ts';
/** Final image. One pipeline per level. */
export class Post {
  private rp: RenderPipeline;
  constructor(r: WebGPURenderer, scene: Scene, cam: Camera) { this.rp = new RenderPipeline(r); const c = pass(scene, cam).getTextureNode('output'); this.rp.outputNode = c.add(bloom(c, 0.5, 0.4, 0.85)); }
  render(_sim: Sim, _dt: number) { this.rp.render(); }
  dispose() { this.rp.dispose(); }
}
