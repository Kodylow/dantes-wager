/** What tools/places/judecca.py carved: Lucifer above the ice, the ice he is shut in, the wall of the pit, the cave and the shaft beyond the centre, and the bodies in the lake. One material each.
 *  Vertex colours carry the light that does not move: r open sky, g whether the key light reaches it. On stone b is hollow or edge; on ice b is thinness towards the light and a is edge. */
import { BufferAttribute, Group, Mesh, MeshBasicNodeMaterial, MeshPhysicalNodeMaterial, MeshStandardNodeMaterial, NoColorSpace, RepeatWrapping, TextureLoader, type BufferGeometry, type Material, type Object3D, type Texture } from 'three/webgpu';
import { split } from '../../split.ts';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { noiseTexture } from '../../fx/noise.ts';
import { tsl, type N } from '../../post/nodes.ts';
import { liquidAt, surfaceAt } from '../../elements/field.ts';
import { metresAt, solidAt } from '../../elements/screen.ts';
import { ramp } from '../../elements/gpu.ts';
const { abs, attribute, cameraPosition, dot, exp, float, Fn, length, max, mix, normalize, normalWorld, normalLocal, normalGeometry, output, positionGeometry, positionLocal, positionWorld, screenUV, texture, transformNormalToView, uniform, varying, vec2, vec3, vec4 } = tsl;

const DIR = 'assets/places/dis/', noise = (p: N): N => texture(noiseTexture(), p);
/** Towards the light behind him. Must agree with SUN in tools/places/judecca.py and `keyDir` in the level. */
export const KEY: [number, number, number] = [0.42, 0.46, -0.8]; const L = normalize(vec3(...KEY)), COLD = vec3(0.5, 0.78, 1);
/** `scour`: how far his wings have swept the snow from the lake, 0 to 1. `gale`: the wind now. `run`: metres it has blown. */
export const air = { scour: uniform(0), gale: uniform(0), run: uniform(0) };

const files = new Map<string, Texture>(), waits: Promise<unknown>[] = [];
/** A picture of numbers. The node can be used before the file has come. */
const pic = (name: string): Texture => { let t: Texture | undefined = files.get(name); if (!t) { waits.push(new Promise(done => { t = new TextureLoader().load(`${DIR}${name}.webp`, done, undefined, e => { console.error('missing picture', name, e); done(null); }); })); t = t!; t.colorSpace = NoColorSpace; t.wrapS = t.wrapT = RepeatWrapping; t.anisotropy = 8; files.set(name, t); } return t; };
const sides = (n: N, k = 6): N => { const w = abs(n).pow(k).toVar(); return w.div(w.x.add(w.y).add(w.z)).toVar(); };
const tri = (t: Texture, p: N, w: N): N => texture(t, p.zy).mul(w.x).add(texture(t, p.xz).mul(w.y)).add(texture(t, p.xy).mul(w.z));
/** A sum of slopes on the three sides, as an offset to the normal. */
const relief = (t: Texture, p: N, w: N): N => { const a = texture(t, p.zy).xy.sub(0.5), b = texture(t, p.xz).xy.sub(0.5), c = texture(t, p.xy).xy.sub(0.5); return vec3(0, a.y, a.x).mul(w.x).add(vec3(b.x, 0, b.y).mul(w.y)).add(vec3(c.x, c.y, 0).mul(w.z)); };
/** One grazing facet can throw back a highlight without limit, and bloom would make a ball of light of it. */
export const calm = (m: MeshStandardNodeMaterial) => { m.outputNode = vec4(output.rgb.clamp(0, 2.2), output.a); return m; };
/** Noise on the three sides, so that nothing smears down a wall. */
const grit3 = (p: N, w: N, k: number): N => noise(p.zy.mul(k)).mul(w.x).add(noise(p.xz.mul(k)).mul(w.y)).add(noise(p.xy.mul(k)).mul(w.z));
const baked = (): N => attribute('color', 'vec4');
const shaded = (m: MeshStandardNodeMaterial, sun: N) => { (m as unknown as { receivedShadowNode: N }).receivedShadowNode = Fn(([s]: N[]) => s.mul(sun)); };

