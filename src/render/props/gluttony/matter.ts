import { AdditiveBlending, ClampToEdgeWrapping, Color, DataTexture, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping, RGBAFormat, SRGBColorSpace, TextureLoader, DoubleSide, MeshBasicNodeMaterial, MeshStandardNodeMaterial, Vector4, type Texture, type Material } from 'three/webgpu';
import * as TSL from 'three/tsl';
import { attribute, cameraPosition, color, cross, float, fract, mix, normalize, normalWorld, positionLocal, positionWorld, sin, smoothstep, step, time, transformNormalToView, vec3 } from 'three/tsl';
import { G } from '../../../levels/gluttony/plan.ts';
import { mx_noise_float } from '../../noise.ts';

/* Everything here is wet. Stone is near-black where water runs, and pale only where hail has settled on top, so the tops you can stand on are the brightest thing in the dark. */
const n1 = (k: number) => mx_noise_float(positionWorld.mul(k));
const cache = new Map<string, Material>();
const once = <T extends Material>(k: string, f: () => T): T => { let m = cache.get(k); if (!m) { cache.set(k, m = f()); m.name = k; } return m as T; };

// TSL's published types do not follow long chains; the scanned surfaces use one loose alias, as src/render/post/nodes.ts does.
type N = any; const T = TSL as unknown as Record<keyof typeof TSL, N>;
const loads: Promise<unknown>[] = [], shots = new Map<string, Texture>();
/** A picture from the assets folder. The level waits for all of them: see `ready`. */
export const shot = (path: string, srgb: boolean): Texture => { let t = shots.get(path); if (t) return t; loads.push(new Promise<void>(ok => { t = new TextureLoader().load(`assets/places/${path}.webp`, () => ok(), undefined, e => { console.error('missing picture', path, e); ok(); }); })); t!.flipY = false; t!.wrapS = t!.wrapT = RepeatWrapping; t!.anisotropy = 8; if (srgb) t!.colorSpace = SRGBColorSpace; shots.set(path, t!); return t!; };
export const ready = () => Promise.all(loads);
/** The mean of each scan, so that its picture can be laid over a colour chosen here without shifting it. */
const MEAN: Record<string, [number, number, number]> = { 'arena/stone': [0.192, 0.146, 0.1], 'gluttony/face': [0.236, 0.147, 0.082], 'gluttony/strata': [0.216, 0.09, 0.03], 'gluttony/blocks': [0.383, 0.249, 0.137], 'arena/iron': [0.129, 0.044, 0.015], 'gluttony/wood': [0.122, 0.092, 0.063] };
/** A scan laid on from three sides at once, so that anything can wear it. Gives its colour over its mean, a bent world normal, and roughness. */
const scanned = (map: string, metres: number, bump: number, over = map) => {
  const p: N = T.positionWorld.div(metres), n: N = T.normalWorldGeometry, w0: N = n.abs().pow(5), w: N = w0.div(w0.x.add(w0.y).add(w0.z)), maps = [map, over, map], C = maps.map(k => shot(`${k}-c`, true)), B = maps.map(k => shot(`${k}-n`, false)), uvs: N[] = [p.zy, p.xz, p.xy];
  const c: N = uvs.reduce((a: N, q: N, i: number) => a.add(T.texture(C[i], q).rgb.div(T.vec3(...MEAN[maps[i]])).mul([w.x, w.y, w.z][i])), T.vec3(0)), b: N[] = uvs.map((q, i) => T.texture(B[i], q).rgb), d = (q: N) => q.xy.mul(2).sub(1).mul(bump);
  const lean: N = T.vec3(0, d(b[0]).y, d(b[0]).x).mul(w.x).add(T.vec3(d(b[1]).x, 0, d(b[1]).y).mul(w.y)).add(T.vec3(d(b[2]).x, d(b[2]).y, 0).mul(w.z));
  return { tone: T.mix(T.vec3(T.luminance(c)), c, 0.3) as N, normal: n.add(lean).normalize() as N, rough: b[0].z.mul(w.x).add(b[1].z.mul(w.y)).add(b[2].z.mul(w.z)) as N };
};
/** Hailstones lying where they fell, as one tile: slope in xy, height in z, and in w which stone it is. */
let stones: DataTexture | null = null;
const pebbles = () => { if (stones) return stones; const S = 256, h = new Float32Array(S * S), id = new Uint8Array(S * S), d = new Uint8Array(S * S * 4); let q = 7; const r = () => (q = (q * 16807) % 2147483647) / 2147483647;
  for (let k = 0; k < 900; k++) { const x = r() * S, y = r() * S, R = 2.4 + r() ** 3 * 13, up = r() * 0.35, i = 40 + r() * 215; for (let a = -Math.ceil(R); a <= R; a++) for (let b = -Math.ceil(R); b <= R; b++) { const e = 1 - (a * a + b * b) / (R * R); if (e <= 0) continue; const o = ((Math.floor(y + b) + S) % S) * S + (Math.floor(x + a) + S) % S, v = Math.sqrt(e) * R / 11 + up; if (v > h[o]) { h[o] = v; id[o] = i; } } }
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const o = y * S + x, g = (a: number, b: number) => h[((y + b + S) % S) * S + (x + a + S) % S], c = (v: number) => Math.max(0, Math.min(255, 128 + v * 300)); d.set([c(g(-1, 0) - g(1, 0)), c(g(0, -1) - g(0, 1)), h[o] * 145, id[o]], o * 4); }
  stones = new DataTexture(d, S, S, RGBAFormat); stones.wrapS = stones.wrapT = RepeatWrapping; stones.magFilter = LinearFilter; stones.minFilter = LinearMipmapLinearFilter; stones.generateMipmaps = true; stones.anisotropy = 8; stones.needsUpdate = true; return stones; };
