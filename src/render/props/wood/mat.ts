import { AIRY, airColour, MOUNT, RIDGES } from './kit.ts';
import { BackSide, DoubleSide, MeshBasicNodeMaterial, MeshStandardNodeMaterial, type Node } from 'three/webgpu';
import { abs, attribute, cameraPosition, color, cross, dFdx, dFdy, dot, exp, float, fract, max, mix, normalize, normalView, positionGeometry, positionLocal, positionView, positionViewDirection, positionWorld, pow, sign, sin, smoothstep, step, time, uniform, uv, vec3 } from 'three/tsl';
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

const pw = positionWorld as unknown as Node<'vec3'>;
export { bark, soil as earth, water, rock as stone } from './kit.ts';
export const leaf = (() => { const m = new MeshStandardNodeMaterial({ roughness: 0.9, side: DoubleSide }); m.colorNode = vc; return m; })();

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
  const night = mix(color(0x2c3c46), color(0x0b1219), smoothstep(0, 0.6, up)), glow = exp(up.mul(-3.2)).mul(pow(az, 5)).mul(U.dawn), band = exp(up.mul(-1.6)).mul(pow(az, 1.6)).mul(U.dawn);
  let c = night.add((color(0xffd9a4) as unknown as Node<'vec3'>).mul(glow.mul(1.3))).add((color(0x8f8a88) as unknown as Node<'vec3'>).mul(band.mul(0.6)));
  c = c.add((color(0xffe9d2) as unknown as Node<'vec3'>).mul(smoothstep(0.02, 0.5, cloud).mul(band).mul(0.45))).mul(smoothstep(-0.5, 0.2, cloud).mul(0.45).add(0.6));
  const g = d.mul(210), cell = g.floor(), st = fract(sin(dot(cell, vec3(12.9, 78.2, 37.7))).mul(43758.5)), star = step(0.9985, st).mul(smoothstep(0.5, 0.1, g.sub(cell).sub(0.5).length())).mul(smoothstep(0.12, 0.5, up)).mul(smoothstep(0.35, -0.1, cloud));
  const ash = (color(0x5a2c1c) as unknown as Node<'vec3'>).mul(exp(up.mul(-4)).mul(U.dusk).mul(0.7));
  // The sun itself, small and burning through thin cloud: whatever stands before it, hill, branch or man, truly covers it.
  const near = max(dot(d, AIRY.sun as unknown as Node<'vec3'>), 0), thin = smoothstep(0.45, -0.25, cloud), disc = smoothstep(0.99965, 0.9998, near), warm = color(0xffc27a) as unknown as Node<'vec3'>;
  const day = (color(0xffe2b0) as unknown as Node<'vec3'>).mul(disc).mul(thin.mul(26).add(8)).add(warm.mul(pow(near, 900).mul(3).add(pow(near, 90).mul(0.9)).add(pow(near, 14).mul(0.22))).mul(thin.mul(0.7).add(0.3))).mul(AIRY.seen);
  const mist = airColour(d);
  m.colorNode = mix(c.add(star.mul(1.4)).add(ash).add(day), mist, smoothstep(0.2, -0.02, d.y)); return m;
})();
/** The Mount Delectable, "vested already with that planet's rays": rock and thin grass, the sun low on its left, its foot lost in the air of the wood. */
export const hill = (() => {
  const m = new MeshBasicNodeMaterial({ fog: false, side: DoubleSide }), d = normalize(positionWorld.sub(cameraPosition)) as unknown as Node<'vec3'>, t = MOUNT as unknown as Node<'vec4'>, up = positionLocal.y.div(290), n = (v: number) => color(v) as unknown as Node<'vec3'>;
  const rock = mix(n(0x6a5d48), n(0x8d857a), t.b.mul(0.8).add(up.mul(0.4)).clamp(0, 1)), sun = n(0xffcf96).mul(t.r).mul(smoothstep(0.05, 0.5, up)).mul(mix(float(1.5), float(2.8), U.dawn)), sky = n(0x7f8fa8).mul(t.g).mul(0.42);
  m.colorNode = mix(rock.mul(sun.add(sky)), airColour(d), smoothstep(0.4, 0.02, d.y).mul(0.86).add(0.1)); return m;
})();
/** The ridges round the valley. Only their heads stand in the sun; the ground between lies in the shade of whatever truly stands before it. */
export const ridge = (() => {
  const m = new MeshBasicNodeMaterial({ fog: false, side: DoubleSide }), d = normalize(positionWorld.sub(cameraPosition)) as unknown as Node<'vec3'>, t = RIDGES as unknown as Node<'vec4'>, n = (v: number) => color(v) as unknown as Node<'vec3'>;
  const rock = mix(n(0x3c4034), n(0x857d72), t.b), sun = n(0xffbe85).mul(t.r).mul(mix(float(0.5), float(1.9), U.dawn)), sky = n(0x7288a6).mul(t.g).mul(0.4), away = uv().y;
  m.colorNode = mix(rock.mul(sun.add(sky)), airColour(d), smoothstep(0.32, 0.0, d.y).mul(0.6).add(away.mul(0.34)).add(0.06).min(0.97)); return m;
})();
/** A star's cross of light. */
export const flare = (() => { const m = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: DoubleSide, fog: false, blending: 2 }), q = uv().sub(0.5).mul(2); m.colorNode = color(0xfff2dc); m.opacityNode = pow(smoothstep(1, 0, q.length()), 2.2); return m; })();
/** Dark that light does not enter, with one coal far down it. */
export const pit = (() => { const m = new MeshBasicNodeMaterial({ side: DoubleSide, fog: false }), p = positionLocal.sub(vec3(0, -8, 116.7)) as unknown as Node<'vec3'>; m.colorNode = (color(0x5a1408) as unknown as Node<'vec3'>).mul(exp(p.mul(vec3(0.7, 1.1, 1)).length().mul(-1)).mul(0.5)); return m; })();
/** Slanted light in air. Additive, soft at every edge. */
/** Light let in by hand: the same dust, but it does not wait for dawn. */
export const ray = (() => {
  const m = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: DoubleSide, fog: false, blending: 2 }), q = uv(), dust = mx_noise_float(pw.mul(0.5).add(vec3(0, time.mul(-0.15), 0))) as unknown as F;
  m.colorNode = color(0xffcf8c); m.opacityNode = smoothstep(0, 0.45, q.x).mul(smoothstep(1, 0.55, q.x)).mul(smoothstep(1, 0.8, q.y)).mul(dust.mul(0.6).add(0.5)).mul(0.2).mul(smoothstep(2, 8, positionWorld.sub(cameraPosition).length())); return m;
})();
export const shaft = (() => {
  const m = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: DoubleSide, fog: false, blending: 2 }), q = uv(), dust = mx_noise_float(pw.mul(0.35).add(vec3(0, time.mul(-0.12), 0))) as unknown as F;
  m.colorNode = color(0xffc27a); const near = smoothstep(2, 9, positionWorld.sub(cameraPosition).length());
  m.opacityNode = smoothstep(0, 0.35, q.x).mul(smoothstep(1, 0.65, q.x)).mul(smoothstep(0, 0.4, q.y)).mul(smoothstep(1, 0.75, q.y)).mul(dust.mul(0.4).add(0.6)).mul(0.13).mul(near).mul(U.dawn); return m;
})();
