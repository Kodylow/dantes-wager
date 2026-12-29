import type { Object3D } from 'three/webgpu';
import { uniform } from 'three/tsl';
/** 0 in play, 1 when a scene has drawn back above the castle. Read from the camera, so it is right for any shot. */
export const open = uniform(0);
export const watch = (o: Object3D) => { o.onBeforeRender = (_r, _s, cam) => { if ((cam as { isPerspectiveCamera?: boolean }).isPerspectiveCamera) { const u = Math.max(0, Math.min(1, (cam.position.y - 88) / 90)); open.value = u * u * (3 - 2 * u); } }; };