/** Hail lying `amount` deep, 0 to 1: single stones first, then a crust. Returns how much covers this spot, its colour and its slope. */
/** Where the ovens keep the stones too warm for it. */
const cool = (): N => { const d = (x: number, z: number): N => T.smoothstep(3.4, 9, T.positionWorld.xz.sub(T.vec2(x, z)).length()); return d(-16, -128).mul(d(4, -132)); };
const hailed = (deep: N) => { const amount: N = deep.mul(cool()).mul(T.smoothstep(-0.5, 0.45, mx_noise_float(T.positionWorld.mul(vec3(4.6, 0, 4.6)))).mul(0.62).add(0.14)), t: N = T.texture(pebbles(), T.positionWorld.xz.div(0.48)), high: N = t.z.mul(1.31), far: N = T.smoothstep(6, 22, T.positionWorld.distance(T.cameraPosition)), cover: N = T.mix(T.max(T.smoothstep(0.02, 0.12, high.sub(amount.oneMinus().mul(0.95))).mul(T.step(0.03, amount)), amount.mul(0.42)), amount.mul(0.9), far); return { cover, colour: T.mix(T.vec3(0.13, 0.155, 0.165), T.vec3(0.5, 0.55, 0.57), t.w.mul(0.45).add(high.min(1.15).mul(0.8)).mul(amount.mul(0.5).add(0.6))) as N, lean: t.xy.sub(0.5).mul(2.4).mul(far.oneMinus()) as N }; };
export const toView = (n: N): N => T.transformNormalToView(n.normalize());

const wet = (key: string, dark: number, light: number, frost: number, rough = 0.62) => once(key, () => {
  const m = new MeshStandardNodeMaterial(), wood = key === 'wood', S = scanned(`gluttony/${wood ? 'wood' : key === 'rock' ? 'strata' : key === 'coursed' ? 'blocks' : 'face'}`, wood ? 1.3 : key === 'rock' ? 8.5 : key === 'coursed' ? 5.2 : 2.6, key === 'rock' ? 2.4 : key === 'coursed' ? 1.9 : key === 'bone' || key === 'pelt' ? 0.5 : 1.6, key === 'rock' ? 'gluttony/face' : undefined), W: N = positionWorld, up: N = S.normal.y;
  const grain: N = mx_noise_float(W.mul(0.35)).mul(0.5).add(0.5), run: N = T.smoothstep(0.1, 0.6, mx_noise_float(T.vec3(W.x.mul(2.2), W.y.mul(0.16), W.z.mul(2.2)))).mul(up.abs().oneMinus().max(0));
  const lie = hailed(T.smoothstep(0.72, 0.97, T.normalWorldGeometry.y).mul(T.smoothstep(-0.25, 0.5, mx_noise_float(W.mul(vec3(0.55, 0, 0.55))).add(mx_noise_float(W.mul(vec3(2.1, 0, 2.1))).mul(0.45)))).mul(frost));
  // Filth climbs whatever stands in it, and dries paler above the line it has reached.
  const line: N = T.smoothstep(1.15, 0.1, W.y.add(mx_noise_float(W.mul(0.9)).mul(0.5))).mul(T.step(-0.6, W.y)).mul(T.smoothstep(-279, -278, W.z)), soaked: N = run.mul(0.5).add(line.mul(0.55)).min(0.85);
  const stone: N = T.mix(T.color(dark), T.color(light), grain.mul(0.75).add(0.12)).mul(S.tone.clamp(key === 'rock' ? 0.4 : 0.15, key === 'rock' ? 1.7 : 2.4)).mul(attribute('tint', 'float')).mul(T.mix(T.vec3(1), T.vec3(0.42, 0.37, 0.27), line)).mul(run.mul(0.45).oneMinus());
  const spilt: N = key === 'marble' ? T.smoothstep(0.02, 0.3, mx_noise_float(W.mul(vec3(1.1, 0, 1.1)).add(3)).add(mx_noise_float(W.mul(vec3(4.3, 0, 4.3))).mul(0.35))).mul(T.smoothstep(0.5, 0.9, T.normalWorldGeometry.y)).mul(T.step(-101, W.z)) : float(0);
  m.colorNode = T.mix(T.mix(stone, T.vec3(0.03, 0.009, 0.009), spilt.mul(0.85)), lie.colour, lie.cover.mul(spilt.mul(0.7).oneMinus())); m.normalNode = toView(S.normal.add(T.vec3(lie.lean.x, 0, lie.lean.y).mul(lie.cover))); m.roughnessNode = T.mix(T.mix(S.rough.mul(rough / 0.62).clamp(0.3, 1), 0.2, soaked.add(spilt.mul(0.6)).min(0.9)), 0.42, lie.cover); m.metalnessNode = float(0); return m;
});
export const rock = () => wet('rock', 0x141919, 0x4b5352, 0.75);
export const masonry = () => wet('masonry', 0x20241f, 0x66695e, 0.8);
export const coursed = () => wet('coursed', 0x20241f, 0x66695e, 0.8);
/** Handholds: limewashed, so a way up reads from across the field. */
export const pale = () => wet('pale', 0x4c4b41, 0x8b8876, 0.5, 0.75);
export const marble = () => wet('marble', 0x3b403f, 0x7d8279, 0.85, 0.45);
export const wood = () => wet('wood', 0x120d0a, 0x3a2c20, 0.6);
export const bone = () => wet('bone', 0x4a4536, 0x99917a, 0.3, 0.8);
/** Table linen and wall hangings: coarse weave, sodden through, spotted with what was spilt. The folds are in the vertices. */
export const cloth = () => once('cloth', () => {
  const m = new MeshStandardNodeMaterial({ side: DoubleSide }), W: N = positionWorld, u: N = W.x.add(W.z), t: N = attribute('tint', 'float'), stain: N = T.smoothstep(-0.05, 0.4, mx_noise_float(W.mul(1.3)).add(mx_noise_float(W.mul(5)).mul(0.4))), slub: N = mx_noise_float(T.vec3(u.mul(2), W.y.mul(38), 3)).mul(0.5).add(mx_noise_float(T.vec3(u.mul(38), W.y.mul(2), 3)).mul(0.5));
  m.colorNode = T.mix(T.vec3(0.115, 0.082, 0.058), T.vec3(0.04, 0.012, 0.01), stain).mul(slub.mul(0.16).add(1)).mul(0.9).mul(t.mul(t)).mul(T.mix(0.45, 1, T.smoothstep(0.1, 1.3, W.y))); m.roughnessNode = T.mix(0.42, 0.85, T.smoothstep(-0.2, 0.3, mx_noise_float(W.mul(0.8)))); return m;
});
/** The curtains of the hall: the same cloth, with the weave of the scanned linen and holes rotted through. */
export const curtain = () => once('curtain', () => {
  const m = new MeshStandardNodeMaterial({ side: DoubleSide }), W: N = positionWorld, q: N = T.vec2(W.x.add(W.z), W.y), t: N = attribute('tint', 'float'), a: N = mx_noise_float(W.mul(1.3)), f: N = mx_noise_float(W.mul(5)), stain: N = T.smoothstep(-0.05, 0.4, a.add(f.mul(0.4))), weave: N = T.texture(shot('gluttony/linen-c', true), q.div(0.9)).rgb.dot(T.vec3(0.3, 0.5, 0.2)).div(0.16).clamp(0.4, 1.7), b: N = T.texture(shot('gluttony/linen-n', false), q.div(0.9));
  const runs: N = T.smoothstep(0.05, 0.5, mx_noise_float(T.vec3(q.x.mul(3.1), W.y.mul(0.22), 4)));
  m.colorNode = T.mix(T.mix(T.vec3(0.13, 0.094, 0.066), T.vec3(0.04, 0.012, 0.01), stain), T.vec3(0.026, 0.021, 0.014), runs.mul(0.7)).mul(weave).mul(t.mul(t)).mul(T.mix(0.45, 1, T.smoothstep(0.1, 1.3, W.y)));
  m.normalNode = toView(T.normalWorldGeometry.mul(T.select(T.frontFacing, 1, -1)).add(T.vec3(b.x.sub(0.5), b.y.sub(0.5), b.x.sub(0.5)).mul(0.9))); m.roughnessNode = T.mix(0.45, 0.88, T.smoothstep(-0.2, 0.3, mx_noise_float(W.mul(0.8))));
  const whole: N = mx_noise_float(T.vec3(q.x.mul(2.1), W.y.mul(1.1), 6)).add(mx_noise_float(T.vec3(q.mul(13), 2)).mul(0.16)).lessThan(0.46); m.maskNode = whole; m.maskShadowNode = whole; return m;
});
export const iron = () => once('iron', () => { const m = new MeshStandardNodeMaterial(), S = scanned('arena/iron', 0.9, 1.2), k: N = T.smoothstep(-0.15, 0.45, n1(2)); m.colorNode = T.mix(T.color(0x1a1614), T.color(0x4b2f20), k).mul(S.tone.clamp(0.2, 2.2)); m.normalNode = toView(S.normal); m.roughnessNode = S.rough.mul(0.75).clamp(0.25, 0.9); m.metalnessNode = k.mul(0.6).oneMinus(); return m; });
export const pelt = () => wet('pelt', 0x080807, 0x211d19, 0.25, 0.9);

