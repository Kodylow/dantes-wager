import { BufferAttribute, Group, InstancedMesh, LOD, Matrix4, Mesh, Object3D, type BufferGeometry, type Material } from 'three/webgpu';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import level from '../../../levels/gluttony.ts';
import { G } from '../../../levels/gluttony/plan.ts';
import { sides } from './masonry.ts';
import * as M from './matter.ts';

type R = () => number;
interface Spot { x: number; y: number; z: number; yaw: number; s: number; tilt?: number; roll?: number; sy?: number }
const H = G.hall, dummy = new Object3D();
const matrix = (p: Spot): Matrix4 => { dummy.position.set(p.x, p.y, p.z); dummy.rotation.set(p.tilt ?? 0, p.yaw, p.roll ?? 0, 'YXZ'); dummy.scale.set(p.s, p.sy ?? p.s, p.s); dummy.updateMatrix(); return dummy.matrix.clone(); };

/** Heaps of what was served, along the edges of every table so that its middle stays a road. */
function served(r: R): Record<string, Spot[]> {
  const out: Record<string, Spot[]> = {}, kinds = ['feast-spill', 'feast-bowl', 'feast-basket', 'feast-board', 'feast-pan'], keep = [H.high, ...Object.values(H.levers)]; let n = 0;
  for (const s of level.solids) { if (!s.id.startsWith('table') || s.c.z < G.field.far || s.h.z < 3) continue; const top = s.c.y + s.h.y, c = Math.cos(s.yaw), k = Math.sin(s.yaw);
    for (const side of [-1, 1]) for (let z = -s.h.z + 0.9 + r(); z < s.h.z - 0.8; z += r() < 0.55 ? 1.05 + r() * 0.35 : 2.4 + r() * 1.8) { const size = 0.6 + r() * 0.28, lx = side * (s.h.x - 0.86 + r() * 0.1), x = s.c.x + lx * c + z * k, zz = s.c.z - lx * k + z * c; if (keep.some(q => Math.hypot(q.x - x, q.z - zz) < 0.9)) continue; (out[kinds[n++ % 5]] ??= []).push({ x, y: top - 0.01, z: zz, yaw: r() * 6.283, s: size }); }
  }
  // What slid off lies in the mud at the foot of the tables.
  for (const [x, z, s] of [[-3.1, -57, 1], [3.6, -71, 1.1], [-8.2, -60, 1.2], [8.3, -62, 1], [-14.2, -80, 1.3], [-8.6, -86, 1], [4.2, -83, 1.2], [-20.2, -66, 1.1], [-1.6, -92, 1]]) (out[kinds[n++ % 2]] ??= []).push({ x, y: -0.1, z, yaw: r() * 6.283, s, tilt: 0.1, roll: -0.08 });
  return out;
}
/** The falls of linen, along every side of every table, with gaps where it has rotted off altogether. Each found its folds by hanging: see tools/places/gluttony.py. */
function spread(r: R): Record<string, Spot[]> {
  const out: Record<string, Spot[]> = {}, kinds: [string, number][] = [['cloth-a', 0.88], ['cloth-b', 1.34], ['cloth-c', 1.7]];
  for (const s of level.solids) { if (!s.id.startsWith('table')) continue; const top = s.c.y + s.h.y; for (const f of sides(s)) { if (f.w < 1) continue; const yaw = Math.atan2(-f.n[2], f.n[0]);
    for (let a = -f.w + r() * 0.4; a < f.w - 1.2;) { const fits = kinds.filter(k => a + k[1] * 2 < f.w + 0.25); if (!fits.length) break; const [k, half] = fits[Math.floor(r() * fits.length)], u = a + half; (out[k] ??= []).push({ x: f.o[0] + f.u[0] * u - f.n[0] * 0.05, y: top + 0.012, z: f.o[2] + f.u[2] * u - f.n[2] * 0.05, yaw, s: 1, sy: 0.85 + r() * 0.35 }); a += half * 2 - 0.12 + (r() < 0.45 ? 0 : 0.5 + r() * 1.6); } } }
  return out;
}
const CASKS = (): Spot[] => { const out: Spot[] = [], x1 = H.race[1]; for (let z = -62; z > -90; z -= 5.4) out.push({ x: x1 - 0.5, y: 2, z, yaw: 0, s: 4.6, tilt: Math.PI / 2 }); return out; };

/** Everything in the hall that came from a scan. `rolling` is given the cask that the race throws at you. */
export function scans(r: R, near: (z: number, o: Object3D) => void, rolling: (g: BufferGeometry, m: Material) => void): Promise<void> {
  const piles = served(r), tuns = CASKS(), falls = spread(r); M.linen();
  return new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync('assets/places/gluttony/pieces.glb').then(g => {
    g.scene.updateMatrixWorld(true); const geo = new Map<string, BufferGeometry>(); g.scene.traverse(o => { const m = o as Mesh; if (m.isMesh) { const q = m.geometry.clone(); unpack(q); q.applyMatrix4(m.matrixWorld); geo.set(m.name || m.parent!.name, q); } });
    const lay = (name: string, m: Material, spots: Spot[], shade: boolean, CELL = 16, fine = 14) => { const q = geo.get(name); if (!q) throw new Error(`no piece "${name}"`); const cells = new Map<number, Spot[]>(), far = geo.get(`${name}-far`); for (const p of spots) { const k = Math.floor(p.z / CELL); cells.set(k, [...cells.get(k) ?? [], p]); }
      for (const [k, list] of cells) { const many = (shape: BufferGeometry, cast: boolean) => { const o = new InstancedMesh<BufferGeometry, Material>(shape, m, list.length); list.forEach((p, i) => o.setMatrixAt(i, matrix(p))); o.castShadow = cast; o.receiveShadow = true; o.computeBoundingSphere(); return o; }, z = (k + 0.5) * CELL; if (!far) { near(z, many(q, shade)); continue; }
        // In full close by, though its shadow is the thinned copy's; past that a thinned copy that throws no shadow.
        const l = new LOD(), at = (o: Object3D) => { const h = new Group(); h.position.z = -z; h.add(o); return h; }; l.position.z = z; const full = at(many(q, false)); if (shade) { const s = many(far, true); s.material = M.unseen(); s.receiveShadow = false; full.add(s); } l.addLevel(full, 0); l.addLevel(at(many(far, false)), fine); near(z, l); } };
    for (const [k, v] of Object.entries(piles)) lay(k, M.feast(), v, true); for (const [k, v] of Object.entries(falls)) lay(k, M.linen(), v, false, 12, 9); lay('cask', M.cask(), tuns, false); rolling(geo.get('cask')!, M.cask());
  });
}
/** Packed positions are small whole numbers with a scale on the node; a clone that is to be moved needs them as plain floats. */
function unpack(g: BufferGeometry) { for (const [k, a] of Object.entries(g.attributes)) { const f = new Float32Array(a.count * a.itemSize); for (let i = 0; i < a.count; i++) for (let j = 0; j < a.itemSize; j++) f[i * a.itemSize + j] = a.getComponent(i, j); g.setAttribute(k, new BufferAttribute(f, a.itemSize)); } }
