import { overlay } from '../../skins/scans.ts';
import { DoubleSide, MeshStandardNodeMaterial, Vector3, type Material } from 'three/webgpu';
import { abs, attribute, dFdx, dFdy, exp, float, floor, fract, fwidth, length, max, min, mix, normalGeometry, normalView, positionGeometry, positionView, sin, smoothstep, step, uniform, vec3 } from 'three/tsl';
import { mx_fractal_noise_float, mx_noise_float } from '../../noise.ts';
// TSL's own types fight composition; everything here is a shader node.
/* eslint-disable @typescript-eslint/no-explicit-any */
type N = any;
/** Tilt the normal by a height in metres, using screen derivatives, so procedural matter needs no UVs. */
export function bump(h: N, k = 1): N {
  const sx: N = dFdx(positionView), sy: N = dFdy(positionView), n: N = normalView, r1 = sy.cross(n), r2 = n.cross(sx), det = sx.dot(r1);
  const g = r1.mul(dFdx(h)).add(r2.mul(dFdy(h))).mul(det.sign()).mul(k);
  // Past a few centimetres a pixel the derivatives alias, so let the relief go and leave the tone to carry it.
  const fp: N = length(fwidth(positionGeometry)), fade: N = smoothstep(0.09, 0.012, fp);
  return abs(det).mul(n).sub(g.mul(fade)).normalize();
}
const P = positionGeometry as N, Q = normalGeometry as N;
const cache = new Map<string, Material>();
/** Coursed stone joints on any axis-aligned face: 0 in the joint, 1 on the block; second value varies block to block. */
function blocks(w: number, h: number): [N, N] {
  const u = mix(P.x, P.z, step(0.6, abs(Q.x))), top = step(0.7, abs(Q.y)), big = top.mul(0.75).add(1), vv = mix(P.y, P.z, top).div(big), row = floor(vv.div(h)), off = fract(row.mul(0.37)).mul(w), uu = u.div(big).add(off).add(mx_noise_float(P.mul(0.7)).mul(0.14));
  const fu = fract(uu.div(w)), fv = fract(vv.div(h).add(mx_noise_float(P.mul(0.9)).mul(0.04))), ju = min(fu, fu.oneMinus()).mul(w), jv = min(fv, fv.oneMinus()).mul(h);
  return [smoothstep(0, 0.09, min(ju, jv).sub(mx_noise_float(P.mul(3.1)).mul(0.03))), fract(sin(floor(uu.div(w)).mul(12.9).add(row.mul(78.2))).mul(437.5))];
}
type Def = { c: number; d: number; rough: number; block?: [number, number]; grain?: 'strata' | 'mud' | 'plank' | 'bone' | 'rust'; bump: number };
const DEFS: Record<string, Def> = {
  rock: { c: 0x8d979d, d: 0x14181c, rough: 0.95, grain: 'strata', bump: 0.34 },
  masonry: { c: 0xa6a59e, d: 0x1d2023, rough: 0.9, block: [1.9, 0.95], bump: 0.3 },
  gate: { c: 0x9a9b9c, d: 0x0d0e11, rough: 0.72, block: [4.3, 2.55], bump: 0.4 },
  iron: { c: 0x4c4440, d: 0x120d0b, rough: 0.6, grain: 'rust', bump: 0.15 },
  road: { c: 0x47443f, d: 0x17130f, rough: 1, grain: 'mud', bump: 0.5 },
  bone: { c: 0xb9b2a0, d: 0x3d362c, rough: 0.8, grain: 'bone', bump: 0.15 },
  hull: { c: 0x3d3833, d: 0x080807, rough: 0.85, grain: 'plank', bump: 0.22 },
};
/** Shared stone, timber, iron and bone. An optional `ao` vertex attribute darkens creases and depths. */
export function matter(name: string): Material {
  let m = cache.get(name) as MeshStandardNodeMaterial | undefined; if (m) return m;
  const d = DEFS[name] ?? DEFS.rock, f1: N = mx_fractal_noise_float(P.mul(0.33), 4), f2: N = mx_fractal_noise_float(P.mul(2.1), 3);
  const f3: N = mx_noise_float(P.mul(11)).add(mx_noise_float(P.mul(27)).mul(0.6));
  let h: N = f1.mul(0.5).add(f2.mul(0.22)).add(f3.mul(0.03)), tone: N = f1.mul(0.5).add(0.5).mul(0.75).add(f2.mul(0.35)).add(f3.mul(0.13)).add(0.05);
  if (d.block) { const [j, id] = blocks(...d.block); h = h.mul(0.6).add(j.mul(0.09)); tone = tone.mul(0.85).add(id.mul(0.22)).add(0.02).mul(j.mul(0.6).add(0.4)); }
  if (d.grain === 'strata') { const s: N = sin(P.y.mul(2.6).add(f1.mul(5)).add(P.x.mul(0.3))), c: N = abs(mx_noise_float(P.mul(vec3(0.6, 0.18, 0.6)))); h = h.add(s.mul(0.09)).add(smoothstep(0, 0.09, c).mul(0.12)); tone = tone.mul(s.mul(0.16).add(0.9)).mul(mix(1, smoothstep(0, 0.05, c).mul(0.6).add(0.4), smoothstep(0, 0.3, f2.add(0.1)))); }
  if (d.grain === 'mud') { const t: N = mx_noise_float(P.mul(vec3(0.7, 1, 2.6))); h = h.add(t.mul(0.35)); tone = tone.mul(t.mul(0.5).add(0.8)); }
  if (d.grain === 'plank') { const u: N = P.x.div(0.55), j: N = smoothstep(0.02, 0.1, min(fract(u), fract(u).oneMinus())), g: N = mx_noise_float(vec3(P.x.mul(9), P.y.mul(9), P.z.mul(0.5))); h = j.mul(0.12).add(g.mul(0.04)); tone = g.mul(0.35).add(0.5).add(fract(floor(u).mul(0.73)).mul(0.25)).mul(j); }
  if (d.grain === 'rust') tone = smoothstep(-0.2, 0.5, f2).mul(0.8);
  if (d.grain === 'bone') tone = f2.mul(0.4).add(0.7);
  const ao: N = attribute('ao', 'float'), hexv = (c: number) => vec3((c >> 16 & 255) / 255, (c >> 8 & 255) / 255, (c & 255) / 255).pow(2.2);
  m = new MeshStandardNodeMaterial({ roughness: d.rough, metalness: name === 'iron' ? 0.5 : 0 });
  m.colorNode = mix(hexv(d.d), hexv(d.c), max(tone, 0)).mul(ao) as N;
  m.normalNode = bump(h, d.bump) as N;
  // Wet where water runs: darker stone, broken highlights.
  m.roughnessNode = float(d.rough).sub(smoothstep(0.1, 0.5, f1).mul(0.25)) as N;
  const scan = ({ rock: 'rock', masonry: 'masonry', gate: 'masonry', iron: 'iron', road: 'earth', hull: 'wood' } as const)[name as 'rock']; if (scan || !DEFS[name]) overlay(m, scan ?? 'rock', { travels: true });
  cache.set(name, m); return m;
}
let em: MeshStandardNodeMaterial | null = null;
/** The gate's only fire: seen behind the letters and in Charon's eyes. */
/** Lines of the inscription read so far, 0 to 9, and how far they have gone out again. While nobody reads they all burn. */
export const READING = { read: uniform(99), out: uniform(0), /** While he climbs them: where he is, and how far the others have sunk to embers. */ hand: uniform(new Vector3(0, 999, 0)), sunk: uniform(0) };
const spoken = (): N => { const line: N = P.y.sub(58.9).div(-2.38).floor(), when: N = line.add(P.x.div(46).add(0.5)), age: N = READING.read.sub(when); return smoothstep(-0.02, 0.05, age).mul(exp(max(age, 0).mul(-7)).mul(2.6).add(1)).mul(float(1).sub(READING.out)).mul(mix(1, smoothstep(6.5, 1.5, P.sub(READING.hand).length()).mul(1.9).add(0.22), READING.sunk)).add(0.03); };
/** The letters are dark until they are spoken: each lights as the reader's eye comes to it, and flares, and settles. */
export function ember(): Material { if (!em) { em = new MeshStandardNodeMaterial({ color: 0, side: DoubleSide }); const n: N = mx_noise_float(P.mul(0.9)); em.emissiveNode = vec3(1, 0.10, 0.018).mul(n.mul(0.9).add(1)).mul(0.62).mul(spoken()) as N; } return em; }
