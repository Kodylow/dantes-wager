import { overlay } from '../../skins/scans.ts';
import { DoubleSide, MeshBasicNodeMaterial, MeshStandardNodeMaterial } from 'three/webgpu';
import { abs, attribute, cameraPosition, color, dFdx, dFdy, dot, faceDirection, float, floor, fract, max, mix, mx_worley_noise_float, mx_worley_noise_vec2, normalView, normalWorld, positionView, positionWorld, pow, sign, smoothstep, uv, vec2, vec3 } from 'three/tsl';
import { LAKE } from '../../../levels/cocytus/plan.ts';
import { mx_noise_float } from '../../noise.ts';
// TSL's published types do not follow long node chains, so nodes are loosely typed in this file only.
type N = any; // eslint-disable-line @typescript-eslint/no-explicit-any
const n = (p: N, s: number): N => mx_noise_float(p.mul(s)), P: N = positionWorld, ao: N = attribute('color', 'vec3');
/** Perturb the normal by a height in metres, from screen derivatives, so no texture or uv is needed. */
const bump = (h: N, k = 1): N => {
  const sx: N = dFdx(positionView), sy: N = dFdy(positionView), r1 = sy.cross(normalView), r2 = normalView.cross(sx), det = dot(sx, r1).mul(faceDirection as N);
  const g = sign(det).mul(dFdx(h).mul(r1).add(dFdy(h).mul(r2))).mul(k); return abs(det).mul(normalView).sub(g).normalize();
};
const make = (o: { color: N; rough: N; height?: N; k?: number; metal?: number; emissive?: N }) => { const m = new MeshStandardNodeMaterial(); m.colorNode = o.color; m.roughnessNode = o.rough; if (o.height) m.normalNode = bump(o.height, o.k); m.metalness = o.metal ?? 0; if (o.emissive) m.emissiveNode = o.emissive; return m; };
/** Frost gathers on whatever faces up. */
const frost = (amount: number): N => smoothstep(0.45, 0.95, (normalWorld as N).y.add(n(P, 0.9).mul(0.35))).mul(amount);

const view: N = (cameraPosition as N).sub(P).normalize(), rim: N = pow(max(dot(normalWorld as N, view), 0).oneMinus(), 3);
/** Fractures: the edges of large cells, bent by noise, drawn thin and only here and there. */
const cells: N = (() => { const w = P.mul(vec3(0.34, 0.2, 0.34)).add(vec3(n(P, 0.7), n(P.add(9), 0.7), n(P.add(19), 0.7)).mul(0.22)); const f: N = mx_worley_noise_vec2(w); return f.y.sub(f.x); })();
const beds: N = n(vec3(P.x.mul(0.12), P.y.mul(1.15).add(n(P, 0.25).mul(1.1)), P.z.mul(0.12)), 1), strata: N = beds.mul(0.7).add(n(P, 0.5).mul(0.5)), grit: N = n(P, 2.3).mul(0.5).add(n(P, 6).mul(0.25)), crack: N = mix(float(1), smoothstep(0.0, 0.035, cells), smoothstep(0.02, 0.35, n(P, 0.13).add(n(P, 0.5).mul(0.4))));
export const rock = make({ color: mix(mix(color(0x23262c), color(0x5b5f66), strata.mul(0.5).add(0.5)), color(0xb9c6d2), frost(0.55)).mul(ao).mul(crack.mul(0.4).add(0.6)), rough: float(0.93), height: strata.mul(0.13).add(grit.mul(0.07)).add(crack.mul(0.06)) });
const q: N = (uv() as N).add(vec2(n(P, 1.1), n(P.add(31), 1.1)).mul(0.07)), row = floor(q.y.div(0.62)), cell = vec2(fract(q.x.div(1.25).add(row.mul(0.5))), fract(q.y.div(0.62))), joint = smoothstep(0, 0.05, cell.x).mul(smoothstep(0, 0.05, cell.x.oneMinus())).mul(smoothstep(0, 0.1, cell.y)).mul(smoothstep(0, 0.1, cell.y.oneMinus())), stone: N = mx_noise_float(vec3(floor(q.x.div(1.25).add(row.mul(0.5))).mul(7.3), row.mul(3.1), 0.5));
export const masonry = make({ color: mix(mix(color(0x454850), color(0x868a8c), stone.mul(0.5).add(0.45)), color(0xc6d2dc), frost(0.6)).mul(ao).mul(joint.mul(0.5).add(0.5)).mul(smoothstep(-0.7, 0.35, n(P, 0.45)).mul(0.4).add(0.6)), rough: float(0.88), height: joint.mul(0.07).add(stone.mul(0.05)).add(grit.mul(0.05)) });
export const drift = make({ color: mix(color(0x9fb2c4), color(0xe4edf5), n(P, 0.7).mul(0.5).add(0.5)).mul(ao), rough: float(0.95), height: n(P, 1.2).mul(0.12) });

