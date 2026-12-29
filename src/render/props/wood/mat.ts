import { overlay } from '../../skins/scans.ts';
import { BackSide, DoubleSide, MeshBasicNodeMaterial, MeshStandardNodeMaterial, type Node } from 'three/webgpu';
import { abs, attribute, cameraPosition, color, cross, dFdx, dFdy, dot, exp, float, fract, max, mix, normalize, normalView, positionGeometry, positionLocal, positionView, positionViewDirection, positionWorld, pow, sign, sin, smoothstep, step, time, uniform, uv, vec3 } from 'three/tsl';
import { mx_noise_float as threes } from 'three/tsl';
import { mx_fractal_noise_float, mx_noise_float } from '../../noise.ts';

/** Look of the region the player is in; world.ts eases these. */
export const U = { dawn: uniform(0.2), dusk: uniform(0) };

type F = Node<'float'>;
/** Surface relief from a height in metres, without textures. */
const relief = (h: F, k: number) => {
  const px = dFdx(positionView), py = dFdy(positionView), n = normalView, r1 = cross(py, n), r2 = cross(n, px), det = dot(px, r1), g = r1.mul(dFdx(h)).add(r2.mul(dFdy(h))).mul(sign(det)).mul(k);
  return normalize(abs(det).mul(n).sub(g));
};
const vc = attribute('color', 'vec3') as unknown as Node<'vec3'>;
const make = (h: F, k: number, stain: F, rough: number, flat = false) => { const m = new MeshStandardNodeMaterial({ roughness: rough, flatShading: flat, side: DoubleSide }); m.colorNode = vc.mul(stain); if (!flat) m.normalNode = relief(h, k); return m; };

const pw = positionWorld as unknown as Node<'vec3'>;
const barkN = mx_noise_float(pw.mul(vec3(5.5, 0.9, 5.5))) as unknown as F, stoneN = mx_fractal_noise_float(pw.mul(vec3(1.3, 2.4, 1.3)), 4) as unknown as F, earthN = mx_fractal_noise_float(pw.mul(3.1), 4) as unknown as F;
export const bark = overlay(make(barkN.mul(0.06), 1, barkN.mul(0.5).add(0.95), 0.95), 'bark');
export const stone = overlay(make(stoneN.mul(0.07), 1, stoneN.mul(0.3).add(1), 0.9), 'rock');
export const earth = overlay(make(earthN.mul(0.05), 1, earthN.mul(0.45).add(0.95), 1), 'earth');
export const leaf = (() => { const m = new MeshStandardNodeMaterial({ roughness: 0.9, side: DoubleSide }); m.colorNode = vc; return m; })();
/** Crowns of the great trees: broad rags eaten into leaves, so that no edge is ever straight. Three's own noise: ours goes quiet far off, and quiet lies below the cut, so the distant crowns would go. */
export const foliage = (() => { const m = new MeshStandardNodeMaterial({ roughness: 1, side: DoubleSide }), n = threes(pw.mul(5.2)) as unknown as F, f = threes(pw.mul(13)) as unknown as F; m.colorNode = vc.mul(f.mul(0.6).add(1)); m.opacityNode = step(0.02, n.add(f.mul(0.55))); m.alphaTest = 0.5; return m; })();
/** Still black water with the sky's last light in it. */
export const water = (() => { const m = new MeshStandardNodeMaterial({ roughness: 0.28, metalness: 0 }), n = mx_noise_float(vec3(pw.x.mul(0.7), pw.z.mul(0.7), time.mul(0.15))) as unknown as F; m.colorNode = color(0x030506); m.normalNode = relief(n.mul(0.04), 1); return m; })();

/** Fur that never quite leaves the dark: a rim of light, and spots for the leopard. */
export function pelt(spots: boolean, rim: number, rimK = 1) {
  const m = new MeshStandardNodeMaterial({ roughness: 0.85, side: DoubleSide }), p = positionGeometry as unknown as Node<'vec3'>, hair = mx_noise_float(p.mul(vec3(26, 26, 7))) as unknown as F;
  let c = vc.mul(hair.mul(0.5).add(0.95)) as Node<'vec3'>;
  if (spots) { const s = mx_noise_float(p.mul(13)) as unknown as F, ring = smoothstep(0.12, 0.2, s).mul(smoothstep(0.5, 0.38, s)); c = mix(c, vec3(0.02, 0.014, 0.01), ring) as Node<'vec3'>; }
  m.colorNode = c; m.normalNode = relief(hair.mul(0.02), 1);
  m.emissiveNode = (color(rim) as unknown as Node<'vec3'>).mul(pow(float(1).sub(max(dot(normalView, positionViewDirection), 0)), 3)).mul(rimK * 0.55); return m;
}
export const ember = (hex: number, k = 6) => { const m = new MeshBasicNodeMaterial({ fog: false }); m.colorNode = (color(hex) as unknown as Node<'vec3'>).mul(k); return m; };

