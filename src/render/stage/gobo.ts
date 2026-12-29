import { Color, Vector2, type DirectionalLight } from 'three/webgpu';
import { texture, uniform, vec2 } from 'three/tsl';
import { noiseTexture } from '../fx/noise.ts';

/*
 * The hole in the smoke. One key light, broken by cloud, throws pools on the ground and shafts through the air: Doré's stage light.
 * The stone, the figures and the air all read the same pattern, so a shaft lands exactly on its pool.
 */
const right = uniform(new Vector2(1, 0)), up = uniform(new Vector2(0, 1)), upY = uniform(0), drift = uniform(new Vector2()), depth = uniform(0.5);
/** Metres across one repeat of the cloud pattern. The lit pools are about a fifth of that. */
const SPAN = 118;
/** Light let through at a world point, about 0.4 to 1.4, average near 1. `p` is any vec3 node. */
export function gobo(p: any): any {
  const at = vec2(p.xz.dot(right), p.xz.dot(up).add(p.y.mul(upY))).div(SPAN).add(drift);
  const n = texture(noiseTexture(), at as never) as any, k = n.r.mul(0.75).add(n.g.mul(0.25)).sub(0.36).div(0.3).clamp(0, 1).toVar(), s = k.mul(k).mul(k.mul(-2).add(3));
  return s.mul(0.95).add(0.45).sub(1).mul(depth).add(1);
}
/** Two directions square to the light and to each other, so the pattern is the same everywhere along a ray. The first is level with the ground. */
export function across(d: { x: number; y: number; z: number }) {
  const l = Math.hypot(d.x, d.y, d.z) || 1, x = d.x / l, y = d.y / l, z = d.z / l, h = Math.hypot(x, z), r = h > 1e-4 ? { x: z / h, y: 0, z: -x / h } : { x: 1, y: 0, z: 0 };
  return { r, u: { x: y * r.z, y: z * r.x - x * r.z, z: -y * r.x } };
}
/** Points the pattern along the light. `strength` 0 is an open sky. */
export function aimGobo(d: { x: number; y: number; z: number }, strength: number) { const { r, u } = across(d); right.value.set(r.x, r.z); up.value.set(u.x, u.z); upY.value = u.y; depth.value = strength; }
export function driftGobo(time: number) { drift.value.set(time * 0.0009 % 1, time * 0.0005 % 1); }
/** Makes a light shine through the pattern. */
export function throughGobo(sun: DirectionalLight, positionWorld: any) {
  const c = uniform(new Color()).onRenderUpdate((_: unknown, self: any) => { self.value.copy(sun.color).multiplyScalar(sun.intensity); }) as any;
  (sun as any).colorNode = c.mul(gobo(positionWorld));
}
