import { overlay } from '../../skins/scans.ts';
import { AdditiveBlending, Color, DoubleSide, MeshBasicNodeMaterial, MeshStandardNodeMaterial, type Material } from 'three/webgpu';
import { attribute, cameraPosition, color, cross, float, fract, mix, mx_noise_float, normalize, normalWorld, positionGeometry, positionLocal, positionWorld, sin, smoothstep, step, time, transformNormalToView, vec3 } from 'three/tsl';
import { G } from '../../../levels/gluttony/plan.ts';

/* Everything here is wet. Stone is near-black where water runs, and pale only where hail has settled on top, so the tops you can stand on are the brightest thing in the dark. */
const n1 = (k: number) => mx_noise_float(positionWorld.mul(k));
const cache = new Map<string, Material>();
const once = <T extends Material>(k: string, f: () => T): T => { let m = cache.get(k); if (!m) cache.set(k, m = f()); return m as T; };

const wet = (key: string, dark: number, light: number, frost: number, rough = 0.62) => once(key, () => {
  const m = new MeshStandardNodeMaterial(), grain = n1(0.55).mul(0.6).add(n1(2.3).mul(0.4)).mul(0.5).add(0.5), up = normalWorld.y;
  const run = smoothstep(0.1, 0.6, mx_noise_float(vec3(positionWorld.x.mul(2.2), positionWorld.y.mul(0.16), positionWorld.z.mul(2.2)))).mul(float(1).sub(up.abs()));
  const ice = smoothstep(0.55, 0.9, up).mul(smoothstep(-0.35, 0.45, n1(0.9).add(n1(5).mul(0.45)))).mul(frost);
  const stone = mix(color(dark), color(light), grain).mul(attribute('tint', 'float')).mul(float(1).sub(run.mul(0.55)));
  m.colorNode = mix(stone, color(0x9aa8a8), ice); m.roughnessNode = mix(mix(float(rough), float(0.24), run), float(0.8), ice); m.metalnessNode = float(0);
  const scan = ({ rock: 'rock', masonry: 'masonry', pale: 'marble', marble: 'marble', wood: 'wood', cloth: 'cloth' } as const)[key as 'rock']; return scan ? overlay(m, scan) : m;
});
export const rock = () => wet('rock', 0x141919, 0x4b5352, 0.75);
export const masonry = () => wet('masonry', 0x20241f, 0x66695e, 0.8);
/** Handholds: limewashed, so a way up reads from across the field. */
export const pale = () => wet('pale', 0x5d5d4c, 0xb1ab8f, 0.5, 0.75);
export const marble = () => wet('marble', 0x3b403f, 0x7d8279, 0.85, 0.45);
export const wood = () => wet('wood', 0x120d0a, 0x3a2c20, 0.6);
export const bone = () => wet('bone', 0x4a4536, 0x99917a, 0.3, 0.5);
export const cloth = () => { const m = wet('cloth', 0x1c1a14, 0x5e553f, 0.35, 0.8); m.side = DoubleSide; return m; };
export const iron = () => once('iron', () => { const m = new MeshStandardNodeMaterial({ roughness: 0.42, metalness: 0.75 }); m.colorNode = mix(color(0x15100d), color(0x4b2f20), smoothstep(-0.1, 0.5, n1(3))); return m; });
export const pelt = () => wet('pelt', 0x080807, 0x211d19, 0.25, 0.9);
/** The dead: ash-grey where the rain washes them, filth where they lie in it. Their backs rise and fall. */
export const flesh = () => once('flesh', () => {
  const m = new MeshStandardNodeMaterial(), lift = positionGeometry.y, grime = smoothstep(-0.2, 0.5, n1(3.5).add(float(0.09).sub(lift).mul(4)));
  m.colorNode = mix(mix(color(0x6d726a), color(0xa3a596), n1(1.7).mul(0.5).add(0.5)), color(0x0f110d), grime); m.roughnessNode = mix(float(0.62), float(0.4), grime);
  m.positionNode = positionLocal.add(vec3(0, sin(time.mul(1.1).add(positionLocal.x.floor().mul(2.7)).add(positionLocal.z.floor().mul(1.9))).mul(0.018).mul(smoothstep(0.05, 0.3, lift)), 0)); return m;
});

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

