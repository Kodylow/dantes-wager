import { overlay, readScan } from '../../skins/scans.ts';
import { masonry as laid, rock as worn } from '../lust/matter.ts';
import { DoubleSide, MeshBasicNodeMaterial, MeshPhysicalNodeMaterial, MeshStandardNodeMaterial } from 'three/webgpu';
import * as TSL from 'three/tsl';
import { abs, attribute, cameraPosition, color, dFdx, dFdy, dot, faceDirection, float, max, mix, normalView, normalWorld, positionView, positionWorld, pow, sign, smoothstep, vec3 } from 'three/tsl';
import { KEY, LAKE } from '../../../levels/cocytus/plan.ts';
import { iceAt, sweptAt } from '../../elements/floes.ts';
import { liquidAt, surfaceAt } from '../../elements/field.ts';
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

const view: N = (cameraPosition as N).sub(P).normalize(), rim: N = pow((dot(normalWorld as N, view) as N).clamp(0, 1).oneMinus(), 3);
const T = TSL as unknown as Record<keyof typeof TSL, N>, flat: N = T.normalWorldGeometry, planes = (v: N): N => { const k: N = v.abs().pow(4); return k.div(k.x.add(k.y).add(k.z).max(1e-4)); }, toView = (v: N): N => T.cameraViewMatrix.mul(T.vec4(v, 0)).xyz.normalize();
/** Hard-blown snow, scanned: it lies wherever a face looks up, thickest out of the wind, and is thin where feet go. */
const lying = (least: number, most: number, bare = 0, p = P, up = flat): N => smoothstep(least, most, up.y.sub(smoothstep(0.05, 0.5, n(p, 0.16).add(n(p, 0.7).mul(0.35))).mul(bare)).add(n(p, 0.55).mul(0.32)).add(n(p, 2.9).mul(0.12)));
const blown = () => { const q = readScan('snow', P, planes(flat), n(P, 0.2).mul(0.5).add(0.5)), W: N = (flat.add(q.g.sub(flat.mul(dot(q.g, flat))).mul(1.5)) as N).normalize(); return { c: vec3(0.6, 0.655, 0.72).mul(T.luminance(q.c).sub(1).mul(1.6).add(1)).mul(n(P, 0.37).mul(0.16).add(0.92)), W, r: float(0.86) }; };
/** Lays snow over a stone that has its own colour, relief and roughness. */
const snowed = (stone: MeshStandardNodeMaterial, least: number, most: number, dim: number, bare: number) => {
  const m = stone.clone() as MeshStandardNodeMaterial, s = blown(), k = lying(least, most, bare).toVar(); m.colorNode = mix((stone.colorNode as N).mul(vec3(0.86, 0.95, 1.08).mul(dim)), s.c, k); m.normalNode = (mix(stone.normalNode as N, toView(s.W), k) as N).normalize(); m.roughnessNode = mix(stone.roughnessNode as N, s.r, k); m.aoNode = stone.aoNode; return m;
};
export const rock = snowed(worn() as MeshStandardNodeMaterial, 0.62, 1.12, 0.8, 0.62), masonry = snowed(laid() as MeshStandardNodeMaterial, 0.66, 1.16, 0.8, 0.4);
/** The wood's scanned cliffs, down here: no moss, no warmth, rime in the breaks, and snow on whatever faces up. The panels lie over boxes, so their shapes are read as they stand in the world. */
export const frozenRock = (from: MeshStandardNodeMaterial) => {
  const m = from.clone() as MeshStandardNodeMaterial, s = blown(), lum: N = T.luminance(from.colorNode as N).toVar(), rime = smoothstep(0.15, 0.75, n(P, 0.35).add(n(P.mul(vec3(1, 0.3, 1)), 1.3).mul(0.5)).add((flat as N).y.mul(0.6))).mul(0.34), /* rock that breaks through a floor has been swept: snow is left only where it lies lowest */ k = (T.attribute('faceB', 'vec4').w.greaterThan(1.5).select(lying(0.82, 1.3, 0.75), lying(0.3, 0.72, 0.1)) as N).toVar();
  m.positionNode = from.positionNode; m.colorNode = mix(mix(vec3(0.72, 0.84, 1).mul(lum).mul(1.7), vec3(0.3, 0.35, 0.4).mul(lum.mul(2).add(0.55)), rime), s.c, k); m.normalNode = (mix(from.normalNode as N, toView(s.W), k.mul(0.8)) as N).normalize(); m.roughnessNode = mix(from.roughnessNode as N, s.r, k); m.aoNode = from.aoNode;
  (m as unknown as { receivedShadowNode: N }).receivedShadowNode = (from as unknown as { receivedShadowNode: N }).receivedShadowNode; return m;
};
export const drift = (() => { const m = new MeshStandardNodeMaterial(), s = blown(); m.colorNode = s.c.mul(ao.mul(0.4).add(0.6)); m.normalNode = toView(s.W); m.roughnessNode = s.r; return m; })();

