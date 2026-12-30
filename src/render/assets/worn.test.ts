import { readFileSync } from 'node:fs'; import { expect, it } from 'vitest'; import { BufferGeometry, Object3D, Vector3 } from 'three/webgpu';
import { Worn, type Cloth } from './worn.ts'; import { DRAWN } from '../post/stir.ts';
it('says where each point of the cloth stood in the last picture', () => {
  const at = new URL('../../../public/assets/cloth/hawk', import.meta.url).pathname, plan = JSON.parse(readFileSync(at + '.json', 'utf8')) as Cloth['plan'], b = readFileSync(at + '.bin'), root = new Object3D();
  for (const n of new Set([...plan.garments.flatMap(g => g.bones), ...plan.rods.flatMap(r => [r.a, r.b])])) { const o = new Object3D(); o.name = n; root.add(o); }
  const w = new Worn({ plan, data: new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + plan.floats * 4)), geometry: new BufferGeometry() } as unknown as Cloth, root), cloth = w.mesh.userData.cloth as { tex: { image: { data: Float32Array } }; back: { image: { data: Float32Array } }; moved(): number }, step = (y: number) => { root.children.forEach(o => { if (o !== w.mesh) o.position.y = y; }); root.updateWorldMatrix(true, true); w.update(1 / 60, new Vector3()); };
  step(0); expect(cloth.back.image.data.every(v => v === 0)).toBe(true); DRAWN.n++; expect(cloth.moved()).toBe(1);
  const was = cloth.tex.image.data.slice(); step(0.01); step(0.02); const now = cloth.tex.image.data, back = cloth.back.image.data; let far = 0, off = 0; for (let i = 0; i < now.length; i++) { off = Math.max(off, Math.abs(now[i]! + back[i]! - was[i]!)); far = Math.max(far, Math.abs(back[i]!)); }
  expect(far).toBeGreaterThan(0.005); expect(off).toBeLessThan(1e-5); DRAWN.n++; expect(cloth.moved()).toBe(1); DRAWN.n++; /* a picture drawn while nothing moved */ expect(cloth.moved()).toBe(0);
});