const giantStrata: N = n(P.mul(vec3(0.35, 1.25, 0.35)), 1);
/** Giants are the colour of the cliff they stand in: at a distance they must pass for towers (31.20). */
export const giant = make({ color: mix(mix(color(0x2b2a2c), color(0x77706a), giantStrata.mul(0.45).add(0.5)), color(0xb7c4cf), frost(0.5)).mul(ao), rough: float(0.86), height: giantStrata.mul(0.1).add(grit.mul(0.09)), emissive: color(0x6f8ba3).mul(rim).mul(ao).mul(0.42) });
export const iron = make({ color: mix(color(0x15161a), color(0x4a3a30), n(P, 1.6).mul(0.5).add(0.5)), rough: float(0.5), metal: 0.75, height: n(P, 5).mul(0.03) });
export const horn = make({ color: mix(color(0x2a2119), color(0x8d7a5c), n(P.mul(vec3(1, 3, 1)), 0.8).mul(0.5).add(0.5)).mul(ao), rough: float(0.45), height: n(P.mul(vec3(1, 4, 1)), 1.4).mul(0.06) });

// --- ice ---
const veins = (p: N, s: number, w: number): N => smoothstep(w, 0, abs(mx_noise_float(p.mul(s)).add(mx_noise_float(p.mul(s * 2.7)).mul(0.35))));
export const berg = make({ color: mix(mix(color(0x0d1c28), color(0x4f7488), n(P, 0.35).mul(0.5).add(0.45)), color(0xd3e3ee), max(frost(0.95), veins(P, 0.5, 0.012).mul(0.35))).mul(ao), rough: mix(float(0.36), float(0.8), frost(1)), height: n(P.mul(vec3(1, 0.4, 1)), 0.9).mul(0.2).add(n(P, 3.5).mul(0.02)), emissive: color(0x1d4256).mul(rim.mul(0.8).add(0.05)) });
/** Looking into the lake: cracks are drawn at three depths and slide against each other as you walk. */
const into = (d: number): N => { const v: N = view; return vec2(P.x, P.z).sub(v.xz.div(max(v.y, 0.12)).mul(d)); };
/** Straight fractures between plates, with a hairline crazing inside them. */
const sheet = (d: number, s: number, w: number): N => { const p = into(d), q: N = vec2(p.x, p.y).mul(s), wob = vec2(mx_noise_float(vec3(q.x.mul(3), q.y.mul(3), d)), mx_noise_float(vec3(q.x.mul(3), q.y.mul(3), d + 5))).mul(0.06), f: N = mx_worley_noise_vec2(q.add(wob)); return smoothstep(w, 0, f.y.sub(f.x)); };
const snow: N = smoothstep(0.12, 0.5, n(P, 0.11).add(n(P, 0.6).mul(0.45)).add(n(P, 2.6).mul(0.12)));
const cracks: N = max(sheet(0, 0.12, 0.014), max(sheet(0.35, 0.42, 0.022).mul(0.4).mul(smoothstep(-0.1, 0.4, n(P, 0.2))), sheet(1.3, 0.09, 0.05).mul(0.28))), bubbles: N = (() => { const p = into(0.7); return smoothstep(0.16, 0.02, mx_worley_noise_float(vec3(p.x, p.y, 0).mul(1.7))).mul(0.16); })();
export const lake = (() => { const m = make({ color: mix(mix(color(0x0a1a26), color(0xa9c6d8), cracks.add(bubbles)), color(0xc4d2de), snow.mul(0.85)), rough: mix(float(0.17), float(0.9), snow), height: snow.mul(0.05).add(n(P, 0.8).mul(0.006)) }); m.transparent = true; m.opacityNode = max(max(snow.mul(0.96), cracks.mul(0.8)), mix(float(0.24), float(0.93), pow(max((view as N).y, 0).oneMinus(), 2.6))); m.depthWrite = false; return m; })();
/** Flesh turned to pale stone, sinking into blue-black with depth under the ice. */
const sunk: N = smoothstep(LAKE + 0.02, LAKE - 2.3, P.y);
export const shade = (() => { const base = mix(color(0x5d6c7a), color(0xb4bfc8), n(P, 5).mul(0.3).add(0.5)).mul(ao); const m = make({ color: mix(mix(base, color(0xe2ecf4), frost(0.4).mul(smoothstep(-0.2, 0.5, n(P, 7)))), color(0x06121b), sunk), rough: float(0.62), height: n(P, 9).mul(0.012).add(n(P, 26).mul(0.005)) }); m.emissiveNode = mix(color(0x000000), color(0x1b3a4c), sunk.mul(sunk.oneMinus()).mul(3.2)).mul(ao); return m; })();
export const abyss = (() => { const m = new MeshBasicNodeMaterial(); m.colorNode = mix(color(0x02060a), color(0x0b2230), n(P, 0.09).mul(0.5).add(0.4)); return m; })();
export const visor = (() => { const m = make({ color: color(0xcfe4f2), rough: float(0.05), emissive: color(0x2f5b72).mul(rim) }); m.transparent = true; m.opacity = 0.45; m.side = DoubleSide; return m; })();
overlay(rock, 'rock', { travels: true }); overlay(giant, 'rock', { travels: true, size: 5 }); overlay(masonry, 'masonry', { travels: true }); overlay(iron, 'iron', { travels: true });
