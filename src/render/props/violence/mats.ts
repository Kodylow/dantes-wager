import { AdditiveBlending, DoubleSide, MeshBasicNodeMaterial, MeshStandardNodeMaterial, type Node } from 'three/webgpu';
import { abs, attribute, cameraPosition, clamp, color, cross, dFdx, dFdy, dot, faceDirection, float, floor, fract, hash, instanceIndex, max, mix, mx_noise_float, mx_worley_noise_vec2, normalize, normalLocal, normalView, normalWorld, positionLocal, positionView, positionWorld, pow, sign, sin, smoothstep, step, time, uniform, uv, vec2, vec3, vertexColor } from 'three/tsl';
/* eslint-disable @typescript-eslint/no-explicit-any */
type N = any;
/** Normal from a height written as a formula, so stone and bark need no textures. Fades with distance, where it would only shimmer. */
export const relief = (h: N, k = 1): N => {
  const p: N = positionView, sx: N = dFdx(p), sy: N = dFdy(p), n: N = normalView, r1: N = cross(sy, n), r2: N = cross(n, sx), det: N = dot(sx, r1).mul(faceDirection);
  const fade = smoothstep(60, 6, p.z.negate()).mul(k), g = sign(det).mul(dFdx(h).mul(r1).add(dFdy(h).mul(r2))).mul(fade);
  return normalize((max as N)(abs(det), 1e-10).mul(n).sub(g));
};
const W: N = positionWorld, T: N = time;
const n3 = (p: N): N => mx_noise_float(p);
const cache = new Map<string, MeshStandardNodeMaterial | MeshBasicNodeMaterial>();
const once = <M extends MeshStandardNodeMaterial | MeshBasicNodeMaterial>(k: string, f: () => M): M => { let m = cache.get(k) as M | undefined; if (!m) cache.set(k, m = f()); return m; };
const std = (o: { color: N; rough?: N; bump?: N; k?: number; glow?: N; two?: boolean }) => { const m = new MeshStandardNodeMaterial({ metalness: 0 }); m.colorNode = o.color; m.roughnessNode = o.rough ?? float(0.95); if (o.bump) m.normalNode = relief(o.bump, o.k ?? 1); if (o.glow) m.emissiveNode = o.glow; if (o.two) m.side = DoubleSide; return m; };
const tint: N = vertexColor();