/** The filth. It creeps toward the player in the hall, which is the way it pushes. */
export const mire = (flow: number, wine = false) => once('mire' + flow + wine, () => {
  const m = new MeshStandardNodeMaterial(), at = positionWorld.xz, h = (dx: number, dz: number) => { const p = vec3(at.x.add(dx), time.mul(0.12), at.y.add(dz).sub(time.mul(flow))); return mx_noise_float(p.mul(0.5)).mul(0.6).add(mx_noise_float(p.mul(vec3(2.4, 1, 1.5))).mul(0.16)); };
  const o = h(0, 0), e = 0.12; m.normalNode = transformNormalToView(normalize(vec3(o.sub(h(e, 0)).mul(1.6), 1, o.sub(h(0, e)).mul(1.6))));
  const slush = smoothstep(0.12, 0.42, mx_noise_float(vec3(at.x.mul(0.35), 0, at.y.sub(time.mul(flow)).mul(0.22))).add(mx_noise_float(vec3(at.x.mul(3), 0, at.y.sub(time.mul(flow)).mul(3))).mul(0.35)));
  m.colorNode = mix(mix(color(wine ? 0x140305 : 0x0b0d08), color(wine ? 0x3f0a12 : 0x1f2115), o.add(0.5)), color(wine ? 0x7a3a3c : 0x59635f), slush.mul(wine ? 0.45 : 0.7)); m.roughnessNode = mix(float(0.3), float(0.78), slush); return m;
});
/** Falling filth: sheets that run downwards and are torn at the edges. */
export const fall = () => once('fall', () => {
  const m = new MeshStandardNodeMaterial({ transparent: true, side: DoubleSide, depthWrite: false, roughness: 0.3 }), s = mx_noise_float(vec3(positionWorld.x.add(positionWorld.z).mul(1.6), positionWorld.y.mul(0.13).add(time.mul(1.3)), 3));
  m.colorNode = mix(color(0x14180f), color(0x7d8a86), smoothstep(-0.1, 0.6, s)); m.opacityNode = smoothstep(-0.45, 0.25, s).mul(0.85); return m;
});
/** Tallow: the one warm thing here. It burns beside the ways up. */
export const tallow = () => once('tallow', () => { const m = new MeshBasicNodeMaterial(); m.colorNode = color(0xffb765).mul(sin(time.mul(9)).mul(sin(time.mul(5.3))).mul(0.18).add(1.25)); return m; });
export const gold = () => once('gold', () => { const m = new MeshStandardNodeMaterial({ metalness: 0.9, roughness: 0.35, color: 0x5e4218 }); m.emissiveNode = color(0xc98a24).mul(smoothstep(0.1, 0.6, n1(0.35).add(n1(4).mul(0.5))).mul(0.55).add(0.03)); return m; });

/** The hearth, the cellar and the high table, for the rain to catch. Moved by hall.ts with the lamps themselves: xyz, and strength. */
export const LAMPS = [0, 1, 2, 3].map(() => T.uniform(new Vector4(0, -99, 0, 0))) as N[];
/** Rain is almost nothing until there is a light behind it. */
const lampsOn = (p: N, eye: N, kind: string): N => LAMPS.reduce((s: N, l: N, i: number) => { const to: N = l.xyz.sub(p), d2: N = to.dot(to), through: N = to.normalize().dot(T.normalize(T.vec3(p).sub(eye))).max(0).pow(5).mul(1.6).add(0.25); return s.add((i === 3 ? T.vec3(0.55, 0.75, 0.85) : T.vec3(1, 0.5, 0.2)).mul(l.w).mul(through).div(d2.add(14))); }, T.vec3(0)).mul(kind === 'snow' ? 0 : 0.55);