/** Hair and beard run downward in cords that wander. */
const strands = (p: N): N => { const at = (q: N): N => { const a = noise(q.mul(0.06)).r.mul(5); return noise(vec2(q.x.mul(0.9).add(a), q.y.mul(0.09))).r.add(noise(vec2(q.x.mul(2.1).add(a), q.y.mul(0.2))).g.mul(0.5)); }, u = p.x.add(p.z.mul(0.6)), q = vec2(u, p.y), e = 0.12, dx = at(q.add(vec2(e, 0))).sub(at(q.sub(vec2(e, 0)))); return vec3(dx.mul(-1.2), 0, dx.mul(-0.55)); };
/** Where the hair grows thick: in long tongues that hang towards the centre. */
const pelt = (P: N, w: N): N => ramp(0.4, 0.56, grit3(P.mul(vec3(1, 0.17, 1)), w, 0.071).r.mul(0.7).add(grit3(P.mul(vec3(1, 0.11, 1)), w, 0.37).g.mul(0.36)));
/** The three faces: which way each looks, where it is set, how large. The same in tools/places/judecca.py. */
export const FACES: { yaw: number; at: [number, number, number]; s: number }[] = [{ yaw: 0, at: [0, 0, 5], s: 1 }, { yaw: -1.95, at: [-7.5, -1, -4], s: 0.95 }, { yaw: 1.95, at: [7.5, -1, -4], s: 0.95 }];
/** Frozen hide: cracked like old stone, black with cold blood, rimed on the side his own wings blow from. */
export function hideStuff({ dry = false, moving = false, shaggy = false }: { /** Matted hair grows over it. */ shaggy?: boolean; /** Nothing baked, and no snow below his hips. */ dry?: boolean; /** Turns about: snow lies on whatever is up now, and the light is not baked. */ moving?: boolean } = {}) {
  const m = new MeshStandardNodeMaterial(), P = positionGeometry, n0 = normalGeometry, B0 = dry && !moving ? vec4(0.8, 1, 0.5, 1) : baked(), B: N = moving ? vec4(B0.r.mul(0.6).add(0.4), 1, B0.b, B0.a) : B0, H = pic('hide'), R = pic('scar');
  const look = Fn(() => {
    const w = sides(n0), a = tri(H, P.div(13), w).b, b = tri(R, P.div(4.3), w).b, big = noise(P.xz.add(P.y.mul(0.7)).mul(0.021)).r, hollow = B.b.sub(0.5).mul(2);
    let hue: N = mix(vec3(0.085, 0.078, 0.078), vec3(0.24, 0.215, 0.205), big);
    if (shaggy) hue = mix(hue, mix(vec3(0.045, 0.037, 0.034), vec3(0.1, 0.083, 0.072), noise(vec2(P.x.add(P.z.mul(0.6)).mul(3.1), P.y.mul(0.11))).r), pelt(P, w).mul(0.92));
    const c = hue.mul(a.mul(0.85).add(0.35)).mul(b.mul(0.8).add(0.5)).mul(ramp(0.9, -0.1, hollow).mul(0.6).add(0.4)).toVar();
    const stray = P.add(vec3(noise(P.xy.mul(0.0137)).r, noise(P.zy.mul(0.0171)).g, noise(P.xy.mul(0.0119).add(0.4)).b).sub(0.5).mul(34)).toVar(), grain = grit3(stray, w, 0.073).g.mul(0.6).add(grit3(stray, w, 0.191).r.mul(0.4)), fine = grit3(stray, w, 0.67).r, up = moving ? normalWorld.y : n0.y, blown = (moving ? normalWorld : n0).z.mul(0.35).sub(0.12), snow = ramp(0.52, 0.78, up.mul(0.95).add(blown.max(0)).add(grain.sub(0.5).mul(0.55)).add(fine.sub(0.5).mul(0.35)).add(a.sub(0.5).mul(0.2))).toVar(), rime = ramp(0.35, 0.9, grain.mul(0.7).add(hollow.mul(-0.5)).add(b.mul(0.3)).add(up.mul(0.25))).mul(0.3);
    // No snow falls as far down as his hips, and past the centre it would lie on the wrong side.
    const white = max(snow, rime).mul(dry ? ramp(-50, -30, P.y) : 1).toVar();
    return vec4(mix(c, vec3(0.62, 0.7, 0.78), white.mul(0.92)), white);
  })().toVar();
  const bump = Fn(() => { const w = sides(n0); return relief(H, P.div(13), w).mul(1.7).add(relief(R, P.div(4.3), w).mul(1.5)).add(shaggy ? strands(P.mul(vec3(3.4, 1.3, 3.4))).mul(pelt(P, w)).mul(0.75) : vec3(0)).mul(look.w.mul(0.75).oneMinus()); })();
  m.colorNode = vec4(look.xyz, 1); m.normalNode = normalize(transformNormalToView(normalize(n0.add(bump)))); m.roughnessNode = mix(float(0.62), float(0.9), look.w); m.metalnessNode = float(0); m.aoNode = B.r.mul(B.r.mul(0.4).add(0.6)); shaded(m, B.g);
  // The light behind him catches in the frost along his outline.
  const eye = normalize(cameraPosition.sub(positionWorld)), edge = dot(normalize(normalWorld), eye).max(0).oneMinus().pow(4); m.emissiveNode = COLD.mul(edge).mul(B.g).mul(dot(eye, L).negate().mul(0.5).add(0.5)).mul(0.55);
  return calm(m);
}

