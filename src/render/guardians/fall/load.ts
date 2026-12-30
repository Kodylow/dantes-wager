/** Fetches Geryon behind the loading cover, so that all of him stands before the level is built. */
import { BufferAttribute, RepeatWrapping, type BufferGeometry, type Mesh, type MeshStandardMaterial, type Texture } from 'three/webgpu';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
export interface Grown { g: BufferGeometry; map: Texture; normal: Texture; orm: Texture }
let kept: { all: Grown; head: Grown } | null = null; export const geryon = () => kept;
/** Whole numbers to plain metres, and brow to fork along +Z. */
async function one(name: string): Promise<Grown> {
  const at = new URL(`assets/body/geryon/${name}.glb`, new URL(import.meta.env.BASE_URL, document.baseURI)).href, q = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(at); q.scene.updateMatrixWorld(true); let o: Mesh | null = null; q.scene.traverse(k => { if ((k as Mesh).isMesh) o = k as Mesh; }); const { geometry: g, matrixWorld, material } = o! as Mesh, m = material as MeshStandardMaterial;
  for (const k of ['position', 'normal', 'uv']) { const a = g.getAttribute(k), n = a.itemSize, f = new Float32Array(a.count * n); for (let i = 0; i < a.count; i++) for (let c = 0; c < n; c++) f[i * n + c] = a.getComponent(i, c); g.setAttribute(k, new BufferAttribute(f, n)); } g.applyMatrix4(matrixWorld);
  for (const t of [m.map, m.normalMap, m.roughnessMap]) { t!.anisotropy = 8; t!.wrapS = t!.wrapT = RepeatWrapping; } return { g, map: m.map!, normal: m.normalMap!, orm: m.roughnessMap! };
}
export async function fetchFall(progress: (share: number) => void) { if (!kept) { const [all, head] = await Promise.all([one('geryon'), one('head')]); kept = { all, head }; } progress(1); }
