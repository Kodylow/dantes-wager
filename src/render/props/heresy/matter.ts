import { AdditiveBlending, Color, Vector3, DoubleSide, MeshBasicNodeMaterial, MeshStandardNodeMaterial, RepeatWrapping, SRGBColorSpace, TextureLoader, type Material, type Node } from 'three/webgpu';
import { spare } from '../../spare.ts';
import { abs, attribute, cameraPosition, cameraViewMatrix, cross, dFdx, dFdy, dot, float, floor, Fn, fract, mix, normalView, normalWorld, normalWorldGeometry, positionLocal, positionView, positionWorld, sign, sin, smoothstep, step, texture, uniform, varying, vec2, vec3, vec4 } from 'three/tsl';
import { overlay } from '../../skins/scans.ts';
import { FIRE_Y } from '../../../levels/heresy/plan.ts';
import { mx_noise_float } from '../../noise.ts';

/** One clock for every fire in the circle, so that all of it can stop at once when Farinata rises. */
export const U = { fire: uniform(0), still: uniform(0), blind: uniform(0), flare: uniform(0), shut: uniform(1e4), seer: uniform(0), awake: uniform(0), me: uniform(new Vector3()) };
/** "All dead will be our knowledge" (10.106-107): fire east of the closing portal is out, and gutters just ahead of it. */
export const alive = (x: Node<'float'>) => smoothstep(U.shut.add(1), U.shut.sub(13), x).mul(0.97).add(0.03);

const rgb = (hex: number) => { const c = new Color(hex); return vec3(c.r, c.g, c.b); };
const far = () => cameraPosition.distance(positionWorld);
/** Bends the normal by a procedural height, using screen derivatives, so stone needs no texture. */
const bump = Fn(([h]: [Node<'float'>]) => {
  const n = normalView, sx = dFdx(positionView), sy = dFdy(positionView), r1 = cross(sy, n), r2 = cross(n, sx), det = dot(sx, r1);
  return abs(det).mul(n).sub(sign(det).mul(dFdx(h).mul(r1).add(dFdy(h).mul(r2)))).normalize();
});

export interface StoneSpec { pale: number; dark: number; course: number; brick: number; depth?: number; rough?: number; metal?: number; heat?: number; cracks?: number }
/** Weathered cut stone in world space: courses, chipped joints, soot below, ash above, and heat rising from the fire. */
export function stone(o: StoneSpec, travels = false): MeshStandardNodeMaterial {
  // On a lid that travels, the pattern belongs to the stone and not to the place.
  const p = travels ? positionLocal : positionWorld, flat = step(0.6, abs(normalWorld.y)), detail = smoothstep(46, 7, far());
  const wall = vec2(p.x.add(p.z), p.y), q = mix(wall, vec2(p.x, p.z), flat).add(vec2(mx_noise_float(p.mul(0.6)), mx_noise_float(p.mul(0.6).add(9))).mul(0.09));
  const row = q.y.div(o.course), id = floor(row), u = q.x.div(o.brick).add(fract(id.mul(0.37)).mul(1.7)), cell = vec2(floor(u), id);
  const fx = abs(fract(u).sub(0.5)).mul(2), fy = abs(fract(row).sub(0.5)).mul(2);
  const joint = smoothstep(float(1).sub(0.07 / o.brick), 1, fx).max(smoothstep(float(1).sub(0.07 / o.course), 1, fy)).mul(o.course > 50 ? 0 : 1);
  const own = fract(sin(dot(cell, vec2(12.99, 78.23))).mul(43758.5)), broad = mx_noise_float(p.mul(0.21)).mul(0.5).add(0.5), grain = mx_noise_float(p.mul(2.7)).mul(0.5).add(0.5), fine = mx_noise_float(p.mul(11));
  const height = grain.mul(0.06).add(fine.mul(0.012)).sub(joint.mul(0.07)).add(own.mul(0.02)).mul(o.depth ?? 1).mul(detail);
  const soot = smoothstep(FIRE_Y, FIRE_Y + 16, p.y).mul(0.55).add(0.45), ash = flat.mul(smoothstep(0.35, 0.75, broad)).mul(0.35);
  const m = new MeshStandardNodeMaterial(); m.metalness = o.metal ?? 0;
  const base = mix(rgb(o.dark), rgb(o.pale), broad.mul(0.55).add(own.mul(0.35)).add(grain.mul(0.2))).mul(float(1).sub(joint.mul(0.75))).mul(soot);
  m.colorNode = mix(base, rgb(0x8a8078), ash);
  m.roughnessNode = float(o.rough ?? 0.88).sub(fine.mul(0.08));
  m.normalNode = bump(height);
  const vein = smoothstep(0.045, 0, abs(mx_noise_float(p.mul(vec3(0.9, 0.55, 0.9)).add(grain.mul(0.5))))).mul(smoothstep(0.35, 0.7, mx_noise_float(p.mul(0.37).add(31)).mul(0.5).add(0.5))), low = smoothstep(FIRE_Y + 11, FIRE_Y - 1, p.y), pulse = sin(U.fire.mul(1.3).add(broad.mul(9))).mul(0.25).add(0.75);
  const hot = low.mul(low).mul(o.heat ?? 1).mul(float(0.16).add(broad.mul(0.2)).add(vein.mul(1.3))).add(vein.mul(o.cracks ?? 0)).mul(pulse).mul(float(1).sub(U.still.mul(0.55)));
  m.emissiveNode = mix(rgb(0xd01c04), rgb(0xff7a1c), vein).mul(hot);
  return overlay(m, o.metal ? 'iron' : o.course > 50 ? 'rock' : 'masonry', { travels });
}
/** Holds the light spilled on the ash (red) and what shuts the sky out above it (green), over the whole plain. Plain until `plain.ts` has added it up. */
export const LAND = { x: -345, z: -450, w: 450, d: 500, top: 3, map: null as any };
LAND.map = texture(spare(0, 255, 0, 255, true)); // eslint-disable-line
const onLand = (q: any) => q.sub(vec2(LAND.x, LAND.z)).div(vec2(LAND.w, LAND.d));

