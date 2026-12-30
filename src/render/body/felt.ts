import { MeshPhysicalNodeMaterial } from 'three/webgpu';
import { diffuseColor, normalView, vec3 } from 'three/tsl';
type V = ReturnType<typeof vec3>;
interface Lit { lightDirection: V; lightColor: V; reflectedLight: { directDiffuse: { addAssign(n: unknown): void } } }
/** Light creeps round a fold of coarse wool: its shadow side begins softly and is never cut with a knife. */
export class Felt extends MeshPhysicalNodeMaterial {
  override setupLightingModel() {
    const model = super.setupLightingModel() as unknown as { direct(l: Lit, b: unknown): void }, plain = model.direct;
    model.direct = function (l, b) { plain.call(this, l, b); const d = normalView.dot(l.lightDirection), round = d.add(0.45).div(1.45).clamp(0, 1).pow(1.6).sub(d.clamp(0, 1)).max(0); l.reflectedLight.directDiffuse.addAssign(l.lightColor.mul(diffuseColor.rgb).mul(round).mul(0.3183 * 0.6)); };
    return model as never;
  }
}
