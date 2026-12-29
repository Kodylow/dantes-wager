import { tsl, type N } from '../post/nodes.ts';
const { cameraProjectionMatrixInverse, length, screenUV, vec4, viewportDepthTexture, vec3, getViewPosition } = tsl;
/** Metres from the eye to whatever solid thing is behind this pixel. Stands in for `post.depth` until the renderer shares it. */
export const sceneDistance = (_eye: N): N => length(getViewPosition(screenUV, viewportDepthTexture(screenUV).r, cameraProjectionMatrixInverse));
void vec3; void vec4;
