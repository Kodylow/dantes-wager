import { BufferGeometry, Color, Euler, Float32BufferAttribute, Group, InstancedMesh, Matrix4, Quaternion, Vector3 } from 'three/webgpu';
import { HEDGES, TRUNKS, Y } from '../../../levels/violence/places.ts';
import { rng } from '../../../sim/math.ts';
import { bark } from './mats.ts';

/** "Not branches smooth, but gnarled and intertangled; not apple-trees were there, but thorns with poison" (13.5-6).
 *  No faces and no figures are hidden in them. They are trees, and the voices are enough. */
export function thorn(seed: number, detail = 1): BufferGeometry {
  const r = rng(seed), pos: number[] = [], nor: number[] = [], col: number[] = [], idx: number[] = [], up = new Vector3(0, 1, 0);
  const tube = (pts: Vector3[], rad: number[], sides: number, tone: number) => {
    const base = pos.length / 3, side = new Vector3(1, 0, 0.3);
    pts.forEach((p, i) => { const t = pts[Math.min(i + 1, pts.length - 1)].clone().sub(pts[Math.max(0, i - 1)]).normalize(); side.addScaledVector(t, -side.dot(t)).normalize(); const b = t.clone().cross(side); for (let s = 0; s <= sides; s++) { const a = s / sides * Math.PI * 2, n = side.clone().multiplyScalar(Math.cos(a)).addScaledVector(b, Math.sin(a)), k = rad[i] * (1 + (sides > 5 ? 0.22 * Math.sin(a * 3 + i * 0.55) + 0.1 * Math.sin(a * 5 - i) : 0)); pos.push(p.x + n.x * k, p.y + n.y * k, p.z + n.z * k); nor.push(n.x, n.y, n.z); const c = tone * (0.6 + Math.min(0.5, p.y * 0.07)); col.push(c, c * 0.97, c * 0.92); } });
    for (let i = 0; i < pts.length - 1; i++) for (let s = 0; s < sides; s++) { const a = base + i * (sides + 1) + s, b = a + sides + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  };
  const grow = (from: Vector3, dir: Vector3, len: number, rad: number, depth: number) => {
    const n = depth === 0 ? 9 : depth === 1 ? 6 : 4, pts = [from.clone()], rs = [rad], d = dir.clone(), p = from.clone();
    for (let i = 1; i <= n; i++) { const w = depth === 0 ? 0.28 : 0.5; d.x += (r() - 0.5) * w * 1.6; d.z += (r() - 0.5) * w * 1.6; d.y += depth === 0 ? 0.12 : (r() - (depth > 1 ? 0.75 : 0.5)) * w; d.normalize(); p.addScaledVector(d, len / n); pts.push(p.clone()); rs.push(rad * (1 - i / n * (depth === 0 ? 0.55 : 0.8))); }
    if (depth === 0) { rs[0] = rad * 1.9; rs[1] = rad * 1.2; }
    tube(pts, rs, depth === 0 ? (detail < 0 ? 5 : 9) : depth === 1 ? (detail < 0 ? 3 : 4) : 3, 1);
    const kids = depth === 0 ? 7 : depth === 1 ? (detail < 0 ? 3 : 5) : depth === 2 && detail > 0 ? 2 : 0;
    for (let i = 0; i < kids; i++) { const at = depth === 0 ? 0.42 + 0.58 * (i + r() * 0.6) / kids : 0.25 + 0.75 * r(), j = Math.min(n - 1, Math.floor(at * n)), q = pts[j].clone().lerp(pts[j + 1], at * n - j), a = r() * 6.283, out = new Vector3(Math.cos(a), depth === 0 ? 0.25 + r() * 0.5 : r() * 0.7 - 0.4, Math.sin(a)).addScaledVector(d, 0.35).normalize(); grow(q, out, len * (depth === 0 ? 0.62 : 0.55) * (0.7 + r() * 0.6), rs[j] * (depth === 0 ? 0.52 : 0.5), depth + 1); }
    if (depth > 0 && depth < 3) for (let i = 0; i < (detail < 0 ? 1 : 2); i++) { const j = 1 + Math.floor(r() * (n - 1)), a = r() * 6.283, o = new Vector3(Math.cos(a), r() - 0.4, Math.sin(a)).normalize(); tube([pts[j], pts[j].clone().addScaledVector(o, 0.22 + r() * 0.25)], [0.035, 0.002], 3, 1.5); }
  };
  grow(new Vector3(0, -0.3, 0), new Vector3((r() - 0.5) * 0.3, 1, (r() - 0.5) * 0.3), 6.4, 0.42, 0);
  for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283 + r(), o = new Vector3(Math.cos(a), 0, Math.sin(a)), l = 1.1 + r() * 1.2; tube([o.clone().multiplyScalar(0.25).add(new Vector3(0, 0.75, 0)), o.clone().multiplyScalar(l * 0.5).add(new Vector3(0, 0.16, 0)), o.clone().multiplyScalar(l).add(new Vector3(r() * 0.4, -0.12, 0))], [0.26, 0.16, 0.05], 5, 0.8); }
  void up; const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new Float32BufferAttribute(nor, 3)); g.setAttribute('color', new Float32BufferAttribute(col, 3)); g.setIndex(idx); return g;
}
/** The wood: solid trunks where the player walks, and a thicket past the edge that nothing walks in. */
export function wood(rand: () => number): Group {
  const out = new Group(), near = [thorn(3), thorn(11), thorn(29)], far = [thorn(5, 0), thorn(17, 0)], lots = (g: BufferGeometry, list: [number, number, number][], shadow: boolean) => {
    // Cut the wood in strips along the way, so that what lies behind the camera is not drawn.
    const strips = new Map<number, [number, number, number][]>(); for (const t of list) { const k = Math.floor(-t[1] / 24); (strips.get(k) ?? strips.set(k, []).get(k)!).push(t); }
    for (const l of strips.values()) { const m = new InstancedMesh(g, bark(), l.length); l.forEach(([x, z, s], i) => { m.setMatrixAt(i, new Matrix4().compose(new Vector3(x, Y.bank, z), new Quaternion().setFromEuler(new Euler(0, rand() * 6.28, 0)), new Vector3(s, s * (0.9 + rand() * 0.25), s))); m.setColorAt(i, new Color().setScalar(0.75 + rand() * 0.5)); }); m.castShadow = m.userData.near = shadow; m.receiveShadow = true; m.computeBoundingSphere(); m.userData.z = l.reduce((a, t) => a + t[1], 0) / l.length; out.add(m); }
  };
  near.forEach((g, i) => lots(g, TRUNKS.filter((_, j) => j % 3 === i), true));
  const wild: [number, number, number][] = []; for (let i = 0; i < 112; i++) { const s = i % 2 ? 1 : -1; wild.push([s * (27.5 + Math.pow(rand(), 1.6) * 34), -294 - rand() * 98, 1 + rand() * 0.7]); }
  far.forEach((g, i) => lots(g, wild.filter((_, j) => j % 2 === i), false)); const low: [number, number, number][] = []; for (const [x, z, w] of HEDGES) for (let i = 0; i < w * 1.25; i++) low.push([x - w / 2 + (i + rand()) / 1.25, z + (rand() - 0.5) * 1.3, 0.44 + rand() * 0.16]); lots(thorn(5, -1), low, false); return out;
}
