import { Color, DoubleSide, MeshBasicNodeMaterial, MeshStandardNodeMaterial, type Object3D } from 'three/webgpu';
import { attribute, float, fract, screenCoordinate, mix, normalView, output, positionLocal, positionViewDirection, sin, smoothstep, time, uniform, vec3, vec4 } from 'three/tsl';

import { bloodied, FIGURE } from './sever.ts';
import { onlyIf, speck } from './speck.ts';
import { mx_noise_float } from '../noise.ts';

/** Per-figure look, read by the one shared material through mesh.userData.look. */
export interface Look { glow: Color; dissolve: number; /** Ember light along frayed edges. */ edge: number; /** Cracks of fire over heart and shoulders. */ heat: number; /** How far along its belly a blade has opened it, breast to loins. */ rip?: number; /** 1: it goes from the ground up, as smoke does, and not all over. */ rise?: number; /** It lies on the ground, where it hides nobody, so it is never seen through. */ low?: boolean }
export const look = (glow = 0): Look => ({ glow: new Color(glow), dissolve: 0, edge: 0, heat: 0 });
/** How far a body at this place is faded out of the picture, 0 to 1. Set by the camera, so that nobody stands between the lens and the hero. */
export const VEIL = { of: (_x: number, _y: number, _z: number): number => 0, /** The hero's look: he and all he wears are never faded. */ spare: null as Look | null };
/** The share of a body's dots that are kept, as a test on each: one uniform, asked as the body is drawn. Shadows are not touched. */
export const veiled = () => { const k = uniform(0).onObjectUpdate(({ object }) => { const m = object!.matrixWorld.elements, l = of(object); return l && (l === VEIL.spare || l.low) ? 0 : VEIL.of(m[12], m[13], m[14]); }), q = screenCoordinate.xy.floor(); return fract(fract(q.x.mul(0.06711056).add(q.y.mul(0.00583715))).mul(52.9829189)).greaterThanEqual(k); };
const of = (o: Object3D | null | undefined) => o?.userData.look as Look | undefined;

let shared: MeshStandardNodeMaterial | null = null;
/** One material, one pipeline, every body. Attributes: tint = colour, surf = (roughness, metalness, glow, fray), grain = stable surface coordinate. */
export function bodyMaterial() {
  if (shared) return shared;
  const m = new MeshStandardNodeMaterial({ side: DoubleSide }), tint = attribute<'vec3'>('tint', 'vec3'), surf = attribute<'vec4'>('surf', 'vec4'), grain = attribute<'vec3'>('grain', 'vec3');
  const glow = uniform(new Color()).onObjectUpdate(({ object }, self) => { const l = of(object); if (l) self.value.copy(l.glow); });
  const dis = uniform(0).onObjectUpdate(({ object }) => of(object)?.dissolve ?? 0), heat = uniform(0).onObjectUpdate(({ object }) => of(object)?.heat ?? 0), ember = uniform(0).onObjectUpdate(({ object }) => of(object)?.edge ?? 0);
  const fibre = speck(grain.mul(vec3(95, 22, 95))).x.mul(0.5).add(0.5), blot = speck(grain.mul(6.5)).y.mul(0.5).add(0.5);
  // Fabric, skin and stone all want broken-up value, never a flat fill.
  m.colorNode = tint.mul(mix(float(0.62), float(1.22), blot)).mul(mix(float(0.8), float(1.12), fibre));
  const cut = bloodied(grain); m.colorNode = cut.colour(m.colorNode as never); m.roughnessNode = cut.rough(surf.x.mul(mix(float(0.86), float(1.1), fibre)).clamp(0.12, 1)); m.metalnessNode = cut.metal(surf.y);
  const smoke = speck(grain.mul(vec3(9, 5, 9)).add(vec3(0, time.mul(-0.7), time.mul(0.25)))).x.mul(0.62).add(speck(grain.mul(27).add(vec3(0, time.mul(-1.1), 0))).y.mul(0.3)).add(0.5).max(0.02);
  const edge = smoke.sub(surf.w.add(dis.mul(1.25)));
  m.maskShadowNode = edge.greaterThan(0).and(cut.here); m.maskNode = edge.greaterThan(0).and(cut.here).and(veiled());
  // A thin cold rim keeps black figures readable against black; heat runs along cracks when a brute winds up.
  const rim = float(1).sub(normalView.dot(positionViewDirection).abs()).pow(3), vein = onlyIf(heat.greaterThan(0), float(0), () => { const crack = speck(grain.mul(vec3(11, 7, 11))).x.add(speck(grain.mul(31)).y.mul(0.25)).abs(), core = smoothstep(0.62, 0.12, grain.sub(vec3(0, 1.36, 0)).mul(vec3(0.9, 1, 1)).length()); return smoothstep(0.045, 0.0, crack).add(smoothstep(0.3, 0.0, crack).mul(0.16)).mul(core).mul(heat); });
  const burn = smoothstep(0.12, 0.0, edge).mul(smoothstep(0.0, 0.05, dis).add(ember.mul(surf.w.clamp(0, 1)).mul(1.2)));
  m.emissiveNode = glow.mul(surf.z.mul(4).add(vein.mul(1.05)).add(burn)).add(mix(vec3(0.03, 0.032, 0.045), tint, 0.35).mul(rim).mul(0.12)).add(cut.flash);
  m.outputNode = vec4(output.rgb, FIGURE); return shared = m;
}
let fire: MeshBasicNodeMaterial | null = null;
/** Tongue of flame for souls that are fire. `grain.y` runs 0 at the root to 1 at the tip. */
export function flameMaterial() {
  if (fire) return fire;
  const m = new MeshBasicNodeMaterial({ side: DoubleSide, transparent: true, depthWrite: false }), g = attribute<'vec3'>('grain', 'vec3'), n = mx_noise_float(vec3(g.x.mul(3), g.y.mul(3.2).sub(time.mul(1.7)), g.z.mul(3)));
  m.positionNode = positionLocal.add(vec3(n.mul(0.3).add(sin(time.mul(2.3).add(g.y.mul(5))).mul(0.12)), 0, n.mul(0.22)).mul(g.y.mul(g.y)));
  const face = normalView.dot(positionViewDirection).abs(), core = face.mul(float(1.2).sub(g.y.mul(0.9))).add(n.mul(0.5));
  m.colorNode = mix(vec3(1.3, 0.16, 0.02), vec3(2.6, 1.35, 0.4), smoothstep(0.35, 1.35, core)); m.opacityNode = smoothstep(0.1, 1.0, core).mul(0.62).mul(smoothstep(0.0, 0.1, g.y)); fire = m; return m;
}