/** Weather lives in a box that follows the camera and wraps round it. Past the torrent the rain leans the way the current runs. */
export const drops = (kind: 'rain' | 'hail' | 'snow') => once('w' + kind, () => {
  const [box, speed, long, wide, tint, alpha] = kind === 'rain' ? [vec3(30, 20, 30), 23, 0.62, 0.0045, 0xa9bcc0, 0.34] : kind === 'hail' ? [vec3(26, 18, 26), 19, 0.045, 0.011, 0xdde8e8, 0.8] : [vec3(24, 14, 24), 2.1, 0.016, 0.014, 0x050607, 0.8];
  const m = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: DoubleSide }), seed = attribute('seed', 'vec3'), side = attribute('side', 'vec2'), lean = step(cameraPosition.z, float(G.torrent + 4));
  const fallDir = normalize(vec3(kind === 'snow' ? sin(time.mul(0.7).add(seed.x.mul(20))).mul(0.5) : float(0.1), -1, mix(float(0.16), float(-0.75), lean))), v = fallDir.mul(speed);
  const p = fract(seed.add(v.mul(time.mul(fract(seed.x.mul(97.31).add(seed.z.mul(53.7))).mul(0.25).add(0.9))).div(box)).sub(cameraPosition.div(box))).sub(0.5).mul(box).add(cameraPosition);
  // Nothing falls under the cliff, and over the shades the rain thins to almost nothing.
  const inShades = step(cameraPosition.z, float(G.shades.near + 2)).mul(step(float(G.shades.far + 8), cameraPosition.z)), quiet = float(1).sub(inShades.mul(step(kind === 'hail' ? float(0) : float(0.45), fract(seed.z.mul(31.7)))));
  // Three dry places: the cellar in the east of the hall, under the hood of the hearth in the west, and the granary.
  const within = (x0: number, x1: number, z0: number, z1: number) => step(float(x0), p.x).mul(step(p.x, float(x1))).mul(step(float(z0), p.z)).mul(step(p.z, float(z1))), dry = float(1).sub(within(19.5, 36, -95, -57)).mul(float(1).sub(within(-36, -17.5, -86.5, -69.5))).mul(float(1).sub(within(-17, 20, -270.5, -255))).mul(float(1).sub(within(4.9, 20, -277, -270.5))).mul(float(1).sub(within(-17, -4.6, -277, -270.5)));
  const across = normalize(cross(fallDir, p.sub(cameraPosition)));
  m.positionNode = p.add(fallDir.mul(side.y.mul(long))).add(across.mul(side.x.mul(wide))); m.colorNode = color(new Color(tint)); m.opacityNode = float(alpha).mul(smoothstep(1.2, 4.5, p.sub(cameraPosition).length())).mul(step(p.z, float(-4.5))).mul(quiet).mul(dry); m.fog = kind !== 'snow'; return m;
});
/** Embers under ash. They breathe. */
export const ember = () => once('ember', () => { const m = new MeshStandardNodeMaterial({ roughness: 0.95, color: 0x14100d }), e = smoothstep(0.05, 0.55, n1(1.4).add(n1(5).mul(0.5)).add(sin(time.mul(0.8).add(positionWorld.x)).mul(0.08))); m.emissiveNode = mix(color(0xb02c06), color(0xffa23a), e).mul(e).mul(2.6).add(color(0x2a0803).mul(0.6)); return m; });
/** The dam's burst: black filth standing up, streaked where it falls, white only along the lip. `h` is metres below the crest. */
export const flood = () => once('flood', () => { const m = new MeshStandardNodeMaterial({ side: DoubleSide, roughness: 0.28 }), p = positionLocal, s = mx_noise_float(vec3(p.x.mul(0.9), p.y.mul(0.22).add(time.mul(2.6)), 1)).add(mx_noise_float(vec3(p.x.mul(3.4), p.y.mul(0.7).add(time.mul(4.5)), 5)).mul(0.5)), lip = smoothstep(1.2, 5.6, p.y.add(s.mul(2.4)));
  m.colorNode = mix(mix(color(0x070805), color(0x2b2a19), smoothstep(-0.2, 0.7, s)), color(0x8b9488), lip.mul(smoothstep(-0.1, 0.5, s)).mul(0.9)); return m; });
