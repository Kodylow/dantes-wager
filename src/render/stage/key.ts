import { Vector3, type DirectionalLight } from 'three/webgpu';
const dir = new Vector3(), right = new Vector3(), up = new Vector3(), at = new Vector3();
/** Stands the key light over someone. Its shadow moves in whole texels, so that edges do not crawl as the player runs. A place whose sun is not everywhere the same calls this again in its own tick. */
export function shineFrom(sun: DirectionalLight, k: { x: number; y: number; z: number }, p: { x: number; y: number; z: number }) {
  const d = dir.set(k.x, k.y, k.z).normalize(), r = right.set(Math.abs(d.y) > 0.99 ? 1 : 0, Math.abs(d.y) > 0.99 ? 0 : 1, 0).cross(d).normalize(), u = up.crossVectors(d, r), a = at.set(p.x, p.y, p.z), tx = 72 / 3072, x = a.dot(r), y = a.dot(u);
  a.addScaledVector(r, Math.round(x / tx) * tx - x).addScaledVector(u, Math.round(y / tx) * tx - y); sun.target.position.copy(a); sun.position.copy(a).addScaledVector(d, 110);
}