/** Bedded, cracked cliff stone. Dust lies on what faces up, so ledges read pale against dark drops. */
const cliff = (base: number, dust: number, bed = 1.4): MeshStandardNodeMaterial => {
  const warp = n3(W.mul(0.19)), broad = n3(W.mul(0.11).add(7)), strata = n3(vec3(W.x.mul(0.14), W.y.mul(bed).add(warp.mul(2.2)), W.z.mul(0.14))), grain = n3(W.mul(3.1)), fine = n3(W.mul(8.3));
  const cell: N = mx_worley_noise_vec2(W.mul(vec3(0.42, 0.62, 0.42)).add(warp.mul(0.5)), 1), edge = cell.y.sub(cell.x), crack = smoothstep(0.0, 0.09, edge.add(grain.mul(0.05)));
  const h = strata.mul(0.12).add(grain.mul(0.05)).add(fine.mul(0.018)).add(crack.mul(0.07)).add(cell.x.mul(0.12)), up = smoothstep(0.4, 0.95, normalWorld.y);
  return std({ color: mix(color(base), color(dust), clamp(up.mul(0.6).add(strata.mul(0.28)).add(broad.mul(0.45)).add(grain.mul(0.14)), 0, 1)).mul(crack.mul(0.45).add(0.55)).mul(fine.mul(0.3).add(0.95)).mul(tint), bump: h });
};
/** Dressed courses with worn joints. */
const courses = (base: number, dust: number, ch = 1.05, cw = 2.1): MeshStandardNodeMaterial => {
  const row = floor(W.y.div(ch)), across = W.x.add(W.z.mul(0.83)).div(cw).add(row.mul(0.5)), fx = fract(across), fy = fract(W.y.div(ch)), side = smoothstep(0.7, 0.3, abs(normalWorld.y));
  const cell: N = mx_worley_noise_vec2(vec3(W.x, 0, W.z).div(cw * 0.8), 1), flags = smoothstep(0.02, 0.1, cell.y.sub(cell.x)), joint = smoothstep(0.0, 0.05, fx).mul(smoothstep(1, 0.95, fx)).mul(smoothstep(0, 0.08, fy)).mul(smoothstep(1, 0.92, fy)), jj = mix(flags, joint, side), grain = n3(W.mul(2.3)), wear = n3(W.mul(0.5)), each = hash(row.mul(17.3).add(floor(across).mul(3.1)).add(500)), up = smoothstep(0.5, 0.9, normalWorld.y);
  return std({ color: mix(color(base), color(dust), clamp(up.mul(0.6).add(wear.mul(0.35)).add(each.mul(0.35)), 0, 1)).mul(jj.mul(0.7).add(0.3)).mul(grain.mul(0.22).add(0.9)).mul(tint), bump: jj.mul(0.12).add(grain.mul(0.03)).add(wear.mul(0.05)) });
};
export const MATTER: Record<string, () => MeshStandardNodeMaterial> = {
  rock: () => once('rock', () => cliff(0x201d1f, 0x6e6663)), scree: () => once('scree', () => cliff(0x272325, 0x857b76, 2.6)), butte: () => once('butte', () => cliff(0x171214, 0x4c3a34, 0.7)),
  masonry: () => once('masonry', () => courses(0x37322f, 0x958a7e)), margin: () => once('margin', () => courses(0x4a3e36, 0xa8927a, 0.9, 1.7)), marble: () => once('marble', () => courses(0x5c5450, 0xc4b6a4, 3, 5)), king: () => once('king', () => cliff(0x3a3230, 0x968676, 0.4)),
  earth: () => once('earth', () => { const a = n3(W.mul(0.35)), g = n3(W.mul(2.2)), wet = smoothstep(-188, -201, W.z); return std({ color: mix(mix(color(0x2a1d18), color(0x57433a), a.mul(0.6).add(0.45)), color(0x2a0503), wet).mul(g.mul(0.35).add(0.85)).mul(tint), rough: mix(float(1), float(0.35), wet), bump: g.mul(0.09).add(a.mul(0.2)) }); }),
  loam: () => once('loam', () => { const a = n3(W.mul(0.4)), g = n3(W.mul(vec3(3.1, 1, 3.1))), f = n3(W.mul(9)), litter = smoothstep(0.1, 0.5, n3(vec3(W.x.mul(5), W.z.mul(1.7), a.mul(2)))); return std({ color: mix(color(0x100f0e), color(0x37322b), a.mul(0.5).add(g.mul(0.35)).add(0.42)).mul(f.mul(0.5).add(0.85)).mul(litter.mul(0.35).add(0.8)).mul(tint), bump: g.mul(0.07).add(a.mul(0.25)).add(f.mul(0.02)).add(litter.mul(0.02)) }); }),
  sand: () => once('sand', () => { const warp = n3(W.mul(0.09)).mul(5), rip = sin(W.z.mul(2.6).add(W.x.mul(0.7)).add(warp.mul(2.2)).add(n3(W.mul(0.5)).mul(1.8))), dune = n3(W.mul(vec3(0.045, 0, 0.07))), g = n3(W.mul(7)), live = smoothstep(0.1, 0.7, n3(vec3(W.x.mul(0.22), T.mul(0.1), W.z.mul(0.22)))), spark = smoothstep(0.42, 0.75, n3(vec3(W.x.mul(5), T.mul(0.35), W.z.mul(5))));
    return std({ color: mix(color(0x3b2314), color(0xa06a3a), clamp(rip.mul(0.16).add(dune.mul(0.7)).add(0.42), 0, 1)).mul(g.mul(0.16).add(0.92)).mul(tint), bump: rip.mul(0.05).add(dune.mul(0.3)).add(g.mul(0.012)), k: 1.2, glow: color(0xff3a08).mul(live.mul(spark.mul(1.6).add(0.05))) }); }),
  floor: () => once('floor', () => cliff(0x16161c, 0x474550, 0.5)), channel: () => once('channel', () => cliff(0x1d0706, 0x40120c)),
};
/** The boiling blood: black-red skin that splits along moving seams (12.101). */
export const blood = (flow = 0) => once(`blood${flow}`, () => {
  const p = vec3(W.x.mul(0.22), T.mul(0.1), W.z.add(T.mul(flow)).mul(0.22)), w = n3(p.mul(0.6)), a = abs(n3(p.add(w.mul(1.5)))), b = abs(n3(p.mul(2.9).add(w.mul(2)))), seam = smoothstep(0.11, 0, a), fine = smoothstep(0.09, 0, b);
  const near = smoothstep(70, 12, positionView.z.negate()), foam = n3(W.mul(vec3(3.5, 0, 3.5)).add(vec3(0, T.mul(0.5), 0))); return std({ color: mix(color(0x1c0101), color(0x5a0503), smoothstep(0, 0.6, a.add(foam.mul(0.12)))), rough: float(0.5).add(b.mul(0.4)).add(foam.mul(0.1)), bump: a.mul(0.16).add(b.mul(0.07)).add(foam.mul(0.03)).negate(), glow: (color(0xd01404) as N).mul(seam.mul(seam).mul(0.5).add((fine.mul(seam.add(0.05)).mul(near).mul(0.6) as N)).mul(w.mul(0.8).add(0.55) as N).add(0.012)) });
});
/** Falling blood in torn sheets. */
export const fall = () => once('fall', () => { const u: N = uv(), s = n3(vec3(u.x.mul(26), u.y.mul(9).add(T.mul(1.5)), 0)), t = n3(vec3(u.x.mul(9), u.y.mul(3).add(T.mul(0.9)), 4)); const m = std({ color: mix(color(0x240202), color(0x8a0e06), s.mul(0.5).add(0.5)), rough: float(0.35), bump: s.mul(0.4), glow: color(0xff2a08).mul(smoothstep(0.25, 0.7, s.mul(0.6).add(t.mul(0.6))).mul(0.5)), two: true }); m.transparent = true; m.opacityNode = smoothstep(0, 0.12, u.x).mul(smoothstep(1, 0.88, u.x)).mul(smoothstep(-0.55, 0.0, s.add(t.mul(0.6)))); return m; });
export const bark = (k = 1) => once(`bark${k}`, () => { const p: N = positionLocal, r = n3(vec3(p.x.mul(6.5), p.y.mul(1.1), p.z.mul(6.5))), f = n3(p.mul(vec3(17, 8, 17))); return std({ color: mix(color(0x0b0a09), color(0x3d372f), r.mul(0.55).add(0.45)).mul(f.mul(0.3).add(0.85)).mul(tint), bump: r.mul(0.08).add(f.mul(0.03)), k, rough: float(0.92) }); });
/** Skin and hide: one body, painted by the sculptor. */
export const hide = (k = 'hide', o: { rough?: number; grain?: number; glow?: number } = {}) => once(k, () => { const p: N = positionLocal, g = n3(p.mul(o.grain ?? 9)), b = n3(p.mul((o.grain ?? 9) * 0.3)); return std({ color: tint.mul(g.mul(0.25).add(b.mul(0.3)).add(0.9)), rough: float(o.rough ?? 0.8), bump: g.mul(0.018).add(b.mul(0.04)), glow: o.glow ? tint.mul(o.glow) : undefined }); });
/** Scaled hide drawn over with knots and shields (17.14-18), and a body that swims like an eel. */
export const serpent = () => once('serpent', () => {
  const a: N = attribute('along', 'vec3'), q = vec2(a.x.mul(2.4), a.y.mul(5)), cell = fract(q).sub(0.5), odd = step(0.5, fract(floor(q.x).add(floor(q.y)).mul(0.5))), ring = abs(dot(cell, cell).sqrt().sub(0.3)), knot = smoothstep(0.075, 0.03, ring), boss = smoothstep(0.13, 0.09, dot(cell, cell).sqrt()), back = a.z, sc = q.mul(5), se = fract(vec2(sc.x, sc.y.add(floor(sc.x).mul(0.5)))).sub(0.5), scale = smoothstep(0.5, 0.1, dot(se, se).sqrt());
  const pal: N = mix(color(0x8c5a1c), color(0x1f5a5c), odd), m = std({ color: mix(tint, mix(tint.mul(0.6), pal, knot.max(boss.mul(0.8)) as N) as N, back).mul(scale.mul(0.45).add(0.65)), rough: float(0.42), bump: scale.mul(0.035).add(knot.mul(0.03).mul(back)) });
  const p: N = positionLocal, s = smoothstep(1, 14, p.z), wave = sin(p.z.mul(0.55).sub(T.mul(2.1))); m.positionNode = p.add(vec3(wave.mul(s).mul(1.7), sin(p.z.mul(0.4).sub(T.mul(1.5))).mul(s).mul(0.7), 0)); return m;
});
export const flat = (hex: number, k: string, glow = 0) => once(k, () => std({ color: color(hex), glow: glow ? color(hex).mul(glow) : undefined }));

