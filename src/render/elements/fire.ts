import { BackSide, BoxGeometry, Mesh, type WebGPURenderer } from 'three/webgpu';
import { glaze } from '../fx/env.ts';
import { tsl, type N } from '../post/nodes.ts';
import { COARSE, FINE, Fluid } from './fluid.ts';
import { crosses, march } from './flame.ts';
import { sceneDistance } from './screen.ts';
const { cameraPosition, float, Fn, If, interleavedGradientNoise, min, normalize, positionWorld, screenCoordinate, uniform, vec3, vec4 } = tsl;

/** One fire simulated in full and drawn as a volume. It leans on the wind, parts round bodies and lights its own smoke. */
export class Blaze {
  readonly fluid: Fluid; readonly mesh: Mesh; private clock = uniform(0); private owed = 0;
  constructor(fine = true, steps = fine ? 44 : 30) {
    const f = this.fluid = new Fluid(fine ? FINE : COARSE, fine ? 10 : 8), m = glaze(), g = new BoxGeometry(1, 1, 1).translate(0, 0.5, 0), go = march(f, steps), size = f.size, at = f.at; m.side = BackSide; m.depthTest = false; m.name = 'el:blaze';
    m.positionNode = tsl.positionLocal.mul(size).add(at);
    m.colorNode = Fn(() => {
      const eye = cameraPosition, d = normalize(positionWorld.sub(eye)).toVar(), half = vec3(size.x.mul(0.5), 0, size.z.mul(0.5)), t = crosses(eye, d, at.sub(half), at.add(half).add(vec3(0, size.y, 0))).toVar(), far = min(t.y, sceneDistance(eye)).toVar(), out = vec4(0).toVar();
      If(far.greaterThan(t.x), () => { out.assign(go(eye, d, t.x, far, interleavedGradientNoise(screenCoordinate.xy), this.clock)); });
      return out;
    })();
    const q = this.mesh = new Mesh(g, m); q.frustumCulled = false; q.castShadow = q.receiveShadow = false; q.renderOrder = 18; q.matrixAutoUpdate = false;
  }
  step(r: WebGPURenderer, dt: number, max = 2) { this.clock.value = (this.clock.value + dt) % 1000; this.owed = Math.min(this.owed + dt, max / 60 + 0.001); while (this.owed >= 1 / 60) { this.owed -= 1 / 60; this.fluid.step(r, 1 / 60); } }
  dispose() { this.fluid.dispose(); this.mesh.geometry.dispose(); (this.mesh.material as { dispose(): void }).dispose(); }
}
void float; export type { N };
