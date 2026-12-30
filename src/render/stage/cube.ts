import type { Camera, CubeCamera, Scene, WebGPURenderer } from 'three/webgpu';

type CubeRenderer = Pick<WebGPURenderer, 'coordinateSystem' | 'getRenderTarget' | 'getActiveCubeFace' | 'getActiveMipmapLevel' | 'setRenderTarget' | 'render' | 'autoClear' | 'clearDepth' | 'xr'> & {
  reversedDepthBuffer?: boolean;
};

type CubeTex = { mipmapsAutoUpdate?: boolean; needsPMREMUpdate?: boolean };

/**
 * Renders one face (`0..5`) of a `CubeCamera` so a 6-face environment capture
 * can be amortized across frames instead of stalling a single frame with six
 * full-scene renders. Returns `true` once the final face (`5`) has finished
 * and PMREM/mipmaps have been flagged for update.
 */
export function stepCubeFace(cube: CubeCamera, renderer: CubeRenderer, scene: Scene, face: number): boolean {
  if (face < 0 || face > 5) return true;
  if (cube.parent === null) cube.updateMatrixWorld();
  if (cube.coordinateSystem !== renderer.coordinateSystem) {
    cube.coordinateSystem = renderer.coordinateSystem;
    cube.updateCoordinateSystem();
  }

  const cam = cube.children[face] as Camera | undefined;
  if (!cam) return true;

  const { renderTarget, activeMipmapLevel } = cube;
  const tex = renderTarget.texture as unknown as CubeTex;
  const prevTarget = renderer.getRenderTarget();
  const prevFace = renderer.getActiveCubeFace();
  const prevMip = renderer.getActiveMipmapLevel();
  const prevXr = renderer.xr.enabled;
  const prevAutoMip = tex.mipmapsAutoUpdate;

  renderer.xr.enabled = false;
  if (prevAutoMip !== undefined) tex.mipmapsAutoUpdate = face === 5 ? prevAutoMip : false;

  try {
    renderer.setRenderTarget(renderTarget, face, activeMipmapLevel);
    if (renderer.reversedDepthBuffer && renderer.autoClear === false) renderer.clearDepth();
    renderer.render(scene, cam);
  } finally {
    if (prevAutoMip !== undefined) tex.mipmapsAutoUpdate = prevAutoMip;
    renderer.setRenderTarget(prevTarget, prevFace, prevMip);
    renderer.xr.enabled = prevXr;
  }

  if (face === 5) {
    tex.needsPMREMUpdate = true;
    return true;
  }
  return false;
}
