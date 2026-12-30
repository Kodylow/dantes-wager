import { DataTexture, RepeatWrapping, SRGBColorSpace, TextureLoader, type MeshStandardNodeMaterial, type Node, type Texture } from 'three/webgpu';
import * as TSL from 'three/tsl';
import { mx_noise_float } from '../noise.ts';
import { baked, fetchScratches, worn } from './wear.ts';
// TSL's published types do not follow long chains; see post/nodes.ts.
type N = any; const { abs, dot, float, Fn, If, materialColor, materialRoughness, max, mix, normalView, normalWorldGeometry, positionLocal, positionWorld, smoothstep, texture, vec3, vec4, cameraViewMatrix } = TSL as unknown as Record<keyof typeof TSL, N>;

/** Scanned surfaces, CC0 from Poly Haven, packed by tools/places/skins.py. Ice and flesh are still made by code. */
export const SCANNED = ['rock', 'masonry', 'earth', 'sand', 'bark', 'marble', 'iron', 'wood', 'cloth'] as const;
/** Scans that few levels use, from ambientCG, CC0. A level asks for them with `fetchScans` before it is shown. */
export const LATE = ['ice', 'snow'] as const;
export type Scanned = typeof SCANNED[number] | typeof LATE[number];
/** Metres to one repeat. */
const SIZE: Record<Scanned, number> = { rock: 3.4, masonry: 2.1, earth: 2.3, sand: 1.7, bark: 1.5, marble: 2.6, iron: 1.5, wood: 1.3, cloth: 0.6, ice: 3, snow: 1.6 };
/** `c`: colour relative to its own mean, stored as 0.25, and beside it what stands proud and what lies low (wear.ts). `n`: slopes in red and green, roughness in blue. Both are plain grey until the files arrive, so materials may be built at any time. */
interface Pair { c: N; n: N }
const pairs = new Map<Scanned, Pair>(); const one = (r: number, g: number, b: number, a = 255) => { const t = new DataTexture(new Uint8Array([r, g, b, a]), 1, 1); t.needsUpdate = true; return t; };
const pair = (s: Scanned) => { let q = pairs.get(s); if (!q) pairs.set(s, q = { c: texture(one(64, 64, 64, 191)), n: texture(one(128, 128, 217)) }); return q; };
const get = async (f: string, srgb: boolean) => { const t: Texture = await new TextureLoader().loadAsync(`assets/skins/${f}.webp`); if (srgb) t.colorSpace = SRGBColorSpace; t.wrapS = t.wrapT = RepeatWrapping; t.anisotropy = 8; return t; };
const asked = new Map<Scanned, Promise<void>>();
/** Fetches scans, each once for all levels together. A file that cannot be had leaves its surface plain. */
export const fetchScans = (names: readonly Scanned[], done: () => void = () => {}): Promise<void> => Promise.all(names.map(s => { let a = asked.get(s); if (!a) asked.set(s, a = (async () => { try { const [c, n] = await Promise.all([get(`${s}-c`, true), get(`${s}-n`, false)]), q = pair(s); q.c.value = c; q.n.value = n; } catch (e) { console.error(`the scan of ${s} could not be fetched`, e); } })()); return a.then(done); })).then(() => {});
export const loadScans = (progress: (share: number) => void = () => {}): Promise<void> => { let n = 0; return Promise.all([fetchScratches(), fetchScans(SCANNED, () => progress(++n / SCANNED.length))]).then(() => {}); };
/**
 * Reads a scan on the three planes through `p`, weighted by `w`, at two sizes so that its repeat does not show: colour relative to the mean, slope in the space of `p`, roughness.
 * A plane that carries under a thirtieth is not read at all. Most stone faces one way, and this takes a third to a tenth of the time there (tools/gpu/scans.mjs). A read inside a branch may pick the wrong size
 * where its neighbour skips it, but only where the plane's share is just rising from nought. Telling the card the size instead (`grad`) costs more than the branch saves.
 */