/** Giants are the colour of the cliff they stand in: at a distance they must pass for towers (31.20). Skin and hair are read in their own measure, since they lean and reach, and the snow that lay on them goes with them. */
const old = (hair: boolean) => {
  const m = new MeshStandardNodeMaterial(), p: N = TSL.positionLocal, raw: N = TSL.normalLocal, w: N = raw.div(raw.length().max(0.05)).toVar(), by = planes(w).toVar(), slow = n(p, 0.21).mul(0.5).add(0.5).toVar(), k: N = (TSL.attribute('aSkin', 'vec2').x as N).clamp(0.02, 1).toVar(), turn = (v: N): N => { const o: N = T.modelViewMatrix.mul(T.vec4(v, 0)).xyz; return o.div(o.length().max(1e-3)); }; // the last hair's breadth of a lock points nowhere
  const q = hair ? readScan('bark', p, by, slow, 2.2) : readScan('rock', p, by, slow, 4.6), d = hair ? q : readScan('masonry', p.yzx, by.yzx, slow.oneMinus(), 1.6), s = readScan('snow', p, by, slow), rel = hair ? q.g : q.g.mul(0.75).add(d.g.zxy.mul(0.6)), W = w.add(rel.sub(w.mul(dot(rel, w))));
  const snow = lying(hair ? 0.35 : 0.5, hair ? 0.95 : 1.05, 0.35, p, w).mul(smoothstep(0.25, 0.7, k)).toVar(), lum = T.luminance(q.c), base = hair ? mix(vec3(0.1, 0.105, 0.115), vec3(0.4, 0.44, 0.48), smoothstep(-0.3, 0.7, n(p.mul(vec3(1, 0.25, 1)), 1.1))).mul(lum.mul(0.6).add(0.4)) : mix(vec3(0.115, 0.108, 0.108), vec3(0.24, 0.222, 0.21), slow.add(n(p, 0.6).mul(0.45)).clamp(0, 1)).mul(lum.mul(0.6).add(0.4)).mul(T.luminance(d.c).mul(0.5).add(0.5));
  m.colorNode = mix(base, vec3(0.56, 0.62, 0.69).mul(T.luminance(s.c).mul(0.7).add(0.3)), snow).mul(k.mul(k).mul(0.88).add(0.12)); m.aoNode = k; m.normalNode = turn(mix(W, w.add(s.g.sub(w.mul(dot(s.g, w)))), snow)); m.roughnessNode = mix(hair ? float(0.55) : T.clamp(q.r.mul(0.75), 0.42, 0.9), float(0.86), snow);
  m.emissiveNode = vec3(0.045, 0.062, 0.078).mul(rim).mul(k); return m;
};
export const giant = old(false), locks = old(true);
export const iron = make({ color: mix(color(0x15161a), color(0x4a3a30), n(P, 1.6).mul(0.5).add(0.5)), rough: float(0.5), metal: 0.75, height: n(P, 5).mul(0.03) });
export const horn = make({ color: mix(color(0x2a2119), color(0x8d7a5c), n(P.mul(vec3(1, 3, 1)), 0.8).mul(0.5).add(0.5)).mul(ao), rough: float(0.45), height: n(P.mul(vec3(1, 4, 1)), 1.4).mul(0.06) });

// --- ice ---
/**
 * Ice, looked into. The scan of a frozen pond is read on the face, then again where the line of sight has gone on some way within, so that the breaks inside slide behind those on the skin.
 * Old ice is nearly black; what light there is comes back blue-green from its depth and white from every crushed edge.
 */
