import { describe, expect, it, vi } from 'vitest';
import { CubeCamera, CubeRenderTarget, Scene, WebGPUCoordinateSystem } from 'three/webgpu';
import { stepCubeFace } from './cube.ts';

describe('stepCubeFace', () => {
  it('renders one face per call, restores renderer state, and marks PMREM on face 5', () => {
    const target = new CubeRenderTarget(32);
    const tex = target.texture as unknown as { mipmapsAutoUpdate: boolean; pmremVersion: number };
    tex.mipmapsAutoUpdate = true;
    const startPmrem = tex.pmremVersion;

    const cube = new CubeCamera(0.3, 100, target);
    const scene = new Scene();
    const seenFaces: number[] = [];
    const autoMipsDuringRender: boolean[] = [];

    const renderer = {
      coordinateSystem: WebGPUCoordinateSystem,
      autoClear: true,
      reversedDepthBuffer: false,
      xr: { enabled: true },
      getRenderTarget: vi.fn(() => null),
      getActiveCubeFace: vi.fn(() => 0),
      getActiveMipmapLevel: vi.fn(() => 0),
      setRenderTarget: vi.fn((_rt, face) => { if (_rt === target) seenFaces.push(face); }),
      clearDepth: vi.fn(),
      render: vi.fn(() => { autoMipsDuringRender.push(tex.mipmapsAutoUpdate); }),
    };

    for (let f = 0; f < 5; f++) {
      expect(stepCubeFace(cube, renderer as never, scene, f)).toBe(false);
      expect(tex.pmremVersion).toBe(startPmrem);
      expect(renderer.xr.enabled).toBe(true);
      expect(tex.mipmapsAutoUpdate).toBe(true);
    }

    expect(stepCubeFace(cube, renderer as never, scene, 5)).toBe(true);
    expect(tex.pmremVersion).toBe(startPmrem + 1);
    expect(seenFaces).toEqual([0, 1, 2, 3, 4, 5]);
    expect(autoMipsDuringRender).toEqual([false, false, false, false, false, true]);
    expect(renderer.render).toHaveBeenCalledTimes(6);
    target.dispose();
  });
});