export function readScan(name: Scanned, p: N, w: N, slow: N, size = SIZE[name]) {
  const S = pair(name), kept = w.sub(0.03).max(0).toVar(), share = kept.div(max(kept.x.add(kept.y).add(kept.z), 1e-4)).toVar(), far = smoothstep(0.3, 0.7, slow).mul(0.5).add(0.12).toVar(), a = p.div(size).add(0.37).toVar(), b = p.div(size * 2.73).add(0.81).toVar();
  const planes = [{ k: share.x, on: (q: N) => q.zy, lean: (s: N) => vec3(0, s.y, s.x) }, { k: share.y, on: (q: N) => q.xz, lean: (s: N) => vec3(s.x, 0, s.y) }, { k: share.z, on: (q: N) => q.xy, lean: (s: N) => vec3(s.x, s.y, 0) }];
  const slope = (t: N) => { const n = t.xy.mul(2).sub(1).toVar(); return n.negate().div(max(float(1).sub(dot(n, n)), 0.08).sqrt()); };
  const over = (t: N, how: (near: N, wide: N, lean: (s: N) => N) => N) => Fn(() => { [share, far, a, b].forEach(v => v.toStack()); const sum = vec4(0).toVar(); for (const { k, on, lean } of planes) If(k.greaterThan(0), () => { sum.addAssign(how(t.sample(on(a)).toVar(), t.sample(on(b)).toVar(), lean).mul(k)); }); return sum; })().toVar();
  const c = over(S.c, (n, f) => vec4(mix(n.rgb, f.rgb, far).mul(4), mix(n.a, f.a, far))), g = over(S.n, (n, f, lean) => vec4(lean(slope(n)).add(lean(slope(f)).mul(0.6)), mix(n.z, f.z, far)));
  return { c: c.rgb, g: g.xyz, r: g.w, mark: c.w };
}
export interface Laid { /** How far use has rubbed what stands proud, and how much dirt lies in the hollows, 0 to 1. */ worn?: number; dirt?: number; /** The geometry carries the attribute `wear` (wear.ts: `bakeWear`, or baked in Blender). */ shaped?: boolean; /** Metres to one repeat. */ size?: number; /** Depth of the relief, 1 as scanned. */ deep?: number; /** How much of the scan's light and dark comes through, 0 to 1. */ strong?: number; /** For things that travel or turn: the pattern belongs to the thing, not to the place. */ travels?: boolean }
/**
 * Lays a scan over any material a level already has: its light and dark, its relief and its roughness, under the level's own colours and patterns.
 * One line for each material: `overlay(myStone, 'masonry')`. Give the material its colorNode and normalNode first.
 */
export function overlay<M extends MeshStandardNodeMaterial>(m: M, name: Scanned, o: Laid = {}): M {
  const p = o.travels ? positionLocal : positionWorld, n = o.travels ? TSL.normalLocal as N : normalWorldGeometry, k = abs(n).pow(4), w = k.div(k.x.add(k.y).add(k.z).max(1e-4)), slow = mx_noise_float(p.mul(0.19)).mul(0.5).add(0.5);
  const q = readScan(name, p, w, slow, o.size), lum = dot(q.c, vec3(0.3, 0.59, 0.11)), c = (m.colorNode ?? materialColor) as N, view = (v: N) => ((o.travels ? TSL.modelViewMatrix : cameraViewMatrix) as N).mul(vec4(v, 0)).xyz, g = q.g.sub(n.mul(dot(q.g, n))).mul(o.deep ?? 1);
  const iron = name === 'iron', u = worn(c.rgb.mul(mix(vec3(1), mix(q.c, vec3(lum), 0.5), o.strong ?? 0.85)), mix(m.roughnessNode ?? materialRoughness, q.r, 0.45), m.metalnessNode ?? TSL.materialMetalness, { mark: q.mark, slow, metal: iron, rubbed: o.worn, dirt: o.dirt, ...(o.shaped && { shape: baked() }) });
  m.colorNode = u.base as Node<'vec3'>; m.roughnessNode = u.rough.clamp(0.08, 1); if (iron) m.metalnessNode = u.metal; m.aoNode = (m.aoNode ? (m.aoNode as N).mul(u.open) : u.open).clamp(0.02, 1); m.normalNode = ((m.normalNode ?? normalView) as N).sub(view(g)).normalize(); return m;
}