const within = (o: { near: number; far: number; deep: [number, number] }) => {
  const w = planes(flat).toVar(), slow = n(P, 0.17).mul(0.5).add(0.5).toVar(), sight: N = view.negate().mul(0.8).sub(flat.mul(0.7)).normalize(), at = (d: number, size: number) => T.luminance(readScan('ice', P.add(sight.mul(d)), w, slow, size).c);
  const skin = readScan('ice', P, w, slow, o.near), a: N = T.luminance(skin.c).toVar(), b = at(o.deep[0], o.near * 1.7).toVar(), c = at(o.deep[1], o.far).toVar();
  return { skin, a, b, c, glow: vec3(0.006, 0.013, 0.02).add(vec3(0.016, 0.042, 0.056).mul(b.mul(b).min(4))).add(vec3(0.006, 0.026, 0.038).mul(c.mul(c).min(4))) };
};
export const berg = (() => {
  const m = new MeshStandardNodeMaterial(), i = within({ near: 2.6, far: 9, deep: [0.7, 3.2] }), s = blown(), k = lying(0.62, 1.08).toVar(), cloud = smoothstep(0.05, 0.6, n(P.mul(vec3(1, 0.35, 1)), 0.33).add(n(P, 1.3).mul(0.3))).toVar();
  const crush = smoothstep(1.2, 2.6, i.a).mul(0.5).add(smoothstep(0.8, 1, ao.x).mul(0.12)).add(cloud.mul(0.2)), W = flat.add(i.skin.g.sub(flat.mul(dot(i.skin.g, flat))).mul(2.2)).add(vec3(n(P, 1.7), n(P.add(17), 1.7), n(P.add(31), 1.7)).mul(0.07)).normalize();
  m.colorNode = mix(mix(i.glow, vec3(0.3, 0.37, 0.42), crush), s.c, k).mul(ao); m.normalNode = (mix(toView(W), toView(s.W), k) as N).normalize(); m.roughnessNode = mix(T.clamp(i.skin.r.mul(0.55).add(crush.mul(0.35)).add(0.1), 0.12, 0.8), s.r, k); m.aoNode = ao.x;
  // Light that has come through from behind: strongest where one looks towards it, and in the thin of the edges.
  m.emissiveNode = vec3(0.05, 0.13, 0.155).mul(pow(max(dot(view.negate(), vec3(KEY.x, KEY.y, KEY.z).normalize()), 0), 2.5)).mul(i.b.mul(0.6).add(0.4)).mul(ao).mul(k.oneMinus()).mul(0.9).add(vec3(0.02, 0.045, 0.06).mul(rim).mul(ao).mul(k.oneMinus()));
  return m;
})();
/** Ice that hangs is clearer than the ice of the walls and takes the light all through: brightest at its edges, never black, however little falls on it. */
export const hung = (() => {
  const m = new MeshStandardNodeMaterial({ roughness: 0.16 }), dim: N = ao.x, edge: N = pow((normalWorld as N).dot(view).abs().clamp(0, 1).oneMinus(), 1.6);
  m.colorNode = mix(vec3(0.2, 0.31, 0.37), vec3(0.72, 0.82, 0.88), edge.mul(0.7).add((normalWorld as N).y.clamp(0, 1).mul(0.5)).clamp(0, 1)).mul(dim.mul(0.5).add(0.5)); m.emissiveNode = vec3(0.03, 0.075, 0.1).mul(edge.mul(1.6).add(0.45)); return m;
})();
/** The same ice on the shapes of a real cliff: a glacier's broken face. */
export const frozenFace = (from: MeshStandardNodeMaterial) => { const m = berg.clone() as MeshStandardNodeMaterial, s = berg; m.positionNode = from.positionNode; m.side = DoubleSide; for (const k of ['colorNode', 'normalNode', 'roughnessNode', 'aoNode', 'emissiveNode'] as const) (m as unknown as Record<string, unknown>)[k] = s[k]; const deep = (from as unknown as { receivedShadowNode: N }).receivedShadowNode; (m as unknown as { receivedShadowNode: N }).receivedShadowNode = deep; return m; };
/** The lake: black, and glass where the wind has swept it. Its breaks lie at three depths and slide against each other as you walk, and the dead are under them. Where a fight breaks it (`elements/floes.ts`) its cracks go white, its holes are not drawn, and what forms over them again is grey and new. What walks on it scrapes the snow off. */
export const lake = (() => {
  const m = new MeshPhysicalNodeMaterial(), v = view, at = (d: number): N => vec3(P.x, 0, P.z).sub(vec3(v.x, 0, v.z).div(max(v.y, 0.14)).mul(d)), up = vec3(0, 1, 0), slow = n(P, 0.05).mul(0.5).add(0.5).toVar(), read = (d: number, size: number) => readScan('ice', at(d), up, slow, size);
  const I = iceAt(P.xz, vec3(v.x, 0, v.z).div(max(v.y, 0.14)).xz).toVar(), young: N = I.z.negate().clamp(0, 1).toVar(), hurt = I.w.mul(young.oneMinus()).toVar(), lies = surfaceAt(P.xz).toVar(), powder = max(lies.z.negate().max(0).mul(0.9), smoothstep(0.1, 0.9, liquidAt(P.xz).w).mul(0.55)).toVar();
  const top = read(0, 5.2), mid = T.luminance(read(0.5, 8.5).c).toVar(), low = T.luminance(read(2.2, 19).c).toVar(), a = T.luminance(top.c).toVar(), s = readScan('snow', P, up, slow, 2.1), swept: N = sweptAt(P, s.g.x.mul(0.25)).mul(smoothstep(0.35, 0.9, lies.y)).mul(young.oneMinus()).mul(I.x.mul(0.85).oneMinus()).toVar();
  // Struck ice whitens along the flaws it already had, crumbles at the lip of a hole, and is powder where steel or boots have ground it.
  const lip = I.z.lessThan(0).select(0, T.exp(I.z.max(0).mul(-16)).mul(0.8)), white = smoothstep(mix(float(1.25), float(0.75), hurt), mix(float(3), float(1.9), hurt), a).mul(0.6).add(smoothstep(1.3, 3.2, mid).mul(0.22)).add(powder.mul(a.mul(0.5).add(0.3))).max(I.x).max(lip).mul(young.mul(0.5).oneMinus()).add(young.mul(0.2)).min(1).toVar(), body = vec3(0.005, 0.01, 0.015).add(vec3(0.009, 0.024, 0.032).mul(mid.mul(mid).min(5))).add(vec3(0.005, 0.018, 0.026).mul(low.mul(low).min(5)));
  m.colorNode = mix(mix(body, vec3(0.34, 0.42, 0.48), white), vec3(0.56, 0.62, 0.69).mul(T.luminance(s.c).sub(1).mul(1.6).add(1)), swept.mul(0.9));
  m.normalNode = toView((up as N).add(top.g.mul(1.3)).add(s.g.mul(swept).mul(1.3)).add(vec3(n(P, 0.8), 0, n(P.add(9), 0.8)).mul(0.012)).normalize()); m.roughnessNode = mix(T.clamp(top.r.mul(0.5).add(0.1).add(white.mul(0.3)), 0.13, 0.7), float(0.9), swept);
  m.aoNode = mix(float(0.3), float(1), swept); m.specularIntensityNode = mix(float(0.42), float(1), swept); m.transparent = true; m.opacityNode = max(max(swept.mul(0.97), white.mul(0.9)), mix(float(0.3), float(0.96), pow(max(v.y, 0).oneMinus(), 2.4))).max(young.mul(0.6)).mul(I.y); m.depthWrite = false; return m;
})();
/** Flesh turned to pale stone, sinking into blue-black with depth under the ice. */
const sunk: N = smoothstep(LAKE + 0.02, LAKE - 2.3, P.y);
export const shade = (() => { const base = mix(color(0x4a5661), color(0x929ca5), n(P, 5).mul(0.3).add(0.5)).mul(ao); const m = make({ color: mix(mix(base, color(0xc2ccd4), frost(0.4).mul(smoothstep(-0.2, 0.5, n(P, 7)))), color(0x06121b), sunk), rough: float(0.62), height: n(P, 9).mul(0.012).add(n(P, 26).mul(0.005)) }); m.emissiveNode = mix(color(0x000000), color(0x1b3a4c), sunk.mul(sunk.oneMinus()).mul(3.2)).mul(ao); return m; })();
export const abyss = (() => { const m = new MeshBasicNodeMaterial(); m.colorNode = mix(color(0x02060a), color(0x0b2230), n(P, 0.09).mul(0.5).add(0.4)); return m; })();
export const visor = (() => { const m = make({ color: color(0xcfe4f2), rough: float(0.05), emissive: color(0x2f5b72).mul(rim) }); m.transparent = true; m.opacity = 0.45; m.side = DoubleSide; return m; })();
overlay(iron, 'iron', { travels: true });