/** Dome: night over the wood, and one side of it on fire with morning. */
export const sky = (() => {
  const m = new MeshBasicNodeMaterial({ side: BackSide, fog: false, depthWrite: false }), d = normalize(positionLocal) as unknown as Node<'vec3'>, up = max(d.y, 0), az = max(d.z.negate(), 0);
  const cloud = mx_fractal_noise_float(vec3(d.x.div(up.add(0.22)).mul(1.5), d.z.div(up.add(0.22)).mul(1.5).add(time.mul(0.004)), 2), 4) as unknown as F;
  const night = mix(color(0x141a22), color(0x04060a), smoothstep(0, 0.6, up)), glow = exp(up.mul(-3.2)).mul(pow(az, 5)).mul(U.dawn), band = exp(up.mul(-1.6)).mul(pow(az, 1.6)).mul(U.dawn);
  let c = night.add((color(0xffb45a) as unknown as Node<'vec3'>).mul(glow.mul(1.5))).add((color(0x9c4a34) as unknown as Node<'vec3'>).mul(band.mul(0.42)));
  c = c.add((color(0xffc98a) as unknown as Node<'vec3'>).mul(smoothstep(0.02, 0.5, cloud).mul(band).mul(0.55))).mul(smoothstep(-0.5, 0.2, cloud).mul(0.45).add(0.6));
  const g = d.mul(210), cell = g.floor(), st = fract(sin(dot(cell, vec3(12.9, 78.2, 37.7))).mul(43758.5)), star = step(0.9985, st).mul(smoothstep(0.5, 0.1, g.sub(cell).sub(0.5).length())).mul(smoothstep(0.12, 0.5, up)).mul(smoothstep(0.35, -0.1, cloud));
  const ash = (color(0x5a2c1c) as unknown as Node<'vec3'>).mul(exp(up.mul(-4)).mul(U.dusk).mul(0.7));
  const mist = mix(color(0x0b1013), color(0xa8764a), U.dawn.mul(pow(az, 1.5)).mul(0.8));
  m.colorNode = mix(c.add(star.mul(1.4)).add(ash), mist, smoothstep(0.07, -0.03, d.y)); return m;
})();
/** The Mount Delectable: its foot in shadow, its shoulders dressed in the light. Vertex colour carries the light. */
export const hill = (() => { const m = new MeshBasicNodeMaterial({ fog: false, side: DoubleSide }); m.colorNode = vc.mul(mix(float(0.62), float(1), U.dawn)); return m; })();
/** A star's cross of light. */
export const flare = (() => { const m = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: DoubleSide, fog: false, blending: 2 }), q = uv().sub(0.5).mul(2); m.colorNode = color(0xfff2dc); m.opacityNode = pow(smoothstep(1, 0, q.length()), 2.2); return m; })();
/** Dark that light does not enter, with one coal far down it. */
export const pit = (() => { const m = new MeshBasicNodeMaterial({ side: DoubleSide, fog: false }), p = positionLocal.sub(vec3(0, -8, 116.7)) as unknown as Node<'vec3'>; m.colorNode = (color(0x5a1408) as unknown as Node<'vec3'>).mul(exp(p.mul(vec3(0.7, 1.1, 1)).length().mul(-1)).mul(0.5)); return m; })();
/** Slanted light in air. Additive, soft at every edge. */
/** Light let in by hand: the same dust, but it does not wait for dawn. */
export const ray = (() => {
  const m = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: DoubleSide, fog: false, blending: 2 }), q = uv(), dust = mx_noise_float(pw.mul(0.5).add(vec3(0, time.mul(-0.15), 0))) as unknown as F;
  m.colorNode = color(0xffcf8c); m.opacityNode = smoothstep(0, 0.45, q.x).mul(smoothstep(1, 0.55, q.x)).mul(smoothstep(1, 0.8, q.y)).mul(dust.mul(0.4).add(0.6)).mul(0.34).mul(smoothstep(2, 8, positionWorld.sub(cameraPosition).length())); return m;
})();
export const shaft = (() => {
  const m = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: DoubleSide, fog: false, blending: 2 }), q = uv(), dust = mx_noise_float(pw.mul(0.35).add(vec3(0, time.mul(-0.12), 0))) as unknown as F;
  m.colorNode = color(0xffc27a); const near = smoothstep(2, 9, positionWorld.sub(cameraPosition).length());
  m.opacityNode = smoothstep(0, 0.35, q.x).mul(smoothstep(1, 0.65, q.x)).mul(smoothstep(0, 0.4, q.y)).mul(smoothstep(1, 0.75, q.y)).mul(dust.mul(0.4).add(0.6)).mul(0.13).mul(near).mul(U.dawn); return m;
})();
