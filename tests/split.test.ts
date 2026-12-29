import { describe, expect, it } from 'vitest';
import { Group, Matrix4, Mesh, MeshBasicNodeMaterial, PlaneGeometry, Vector3 } from 'three/webgpu';
import { lighten, lots, lumps } from '../src/render/split.ts';

const field = () => new PlaneGeometry(200, 120, 100, 80).rotateX(-Math.PI / 2);   // 16,000 triangles
const key = (ix: ArrayLike<number>, t: number) => `${ix[t * 3]},${ix[t * 3 + 1]},${ix[t * 3 + 2]}`;

describe('cutting great forms into lumps', () => {
  it('keeps every triangle once, facing as it did, inside its own bounds', () => {
    const g = field(), all = lumps(g, 3000, 10), was = Array.from({ length: g.index!.count / 3 }, (_, t) => key(g.index!.array, t)).sort();
    expect(all.length).toBe(8);
    expect(all.flatMap(({ ix }) => Array.from({ length: ix.length / 3 }, (_, t) => key(ix, t))).sort()).toEqual(was);
    const v = new Vector3(), p = g.getAttribute('position');
    for (const { ix, ball } of all) for (const i of ix) expect(v.fromBufferAttribute(p, i).distanceTo(ball.center)).toBeLessThanOrEqual(ball.radius + 1e-3);
  });
  it('lets the lumps follow the form they were cut from', () => {
    const root = new Group(), a = new MeshBasicNodeMaterial(), b = new MeshBasicNodeMaterial(), o = new Mesh(field(), a); root.add(o); lighten(root, 'field');
    const cut = o.children as Mesh[]; expect(o.name).toBe('field:1'); expect(cut.length).toBe(2);
    o.material = b; o.castShadow = true; for (const q of cut) { expect(q.material).toBe(b); expect(q.castShadow).toBe(true); expect(q.geometry.getAttribute('position')).toBe(o.geometry.getAttribute('position')); }
  });
  it('sorts places into lots without losing one', () => {
    const at = Array.from({ length: 101 }, (_, i) => new Matrix4().setPosition((i * 37) % 101, 0, i % 5)), l = lots(at, 2);
    expect(l.length).toBe(4); expect(new Set(l.flat()).size).toBe(101); expect(l.flat().length).toBe(101);
  });
});
