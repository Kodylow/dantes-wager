import { Group, Mesh, type Object3D } from 'three/webgpu';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

const files = new Map<string, Promise<Object3D | null>>();
const fetched = (name: string) => { let p = files.get(name); if (!p) files.set(name, p = typeof document === 'undefined' ? Promise.resolve(null) : new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(`assets/weapon/${name}.glb`).then(g => g.scene, (e: unknown) => { console.warn(`${name} could not be fetched; the plain one stays`, e); return null; })); return p; };
/** A piece of a weapon that was modelled (tools/assets/gear.py). Until its file has come, or if it never does, the plain one drawn in code stands in for it. */
export function forged(name: 'spearhead' | 'hook', plain: Object3D): Group {
  const g = new Group(); g.add(plain); g.name = name;
  void fetched(name).then(s => { if (!s) return; const o = s.clone(); o.traverse(m => { if ((m as Mesh).isMesh) m.castShadow = m.receiveShadow = true; }); g.clear(); g.add(o); });
  return g;
}
