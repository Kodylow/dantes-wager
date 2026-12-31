import { readFile } from 'node:fs/promises';
import { expect, it, vi } from 'vitest';
import { InstancedMesh, Matrix4, Texture, TextureLoader, Vector3 } from 'three/webgpu';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { walls } from './walls.ts';

it('refits each wall tier only when its membership changes, keeping all shadow casters', async () => {
  const textures = vi.spyOn(TextureLoader.prototype, 'loadAsync').mockResolvedValue(new Texture());
  const models = vi.spyOn(GLTFLoader.prototype, 'loadAsync').mockImplementation(async function (this: GLTFLoader, url) {
    const bytes = await readFile('public/' + url);
    return this.parseAsync(Uint8Array.from(bytes).buffer, '');
  });
  try {
    const g = walls(); await g.userData.ready;
    const batches = g.children.filter((o): o is InstancedMesh => o instanceof InstancedMesh);
    expect(batches.length).toBeGreaterThan(0);
    const matrix = new Matrix4(), center = new Vector3();
    const move = (z: number) => {
      g.userData.tick(0, 1 / 60, { player: { p: new Vector3(0, 8, z) } }, null);
      let count = 0;
      for (const q of batches) {
        expect(q.visible).toBe(q.count > 0);
        if (!q.visible) continue;
        expect(q.castShadow && q.frustumCulled).toBe(true);
        const bound = q.boundingSphere!, single = q.geometry.boundingSphere!;
        for (let i = 0; i < q.count; i++) {
          q.getMatrixAt(i, matrix);
          center.copy(single.center).applyMatrix4(matrix);
          expect(bound.center.distanceTo(center) + single.radius * matrix.getMaxScaleOnAxis()).toBeLessThanOrEqual(bound.radius + 1e-5);
        }
        count += q.count;
      }
      return count;
    };
    const total = move(230), versions = () => batches.map(q => q.instanceMatrix.version), before = versions();
    expect(move(226)).toBe(total);
    expect(versions()).toEqual(before);
    expect(move(145)).toBe(total);
    expect(versions()).not.toEqual(before);
    expect(move(-145)).toBe(total);
  } finally { textures.mockRestore(); models.mockRestore(); }
});