/** "Dilated flakes of fire, as of the snow on Alp without a wind" (14.29-30). A box of flakes that travels with the camera, and falls only over the sand. */
export const snowMat = (size: [number, number, number], land: { x: number; z0: number; z1: number; y0: number; y1: number }) => once('snow', () => {
  const m = new MeshBasicNodeMaterial({ transparent: true, blending: AdditiveBlending, depthWrite: false, side: DoubleSide, fog: false }), i: N = instanceIndex, r = (k: number) => hash(i.add(k * 7919)), L: N = vec3(...size), c: N = cameraPosition;
  const seed = vec3(r(1), r(2), r(3)).mul(L).add(vec3(sin(T.mul(0.5).add(r(4).mul(6.28))).mul(0.5), T.mul(r(5).mul(0.7).add(1.5)).negate(), sin(T.mul(0.4).add(r(6).mul(6.28))).mul(0.5))), rel = seed.sub(c).div(L), at = rel.sub(floor(rel)).sub(0.5).mul(L).add(c);
  const inside = step(abs(at.x), land.x).mul(step(land.z0, at.z)).mul(step(at.z, land.z1)).mul(step(land.y0, at.y)), hot = r(8), a = T.mul(r(7).add(0.6)).add(r(9).mul(6.28)), p: N = positionLocal.mul(r(10).mul(0.09).add(0.06)).mul(inside);
  const q = vec3(p.x.mul(a.cos()).sub(p.y.mul(a.sin())), p.x.mul(a.sin()).add(p.y.mul(a.cos())), p.x.mul(a.mul(1.3).sin())); m.positionNode = at.add(q);
  const far = positionView.z.negate(); m.colorNode = mix(color(0xff4a10), color(0xffc060), hot).mul(sin(T.mul(9).add(hot.mul(40))).mul(0.25).add(1)).mul(smoothstep(size[0] * 0.5, size[0] * 0.3, far)).mul(smoothstep(1.2, 3.2, far)).mul(1.7); const u: N = uv().sub(0.5); m.opacityNode = smoothstep(0.5, 0.12, dot(u, u).sqrt()); return m;
});
/** Soft vapour on a card. */
export const vapour = (hex: number, k: string, strength: number, rise = 0.12) => once(k, () => { const u: N = uv(), m = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: DoubleSide }), s = hash(instanceIndex).mul(40), d = n3(vec3(u.x.mul(3).add(s), u.y.mul(2).sub(T.mul(rise)), T.mul(0.06).add(s))).mul(0.6).add(n3(vec3(u.x.mul(7).add(s), u.y.mul(5).sub(T.mul(rise * 2)), s)).mul(0.3)).add(0.45), e = smoothstep(0, 0.35, u.x).mul(smoothstep(1, 0.65, u.x)).mul(smoothstep(0, 0.2, u.y)).mul(smoothstep(1, 0.35, u.y)); m.colorNode = color(hex); m.opacityNode = clamp(d, 0, 1).mul(e).mul(strength).mul(smoothstep(1.5, 9, positionView.z.negate())); return m; });
/** Tongues of fire, narrowing as they rise. */
export const flame = () => once('flames', () => { const u: N = uv(), m = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: DoubleSide, blending: AdditiveBlending }), s = hash(instanceIndex).mul(40), sway = n3(vec3(s, u.y.mul(2.2).sub(T.mul(1.5)), T.mul(0.5))).mul(u.y).mul(0.32), x: N = abs(u.x.sub(0.5).add(sway)), lick = n3(vec3(u.x.mul(7).add(s), u.y.mul(3).sub(T.mul(2.3)), s)).mul(0.5).add(0.62), body = smoothstep(0, 0.2, float(0.36).mul(float(1).sub(u.y)).sub(x).add(lick.mul(0.12))).mul(lick); m.colorNode = mix(color(0xc02004), color(0xffa040), body.mul(body)).mul(body).mul(1.4); m.opacityNode = body.mul(smoothstep(4, 12, positionView.z.negate())); return m; });
/** Seething bubbles; each swells and bursts on its own clock. */
export const bubble = () => once('bubble', () => { const m = std({ color: color(0x5a0604), rough: float(0.15), glow: color(0xff2a08).mul(0.12) }), h: N = hash(instanceIndex), u = fract(T.mul(h.mul(0.5).add(0.35)).add(h.mul(31))); m.positionNode = positionLocal.mul(smoothstep(0, 0.85, u).mul(step(u, 0.93))).mul(attribute('seat', 'vec4').w).add((attribute('seat', 'vec4') as N).xyz); return m; });
export const rim = (hex: number, k: string) => once(k, () => { const m = std({ color: color(0x0a0809) }); m.emissiveNode = color(hex).mul(pow(float(1).sub(abs(normalView.z)), 2.5).mul(0.6)); return m; });
export { hash, instanceIndex, mix, normalLocal, positionLocal, uniform, vec3, time, sin, float };
export type { Node };