/** Weather lives in a box that follows the camera and wraps round it. Past the torrent the rain leans the way the current runs. */
export const drops = (kind: 'rain' | 'hail' | 'snow') => once('w' + kind, () => {
  const [box, speed, long, wide, tint, alpha] = kind === 'rain' ? [vec3(26, 18, 26), 21, 0.42, 0.0026, 0xa9bcc0, 0.4] : kind === 'hail' ? [vec3(26, 18, 26), 19, 0.024, 0.008, 0xb4c0c2, 0.9] : [vec3(24, 14, 24), 2.1, 0.016, 0.014, 0x050607, 0.8];
  const m = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: DoubleSide }), seed = attribute('seed', 'vec3'), side = attribute('side', 'vec2'), lean = step(cameraPosition.z, float(G.torrent + 4));
  const fallDir = normalize(vec3(kind === 'snow' ? sin(time.mul(0.7).add(seed.x.mul(20))).mul(0.5) : float(0.1), -1, mix(float(0.16), float(-0.75), lean))), v = fallDir.mul(speed);
  const p = fract(seed.add(v.mul(time.mul(fract(seed.x.mul(97.31).add(seed.z.mul(53.7))).mul(0.25).add(0.9))).div(box)).sub(cameraPosition.div(box))).sub(0.5).mul(box).add(cameraPosition);
  // Nothing falls under the cliff, and over the shades the rain thins to almost nothing.
  const inShades = step(cameraPosition.z, float(G.shades.near + 2)).mul(step(float(G.shades.far + 8), cameraPosition.z)), quiet = float(1).sub(inShades.mul(step(kind === 'hail' ? float(0) : float(0.45), fract(seed.z.mul(31.7)))));
  // Nobody has any shelter from it (6.7-12). Under what is left of a roof, in the cellar, below the hood of the hearth and in the granary, less than half of it still comes through.
  const within = (x0: number, x1: number, z0: number, z1: number) => step(float(x0), p.x).mul(step(p.x, float(x1))).mul(step(float(z0), p.z)).mul(step(p.z, float(z1))), roofed = float(1).sub(within(19.5, 36, -95, -57)).mul(float(1).sub(within(-36, -17.5, -86.5, -69.5))).mul(float(1).sub(within(-17, 20, -270.5, -255))).mul(float(1).sub(within(4.9, 20, -277, -270.5))).mul(float(1).sub(within(-17, -4.6, -277, -270.5)));
  const dry = T.max(roofed, step(0.58, fract(seed.y.mul(61.3)))), across = normalize(cross(fallDir, p.sub(cameraPosition)));
  m.positionNode = p.add(fallDir.mul(side.y.mul(long))).add(across.mul(side.x.mul(wide))); const lit = lampsOn(p, cameraPosition, kind); m.colorNode = color(new Color(tint)).mul(kind === 'rain' ? 0.8 : 1).add(lit); m.opacityNode = float(alpha).mul(kind === 'rain' ? T.luminance(lit).mul(3).add(0.62).min(2.2) : float(1)).mul(smoothstep(1.2, 4.5, p.sub(cameraPosition).length())).mul(step(p.z, float(-4.5))).mul(quiet).mul(dry); if (kind !== 'rain') m.maskNode = T.attribute('side', 'vec2').length().lessThan(1); m.fog = kind !== 'snow'; return m;
});
/** Embers under ash. They breathe. */
export const ember = () => once('ember', () => { const m = new MeshStandardNodeMaterial({ roughness: 0.95, color: 0x14100d }), e = smoothstep(0.15, 0.6, n1(3.1).add(n1(9).mul(0.6)).add(sin(time.mul(0.8).add(positionWorld.x)).mul(0.08))); m.emissiveNode = mix(color(0xb02c06), color(0xffa23a), e).mul(e).mul(2.6).add(color(0x2a0803).mul(0.6)); return m; });
/** The dam's burst: black filth standing up, streaked where it falls, white only along the lip. `h` is metres below the crest. */
export const flood = () => once('flood', () => { const m = new MeshStandardNodeMaterial({ side: DoubleSide, roughness: 0.28 }), p = positionLocal, s = mx_noise_float(vec3(p.x.mul(0.9), p.y.mul(0.22).add(time.mul(2.6)), 1)).add(mx_noise_float(vec3(p.x.mul(3.4), p.y.mul(0.7).add(time.mul(4.5)), 5)).mul(0.5)), lip = smoothstep(1.2, 5.6, p.y.add(s.mul(2.4)));
  m.colorNode = mix(mix(color(0x070805), color(0x2b2a19), smoothstep(-0.2, 0.7, s)), color(0x8b9488), lip.mul(smoothstep(-0.1, 0.5, s)).mul(0.9)); return m; });
/** Old grain, rained on for ever: a black drift that never quite stops sliding, slick in its hollows, grey with mould on the crests. `pour` for the same stuff in the air. */
export const grain = () => once('grain', () => {
  const m = new MeshStandardNodeMaterial(), p = positionWorld.xz, slip = vec3(p.x.mul(0.8), time.mul(0.05), p.y.mul(0.8)), h = (dx: number, dz: number) => mx_noise_float(slip.add(vec3(dx, 0, dz)).mul(1.1)).mul(0.5).add(mx_noise_float(slip.add(vec3(dx, 0, dz)).mul(vec3(3, 1, 9))).mul(0.12)), o = h(0, 0), e = 0.1;
  const speck = mx_noise_float(vec3(p.x.mul(26), 0, p.y.mul(26))), rot = smoothstep(0.1, 0.5, mx_noise_float(vec3(p.x.mul(0.45), 7, p.y.mul(0.45))));
  m.normalNode = transformNormalToView(normalize(normalWorld.add(vec3(o.sub(h(e, 0)).mul(2.6).add(speck.mul(0.22)), 0, o.sub(h(0, e)).mul(2.6))))); m.colorNode = mix(mix(color(0x0e0b07), color(0x4f3f27), speck.mul(0.75).add(o.mul(0.8)).add(0.42)), color(0x3b4036), rot.mul(smoothstep(-0.25, 0.35, o.add(speck.mul(0.3)))).mul(0.75)); m.roughnessNode = mix(float(0.24), float(0.8), smoothstep(-0.35, 0.05, o.add(speck.mul(0.25)))); return m;
});
export const pour = () => once('pour', () => {
  const m = new MeshStandardNodeMaterial({ transparent: true, side: DoubleSide, depthWrite: false, roughness: 0.9 }), a = positionWorld.x.add(positionWorld.z), s = mx_noise_float(vec3(a.mul(5), positionWorld.y.mul(0.35).add(time.mul(4.2)), 2)).add(mx_noise_float(vec3(a.mul(19), positionWorld.y.mul(1.4).add(time.mul(12)), 8)).mul(0.6));
  m.colorNode = mix(color(0x17110a), color(0x6a563a), smoothstep(-0.3, 0.8, s)); m.emissiveNode = color(0x040302); m.opacityNode = smoothstep(-0.75, 0.15, s).mul(0.92); return m;
});
/** Light through a hole in a roof, as the dust shows it. `tint` runs 1 at the top to 0 at the floor. */
export const shaft = () => once('shaft', () => { const m = new MeshBasicNodeMaterial({ transparent: true, side: DoubleSide, depthWrite: false, blending: AdditiveBlending }); const t = attribute('tint', 'float'), face = normalWorld.dot(normalize(cameraPosition.sub(positionWorld))).abs(); m.colorNode = color(0xa9bfc4); m.fog = false;
  m.opacityNode = t.mul(0.1).mul(smoothstep(0.25, 1, face).pow(1.5)).mul(mx_noise_float(vec3(positionWorld.x.mul(0.5).add(time.mul(0.05)), positionWorld.y.mul(0.12), positionWorld.z.mul(0.5))).mul(0.5).add(0.75)); return m; });
