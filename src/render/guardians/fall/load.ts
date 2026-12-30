/** Fetches Geryon behind the loading cover, so that all of him stands before the level is built. */
import { BufferAttribute, RepeatWrapping, type BufferGeometry, type Mesh, type MeshStandardMaterial, type Texture } from 'three/webgpu';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { back } from '../../../sim/guardians/fall/plan.ts';
export interface Grown { g: BufferGeometry; map: Texture; normal: Texture; orm: Texture }
let kept: { all: Grown; second: Grown; skull: BufferGeometry; just: BufferGeometry } | null = null; export const geryon = () => kept;
/** Whole numbers to plain metres, and brow to fork along +Z. */
async function one(name: string): Promise<Grown> {
  const at = new URL(`assets/body/geryon/${name}.glb`, new URL(import.meta.env.BASE_URL, document.baseURI)).href, q = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(at); q.scene.updateMatrixWorld(true); let o: Mesh | null = null; q.scene.traverse(k => { if ((k as Mesh).isMesh) o = k as Mesh; }); const { geometry: g, matrixWorld, material } = o! as Mesh, m = material as MeshStandardMaterial;
  for (const k of ['position', 'normal', 'uv']) { const a = g.getAttribute(k); if (!a) continue; const n = a.itemSize, f = new Float32Array(a.count * n); for (let i = 0; i < a.count; i++) for (let c = 0; c < n; c++) f[i * n + c] = a.getComponent(i, c); g.setAttribute(k, new BufferAttribute(f, n)); } g.applyMatrix4(matrixWorld);
  for (const t of [m.map, m.normalMap, m.roughnessMap]) if (t) { t!.anisotropy = 8; t!.wrapS = t!.wrapT = RepeatWrapping; } return { g, map: m.map!, normal: m.normalMap!, orm: m.roughnessMap! };
}
/** The ridge the second body was modelled with; the rules' own ridge is lower in the middle, and blades and feet go by that one. */
const MADE = [1.2, 1.9, 2.4, 2.7, 2.6, 2.5, 2.5, 2.6, 2.75, 2.8, 2.7, 2.5, 2.3, 2.15, 2.0, 1.9, 1.8, 1.65, 1.5, 1.45, 1.4, 1.35, 1.3, 1.25, 1.15, 1, 0.85, 0.7, 0.55, 0.45, 0.4, 0.4, 0.5, 0.6, 0.5, 0.3, 0.1];
function lay(g: BufferGeometry) { const p = g.getAttribute('position') as BufferAttribute; for (let i = 0; i < p.count; i++) { const y = p.getY(i), z = Math.min(35.999, Math.max(0, p.getZ(i))), k = Math.floor(z), made = MADE[k] + (MADE[k + 1] - MADE[k]) * (z - k); if (y > 0) p.setY(i, y * Math.max(0.45, back(z) / made)); } }
export async function fetchFall(progress: (share: number) => void) { if (!kept) { const [all, second, skull, just] = await Promise.all([one('geryon'), one('second'), one('skull'), one('just')]); lay(second.g); kept = { all, second, skull: skull.g, just: just.g }; } progress(1); }
