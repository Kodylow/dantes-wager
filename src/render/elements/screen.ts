import { Sphere, Vector3, type Object3D } from 'three/webgpu';
import { tsl, type N } from '../post/nodes.ts';
const { cameraProjectionMatrixInverse, length, screenUV, getViewPosition, viewportDepthTexture, viewportTexture } = tsl;

/*
 * What stands behind a thing, for whatever bends or fades against it. To hand that over the card must stop, copy the whole screen and begin again,
 * which costs an Apple chip 3 to 6 ms each time; and every plain `viewportDepthTexture(uv)` or `viewportSharedTexture(uv)` in a shader is a copy of its own.
 * So there is one of each here for everybody, taken the first time it is wanted in a frame. Always sample these.
 */
const DEPTH = viewportDepthTexture() as N, SOLID = viewportTexture() as N, ALL = viewportTexture() as N;
/** The solid world, for the first things drawn over it: standing and running water. */
export const solidAt = (p: N): N => SOLID.sample(p).rgb;
/** The world with its water, for what is drawn after that: thrown water, dust, a breaking wave. */
export const sceneAt = (p: N): N => ALL.sample(p).rgb;
/** Metres from the eye to the solid thing seen at `p` on the screen. */
export const metresAt = (p: N): N => length(getViewPosition(p, DEPTH.sample(p).r, cameraProjectionMatrixInverse));
/** Metres from the eye to whatever solid thing is behind this pixel. */
export const sceneDistance = (_eye?: N): N => metresAt(screenUV);

/** Lets a thing whose shape is made in its shader be left out when it is out of sight. Middle and half size, in metres. */
export function bounded(o: Object3D, x: number, y: number, z: number, hx: number, hy: number, hz: number) { (o as Object3D & { boundingSphere: Sphere }).boundingSphere = new Sphere(new Vector3(x, y, z), Math.hypot(hx, hy, hz)); o.frustumCulled = true; return o; }