/** Cold light through a break in the storm, standing on the high table. */
export const break_ = () => once('break', () => { const m = shaft().clone() as MeshBasicNodeMaterial; m.colorNode = color(0x9dbcc6); const f: N = normalWorld.dot(normalize(cameraPosition.sub(positionWorld))).abs(), y: N = positionWorld.y; m.opacityNode = attribute('tint', 'float').mul(0.13).mul(smoothstep(0.12, 1, f).pow(1.6)).mul(smoothstep(25, 12, y)).mul(smoothstep(0.4, 3.2, y).mul(0.6).add(0.4)).mul(mx_noise_float(vec3(positionWorld.x.mul(0.9).add(time.mul(0.05)), y.mul(0.1), positionWorld.z.mul(0.9))).mul(0.7).add(0.7)); return m; });
/** Meal hanging in the air of the granary: slow, and turning in the light. */
export const motes = (lo: [number, number, number], size: [number, number, number]) => once('motes', () => {
  const m = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: DoubleSide }), seed = attribute('seed', 'vec3'), side = attribute('side', 'vec2'), t = time.mul(0.012);
  const p = fract(seed.add(vec3(sin(time.mul(0.13).add(seed.y.mul(30))).mul(0.02), t.negate(), sin(time.mul(0.11).add(seed.x.mul(30))).mul(0.02)))).mul(vec3(...size)).add(vec3(...lo)), away = normalize(cameraPosition.sub(p)), across = normalize(cross(vec3(0, 1, 0), away)), up = cross(away, across), wink = sin(time.mul(seed.z.add(0.4).mul(2)).add(seed.x.mul(40))).mul(0.4).add(0.6);
  m.positionNode = p.add(across.mul(side.x.mul(0.008))).add(up.mul(side.y.mul(0.008))); m.colorNode = color(0xf0d59a); m.opacityNode = wink.mul(0.75).mul(smoothstep(0.5, 2.5, p.sub(cameraPosition).length())); return m;
});