/** The court's own scans, shared and never copied: rubble walls, flagstones, dressed stone; and the worn stone of the statues, which has no cracks in it, for slabs whose cracks are real. */
const SCANS = { wall: 9, floor: 3.6, stone: 2.6, marble: 2.9 } as const; type ScanName = keyof typeof SCANS;
const scans = Object.fromEntries(Object.keys(SCANS).map(k => [k, { c: texture(spare(110, 105, 105)), n: texture(spare(128, 128, 217)) }])) as unknown as Record<ScanName, { c: any; n: any }>;
let asked: Promise<unknown> | null = null;
export function loadStone(): Promise<unknown> {
  const l = new TextureLoader(), get = async (f: string, to: any, srgb: boolean) => { try { const t = await l.loadAsync(`assets/${f.startsWith('marble') ? 'skins' : 'places/arena'}/${f}.webp`); t.flipY = false; if (srgb) t.colorSpace = SRGBColorSpace; t.wrapS = t.wrapT = RepeatWrapping; t.anisotropy = 8; to.value = t; } catch (e) { console.error(`${f} could not be fetched`, e); } };
  return asked ??= Promise.all((Object.keys(SCANS) as ScanName[]).flatMap(k => [get(`${k}-c`, scans[k].c, true), get(`${k}-n`, scans[k].n, false)]));
}
interface Clad { side: ScanName; top: ScanName; tint: number; light?: number; deep?: number; size?: number; rough?: number; metal?: number; /** Firelight caught from the plain below. */ warm?: number; travels?: boolean; /** Tint, depth and scale come with each corner (`tStuff`, `tTint`), so that stones of several kinds are drawn as one. */ fused?: boolean }
/** Scanned masonry laid on a box: one scan on its sides, another on its top, dirtied by height, and warmed from below by the fires that stand round it. */
function clad(o: Clad): MeshStandardNodeMaterial {
  const m = new MeshStandardNodeMaterial(), p: any = o.travels ? positionLocal : positionWorld, w: any = positionWorld, N: any = normalWorldGeometry, a: any = abs(N).pow(6), k: any = a.div(a.x.add(a.y).add(a.z).max(1e-4)), S = scans[o.side], F = scans[o.top], stuff: any = o.fused ? varying(attribute('tStuff', 'vec2')) : null, zs: any = stuff ? stuff.y : float(o.size ?? SCANS[o.side]), zt = SCANS[o.top];
  const slow: any = mx_noise_float(p.mul(0.13)).mul(0.5).add(0.5), broad: any = mx_noise_float(p.mul(vec3(0.5, 0.16, 0.5))).mul(0.5).add(0.5), U1 = vec2(p.z, p.y.negate()).div(zs), U2 = vec2(p.x, p.y.negate()).div(zs).add(0.37), U3 = vec2(p.x, p.z).div(zt);
  const s = (t: any): any => t.xy.mul(2).sub(1), n1: any = S.n.sample(U1), n2: any = S.n.sample(U2), n3: any = F.n.sample(U3), a1 = s(n1), a2 = s(n2), a3 = s(n3);
  const g = vec3(0, a1.y, a1.x).mul(k.x).add(vec3(a2.x, a2.y, 0).mul(k.z)).add(vec3(a3.x, 0, a3.y.negate()).mul(k.y)).mul(stuff ? stuff.x : o.deep ?? 1.25), nw: any = N.add(g.sub(N.mul(dot(g, N)))).normalize();
  // A second, larger reading of the same wall hides where the first repeats.
  const c1 = S.c.sample(U1).rgb.mul(k.x).add(S.c.sample(U2).rgb.mul(k.z)), c2 = S.c.sample(U1.mul(0.41).add(0.13)).rgb.mul(k.x).add(S.c.sample(U2.mul(0.41).add(0.71)).rgb.mul(k.z)), top: any = (o.top === 'marble' ? F.c.sample(U3).rgb.mul(F.c.sample(U3.mul(0.23).add(0.31)).rgb).mul(vec3(3.5, 2.85, 2.35)) : F.c.sample(U3).rgb.mul(1.15)).mul(k.y), base: any = mix(c1, c1.mul(c2).mul(5.5), smoothstep(0.35, 0.65, slow)).add(top);
  const soot = smoothstep(FIRE_Y - 2, FIRE_Y + 13, w.y).mul(0.6).add(0.4), runs = smoothstep(0.72, 0.42, broad).mul(k.y.oneMinus()).mul(0.42), dust = k.y.mul(smoothstep(0.45, 0.8, slow)).mul(0.4), col: any = mix(base.mul(o.fused ? varying(attribute('tTint', 'vec3')) as any : rgb(o.tint).mul(o.light ?? 1)).mul(1.9).mul(slow.mul(0.5).add(0.72)).mul(soot).mul(float(1).sub(runs)), vec3(0.23, 0.215, 0.205), dust);
  const lit: any = LAND.map.sample(onLand(w.xz.add(N.xz.mul(2.5)))).level(3), h: any = w.y.sub(FIRE_Y + 1.5).max(0), warm: any = lit.x.mul(lit.x).mul(LAND.top).mul(h.mul(-0.21).exp()).mul(float(0.62).sub(nw.y.mul(0.5)));
  const r = n1.z.mul(k.x).add(n2.z.mul(k.z)).add(n3.z.mul(k.y)); m.colorNode = col; m.metalness = o.metal ?? 0; m.roughnessNode = (o.rough ? mix(float(o.rough), r, 0.5) : r) as never; m.normalNode = (cameraViewMatrix as any).mul(vec4(nw, 0)).xyz.normalize();
  const flicker = sin(U.fire.mul(6.1).add(w.x.mul(0.3))).mul(0.08).add(1); m.emissiveNode = col.mul(vec3(1, 0.3, 0.055)).mul(warm).mul((o.warm ?? 1) * 3.4).mul(flicker).mul(float(1).sub(U.still.mul(0.6))).mul(alive(w.x)); return m;
}
/** Lets a bought-in stone catch the firelight from the plain, as `clad` does. */
export function warmed(m: MeshStandardNodeMaterial, by = 1) {
  const w: any = positionWorld, N: any = normalWorld, lit: any = LAND.map.sample(onLand(w.xz.add(normalWorldGeometry.xz.mul(2.5)))).level(3), up: any = w.y.sub(FIRE_Y + 1.5).max(0);
  m.emissiveNode = (m.colorNode as any).mul(vec3(1, 0.3, 0.055)).mul(lit.x.mul(lit.x).mul(LAND.top).mul(up.mul(-0.21).exp()).mul(float(0.62).sub(N.y.mul(0.5)))).mul(by * 3.4).mul(float(1).sub(U.still.mul(0.6))).mul(alive(w.x)); m.needsUpdate = true;
}
const TOMB: Clad = { side: 'stone', top: 'marble', tint: 0xd8cabb }, SLAB: Clad = { side: 'stone', top: 'marble', tint: 0xcfc6c0, light: 0.9 };
const CLIMB: Clad = { side: 'wall', top: 'floor', tint: 0xe6d6c2, light: 1.05, deep: 1.5 }, ROAD: Clad = { side: 'wall', top: 'floor', tint: 0xb9b1b0, deep: 1.4 }, IRON: Clad = { side: 'wall', top: 'floor', tint: 0x9a9298, light: 0.8, deep: 1.5, size: 11 };
export const MATTER = {
  tomb: clad(TOMB),
  climb: clad(CLIMB),
  slab: clad(SLAB),
  road: clad(ROAD),
  iron: clad(IRON),
  crag: stone({ pale: 0x5d5552, dark: 0x1c1a1c, course: 99, brick: 99, depth: 1.5, heat: 0.22 }),
  char: stone({ pale: 0x4a4344, dark: 0x141114, course: 99, brick: 99, depth: 0.7, heat: 0, cracks: 0.05 }),
  plate: stone({ pale: 0x6e6a6c, dark: 0x1d1b1e, course: 99, brick: 99, depth: 0.5, heat: 0, metal: 0.65, rough: 0.46 }),
};
/** Molten light inside tombs. Seen through gaps, never as a surface you would study. */
export const EMBER = new MeshBasicNodeMaterial();
{ const p = positionWorld, rise = U.fire, n = mx_noise_float(vec3(p.x.mul(2.1), p.y.mul(1.1).sub(rise.mul(1.5)), p.z.mul(2.1))).add(mx_noise_float(vec3(p.x.mul(5.3), p.y.mul(2.6).sub(rise.mul(2.7)), p.z.mul(5.3))).mul(0.5)).mul(0.42).add(0.5).clamp(0, 1), hot = smoothstep(0.38, 0.86, n); EMBER.colorNode = mix(vec3(0.075, 0.006, 0.0015), vec3(1.9, 0.62, 0.11), hot.mul(hot)).add(vec3(0.32, 0.035, 0.004).mul(smoothstep(0.25, 0.6, n))).mul(float(1).sub(U.still.mul(0.72))).mul(U.flare.mul(0.7).add(1)).mul(alive(p.x)); }
/** The inlaid line round every lid. On the blind road it burns far away and dies as you come near (10.100-104). */
export const RIM = new MeshBasicNodeMaterial();
{ const past = smoothstep(-32, -36, positionWorld.x).mul(U.blind); const run = smoothstep(-0.05, 0.45, mx_noise_float(positionWorld.mul(0.55))), lick = mx_noise_float(positionWorld.mul(3.1).sub(vec3(0, U.fire.mul(0.8), 0))).mul(0.6).add(0.6).clamp(0.1, 1); RIM.colorNode = mix(vec3(0.05, 0.012, 0.006), mix(rgb(0xc22a06), rgb(0xff8a2c), lick), run.max(past.mul(0.7)).mul(lick)).mul(mix(float(0.7), smoothstep(7, 24, far()).mul(2.4).add(0.015), past)).mul(alive(positionWorld.x)); }
/** The fire in a true lid of the blind field: seen from far off, lost as you come near (10.100-104), until the last stone is read. */
export const SEEN = new MeshBasicNodeMaterial();
{ const n = mx_noise_float(positionWorld.mul(1.1).sub(vec3(0, U.fire.mul(1.6), 0))).mul(0.5).add(0.5); SEEN.colorNode = mix(rgb(0xe03204), rgb(0xffb040), n).mul(n.mul(1.6).add(0.9)).mul(smoothstep(10.5, 14, U.me.distance(positionWorld)).max(U.awake)).mul(U.seer).add(vec3(0.004, 0.003, 0.004)); }
export const VOID = new MeshBasicNodeMaterial({ color: 0x020102 });
/** Molten light, the line round a lid and plain dark, drawn as one: `tStuff` says which. */
export const GLOW = new MeshBasicNodeMaterial();
{ const k: any = varying(attribute('tStuff', 'vec2')); GLOW.colorNode = mix(mix(EMBER.colorNode as any, RIM.colorNode as any, k.x), vec3(0.0006, 0.0003, 0.0006), k.y); }
export interface Kind { as: Material; tint: number[]; stuff: number[]; /** So little of it that the whole city's is one drawing. */ wide?: boolean }
/** Kinds of stuff that can be drawn as one: what each becomes, and what its corners must carry. */
const fused = (travels: boolean) => {
  const all = new Map<Material, Kind>(), dressed = clad({ ...TOMB, fused: true, travels }), rubble = clad({ ...ROAD, fused: true, travels }), put = (m: Material, o: Clad, as: Material) => { const c = new Color(o.tint).multiplyScalar(o.light ?? 1); all.set(m, { as, tint: [c.r, c.g, c.b], stuff: [o.deep ?? 1.25, o.size ?? SCANS[o.side]] }); };
  put(MATTER.tomb, TOMB, dressed); put(MATTER.slab, SLAB, dressed); put(MATTER.climb, CLIMB, rubble); put(MATTER.road, ROAD, rubble); put(MATTER.iron, IRON, rubble);
  [EMBER, RIM, VOID].forEach((m, i) => all.set(m, { as: GLOW, tint: [0, 0, 0], stuff: [i === 1 ? 1 : 0, i === 2 ? 1 : 0], wide: true })); return all;
};
export const FUSED = fused(false), /** The same, for lids that travel and carry their pattern with them. */ TRAVEL = fused(true);
/** Throws a shadow and is never seen. */
export const GHOST = new MeshBasicNodeMaterial(); GHOST.colorWrite = GHOST.depthWrite = GHOST.depthTest = false; GHOST.shadowSide = DoubleSide;
export const glow = () => new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide });
