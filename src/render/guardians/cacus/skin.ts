import { DoubleSide, MeshStandardNodeMaterial, Vector3, Vector4, type MeshStandardMaterial } from 'three/webgpu';
import { mx_noise_float } from '../../noise.ts';
import { T, man, type Q } from '../nimrod/place-stuff.ts';
import { WOUNDS } from '../../../sim/guardians/cacus/plan.ts';

const { abs, cross, dot, float, Fn, max, min, mix, normalLocal, positionGeometry, positionLocal, select, sin, smoothstep, texture, uniform, uniformArray, uv, varying, vec2, vec3 } = T, n3 = mx_noise_float as unknown as (p: Q) => Q;
/** What the shaders of him are told each frame. `ash`: 0 whole to 1 nothing left. `open`: for each wound in the order of WOUNDS how far, and seconds since. */
export const told = { time: uniform(0) as Q, breath: uniform(0) as Q, wet: uniform(0.4) as Q, burn: uniform(0) as Q, ash: uniform(0) as Q, veil: uniform(2.2) as Q, lava: uniform(0) as Q, eye: uniform(1) as Q, wind: uniform(new Vector3()) as Q, /** How hot Dante's sword is, 0 to 1 and over: it has been in the fire. */ hot: uniform(0) as Q, /** Its hilt, in the world. */ hilt: uniform(new Vector3()) as Q, /** How wide the way from the lens to Dante is kept, in metres. */ room: uniform(1.2) as Q };
export const open = WOUNDS.map(() => new Vector4()); const opens = uniformArray(open, 'vec4') as Q, ix = (w: typeof WOUNDS[number]) => WOUNDS.indexOf(w);
/** He goes through the lens now and then, being what he is. What is too near it is let through in grain, and so is what stands between it and Dante. */
export const seen = (): Q => { const far = T.positionView.z.negate(), g = T.interleavedGradientNoise(T.screenCoordinate.xy), D = T.cameraViewMatrix.mul(T.vec4(man, 1)).xyz, P = T.positionView, t = T.dot(P, D).div(T.dot(D, D).max(1)), off = T.length(P.sub(D.mul(t))).div(t.clamp(0.05, 1)), clear = max(smoothstep(told.room.mul(0.5), told.room, off), smoothstep(0.09, 0.02, t.oneMinus())); return far.greaterThan(told.veil.mul(g.mul(0.45).add(0.55))).and(clear.greaterThan(g.mul(0.8).sub(0.12))); };
/** Eaten from its edges: gone where the pattern is under `k`; second, how near it is to going. */
export const eaten = (P: Q, k: Q): { gone: Q; near: Q } => { const v = n3(P.mul(1.3)).mul(0.28).add(n3(P.mul(4.7)).mul(0.17)).add(n3(P.mul(17)).mul(0.08)).add(0.5), e = v.sub(k.mul(1.3).sub(0.15)); return { gone: e.lessThan(0), near: smoothstep(0.1, 0, e).mul(smoothstep(0.02, 0.1, k)) }; };
/** One cut: its middle, the way it runs, which way is out of him, half its length and half its width. */
type Cut = { w: typeof WOUNDS[number]; from: number; c: number[]; u: number[]; n: number[]; l: number; b: number };
const CUTS: Cut[] = [
  ...[1, -1].map(s => ({ w: 'thigh' as const, from: 0, c: [s * 0.64 - 0.07, 1.95, -2.2], u: [0.95, s * 0.3, 0], n: [s * 0.3, 0, -1], l: 0.3, b: 0.075 })),
  ...[1, -1].flatMap(s => [{ w: 'ribs' as const, from: 0, c: [s * 1.12, 3.5, 0.35], u: [0, 0.55, 0.85], n: [s, 0, 0], l: 0.7, b: 0.14 }, { w: 'ribs' as const, from: 0.4, c: [s * 1.15, 3.35, -0.3], u: [0, 0.8, -0.6], n: [s, 0, 0], l: 0.62, b: 0.13 }]),
  ...[1, -1].map(s => ({ w: 'flank' as const, from: 0, c: [s * 1.1, 3.65, -0.95], u: [0, 0.35, 0.94], n: [s, 0.2, 0], l: 0.5, b: 0.17 })),
  { w: 'shoulder', from: 0, c: [-0.42, 6.05, 0.72], u: [0.95, 0.1, 0.2], n: [0, 0.65, -0.75], l: 0.34, b: 0.13 }, { w: 'head', from: 0.3, c: [0.1, 6.9, 2.2], u: [0.6, 0.1, 0.8], n: [0.2, 1, 0], l: 0.36, b: 0.12 }, { w: 'head', from: 0.65, c: [-0.32, 6.75, 2.25], u: [0.2, 0.5, 0.8], n: [-1, 0.6, 0], l: 0.34, b: 0.13 },
];
const vec = (a: number[]) => { const v = new Vector3(...a as [number, number, number]).normalize(); return vec3(v.x, v.y, v.z); };
/** `hole`: 0 at the lip to 1 in the middle of a cut; `lip`: the skin beside it, laid back; `red`: what has run out of it. */
function cuts(P: Q, streams: boolean): { hole: Q; lip: Q; red: Q } {
  const j = n3(P.mul(9)).mul(0.6).add(n3(P.mul(27)).mul(0.3)), wander = n3(vec3(P.x.mul(2.3), P.y.mul(1.1), P.z.mul(2.3))).mul(0.16).add(n3(vec3(P.x.mul(7), P.y.mul(2.2), P.z.mul(7))).mul(0.05)); let hole: Q = float(0), lip: Q = float(0), red: Q = float(0);
  for (const c of CUTS) {
    const o = opens.element(ix(c.w)), on = smoothstep(c.from, c.from + 0.35, o.x), u = vec(c.u), nn = vec(c.n), v = cross(nn, u).normalize(), q = P.sub(vec3(c.c[0], c.c[1], c.c[2])), a = dot(q, u).div(c.l), d = dot(q, nn), b = dot(q, v), flat = smoothstep(0.75, 0.4, abs(d)).mul(c.w === 'thigh' ? smoothstep(0.24, 0.34, abs(P.x.add(0.07))).mul(smoothstep(0.42, 0.28, abs(d))).mul(smoothstep(-2.75, -2.6, P.z)) : float(1)), wide = a.mul(a).oneMinus().max(0).pow(0.7).mul(c.b).mul(on).mul(j.mul(0.35).add(1)), e = abs(b.add(j.mul(0.02))).div(wide.max(0.004));
    const h = smoothstep(1, 0.35, e).mul(flat).mul(on); hole = max(hole, h); lip = max(lip, smoothstep(2, 1.05, e).mul(smoothstep(0.55, 1, e)).mul(flat).mul(on));
    if (streams) { const run = P.y.sub(c.c[1]).negate(), side = dot(vec2(P.x.sub(c.c[0]), P.z.sub(c.c[2])), vec2(u.x, u.z)).add(wander.mul(run.clamp(0, 1.4))), long = o.y.mul(0.5).min(3), lane = n3(vec3(side.mul(8.5), c.c[2] * 3 + c.c[0], run.mul(0.35))).mul(0.5).add(0.5), reach = long.mul(lane.mul(1.5).add(0.12)); red = max(red, smoothstep(0.44, 0.56, lane).mul(smoothstep(0, 0.12, reach.sub(run))).mul(smoothstep(-0.12, 0.05, run)).mul(smoothstep(c.l * 1.25, c.l * 0.7, abs(side))).mul(c.w === 'thigh' ? smoothstep(0.24, 0.34, abs(P.x.add(0.07))).mul(smoothstep(0.42, 0.28, abs(d))).mul(smoothstep(-2.75, -2.6, P.z)) : smoothstep(1, 0.6, abs(d))).mul(on)); }
  }
  return { hole, lip, red };
}
/** His skin and his hide; or the dragon's. All patterns live on the sculpture, so they do not swim when he moves. */
export function skin(src: MeshStandardMaterial, part: 'man' | 'dragon'): MeshStandardNodeMaterial {
  const m = new MeshStandardNodeMaterial({ map: src.map, normalMap: src.normalMap, normalScale: src.normalScale, roughnessMap: src.roughnessMap }), P = varying(positionGeometry) as Q, his = part === 'man', base = texture(src.map!).sample(uv()).rgb, orm = src.roughnessMap ? texture(src.roughnessMap).sample(uv()) : vec3(1, 0.6, 0);
  const g = positionGeometry, W = his ? cuts(g, false) : null;
  m.positionNode = Fn(() => {
    if (!his) return positionLocal; const flank = smoothstep(2.6, 3.4, g.y).mul(smoothstep(4.5, 3.9, g.y)).mul(smoothstep(-1.5, -0.7, g.z)).mul(smoothstep(1.5, 0.7, g.z)), chest = smoothstep(5, 5.5, g.y).mul(smoothstep(6.1, 5.7, g.y)).mul(smoothstep(0.75, 0.3, abs(g.x)));
    return positionLocal.add(normalLocal.mul(told.breath.mul(flank.mul(0.055).add(chest.mul(0.045))).sub(W!.hole.mul(0.13)).add(W!.lip.mul(0.03))));
  })();
  const n1 = n3(P.mul(1.6)).mul(0.5).add(0.5).toVar(), n2 = n3(P.mul(7)).mul(0.5).add(0.5).toVar(), fine = n3(P.mul(31)).mul(0.5).add(0.5).toVar(), lum = dot(base, vec3(0.3, 0.59, 0.11));
  let c: Q = base.mul(n1.mul(0.35).add(fine.mul(0.2)).add(0.72)), rough: Q = orm.y, glow: Q = vec3(0); const skinny = his ? smoothstep(4.3, 4.9, P.y).max(smoothstep(0.05, 0.12, lum)) : float(0);
  if (his) {
    // Wet hide, mud to the hocks, old blood of the herds to the elbows; and his own.
    const mud = smoothstep(1.9, 0.2, P.y.add(n1.mul(0.9)).sub(0.3)), herd = smoothstep(0.55, 0.75, n1.mul(0.6).add(n2.mul(0.4)).add(smoothstep(4.6, 3, P.y).mul(smoothstep(1.2, 1.5, abs(P.x))).mul(0.42))).mul(0.8); c = mix(c, vec3(0.028, 0.02, 0.015).mul(n2.add(0.5)), mud.mul(0.75)); c = mix(c, vec3(0.045, 0.006, 0.005), herd);
    const H = cuts(P, true), blood = max(H.red, H.lip.mul(0.8)).clamp(0, 1), wet = told.wet.mul(mix(float(0.16), float(0.3), skinny)), veins = smoothstep(0.05, 0, abs(n3(P.mul(vec3(1.5, 1.1, 1.5))))).mul(skinny); c = c.mul(veins.mul(0.25).oneMinus()); rough = rough.sub(wet).add(fine.sub(0.5).mul(0.14)).clamp(0.24, 1); /* Hair is not hide: what hangs from his head drinks the light. */ const hair = smoothstep(4.6, 5, P.y).mul(smoothstep(1.75, 2.05, P.z)).mul(smoothstep(0.11, 0.05, lum)).max(smoothstep(6.5, 6.8, P.y).mul(smoothstep(1.7, 2, P.z)).mul(0.8)).toVar(); rough = max(rough, hair.mul(0.94)); c = c.mul(hair.mul(0.45).oneMinus());
    c = mix(c, vec3(0.052, 0.0032, 0.003).mul(n2.mul(0.6).add(0.55)), blood.mul(0.95)); c = mix(c, vec3(0.2, 0.062, 0.045), H.lip.mul(fine.mul(0.5).add(0.25)).mul(H.hole.oneMinus()));
    const fibre = n3(P.mul(vec3(38, 9, 38))).mul(0.5).add(0.5), deep = mix(vec3(0.11, 0.006, 0.005).mul(fibre.add(0.5)), vec3(0.018, 0.001, 0.0015), smoothstep(0.35, 0.95, H.hole)); c = mix(c, deep, smoothstep(0.02, 0.2, H.hole)); rough = mix(rough, float(0.16), max(blood, H.hole)); glow = vec3(0.05, 0.001, 0.001).mul(H.hole).mul(sin(told.time.mul(5)).mul(0.5).add(0.5));
    // Burnt by his own dragon: black, cracked, and red in the cracks.
    const bo = opens.element(ix('burnt')), bq = P.sub(vec3(0, 6.25, 0.9)).div(vec3(1.35, 1.2, 1.25)), char = smoothstep(1.05, 0.5, bq.length().add(n1.sub(0.5).mul(0.7))).mul(bo.x).toVar(), crack = smoothstep(0.07, 0, abs(n3(P.mul(4.2).add(n2)))).mul(char); c = mix(c, vec3(0.011, 0.009, 0.009).add(fine.mul(0.012)), char.mul(0.93)); rough = mix(rough, float(0.82), char); glow = glow.add(vec3(2.6, 0.42, 0.05).mul(crack).mul(smoothstep(14, 0, bo.y).mul(0.9).add(0.1)).mul(n2.add(0.3)));
    // Two coals under the brow.
    const ey = vec3(abs(P.x.add(0.07)), P.y, P.z).sub(vec3(0.13, 6.45, 2.83)).length(); glow = glow.add(vec3(3.4, 0.6, 0.06).mul(smoothstep(0.055, 0.02, ey)).mul(told.eye));
  } else {
    // Scales wet as a toad; lit from within at the throat before it spits.
    const throat = smoothstep(0.9, 1.5, P.z).mul(smoothstep(-0.6, 0.2, P.y)).mul(smoothstep(0.32, 0.06, abs(P.x))), belly = smoothstep(0.2, -0.3, dot(T.normalGeometry, vec3(0, 1, 0)).add(0.2)); rough = rough.sub(0.14).clamp(0.2, 1); c = c.mul(1.25); glow = vec3(4.6, 1.1, 0.12).mul(throat).mul(belly.mul(0.8).add(0.1)).mul(told.lava).mul(n2.mul(0.8).add(0.25)); const ey = vec3(abs(P.x.add(0.033)), P.y, P.z).sub(vec3(0.21, 1.4, 2.72)).length(); glow = glow.add(vec3(3.6, 1.5, 0.1).mul(smoothstep(0.07, 0.03, ey)).mul(told.eye));
  }
  // "As he took fire, and burned; and ashes wholly must needs become": black, then grey, then not there.
  const E = eaten(P, told.ash), seam = smoothstep(0.11, 0, abs(n3(P.mul(2.4).add(vec3(0, told.time.mul(-0.12), 0))))), lick = n3(vec3(P.x.mul(2), P.y.mul(1.4).sub(told.time.mul(2.4)), P.z.mul(2))).mul(0.5).add(0.5), dead = smoothstep(0.25, 0.8, told.burn), pale = smoothstep(0, 0.25, told.ash); c = mix(c, vec3(0.012), dead); c = mix(c, vec3(0.2, 0.19, 0.185).mul(fine.mul(0.8).add(0.5)), pale); rough = mix(rough, float(0.95), dead);
  glow = glow.add(vec3(3.6, 0.8, 0.09).mul(seam.mul(lick.add(0.2)).mul(told.burn)).mul(pale.mul(0.8).oneMinus())).add(vec3(5, 1.4, 0.2).mul(E.near));
  const f = float(1).sub(abs(dot(T.normalView, T.positionViewDirection))), rim = vec3(0.13, 0.075, 0.05).mul(f.mul(f).mul(f)).mul(T.normalWorld.y.mul(0.5).add(0.62).clamp(0, 1));
  m.colorNode = c; m.roughnessNode = rough; m.metalnessNode = float(0); m.emissiveNode = glow.add(rim); m.maskNode = seen().and(E.gone.not()); m.maskShadowNode = E.gone.not(); m.name = `cacus:${part}`; return m;
}
/** Leather with light through it, veined; and the bones that hold it, dark. `aWeb`: 0 on a bone, 1 between two; how far out along the finger. */
export function leather(): MeshStandardNodeMaterial {
  const m = new MeshStandardNodeMaterial({ side: DoubleSide }), a = T.attribute('aWeb', 'vec3'), w = varying(a), P = varying(positionGeometry) as Q, n1 = n3(P.mul(2.1)).mul(0.5).add(0.5), n2 = n3(P.mul(9)).mul(0.5).add(0.5);
  const vein = smoothstep(0.09, 0.0, abs(n3(vec3(P.x.mul(1.5), P.y.mul(1.5), P.z.mul(0.6)).add(n2.mul(0.25))))).mul(w.x), skinny = smoothstep(0.02, 0.2, w.x), E = eaten(P, told.ash.max(told.burn.mul(0.75)));
  m.positionNode = Fn(() => { const belly = a.x.mul(a.x.oneMinus()).mul(4), wave = sin(told.time.mul(7).add(a.y.mul(6)).add(a.z.mul(9))).mul(0.05).add(sin(told.time.mul(15).add(a.y.mul(13))).mul(0.018)); return positionLocal.add(normalLocal.mul(belly.mul(a.y).mul(wave.add(0.14)))); })();
  const rips = smoothstep(1.04, 1.06, w.y.add(n1.mul(0.09)).add(n2.mul(0.06))), hole = smoothstep(0.84, 0.87, n3(P.mul(1.5).add(4.4)).mul(0.5).add(0.5)).mul(smoothstep(0.4, 0.7, w.y)), away = max(rips.mul(skinny), hole.mul(skinny)).greaterThan(0.5);
  m.colorNode = mix(vec3(0.035, 0.022, 0.016).mul(n2.add(0.5)), mix(vec3(0.085, 0.03, 0.02), vec3(0.022, 0.011, 0.01), smoothstep(0.3, 0.7, n1.add(n2.sub(0.5).mul(0.5)))).mul(vein.mul(0.6).oneMinus()), skinny); m.roughnessNode = mix(float(0.7), float(0.66), skinny); m.metalnessNode = float(0);
  // What burns behind it shines through.
  const L = T.normalize(vec3(0.2, 0.7, 0.3)), back = dot(T.normalWorld, L).abs(); m.emissiveNode = vec3(0.05, 0.0085, 0.003).mul(skinny).mul(vein.mul(0.85).oneMinus()).mul(back.mul(0.7).add(0.4)).mul(n1.mul(0.5).add(0.7)).add(vec3(5, 1.4, 0.2).mul(E.near)); m.maskNode = seen().and(away.not()).and(E.gone.not()); m.maskShadowNode = away.not().and(E.gone.not()); m.outputNode = Fn(() => { const o = T.output, most = max(o.r, max(o.g, o.b)); return T.vec4(o.rgb.mul(min(float(1), float(0.13).div(most.max(0.001)).max(select(o.r.greaterThan(o.b.mul(1.7)), float(0.7), float(0))))), 1); })(); m.name = 'cacus:wing'; return m;
}
export { min, select, texture };
/** Steel out of a fire: the same steel, and red from within. */
export function forged(m: MeshStandardMaterial): MeshStandardMaterial { const old = (m as Q).isNodeMaterial ? m.clone() as Q : null, n = old ?? new MeshStandardNodeMaterial({ map: m.map, normalMap: m.normalMap, normalScale: m.normalScale, roughnessMap: m.roughnessMap, metalnessMap: m.metalnessMap, color: m.color, roughness: m.roughness, metalness: m.metalness, side: m.side }) as Q; const was = n.emissiveNode, g = n3(positionLocal.mul(23)).mul(0.25).add(0.85), glow = vec3(2.6, 0.52, 0.07).mul(told.hot).mul(g).mul(smoothstep(0.16, 0.42, T.positionWorld.distance(told.hilt))); n.emissiveNode = was ? was.add(glow) : glow; return n; }