/** Old grain: a dun drift that never quite stops sliding, grey with mould on the crests. `pour` for the same stuff in the air. */
export const grain = () => once('grain', () => {
  const m = new MeshStandardNodeMaterial(), p = positionWorld.xz, slip = vec3(p.x.mul(0.8), time.mul(0.05), p.y.mul(0.8)), h = (dx: number, dz: number) => mx_noise_float(slip.add(vec3(dx, 0, dz)).mul(1.1)).mul(0.5).add(mx_noise_float(slip.add(vec3(dx, 0, dz)).mul(vec3(3, 1, 9))).mul(0.12)), o = h(0, 0), e = 0.1;
  const speck = mx_noise_float(vec3(p.x.mul(26), 0, p.y.mul(26))), rot = smoothstep(0.1, 0.5, mx_noise_float(vec3(p.x.mul(0.45), 7, p.y.mul(0.45))));
  m.normalNode = transformNormalToView(normalize(normalWorld.add(vec3(o.sub(h(e, 0)).mul(2.6).add(speck.mul(0.22)), 0, o.sub(h(0, e)).mul(2.6))))); m.colorNode = mix(mix(color(0x4a3515), color(0xa8823f), speck.mul(0.5).add(o.mul(0.6)).add(0.5)), color(0x4b4a3a), rot.mul(0.7)); m.roughnessNode = float(0.92); return m;
});
export const pour = () => once('pour', () => {
  const m = new MeshStandardNodeMaterial({ transparent: true, side: DoubleSide, depthWrite: false, roughness: 0.9 }), a = positionWorld.x.add(positionWorld.z), s = mx_noise_float(vec3(a.mul(5), positionWorld.y.mul(0.35).add(time.mul(4.2)), 2)).add(mx_noise_float(vec3(a.mul(19), positionWorld.y.mul(1.4).add(time.mul(12)), 8)).mul(0.6));
  m.colorNode = mix(color(0x6b4d20), color(0xe0b768), smoothstep(-0.3, 0.7, s)); m.emissiveNode = color(0x3a2609); m.opacityNode = smoothstep(-0.75, 0.15, s).mul(0.92); return m;
});
/** Light through a hole in a roof, as the dust shows it. `tint` runs 1 at the top to 0 at the floor. */
export const shaft = () => once('shaft', () => { const m = new MeshBasicNodeMaterial({ transparent: true, side: DoubleSide, depthWrite: false, blending: AdditiveBlending }); const t = attribute('tint', 'float'), face = normalWorld.dot(normalize(cameraPosition.sub(positionWorld))).abs(); m.colorNode = color(0xd8c79a); m.fog = false;
  m.opacityNode = t.mul(0.16).mul(smoothstep(0.02, 0.8, face)).mul(mx_noise_float(vec3(positionWorld.x.mul(0.5).add(time.mul(0.05)), positionWorld.y.mul(0.12), positionWorld.z.mul(0.5))).mul(0.5).add(0.75)); return m; });
/** Meal hanging in the air of the granary: slow, and turning in the light. */
export const motes = (lo: [number, number, number], size: [number, number, number]) => once('motes', () => {
  const m = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: DoubleSide }), seed = attribute('seed', 'vec3'), side = attribute('side', 'vec2'), t = time.mul(0.012);
  const p = fract(seed.add(vec3(sin(time.mul(0.13).add(seed.y.mul(30))).mul(0.02), t.negate(), sin(time.mul(0.11).add(seed.x.mul(30))).mul(0.02)))).mul(vec3(...size)).add(vec3(...lo)), away = normalize(cameraPosition.sub(p)), across = normalize(cross(vec3(0, 1, 0), away)), up = cross(away, across), wink = sin(time.mul(seed.z.add(0.4).mul(2)).add(seed.x.mul(40))).mul(0.4).add(0.6);
  m.positionNode = p.add(across.mul(side.x.mul(0.008))).add(up.mul(side.y.mul(0.008))); m.colorNode = color(0xf0d59a); m.opacityNode = wink.mul(0.75).mul(smoothstep(0.5, 2.5, p.sub(cameraPosition).length())); return m;
});
