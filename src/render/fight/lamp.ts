import { Color, Vector3, type Node } from 'three/webgpu';
import { positionWorld, uniform } from 'three/tsl';
import { ramp } from '../fx/env.ts';

/** The one light a fight gives off, for stone that keeps its own list of lights and would not see it: sparks, a parry, a cast. Written by the fight in every frame, read by the shader. A lamp more in that list would cost every pixel its full share, lit or not; this is a handful of sums. */
export const LAMP = { at: uniform(new Vector3()), glow: uniform(new Color(0, 0, 0)) };
/** What it gives a surface that looks along `n` (world), to be multiplied by the surface's own colour. */
export function byLamp(n: Node<'vec3'>): Node<'vec3'> {
  const to = LAMP.at.sub(positionWorld).toVar(), d2 = to.dot(to).toVar(), d = d2.max(1e-4).sqrt();
  return LAMP.glow.mul(to.dot(n).div(d).max(0)).mul(ramp(9, 4, d)).div(d2.add(0.05)).mul(0.3183) as unknown as Node<'vec3'>;
}
