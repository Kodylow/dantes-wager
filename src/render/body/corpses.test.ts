import { describe, expect, it } from 'vitest';
import { Bone, BufferAttribute, BufferGeometry, MeshStandardNodeMaterial, Scene, Skeleton, SkinnedMesh } from 'three/webgpu';
import { Corpses, thin } from './corpses.ts';

describe('a thinned body', () => {
  // A flat sheet of 40 by 40 squares, 5 mm each.
  const n = 41, grain: number[] = [], uv: number[] = [], index: number[] = []; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { grain.push(x * 0.005, y * 0.005, 0); uv.push(x / 40, y / 40); if (x < 40 && y < 40) { const a = y * n + x; index.push(a, a + 1, a + n, a + 1, a + n + 1, a + n); } }
  const t = thin(grain, uv, index, 0.02);
  it('is far lighter and leaves no hole', () => { expect(t.index.length).toBeLessThan(index.length / 4); const area = (q: ArrayLike<number>, at: (i: number) => number) => { let s = 0; for (let i = 0; i < q.length; i += 3) { const [a, b, c] = [at(q[i]), at(q[i + 1]), at(q[i + 2])].map(j => j * 3); s += ((grain[b] - grain[a]) * (grain[c + 1] - grain[a + 1]) - (grain[c] - grain[a]) * (grain[b + 1] - grain[a + 1])) / 2; } return s; }; expect(area(t.index, i => t.place[i])).toBeCloseTo(0.04, 2); });
  it('draws only triangles whose corners are apart', () => { for (let i = 0; i < t.index.length; i += 3) expect(new Set([t.place[t.index[i]], t.place[t.index[i + 1]], t.place[t.index[i + 2]]]).size).toBe(3); });
});
describe('a body of several skins', () => {
  it('is left as it is and stops nothing: some of the misers have an array of materials', () => {
    const g = new BufferGeometry(), scene = new Scene(), neck = new Bone(); neck.name = 'Neck2'; for (const [name, size] of [['position', 3], ['normal', 3], ['grain', 3], ['uv', 2]] as const) g.setAttribute(name, new BufferAttribute(new Float32Array(3 * size), size)); g.setIndex([0, 1, 2]);
    const m = new SkinnedMesh(g, [new MeshStandardNodeMaterial(), new MeshStandardNodeMaterial()] as never); m.add(neck); m.bind(new Skeleton([neck])); const c = new Corpses(scene); const had = scene.children.length;
    expect(() => c.ready(m, null)).not.toThrow(); expect(c.can(m)).toBe(false); expect(scene.children.length).toBe(had);
  });
});
