import { afterEach, expect, it, vi } from 'vitest';
import { Group, Mesh, MeshBasicMaterial, Skeleton, SkinnedMesh, Texture, TextureLoader } from 'three/webgpu';
import { LEVELS } from '../src/levels/index.ts';
import { releasePlayer } from '../src/render/characters.ts';
import { Airs } from '../src/render/fight/air.ts';
import { Env } from '../src/render/fx/env.ts';
import { Stage } from '../src/render/stage.ts';

afterEach(() => { vi.restoreAllMocks(); });

it('transfers only the same reflection map and releases it with its last owner', () => {
  const level = LEVELS.gym, mood = level.mood;
  const a = new Stage(level, { deferProps: true });
  const map = a.scene.environment!, release = vi.spyOn(map, 'dispose');
  for (const k of ['accent', 'ambient', 'key', 'sky'] as const) {
    expect(a.takeReflection({ ...mood, [k]: mood[k] ^ 1 })).toBeUndefined();
  }
  expect(a.takeReflection({ ...mood, keyDir: { ...mood.keyDir, y: mood.keyDir.y + 1 } })).toBeUndefined();
  const next = a.takeReflection({ ...mood });
  expect(next).toBe(map);
  expect(a.takeReflection(mood)).toBeUndefined();
  a.dispose();
  expect(release).not.toHaveBeenCalled();
  const b = new Stage(level, { deferProps: true, reflection: next });
  expect(b.scene.environment).toBe(map);
  b.dispose();
  expect(release).toHaveBeenCalledTimes(1);
});

it('drops the visible and shadow instances while freeing their shared maps only once', () => {
  const root = new Group(), skin = new Skeleton(), shirt = new Mesh();
  const cloth = { tex: new Texture(), back: new Texture() };
  const clothMaterial = new MeshBasicMaterial(), a = new SkinnedMesh(undefined, clothMaterial), b = new SkinnedMesh(a.geometry, clothMaterial);
  a.skeleton = b.skeleton = skin;
  const shadow = new Mesh(shirt.geometry, shirt.material);
  shadow.userData.cloth = shirt.userData.cloth = cloth;
  shirt.add(shadow);
  root.add(a, b, shirt);
  const dispose = [a, b, shirt, shadow, skin, cloth.tex, cloth.back].map(o => vi.spyOn(o, 'dispose'));
  const material = vi.spyOn(clothMaterial, 'dispose'), geometry = vi.spyOn(a.geometry, 'dispose');
  releasePlayer({ root, pose() {} });
  for (const call of dispose) expect(call).toHaveBeenCalledTimes(1);
  expect(material).not.toHaveBeenCalled();
  expect(geometry).not.toHaveBeenCalled();
});

it.each([true, false])('releases air maps once with an early exit set to %s', async early => {
  const a = new Texture<HTMLImageElement>(), b = new Texture<HTMLImageElement>(), releaseA = vi.spyOn(a, 'dispose'), releaseB = vi.spyOn(b, 'dispose');
  vi.spyOn(TextureLoader.prototype, 'loadAsync').mockResolvedValueOnce(a).mockResolvedValueOnce(b);
  const air = new Airs(new Env(LEVELS.gym.mood));
  const task = air.fetch('./');
  if (early) air.dispose();
  await task;
  expect(releaseA).toHaveBeenCalledTimes(early ? 1 : 0);
  air.dispose();
  air.dispose();
  expect(releaseA).toHaveBeenCalledTimes(1);
  expect(releaseB).toHaveBeenCalledTimes(1);
});