/** Throws a shadow and is not drawn. */
export const unseen = () => once('unseen', () => { const m = new MeshBasicNodeMaterial({ colorWrite: false, depthWrite: false }); m.fog = false; return m; });
/** One of the scans heaped on the tables. The nearer it is to being food, the further it has rotted; what was brass is brass still. `ao` is baked in the vertices. */
export const feast = () => once('feast', () => {
  const m = new MeshStandardNodeMaterial(), u: N = T.uv(), c: N = T.texture(shot('gluttony/feast-c', true), u).rgb, b: N = T.texture(shot('gluttony/feast-n', false), u), ao: N = T.attribute('color', 'vec4').r, cell: N = u.x.mul(4).floor().add(u.y.mul(4).floor().mul(4)), W: N = positionWorld;
  const brass: N = T.step(6.5, cell).mul(T.step(cell, 10.5)).add(T.step(13.5, cell).mul(T.step(cell, 14.5))), food: N = T.step(cell, 4.5).add(T.step(12.5, cell).mul(brass.oneMinus())), a: N = mx_noise_float(W.mul(4.5)), f: N = mx_noise_float(W.mul(17)), rot: N = T.smoothstep(-0.5, 0.15, a.add(f.mul(0.35))).mul(food), mould: N = T.smoothstep(0.12, 0.34, a.mul(0.8).add(f.mul(0.55))).mul(food);
  const bn: N = T.vec3(b.xy.mul(2).sub(1).mul(T.vec2(1.3, 1.3)), 1).normalize();
  const flesh: N = T.mix(c, T.vec3(T.luminance(c)).mul(T.vec3(0.36, 0.25, 0.13)), rot.mul(0.88)), base: N = T.mix(flesh, T.vec3(0.3, 0.34, 0.27).mul(f.mul(0.4).add(0.8)), mould.mul(0.8)).mul(T.mix(0.75, 0.5, brass));
  m.colorNode = base.mul(ao.mul(0.8).add(0.2)); m.normalNode = T.normalMap(bn.mul(0.5).add(0.5)); m.roughnessNode = T.mix(T.mix(b.z.mul(0.7), 0.42, rot), 0.95, mould).clamp(0.2, 1); m.metalnessNode = brass.mul(0.8); return m;
});
/** The linen that still hangs from the tables: sodden, drawn dark at the hem by the mud, spotted with what was spilt. Weave and folds are real; `ao` is baked in the vertices. */
export const linen = () => once('linen', () => {
  const m = new MeshStandardNodeMaterial({ side: DoubleSide }), W: N = positionWorld, u: N = T.uv(), b: N = T.texture(shot('gluttony/linen-n', false), u), ao: N = T.attribute('color', 'vec4').r, weave: N = T.texture(shot('gluttony/linen-c', true), u).rgb.dot(T.vec3(0.3, 0.5, 0.2)).div(0.16).clamp(0.45, 1.7);
  const a: N = mx_noise_float(W.mul(1.1)), f: N = mx_noise_float(W.mul(5.3)), spilt: N = T.smoothstep(0.12, 0.42, a.add(f.mul(0.4))), hem: N = T.smoothstep(1.25, 0.15, W.y.add(f.mul(0.35))).mul(T.step(-0.5, W.y)), wet: N = T.smoothstep(-0.5, 0.35, a.mul(0.7).add(f.mul(0.5)).add(hem));
  m.colorNode = T.mix(T.mix(T.vec3(0.155, 0.134, 0.096), T.vec3(0.042, 0.011, 0.01), spilt.mul(0.8)), T.vec3(0.03, 0.026, 0.017), hem.mul(0.85)).mul(weave).mul(wet.mul(0.4).oneMinus()).mul(ao.mul(ao).mul(0.85).add(0.15));
  m.normalNode = T.normalMap(T.vec3(b.xy.mul(2).sub(1).mul(1.2), 1).normalize().mul(0.5).add(0.5)); m.roughnessNode = T.mix(0.88, 0.42, wet); m.metalnessNode = float(0);
  // The hem has rotted off in tongues, its ends have frayed to threads, and there are holes. Torn here and not in the mesh, so that no two hang alike.
  const o: N = T.float(T.instanceIndex).mul(3.71).add(7), p: N = u.mul(0.5), n = (k: number, z: number): N => mx_noise_float(T.vec3(p.x.mul(k).add(o), z, o)), down: N = p.y.sub(0.55), ends: N = T.attribute('color', 'vec4').g.add(n(9, 5).mul(0.05)), thread: N = n(110, 9).mul(0.035);
  const keep: N = n(1.3, 1).mul(0.75).add(n(4.2, 2).mul(0.28)).add(n(17, 3).mul(0.09)).add(thread).add(0.72).mul(T.smoothstep(-0.05, 0.42, ends).mul(0.75).add(0.25)), hole: N = mx_noise_float(T.vec3(p.mul(4.6), o)).add(mx_noise_float(T.vec3(p.mul(23), o)).mul(0.16));
  const whole: N = down.lessThan(keep).and(hole.lessThan(0.47)).and(ends.greaterThan(thread.add(0.035))); m.maskNode = whole; m.maskShadowNode = whole; return m;
});
export const cask = () => once('cask', () => { const m = new MeshStandardNodeMaterial(), u: N = T.uv(), b: N = T.texture(shot('gluttony/barrel-n', false), u), ao: N = T.attribute('color', 'vec4').r; m.colorNode = T.texture(shot('gluttony/barrel-c', true), u).rgb.mul(0.85).mul(ao.mul(0.8).add(0.2)); m.normalNode = T.normalMap(T.vec3(b.xy.mul(2).sub(1).mul(1.6), 1).normalize().mul(0.5).add(0.5)); m.roughnessNode = b.z.mul(0.62); return m; });
/** What the ground under the hall knows of what stands on it: x, how near the closest foot is (1 touching, 0 at 2.5 m); y, how high the ground itself is, over 8 m. */
export const footing = (solids: readonly { c: { x: number; y: number; z: number }; h: { x: number; y: number; z: number }; yaw: number; id: string }[]) => {
  const F = G.field, cell = 0.25, w = Math.round(F.half * 2 / cell), h = Math.round((F.near - F.far) / cell), d = new Uint8Array(w * h * 4), near = new Float32Array(w * h).fill(9), top = new Float32Array(w * h);
  for (const s of solids) { const t = s.c.y + s.h.y, b = s.c.y - s.h.y; if (t < 0.3) continue; const cs = Math.cos(s.yaw), sn = Math.sin(s.yaw), R = Math.hypot(s.h.x, s.h.z) + 3; const i0 = Math.max(0, Math.floor((s.c.x - R + F.half) / cell)), i1 = Math.min(w - 1, Math.ceil((s.c.x + R + F.half) / cell)), j0 = Math.max(0, Math.floor((F.near - s.c.z - R) / cell)), j1 = Math.min(h - 1, Math.ceil((F.near - s.c.z + R) / cell));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const x = (i + 0.5) * cell - F.half - s.c.x, z = F.near - (j + 0.5) * cell - s.c.z, a = Math.abs(x * cs - z * sn) - s.h.x, e = Math.abs(x * sn + z * cs) - s.h.z, q = Math.hypot(Math.max(a, 0), Math.max(e, 0)), o = j * w + i; if (b < 0.6 && q < near[o]) near[o] = q; if (q <= 0 && t < 8 && b < 2.4 && t > top[o]) top[o] = t; } }
  for (let o = 0; o < w * h; o++) d.set([255 * Math.max(0, 1 - near[o] / 2.5), top[o] / 8 * 255, 0, 255], o * 4);
  const t = new DataTexture(d, w, h, RGBAFormat); t.wrapS = t.wrapT = ClampToEdgeWrapping; t.magFilter = t.minFilter = LinearFilter; t.needsUpdate = true; return t;
};
/** Where a point of the world is on that picture. */
const onFoot = (p: N): N => T.vec2(p.x.add(G.field.half).div(G.field.half * 2), T.float(G.field.near).sub(p.y).div(G.field.near - G.field.far));

/** How far the mire has come up over the kitchens' yard, 0 to 1. */
export const RISEN: N = T.uniform(0);
const inYard = (p: N): N => T.step(p.x.add(6).abs(), 14).mul(T.step(p.y.add(122.7).abs(), 18.4)).mul(T.step(0.02, RISEN));

