import { AdditiveBlending, Color, DoubleSide, MeshBasicNodeMaterial, MeshStandardNodeMaterial, type Node } from 'three/webgpu';
import { abs, cameraPosition, cross, dFdx, dFdy, dot, float, floor, Fn, fract, mix, mx_noise_float, normalView, normalWorld, positionLocal, positionView, positionWorld, sign, sin, smoothstep, step, uniform, vec2, vec3 } from 'three/tsl';
import { FIRE_Y } from '../../../levels/heresy/plan.ts';

/** One clock for every fire in the circle, so that all of it can stop at once when Farinata rises. */
export const U = { fire: uniform(0), still: uniform(0), blind: uniform(0), flare: uniform(0), shut: uniform(1e4), seer: uniform(0), awake: uniform(0) };
/** "All dead will be our knowledge" (10.106-107): fire east of the closing portal is out, and gutters just ahead of it. */
export const alive = (x: Node<'float'>) => smoothstep(U.shut.add(1), U.shut.sub(13), x).mul(0.97).add(0.03);

const rgb = (hex: number) => { const c = new Color(hex); return vec3(c.r, c.g, c.b); };
const far = () => cameraPosition.distance(positionWorld);
/** Bends the normal by a procedural height, using screen derivatives, so stone needs no texture. */
const bump = Fn(([h]: [Node<'float'>]) => {
  const n = normalView, sx = dFdx(positionView), sy = dFdy(positionView), r1 = cross(sy, n), r2 = cross(n, sx), det = dot(sx, r1);
  return abs(det).mul(n).sub(sign(det).mul(dFdx(h).mul(r1).add(dFdy(h).mul(r2)))).normalize();
});

