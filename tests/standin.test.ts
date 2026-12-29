import { describe, expect, it } from 'vitest'; import { Bone, BufferAttribute, Mesh, MeshBasicMaterial, Skeleton, SkinnedMesh, SphereGeometry, Sphere, Vector3 } from 'three/webgpu';
import { plain, standIn, standIns, stood, SUN } from '../src/render/body/shade.ts';
const ball = () => new SphereGeometry(0.5, 60, 40);
describe('the stand-in that throws a shadow', () => {
  it('has far fewer triangles over the same corners, and as wide a form', () => {
    const g = ball(), q = plain(g, 0.08), p = g.getAttribute('position'), ix = q.index!, most = [0, 0, 0]; expect(q.getAttribute('position')).toBe(p); expect(ix.count).toBeLessThan(g.index!.count / 3); expect(ix.count).toBeGreaterThan(300);
    for (let i = 0; i < ix.count; i++) for (let k = 0; k < 3; k++) most[k] = Math.max(most[k]!, Math.abs(p.getComponent(ix.getX(i), k))); for (const m of most) expect(m).toBeGreaterThan(0.45);
  });
  it('closes: every edge is shared by two', () => { const ix = plain(ball(), 0.08).index!, n = new Map<string, number>(); for (let i = 0; i < ix.count; i += 3) for (let k = 0; k < 3; k++) { const a = ix.getX(i + k), b = ix.getX(i + (k + 1) % 3), e = a < b ? `${a},${b}` : `${b},${a}`; n.set(e, (n.get(e) ?? 0) + 1); } expect([...n.values()].filter(v => v % 2).length).toBe(0); });
  it('throws the shadow alone, and follows the skin and the form he is given', () => {
    const g = ball(), n = g.getAttribute('position').count; g.setAttribute('skinIndex', new BufferAttribute(new Uint16Array(n * 4), 4)); g.setAttribute('skinWeight', new BufferAttribute(new Float32Array(n * 4).map((_, i) => i % 4 ? 0 : 1), 4)); const b = new Bone(), m = new SkinnedMesh(g, new MeshBasicMaterial()); m.add(b); m.bind(new Skeleton([b])); m.boundingSphere = new Sphere(new Vector3(), 1); m.castShadow = true; const s = standIn(m, 0.08);
    expect([m.castShadow, s.castShadow, s.layers.mask, stood(m), (s as SkinnedMesh).skeleton === m.skeleton]).toEqual([false, true, 1 << SUN, true, true]); expect(s.userData).toBe(m.userData); const other = new MeshBasicMaterial(), few = ball(); m.material = other; m.geometry = few; expect(s.material).toBe(other); expect(s.geometry).toBe(plain(few, 0.08));
    g.setAttribute('scar', g.getAttribute('normal')); m.geometry = g; expect(s.geometry.getAttribute('scar')).toBe(g.getAttribute('normal'));
  });
  it('is made once for each part of a weapon', () => { const w = new Mesh(ball(), new MeshBasicMaterial()); w.castShadow = true; standIns(w); standIns(w); expect(w.children.length).toBe(1); expect(w.frustumCulled).toBe(true); });
});
