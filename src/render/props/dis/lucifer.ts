/** What hangs and stands about the Emperor: matted hair, and his back below the ice. He himself is in emperor.ts. */
import { BufferGeometry, Group, InstancedMesh, Matrix4, Mesh, Quaternion, Vector3, type Material } from 'three/webgpu';
import { CENTRE, section, trunk } from '../../../levels/dis/shape.ts';
import { fbm, join, sheet } from './geo.ts';
import { matter } from './matter.ts';

export const mesh = (g: BufferGeometry, m: Material, shadow = true) => { const o = new Mesh(g, m); o.castShadow = o.receiveShadow = shadow; return o; };
type Rand = () => number;

/** One lock of matted hair, hanging down -Y from its root and curling out along +Z. */
function lock(r: Rand) {
  const blades: BufferGeometry[] = [];
  for (let i = 0; i < 7; i++) { const x = (r() - 0.5) * 0.9, z = r() * 0.25, l = 1.6 + r() * 1.5, w = 0.1 + r() * 0.13, bx = (r() - 0.5) * 0.9, bz = 0.15 + r() * 0.5, tw = r() * 3; blades.push(sheet(1, 5, (u, v) => { const k = w * (1 - v * 0.92) * (u - 0.5) * 2; return [x + bx * v * v + Math.cos(tw) * k, -v * l, z + bz * Math.sin(v * 2.4) + Math.sin(tw) * k]; })); }
  return join(blades);
}
const M = new Matrix4(), Q = new Quaternion(), S = new Vector3(), T = new Vector3();
/** Locks laid over a surface given by `at(i)` = position, outward direction and size. */
export function locks(count: number, r: Rand, at: (i: number) => { p: Vector3; out: Vector3; s: number } | null) {
  const m = new InstancedMesh(lock(r), matter().hair, count); let n = 0;
  for (let i = 0; i < count; i++) { const a = at(i); if (!a) continue; Q.setFromUnitVectors(new Vector3(0, 0, 1), T.copy(a.out).setY(0).normalize()); Q.multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), (r() - 0.5) * 0.5)); S.setScalar(a.s); m.setMatrixAt(n++, M.compose(a.p, Q, S)); }
  m.count = n; m.castShadow = false; m.receiveShadow = true; m.computeBoundingSphere(); return m;
}

/** Places where the arm has split: the same two the level leaves open, as positions along it. */
export let RENTS: [Vector3, Vector3][] = [];
export const setRents = (r: [Vector3, Vector3][]) => { RENTS = r; };
/** His back below the ice. All that is seen from near is carved: flank() and legs() in tools/places/judecca.py. */
function lower() { return sheet(120, 50, (u, v) => { const y = 1 + (CENTRE - 26 - 1) * v, t = u * Math.PI * 2, { a, b } = trunk(y), s = section(a, b, t) + 0.5 * fbm(Math.cos(t) * 7, y * 0.13, Math.sin(t) * 7) - 0.8; return [Math.cos(t) * s, y, -Math.sin(t) * s]; }, { closed: true, flip: true, keep: (_x, y, z) => y > -13 || z < -14 }); }

export function lucifer() { const below = new Group(); below.add(mesh(lower(), matter().fell)); return { below }; }