/** Deep mud, trodden and full of water. `tread(p)` is 1 where nothing has stepped and falls where feet have pressed; `ripple(p)` lifts the water. */
export const mud = (foot: DataTexture, at: N, tread: (p: N) => N, ripple: (p: N) => N, clock: N) => {
  const m = new MeshStandardNodeMaterial(), F = G.field, C = shot('gluttony/mud-c', true), B = shot('gluttony/mud-n', false), size = 4.6;
  const foots = (p: N): N => T.texture(foot, onFoot(p)).x.mul(inYard(p).oneMinus()), turn = (p: N): N => T.vec2(p.x.mul(0.819).sub(p.y.mul(0.574)), p.x.mul(0.574).add(p.y.mul(0.819)));
  const waves = (p: N): N => mx_noise_float(p.mul(0.16)).mul(0.13).add(mx_noise_float(p.mul(0.47)).mul(0.07)), clods = (p: N): N => T.texture(C, p.div(size)).a.mul(0.6).add(T.texture(C, turn(p).div(size * 2.3)).a.mul(0.55)).sub(0.58), bank = (p: N): N => T.smoothstep(0.55, 1, foots(p));
  /** The mud itself, and the level water has reached. Water stands a little higher where feet have gone. */
  const body = (p: N): N => waves(p).add(clods(p).mul(0.2)).add(bank(p).mul(0.16)).sub(tread(p).oneMinus().mul(0.13)).add(0.03), LEVEL = 0.015;
  const spread: N = T.positionGeometry.xz.mul(56).add(at).clamp(T.vec2(-F.half, F.far + 1), T.vec2(F.half, F.near - 1));
  m.positionNode = T.Fn(() => { const p: N = spread.toVar(), y: N = body(p).toVar(); return T.vec3(p.x, y.max(ripple(p).mul(0.6).add(LEVEL)).add(inYard(p).mul(RISEN.mul(0.24).add(0.3))), p.y); })();
  const W: N = positionWorld, p: N = W.xz, far: N = W.distance(T.cameraPosition), near: N = T.smoothstep(34, 5, far);
  const h: N = body(p).toVar(), e: N = T.max(0.045, far.mul(0.005)).toVar(), gx: N = body(p.add(T.vec2(e, 0))).sub(h).div(e), gz: N = body(p.add(T.vec2(0, e))).sub(h).div(e), n1s: N = T.texture(B, p.div(size)), n2s: N = T.texture(B, turn(p).div(1.7)), fine: N = n1s.xy.mul(2).sub(1).mul(0.9).add(n2s.xy.mul(2).sub(1).mul(0.5).mul(near));
  // Rings where the rain strikes standing water: each square of the net holds one drop, and its ring grows and is gone.
  const ring = (k: number, o: number): N => { const q: N = p.mul(k).add(o), c: N = q.floor(), r1: N = T.hash(c.x.mul(57.3).add(c.y.mul(113.7)).add(o)), t: N = T.fract(clock.mul(1.7).add(r1)), r2: N = T.hash(c.x.mul(17.1).add(c.y.mul(91.3)).add(clock.mul(1.7).add(r1).floor().mul(7.7))), d: N = q.sub(c).sub(T.vec2(r2, T.hash(r2.mul(971))).mul(0.5).add(0.25)), l: N = d.length().max(0.001), z: N = l.sub(t.mul(0.42)); return d.div(l).mul(T.sin(z.mul(46)).mul(T.smoothstep(0.09, 0, z.abs())).mul(t.oneMinus())); };
  const rings: N = ring(2.3, 0).add(ring(3.7, 5.3)).mul(0.5).mul(T.smoothstep(16, 4, far)), swell: N = T.vec2(ripple(p.add(T.vec2(0.08, 0))).sub(ripple(p.sub(T.vec2(0.08, 0)))), ripple(p.add(T.vec2(0, 0.08))).sub(ripple(p.sub(T.vec2(0, 0.08))))).div(0.16);
  const pool: N = T.smoothstep(0.012, -0.012, h.sub(LEVEL)).toVar(), damp: N = T.smoothstep(0.13, 0.0, h), deep: N = T.smoothstep(0, 0.12, T.float(LEVEL).sub(h));
  const drift: N = T.smoothstep(0.15, 0.75, mx_noise_float(p.mul(0.33).add(7)).mul(0.55).add(foots(p).mul(0.75)).add(mx_noise_float(p.mul(1.6)).mul(0.25)).add(h.mul(1.4))).mul(pool.oneMinus()).mul(T.smoothstep(0.55, 1, tread(p)).mul(0.8).add(0.2)), lie = hailed(drift);
  const c: N = T.texture(C, p.div(size)).rgb.mul(0.62).add(T.texture(C, turn(p).div(size * 2.3)).rgb.mul(0.38)), dirt: N = c.mul(T.mix(T.vec3(1.05, 0.98, 0.84), T.vec3(0.42, 0.38, 0.3), damp)).mul(mx_noise_float(p.mul(0.09)).mul(0.35).add(0.95)), scum: N = T.smoothstep(0.1, 0.4, mx_noise_float(T.vec3(p.mul(0.9), clock.mul(0.03))).add(mx_noise_float(p.mul(4.5)).mul(0.4))).mul(pool);
  const touch: N = T.smoothstep(0.75, 1, foots(p)).mul(0.6).oneMinus(); m.colorNode = T.mix(T.mix(T.mix(dirt, T.vec3(0.012, 0.012, 0.008), pool.mul(deep.mul(0.45).add(0.5))), T.vec3(0.075, 0.072, 0.045), scum.mul(0.6)), lie.colour, lie.cover).mul(touch);
  const land: N = T.vec3(gx.negate().add(fine.x), 1, gz.negate().add(fine.y)), water: N = T.vec3(rings.x.mul(0.35).sub(swell.x), 1, rings.y.mul(0.35).sub(swell.y)), slope: N = T.mix(land, water, pool).add(T.vec3(lie.lean.x, 0, lie.lean.y).mul(lie.cover));
  m.normalNode = toView(slope); m.roughnessNode = T.mix(T.mix(T.mix(n1s.z, 0.26, damp.mul(0.85)), 0.13, pool.mul(scum.mul(0.5).oneMinus())), 0.42, lie.cover); m.envMapIntensity = 1.35; return m;
};
/** The field where the shades lie: the hall's mud, wider and flatter, with rain standing in it and sleet on what is dry. `y`: how high it lies. */
export const slough = (y: number) => once('slough', () => {
  const m = new MeshStandardNodeMaterial(), C = shot('gluttony/mud-c', true), B = shot('gluttony/mud-n', false), size = 4.6, turn = (p: N): N => T.vec2(p.x.mul(0.819).sub(p.y.mul(0.574)), p.x.mul(0.574).add(p.y.mul(0.819))), LEVEL = 0.03;
  const body = (p: N): N => mx_noise_float(p.mul(0.13)).mul(0.1).add(mx_noise_float(p.mul(0.45)).mul(0.07)).add(T.texture(C, p.div(size)).a.mul(0.6).add(T.texture(C, turn(p).div(size * 2.3)).a.mul(0.55)).sub(0.58).mul(0.17)).add(0.03);
  m.positionNode = T.Fn(() => { const g: N = T.positionGeometry; return T.vec3(g.x, T.float(y).add(body(g.xz).max(LEVEL)), g.z); })();
  const p: N = positionWorld.xz, far: N = positionWorld.distance(T.cameraPosition), h: N = body(p).toVar(), e: N = T.max(0.05, far.mul(0.005)).toVar(), gx: N = body(p.add(T.vec2(e, 0))).sub(h).div(e), gz: N = body(p.add(T.vec2(0, e))).sub(h).div(e), a: N = T.texture(B, p.div(size)), b: N = T.texture(B, turn(p).div(1.7)), fine: N = a.xy.mul(2).sub(1).mul(0.9).add(b.xy.mul(2).sub(1).mul(0.5).mul(T.smoothstep(34, 5, far)));
  const pool: N = T.smoothstep(0.012, -0.012, h.sub(LEVEL)).toVar(), damp: N = T.smoothstep(0.14, 0.01, h), scum: N = T.smoothstep(0.1, 0.4, mx_noise_float(T.vec3(p.mul(0.9), time.mul(0.03))).add(mx_noise_float(p.mul(4.5)).mul(0.4))).mul(pool);
  const lie = hailed(T.smoothstep(0.2, 0.8, mx_noise_float(p.mul(0.27).add(3)).mul(0.6).add(mx_noise_float(p.mul(1.6)).mul(0.25)).add(h.mul(1.6))).mul(pool.oneMinus()));
  const dirt: N = T.texture(C, p.div(size)).rgb.mul(0.62).add(T.texture(C, turn(p).div(size * 2.3)).rgb.mul(0.38)).mul(T.mix(T.vec3(0.95, 0.92, 0.82), T.vec3(0.4, 0.37, 0.3), damp)).mul(mx_noise_float(p.mul(0.09)).mul(0.35).add(0.95)), q = p.mul(3.4), sway: N = T.vec2(mx_noise_float(T.vec3(q, time.mul(1.6))), mx_noise_float(T.vec3(q.add(9), time.mul(1.6)))).mul(0.07).mul(T.smoothstep(40, 6, far));
  m.colorNode = T.mix(T.mix(T.mix(dirt, T.vec3(0.012, 0.013, 0.01), pool.mul(0.85)), T.vec3(0.075, 0.072, 0.045), scum.mul(0.6)), lie.colour, lie.cover);
  m.normalNode = toView(T.mix(T.vec3(gx.negate().add(fine.x), 1, gz.negate().add(fine.y)), T.vec3(sway.x, 1, sway.y), pool).add(T.vec3(lie.lean.x, 0, lie.lean.y).mul(lie.cover)));
  m.roughnessNode = T.mix(T.mix(T.mix(a.z, 0.3, damp.mul(0.8)), 0.13, pool.mul(scum.mul(0.5).oneMinus())), 0.42, lie.cover); m.envMapIntensity = 1.35; return m;
});
/** The cellar's floor: a season of spilt wine over the same mud, gone to vinegar. */
export const wine = () => once('wine', () => {
  const m = new MeshStandardNodeMaterial(), p: N = positionWorld.xz, C = shot('gluttony/mud-c', true), a: N = T.texture(C, p.div(3.4)), b: N = T.texture(shot('gluttony/mud-n', false), p.div(3.4)), h: N = a.a.mul(0.5).add(mx_noise_float(p.mul(0.55)).mul(0.45)), pool: N = T.smoothstep(0.27, 0.2, h), sway: N = T.vec2(mx_noise_float(T.vec3(p.mul(2.2), time.mul(0.5))), mx_noise_float(T.vec3(p.mul(2.2).add(9), time.mul(0.5)))).mul(0.05);
  m.colorNode = T.mix(a.rgb.mul(T.mix(T.vec3(0.5, 0.26, 0.2), T.vec3(1, 0.85, 0.7), T.smoothstep(0.25, 0.6, h))), T.vec3(0.05, 0.004, 0.006), pool); const s: N = T.mix(b.xy.mul(2).sub(1).mul(1.2), sway, pool); m.normalNode = toView(T.vec3(s.x, 1, s.y)); m.roughnessNode = T.mix(b.z.mul(0.6), 0.07, pool); m.envMapIntensity = 1.4; return m;
});
/** Hail that falls, strikes whatever is there, and bounces twice before it lies still. One quad a stone; it lives in a box about the camera. */
export const bounce = (foot: DataTexture, clock: N) => {
  const m = new MeshStandardNodeMaterial({ side: DoubleSide }), seed: N = T.attribute('seed', 'vec3'), side: N = T.attribute('side', 'vec2'), life = 1.9, u: N = clock.div(life).add(seed.y), n: N = u.floor(), t: N = u.fract().mul(life), BOX = 17, cam: N = T.cameraPosition;
  const q: N = T.vec2(T.hash(seed.x.mul(991).add(n.mul(13.7))), T.hash(seed.z.mul(733).add(n.mul(29.3)))), at0: N = q.sub(cam.xz.div(BOX)).fract().sub(0.5).mul(BOX).add(cam.xz), a: N = q.x.mul(43).fract().mul(6.283), nigh: N = T.smoothstep(1.2, 3, at0.distance(cam.xz)), dir: N = T.vec2(T.cos(a), T.sin(a)), ground: N = T.textureLevel(foot, onFoot(at0), 0).y.mul(8).add(0.06);
  const f: N = t.sub(0.5), up1: N = q.y.mul(31).fract().mul(1.4).add(2), T1: N = up1.mul(2 / 9.8), g1: N = f.sub(T1), up2: N = up1.mul(0.4), T2: N = up2.mul(2 / 9.8), arc: N = f.lessThan(0).select(f.mul(-19), g1.lessThan(0).select(up1.mul(f).sub(f.mul(f).mul(4.9)), up2.mul(g1).sub(g1.mul(g1).mul(4.9)).max(0))), gone: N = f.max(0).min(T1.add(T2));
  const p: N = T.vec3(at0.x.add(dir.x.mul(gone).mul(0.9)).add(f.min(0).mul(1.6)), ground.add(arc), at0.y.add(dir.y.mul(gone).mul(0.9)).add(f.min(0).mul(2.4))), away: N = cam.sub(p).normalize(), across: N = T.cross(T.vec3(0, 1, 0), away).normalize(), rise: N = T.cross(away, across), size: N = seed.x.mul(7).fract().mul(0.013).add(0.009).mul(nigh).mul(T.smoothstep(life, life - 0.3, t)).mul(T.step(p.z, -44)).mul(T.step(-279, p.z));
  m.positionNode = p.add(across.mul(side.x.mul(size))).add(rise.mul(side.y.mul(size)).mul(f.lessThan(0).select(1.8, 1))); const r: N = side.length(); m.maskNode = r.lessThan(1); m.colorNode = T.vec3(0.62, 0.68, 0.7); m.normalNode = T.vec3(side, r.mul(r).oneMinus().max(0.05).sqrt()).normalize(); m.roughnessNode = T.float(0.25); return m;
};