/** Rock of the under-world: split along its beds, black where water has run, dust on what lies flat. `carved`: it carries baked light. */
export function rockStuff(carved = true) {
  const m = new MeshStandardNodeMaterial(), P = positionLocal, n0 = normalLocal, B = carved ? baked() : vec4(0.75, 0.8, 0.5, 0.5), H = pic('hide'), R = pic('scar');
  const look = Fn(() => {
    const w = sides(n0), a = tri(H, P.div(7.3), w).b, b = tri(R, P.div(2.3), w).b, bed = noise(vec2(P.y.mul(0.021).add(noise(P.xz.mul(0.006)).r.mul(0.35)), 0.31)).r, big = grit3(P, w, 0.013).g, fine = grit3(P, w, 0.41).r, hollow = B.b.sub(0.5).mul(2);
    const wet = ramp(0.6, 0.78, grit3(P.mul(vec3(1, 0.12, 1)), w, 0.034).r.add(hollow.mul(0.2))).mul(ramp(0.75, 0.2, n0.y)), dust = ramp(0.5, 0.9, n0.y.add(fine.sub(0.5).mul(0.5)).add(a.sub(0.5).mul(0.3))).mul(ramp(0.7, -0.2, hollow));
    const hue = mix(mix(vec3(0.075, 0.066, 0.06), vec3(0.2, 0.172, 0.148), bed), vec3(0.15, 0.145, 0.15), big.mul(0.6)), c = hue.mul(a.mul(0.9).add(0.35)).mul(b.mul(0.75).add(0.55)).mul(ramp(1, -0.3, hollow).mul(0.65).add(0.35)).add(vec3(0.05, 0.045, 0.04).mul(ramp(0.6, 0.95, B.a)));
    return vec4(mix(c, vec3(0.25, 0.215, 0.18).mul(b.mul(0.5).add(0.6)), dust.mul(0.7)).mul(wet.mul(0.55).oneMinus()), wet);
  })().toVar();
  const bump = Fn(() => { const w = sides(n0); return relief(H, P.div(7.3), w).mul(1.5).add(relief(R, P.div(2.3), w).mul(1.3)); })();
  // The far lamp of the place is worked out beforehand, so that what stands in the way of it has a dark side.
  m.colorNode = vec4(look.xyz.mul(carved ? B.g.mul(0.7).add(0.3) : 0.6), 1); m.normalNode = normalize(transformNormalToView(normalize(n0.add(bump)))); m.roughnessNode = mix(float(0.94), float(0.55), look.w); m.metalnessNode = float(0); m.aoNode = B.r.mul(B.r.mul(0.5).add(0.5)); if (carved) shaded(m, B.g); return calm(m);
}

/** Where the lake is cut open, along z. */
export const CUTS: [number, number][] = [[207.4, 240], [247, 262], [295.6, 300]];
/** Standing ice. The eye goes into it: cracks at two depths, darkness behind them, light where it is thin, frost along what is broken. */
export function iceStuff(kind: 'high' | 'low' | 'plain' | 'clear' = 'high') {
  const plain = kind === 'plain' || kind === 'clear', low = kind !== 'high';
  const m = new MeshPhysicalNodeMaterial(), P = positionLocal, n0 = normalLocal, B = plain ? vec4(0.7, 0.8, 0.25, 0.4) : baked(), I = pic('ice'), S = pic('snow-n'), D = pic('shades'), eye = varying(positionWorld.sub(cameraPosition));
  const look = Fn(() => {
    const w = sides(n0, 8), d = normalize(eye), into = d.sub(n0.mul(dot(d, n0))).div(dot(d, n0).negate().max(0.3)).toVar(), near = tri(I, P.div(3.7), w), mid = tri(I, P.add(into.mul(0.35)).div(5.3), w), below = tri(I, P.add(into.mul(1.2)).div(8.5).add(0.37), w);
    const milk = noise(P.xz.mul(0.045).add(P.y.mul(0.03))).r, veins = mid.g.pow(2.4).mul(0.35).add(below.r.pow(2).mul(0.3)).mul(low ? ramp(0.45, 0.85, noise(P.xz.mul(0.071).add(P.yy.mul(0.053))).g).mul(0.75).add(0.12) : 1).mul(milk.mul(1.1).add(0.25)), body = mix(vec3(0.004, 0.018, 0.03), vec3(0.02, 0.085, 0.12), milk);
    const through = B.b.pow(1.4).mul(dot(d, L).mul(0.5).add(0.62)).mul(B.g.mul(0.5).add(0.5)), lit0 = body.add(vec3(0.24, 0.37, 0.42).mul(veins)).add(mix(vec3(0.03, 0.2, 0.27), vec3(0.34, 0.62, 0.7), B.b).mul(through).mul(mid.r.mul(0.7).add(0.55)).mul(1.15));
    const shade = (q: N, k: number): N => { const c = q.div(k), cell = c.floor(), h = noise(cell.mul(0.173).add(0.31)), f = c.fract().sub(0.5).add(h.rg.sub(0.5).mul(0.25)).clamp(-0.49, 0.49), turn = h.b.mul(6.28), g = vec2(f.x.mul(turn.cos()).sub(f.y.mul(turn.sin())), f.x.mul(turn.sin()).add(f.y.mul(turn.cos()))).mul(1.05), tile = vec2(h.r.mul(7).floor().mod(2), h.g.mul(9).floor().mod(2)); return texture(D, g.clamp(-0.48, 0.48).add(0.5).add(tile).mul(0.5)).level(1).r.mul(h.a.greaterThan(0.45).select(1, 0)); };
    const deep = P.add(into.mul(0.8)).toVar(), body2 = shade(deep.xz, 2.9).mul(w.y).add(shade(deep.zy.add(7.7), 2.7).mul(w.x)).add(shade(deep.xy.add(3.3), 2.7).mul(w.z)).toVar(), lit = mix(lit0, vec3(0.014, 0.045, 0.055), ramp(0.05, 0.75, body2).mul(0.68));
    const grit = noise(P.xz.mul(0.31).add(P.yy.mul(0.23))), edge = ramp(0.58, 0.95, B.a.add(grit.r.sub(0.5).mul(0.5)).add(near.r.sub(0.5).mul(0.25))), bare = ramp(0.44, 0.54, noise(vec2(P.x.mul(0.043), P.z.mul(0.013).add(5.7))).r.mul(0.7).add(noise(P.xz.mul(vec2(0.17, 0.06))).g.mul(0.3))), snow = ramp(0.5, 0.8, n0.y.sub(bare.mul(0.62)).add(grit.g.sub(0.5).mul(0.5)).add(near.b.sub(0.5).mul(0.12))), old = ramp(0.55, 0.9, near.g.mul(0.6).add(grit.r.mul(0.5))).mul(0.35);
    return vec4(lit, max(snow, edge.mul(0.8), old));
  })().toVar();
  const bump = Fn(() => { const w = sides(n0, 8), g = relief(S, P.div(1.9), w).mul(mix(0.25, 1.1, look.w)), q = noise(P.xz.mul(0.11).add(P.yy.mul(0.17))); return g.add(vec3(q.r.sub(0.5), 0, q.g.sub(0.5)).mul(0.28)); })(), track = surfaceAt(positionWorld.xz).y.oneMinus().clamp(0, 1).mul(look.w).mul(n0.y.max(0));
  let lip: N = float(0); for (const [a, b] of CUTS) lip = lip.max(P.z.greaterThan(a - 1.7).and(P.z.lessThan(b + 1.7)).select(1, 0)); const dry = low ? float(1) : ramp(0, 0.13, P.y.add(noise(P.xz.mul(0.9)).r.sub(0.5).mul(0.14))).max(lip);   // what lies under the lake's face is the lake's
  m.colorNode = vec4(mix(look.xyz.mul(0.35), mix(vec3(0.36, 0.43, 0.5), vec3(0.66, 0.73, 0.8), noise(vec2(P.x.mul(0.09), P.z.mul(0.031))).g.mul(0.6).add(noise(P.xz.mul(0.37)).r.mul(0.4)).smoothstep(0.3, 0.7)), look.w).mul(track.mul(0.45).oneMinus()).mul(dry), 1); m.emissiveNode = look.xyz.mul(look.w.oneMinus()).mul(B.r.mul(0.7).add(0.3)).mul(dry); m.specularIntensity = 0.35;
  // The carved ice was cut from a sheet that also lies across the rift. There is nothing to lie on there.
  if (kind === 'high') { let open: N = float(0); for (const [a, b] of CUTS) open = open.add(P.z.greaterThan(a - 2.6).and(P.z.lessThan(b + 2.6)).select(1, 0)); /* near a cut the lips are the rift's own carving: two skins at one height would show through each other in teeth */ /* and where it runs out into the lake it is broken small, not cut along its triangles */ const frays = noise(P.xz.mul(0.37)).r.mul(0.55).add(noise(P.xz.mul(1.9)).g.mul(0.45)).sub(0.3).max(0).mul(0.42).add(0.035); m.opacityNode = open.mul(P.y.lessThan(0.1).select(1, 0)).max(P.y.greaterThan(-0.6).and(P.y.lessThan(frays)).select(1, 0)).oneMinus(); m.alphaTest = 0.5; }
  if (kind === 'clear') m.opacityNode = mix(dot(normalize(cameraPosition.sub(positionWorld)), normalize(n0)).abs().oneMinus().mul(0.35).add(0.42), float(0.95), look.w); m.normalNode = normalize(transformNormalToView(normalize(n0.add(bump)))); m.roughnessNode = mix(float(0.26), float(0.9), look.w); m.metalnessNode = float(0); m.ior = 1.31; m.aoNode = B.r; shaded(m, B.g); return calm(m);
}

/** Ice that somebody can be made out through, "like unto straws in glass" (34.12). */
export function clearStuff() { const m = iceStuff('clear'); m.transparent = true; m.depthWrite = false; return m; }
/** The lake: black glass with the winter's cracks in it at several depths, snow driven over it in long tongues, and whatever stands beneath, bent and going dark with depth. */
export function lakeStuff() {
  const m = new MeshPhysicalNodeMaterial(), p0 = positionWorld.xz, I = pic('ice'), S = pic('snow-n'), eye = varying(positionWorld.sub(cameraPosition)); m.transparent = true; m.depthWrite = true;
  /** Snow lies in tongues along his wind. Each beat takes the thin of it; feet take what they tread on. */
  const lies = (p: N): N => { const s = surfaceAt(p), long = noise(vec2(p.x.mul(0.031), p.y.mul(0.0075).add(3.1))).r, mid = noise(vec2(p.x.mul(0.13), p.y.mul(0.034))).g, fine = noise(vec2(p.x.mul(0.61), p.y.mul(0.17))).r; return long.mul(0.62).add(mid.mul(0.3)).add(fine.mul(0.17)).add(s.y.sub(1).mul(0.5)).sub(air.scour.mul(0.16)); };
  const look = Fn(() => {
    const d = normalize(eye).toVar(), far = length(eye).toVar(), into = d.xz.div(d.y.negate().add(0.2)).toVar(), light = vec3(0).toVar(), left = float(1).toVar();
    const seam = (p: N, k: number, thin: N): N => { const q = p.add(vec2(noise(p.mul(0.043)).r, noise(p.mul(0.039)).g).sub(0.5).mul(5)), a = noise(q.mul(k)).r.sub(noise(q.mul(k * 1.31).add(3.1)).g); return ramp(thin, 0, abs(a)); };
    for (let i = 0; i < 4; i++) { const z = 0.05 + i * i * 0.2, p = p0.add(into.mul(z)), t = texture(I, p.div(4.6 + i * 1.9).add(i * 0.31)), c = (i % 2 ? t.r : t.g).pow(2.6).mul(ramp(0.3, 0.75, noise(p.mul(0.031).add(i * 0.37)).g)), s = seam(p.add(i * 11.3), 0.011 + 0.003 * i, float(0.012 + i * 0.012).add(far.mul(0.00025))), a = c.mul(0.5 - i * 0.08).add(s.mul(0.55)).clamp(0, 0.9); light.addAssign(mix(vec3(0.36, 0.55, 0.62), vec3(0.03, 0.14, 0.19), i / 3).mul(a).mul(left)); left.mulAssign(a.mul(0.85).oneMinus().mul(0.9)); }
    // Air that was rising when it froze: pale discs, one above another.
    for (let i = 0; i < 2; i++) { const p = p0.add(into.mul(0.25 + i * 0.4)), n = noise(p.mul(0.43)).r.mul(ramp(0.55, 0.75, noise(p0.mul(0.021)).g)); light.addAssign(vec3(0.3, 0.44, 0.48).mul(ramp(0.62, 0.68, n).mul(ramp(0.9, 0.7, n))).mul(left).mul(0.45)); }
    return vec4(light, left);
  })().toVar();
  const deep = lies(p0).toVar(), cover = Fn(() => { const h = deep, rim = noise(p0.mul(1.3)).g.sub(0.5).mul(0.1); return ramp(0.55, 0.68, h.add(rim)); })().toVar(), dust = Fn(() => noise(vec2(p0.x.mul(0.23), p0.y.mul(0.035).sub(air.run.mul(0.035)))).r.mul(noise(vec2(p0.x.mul(0.07), p0.y.mul(0.011).sub(air.run.mul(0.013)))).g).mul(2).sub(0.42).max(0).mul(air.gale))().toVar();
  const under = Fn(() => { const here = length(eye).toVar(), wob = noise(p0.mul(0.27)).xy.sub(0.5), bent = screenUV.add(wob.mul(0.05).div(here.mul(0.1).add(0.6))).clamp(0.002, 0.998).toVar(), d = metresAt(bent).sub(here).toVar(), at = d.greaterThan(0).select(bent, screenUV).toVar(), depth = metresAt(at).sub(here).max(0).toVar(); return solidAt(at).mul(exp(vec3(0.42, 0.15, 0.12).mul(depth).negate())); })().toVar();
  const fresh = liquidAt(p0).w, white = max(cover, dust.clamp(0, 0.85)).toVar(), clear = look.xyz.add(under.mul(look.w).mul(0.9)).add(vec3(0.002, 0.011, 0.017)).add(vec3(0.5, 0.65, 0.7).mul(ramp(0.3, 0.9, fresh.mul(texture(I, p0.div(1.9)).g.mul(1.4)))).mul(0.6));
  const e = 0.35, slope = vec2(lies(p0.add(vec2(e, 0))).sub(deep), lies(p0.add(vec2(0, e))).sub(deep)).mul(-3.2).mul(cover), g = texture(S, p0.div(2.3)).xy.sub(0.5).mul(mix(0.1, 1.1, cover)), swell = noise(p0.mul(0.057)).xy.sub(0.5).mul(0.035);
  // Where it was torn open its face is broken away in plates, never along a line.
  let from: N = float(9); for (const [a, b] of CUTS) from = from.min(max(float(a).sub(p0.y), p0.y.sub(b))); const plate = noise(p0.mul(0.11)).r.sub(0.5).mul(4.2).add(noise(p0.mul(0.43)).g.sub(0.5).mul(1.5)), whole = ramp(0.75, 1.0, from.add(plate)).max(abs(p0.x).greaterThan(46).select(1, 0));
  m.colorNode = vec4(mix(vec3(0.004, 0.012, 0.016), vec3(0.72, 0.8, 0.87), white), whole); m.alphaTest = 0.02; m.emissiveNode = clear.mul(white.oneMinus()); m.normalNode = normalize(transformNormalToView(normalize(vec3(slope.x.add(g.x).add(swell.x), 1, slope.y.add(g.y).add(swell.y))))); m.roughnessNode = mix(float(0.17).add(noise(p0.mul(0.19)).g.mul(0.2)), float(0.88), white); m.metalnessNode = float(0); m.ior = 1.31; m.envMapIntensity = 1.1; m.specularIntensity = 0.5; return calm(m);
}
/** The dead: pale, and only ever seen through ice. `torn`: those three who are not, "flayed" and bloodied (34.58-60). */
export function deadStuff(torn = false) { const m = new MeshStandardNodeMaterial(), g = noise(positionLocal.xy.mul(0.7)).r; m.colorNode = mix(vec3(0.34, 0.37, 0.36), vec3(0.72, 0.74, 0.7), g); m.emissiveNode = vec3(0.22, 0.29, 0.3).mul(normalLocal.y.mul(0.5).add(0.7)); m.roughnessNode = float(0.7); if (torn) { const b = ramp(0.35, 0.6, noise(positionLocal.zy.mul(0.9)).g.add(positionLocal.y.mul(0.22))); m.colorNode = mix(vec3(0.3, 0.27, 0.25), vec3(0.16, 0.012, 0.01), b).mul(g.mul(0.6).add(0.6)); m.emissiveNode = vec3(0); } return m; }
/** The wall of the pit, seen through a sea of cold air: shape and almost nothing else. */
function wallStuff() { const m = new MeshBasicNodeMaterial(), P = positionLocal, B = baked(), n = normalLocal, t = noise(vec2(P.x.add(P.z).mul(0.006), P.y.mul(0.0016))).r; m.colorNode = mix(vec3(0.012, 0.018, 0.026), vec3(0.12, 0.17, 0.21), B.r.pow(2).mul(t.mul(0.7).add(0.3))).add(vec3(0.24, 0.32, 0.38).mul(ramp(0.35, 0.8, n.y)).mul(B.r)); return m; }

export interface Carved { ice: Group; rift: Group; pit: Group; cave: Group; shaft: Group; far: Group; /** His flank and thighs, before the world turns, and the shelf at the centre. */ flank: Group; legs: Group; axle: Group; /** The roof of the hollow and the stones that hang in it, once it has turned. */ hollow: Group; /** Stones that move, by their ids. */ hung: Map<string, Mesh>; loose: BufferGeometry[]; /** Four bodies: standing, bent like a bow, crouched, folded. */ dead: BufferGeometry[]; ready: Promise<void> }
export function carved(then: (c: Carved) => void): Carved {
  const c: Carved = { ice: new Group(), rift: new Group(), pit: new Group(), cave: new Group(), shaft: new Group(), far: new Group(), flank: new Group(), legs: new Group(), axle: new Group(), hollow: new Group(), hung: new Map(), loose: [], dead: [], ready: Promise.resolve() };
  const mats = { ice: iceStuff(), rift: iceStuff('low'), pit: iceStuff('low'), cave: rockStuff(), shaft: rockStuff(), far: wallStuff(), flank: hideStuff({ dry: true, moving: true, shaggy: true }), legs: hideStuff({ dry: true, moving: true, shaggy: true }), hollow: rockStuff() } as Record<string, Material>, loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const one = async (name: 'ice' | 'rift' | 'pit' | 'cave' | 'shaft' | 'far' | 'dead' | 'flank' | 'legs' | 'hollow') => {
    const g = await loader.loadAsync(`${DIR}${name}.glb`); g.scene.updateMatrixWorld(true); const all: Object3D[] = []; g.scene.traverse(o => { if ((o as Mesh).isMesh) all.push(o); });
    for (const o of all.sort((a, b) => a.name < b.name ? -1 : 1)) { const q = (o as Mesh).geometry; for (const k of ['position', 'normal']) { const a = q.getAttribute(k), f = new Float32Array(a.count * 3); for (let i = 0; i < a.count; i++) { f[i * 3] = a.getX(i); f[i * 3 + 1] = a.getY(i); f[i * 3 + 2] = a.getZ(i); } q.setAttribute(k, new BufferAttribute(f, 3)); } q.applyMatrix4(o.matrixWorld); if (name === 'ice' || name === 'rift') { /* what of them lies level with the lake goes under its face, or the two show through each other in teeth */ const a = q.getAttribute('position'); /* smoothly: a point here and there would leave teeth of its own */ for (let i = 0; i < a.count; i++) { const y = a.getY(i), k = Math.min(1, Math.max(0, (y - 0.08) / 0.4)); if (y > -0.4) a.setY(i, y - 0.09 * (1 - k * k * (3 - 2 * k))); } } if (!q.getAttribute('color')) q.setAttribute('color', new BufferAttribute(new Float32Array(q.attributes.position.count * 4).fill(1), 4)); if (name === 'dead') { c.dead.push(q); continue; } if (o.name.startsWith('loose')) { c.loose.push(q); continue; } const to = name, k = new Mesh(q, mats[to]); k.name = o.name; k.castShadow = name === 'ice'; k.receiveShadow = name !== 'far'; const id = /^(hung|slide)(\d+)$/.exec(o.name); if (id) { k.castShadow = true; c.hung.set(`${id[1] === 'hung' ? 'b:rock' : 'a:fell'}:${id[2]}`, k); } else c[o.name === 'axle' ? 'axle' : to].add(k); if (!id) split(k, 16000, 24); }
  };
  c.ready = Promise.all((['ice', 'rift', 'pit', 'cave', 'shaft', 'far', 'dead', 'flank', 'legs', 'hollow'] as const).map(one)).then(() => Promise.all(waits)).then(() => then(c)); return c;
}
