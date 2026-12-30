import { BufferAttribute, BufferGeometry, Color, DoubleSide, InstancedMesh, Matrix4, MeshStandardNodeMaterial, Vector3 } from 'three/webgpu';
import { attribute, bumpMap, color, float, normalView, positionGeometry, positionViewDirection, vec3 } from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { mx_noise_float } from '../../noise.ts';

/** Modelling helpers for figures: lofted limbs, vertex colour, and a `glow` attribute for eyes and embers. */
export type P3 = [number, number, number];
/** [x, y, z, half width, half depth?] */
export type Ring = [number, number, number, number, number?];
const finish = (pos: number[], idx: number[], col: number, glow: number) => {
  const g = new BufferGeometry(), n = pos.length / 3, c = new Color(col), cs = new Float32Array(n * 3), gl = new Float32Array(n).fill(glow);
  for (let i = 0; i < n; i++) c.toArray(cs, i * 3);
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setIndex(idx); g.computeVertexNormals();
  g.setAttribute('color', new BufferAttribute(cs, 3)); g.setAttribute('glow', new BufferAttribute(gl, 1)); return g;
};
/** Skin a tube through rings. `rough` knots the surface so nothing reads as a cylinder. */
export function loft(rings: Ring[], col: number, o: { seg?: number; rough?: number; glow?: number; sub?: number } = {}): BufferGeometry {
  const seg = o.seg ?? 8, sub = o.sub ?? 2, rs: number[][] = [];
  const cr = (a: number, b: number, c: number, d: number, t: number) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
  const R = rings.map(r => [r[0], r[1], r[2], r[3], r[4] ?? r[3]]);
  for (let i = 0; i < R.length - 1; i++) for (let k = 0; k < sub; k++) rs.push([0, 1, 2, 3, 4].map(j => { const q = cr(R[Math.max(0, i - 1)][j], R[i][j], R[i + 1][j], R[Math.min(R.length - 1, i + 2)][j], k / sub); return j > 2 ? Math.max(0.002, q) : q; }));
  rs.push(R[R.length - 1]);
  const pos: number[] = [], idx: number[] = [], T = new Vector3(), U = new Vector3(), W = new Vector3();
  let ref = new Vector3(1, 0, 0);
  rs.forEach((r, i) => {
    const a = rs[Math.max(0, i - 1)], b = rs[Math.min(rs.length - 1, i + 1)]; T.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
    U.copy(ref).addScaledVector(T, -ref.dot(T)); if (U.lengthSq() < 0.02) U.set(0, 0, 1).addScaledVector(T, -T.z); U.normalize(); W.crossVectors(T, U); ref = U.clone();
    for (let s = 0; s < seg; s++) { const th = s / seg * Math.PI * 2, k = 1 + (o.rough ?? 0) * Math.sin(s * 2.4 + i * 1.7) * Math.cos(i * 2.9 + s); pos.push(r[0] + (U.x * Math.cos(th) * r[3] + W.x * Math.sin(th) * r[4]) * k, r[1] + (U.y * Math.cos(th) * r[3] + W.y * Math.sin(th) * r[4]) * k, r[2] + (U.z * Math.cos(th) * r[3] + W.z * Math.sin(th) * r[4]) * k); }
  });
  const n = rs.length; for (let i = 0; i < n - 1; i++) for (let s = 0; s < seg; s++) { const a = i * seg + s, b = i * seg + (s + 1) % seg; idx.push(a, b, a + seg, b, b + seg, a + seg); }
  for (const i of [0, n - 1]) { const c = pos.length / 3; pos.push(rs[i][0], rs[i][1], rs[i][2]); for (let s = 0; s < seg; s++) { const a = i * seg + s, b = i * seg + (s + 1) % seg; i ? idx.push(a, b, c) : idx.push(b, a, c); } }
  return finish(pos, idx, col, o.glow ?? 0);
}
/** Flat skin between points: a strip of [top, bottom] pairs, sagging in z. */
export function skinOf(pairs: [P3, P3][], col: number, sag = 0): BufferGeometry {
  const pos: number[] = [], idx: number[] = [], m = 5;
  pairs.forEach(([a, b], i) => { for (let j = 0; j <= m; j++) { const t = j / m; pos.push(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t + sag * Math.sin(t * Math.PI) * (i % 2 ? 1 : 0.3)); } });
  for (let i = 0; i < pairs.length - 1; i++) for (let j = 0; j < m; j++) { const a = i * (m + 1) + j, b = a + m + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  return finish(pos, idx, col, 0);
}
export const join = (gs: BufferGeometry[]) => { const g = mergeGeometries(gs); gs.forEach(x => x.dispose()); return g; };
/** Mirror in x, keeping faces the right way out. */
export function mirror(g: BufferGeometry) {
  const m = g.clone().applyMatrix4(new Matrix4().makeScale(-1, 1, 1)), ix = m.index!; for (let i = 0; i < ix.count; i += 3) { const a = ix.getX(i); ix.setX(i, ix.getX(i + 1)); ix.setX(i + 1, a); }
  m.computeVertexNormals(); return m;
}
/** Give any plain geometry the attributes these materials expect. */
export function tag(g: BufferGeometry, col: number, glow = 0): BufferGeometry { const n = g.attributes.position.count, c = new Color(col), a = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.toArray(a, i * 3); g.deleteAttribute('uv'); g.setAttribute('color', new BufferAttribute(a, 3)); g.setAttribute('glow', new BufferAttribute(new Float32Array(n).fill(glow), 1)); return g; }
const mats = new Map<string, MeshStandardNodeMaterial>();
/** Vertex-coloured flesh, cloth or wood with a thin lit edge, so dark figures stay readable against dark. */
export function hide(key: string, rough: number, edge: number, strength: number, glow = 0xff5a14): MeshStandardNodeMaterial {
  let m = mats.get(key); if (m) return m;
  m = new MeshStandardNodeMaterial({ roughness: rough, side: DoubleSide });
  const rim = float(1).sub(normalView.dot(positionViewDirection).abs()).clamp(0, 1).pow(4);
  // Hide is creased along the limb, never smooth: broad blotches, then fine wrinkles that also catch the light.
  const p = positionGeometry, blotch = mx_noise_float(p.mul(5)), crease = mx_noise_float(vec3(p.x.mul(34), p.y.mul(70), p.z.mul(34))), wear = blotch.mul(0.35).add(crease.mul(0.45)).add(0.85).clamp(0.25, 1.5);
  m.colorNode = attribute<'vec3'>('color', 'vec3').mul(wear); m.normalNode = bumpMap(crease.mul(0.5).add(blotch), float(1.1));
  m.emissiveNode = color(edge).mul(rim).mul(strength).add(color(glow).mul(attribute<'float'>('glow', 'float')).mul(4));
  mats.set(key, m); return m;
}
/** Instanced mesh that is re-posed every frame. Not culled until something gives it honest bounds. */
export function many(g: BufferGeometry, m: MeshStandardNodeMaterial, n: number, shadow = false): InstancedMesh { const i = new InstancedMesh(g, m, n); i.castShadow = shadow; i.receiveShadow = true; i.frustumCulled = false; return i; }