export interface StoneSpec { pale: number; dark: number; course: number; brick: number; depth?: number; rough?: number; metal?: number; heat?: number; cracks?: number }
/** Weathered cut stone in world space: courses, chipped joints, soot below, ash above, and heat rising from the fire. */
export function stone(o: StoneSpec, travels = false): MeshStandardNodeMaterial {
  // On a lid that travels, the pattern belongs to the stone and not to the place.
  const p = travels ? positionLocal : positionWorld, flat = step(0.6, abs(normalWorld.y)), detail = smoothstep(46, 7, far());
  const wall = vec2(p.x.add(p.z), p.y), q = mix(wall, vec2(p.x, p.z), flat).add(vec2(mx_noise_float(p.mul(0.6)), mx_noise_float(p.mul(0.6).add(9))).mul(0.09));
  const row = q.y.div(o.course), id = floor(row), u = q.x.div(o.brick).add(fract(id.mul(0.37)).mul(1.7)), cell = vec2(floor(u), id);
  const fx = abs(fract(u).sub(0.5)).mul(2), fy = abs(fract(row).sub(0.5)).mul(2);
  const joint = smoothstep(float(1).sub(0.07 / o.brick), 1, fx).max(smoothstep(float(1).sub(0.07 / o.course), 1, fy)).mul(o.course > 50 ? 0 : 1);
  const own = fract(sin(dot(cell, vec2(12.99, 78.23))).mul(43758.5)), broad = mx_noise_float(p.mul(0.21)).mul(0.5).add(0.5), grain = mx_noise_float(p.mul(2.7)).mul(0.5).add(0.5), fine = mx_noise_float(p.mul(11));
  const height = grain.mul(0.06).add(fine.mul(0.012)).sub(joint.mul(0.07)).add(own.mul(0.02)).mul(o.depth ?? 1).mul(detail);
  // Hatching: fine strokes that thicken where the stone is dark, after Doré's burin.
  const hatch = smoothstep(0.15, 0.6, sin(p.y.mul(38).add(p.x.add(p.z).mul(9)).add(grain.mul(5)))).mul(smoothstep(24, 6, far())).mul(0.16);
  const soot = smoothstep(FIRE_Y, FIRE_Y + 16, p.y).mul(0.55).add(0.45), ash = flat.mul(smoothstep(0.35, 0.75, broad)).mul(0.35);
  const m = new MeshStandardNodeMaterial(); m.metalness = o.metal ?? 0;
  const base = mix(rgb(o.dark), rgb(o.pale), broad.mul(0.55).add(own.mul(0.35)).add(grain.mul(0.2))).mul(float(1).sub(joint.mul(0.75))).mul(float(1).sub(hatch)).mul(soot);
  m.colorNode = mix(base, rgb(0x8a8078), ash);
  m.roughnessNode = float(o.rough ?? 0.88).sub(fine.mul(0.08));
  m.normalNode = bump(height);
  const vein = smoothstep(0.045, 0, abs(mx_noise_float(p.mul(vec3(0.9, 0.55, 0.9)).add(grain.mul(0.5))))).mul(smoothstep(0.35, 0.7, mx_noise_float(p.mul(0.37).add(31)).mul(0.5).add(0.5))), low = smoothstep(FIRE_Y + 11, FIRE_Y - 1, p.y), pulse = sin(U.fire.mul(1.3).add(broad.mul(9))).mul(0.25).add(0.75);
  const hot = low.mul(low).mul(o.heat ?? 1).mul(float(0.16).add(broad.mul(0.2)).add(vein.mul(1.3))).add(vein.mul(o.cracks ?? 0)).mul(pulse).mul(float(1).sub(U.still.mul(0.55)));
  m.emissiveNode = mix(rgb(0xd01c04), rgb(0xff7a1c), vein).mul(hot);
  return m;
}
export const MATTER = {
  tomb: stone({ pale: 0x8d7c6e, dark: 0x352c2b, course: 0.62, brick: 1.5 }),
  climb: stone({ pale: 0xb39c80, dark: 0x5a4a3e, course: 0.45, brick: 0.95 }),
  slab: stone({ pale: 0x857a72, dark: 0x352e2e, course: 99, brick: 99, depth: 0.75 }),
  // The tombs you cannot stand on are always darker than the road.
  dead: stone({ pale: 0x3f3738, dark: 0x181416, course: 99, brick: 99, depth: 0.75 }),
  road: stone({ pale: 0x6d625d, dark: 0x2c2628, course: 1.5, brick: 1.9, depth: 1.2 }),
  iron: stone({ pale: 0x2c2a2e, dark: 0x100e11, course: 3, brick: 2.4, metal: 0.55, rough: 0.55, heat: 0.7 }),
  crag: stone({ pale: 0x5d514e, dark: 0x1c181a, course: 99, brick: 99, depth: 1.5 }),
  char: stone({ pale: 0x4a4344, dark: 0x141114, course: 99, brick: 99, depth: 0.7, heat: 0, cracks: 0.05 }),
  plate: stone({ pale: 0x6e6a6c, dark: 0x1d1b1e, course: 99, brick: 99, depth: 0.5, heat: 0, metal: 0.65, rough: 0.46 }),
};
/** The same two stones for lids that travel. */
export const TRAVEL = new Map([[MATTER.tomb, stone({ pale: 0x8d7c6e, dark: 0x352c2b, course: 0.62, brick: 1.5 }, true)], [MATTER.slab, stone({ pale: 0x857a72, dark: 0x352e2e, course: 99, brick: 99, depth: 0.75 }, true)]]);
/** Molten light inside tombs. Seen through gaps, never as a surface you would study. */
export const EMBER = new MeshBasicNodeMaterial();
{ const n = mx_noise_float(positionWorld.mul(1.1).sub(vec3(0, U.fire.mul(1.6), 0))).mul(0.5).add(0.5); EMBER.colorNode = mix(rgb(0xb01502), rgb(0xffa030), n.mul(n)).mul(float(0.55).add(n.mul(1.5))).mul(float(1).sub(U.still.mul(0.72))).mul(U.flare.mul(0.7).add(1)).mul(alive(positionWorld.x)); }
/** The inlaid line round every lid. On the blind road it burns far away and dies as you come near (10.100-104). */
export const RIM = new MeshBasicNodeMaterial();
{ const past = smoothstep(-32, -36, positionWorld.x).mul(U.blind); RIM.colorNode = rgb(0xff5a14).mul(mx_noise_float(positionWorld.mul(1.9)).mul(0.9).add(0.6).clamp(0.05, 1)).mul(mix(float(0.7), smoothstep(7, 24, far()).mul(2.4).add(0.015), past)).mul(alive(positionWorld.x)); }
/** The fire in a true lid of the blind field: seen from far off, lost as you come near (10.100-104), until the last stone is read. */
export const SEEN = new MeshBasicNodeMaterial();
{ const n = mx_noise_float(positionWorld.mul(1.1).sub(vec3(0, U.fire.mul(1.6), 0))).mul(0.5).add(0.5); SEEN.colorNode = mix(rgb(0xe03204), rgb(0xffb040), n).mul(n.mul(1.6).add(0.9)).mul(smoothstep(11, 17, far()).max(U.awake)).mul(U.seer).add(vec3(0.004, 0.003, 0.004)); }
export const VOID = new MeshBasicNodeMaterial({ color: 0x020102 });
export const glow = () => new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide });
