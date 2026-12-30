import { type Camera, type Object3D, Vector3 } from 'three/webgpu';
import { uniform } from 'three/tsl';
/** 0 in play, 1 when a scene has drawn back above the castle. Read from the camera, so it is right for any shot. */
export const open = uniform(0);
/** Where the eye is and which way it looks, as of the last picture. */
export const gaze = { eye: new Vector3(), dir: new Vector3(0, 0, -1) };
export const watch = (o: Object3D) => { o.onBeforeRender = (_r, _s, cam) => { if ((cam as { isPerspectiveCamera?: boolean }).isPerspectiveCamera) { const u = Math.max(0, Math.min(1, (cam.position.y - 88) / 90)); open.value = u * u * (3 - 2 * u); gaze.eye.copy(cam.position); (cam as Camera).getWorldDirection(gaze.dir); } }; };
