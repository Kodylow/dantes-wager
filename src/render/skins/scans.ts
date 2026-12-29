import { DataTexture, RepeatWrapping, SRGBColorSpace, TextureLoader, type MeshStandardNodeMaterial, type Node, type Texture } from 'three/webgpu';
import * as TSL from 'three/tsl';
import { mx_noise_float } from '../noise.ts';
// TSL's published types do not follow long chains; see post/nodes.ts.
type N = any; const { abs, dot, float, materialColor, materialRoughness, max, mix, normalView, normalWorldGeometry, positionLocal, positionWorld, smoothstep, texture, vec3, vec4, cameraViewMatrix } = TSL as unknown as Record<keyof typeof TSL, N>;

/** Scanned surfaces, CC0 from Poly Haven, packed by tools/places/skins.py. Ice and flesh are still made by code. */
export const SCANNED = ['rock', 'masonry', 'earth', 'sand', 'bark', 'marble', 'iron', 'wood', 'cloth'] as const;
export type Scanned = typeof SCANNED[number];
/** Metres to one repeat. */
const SIZE: Record<Scanned, number> = { rock: 3.4, masonry: 2.1, earth: 2.3, sand: 1.7, bark: 1.5, marble: 2.6, iron: 1.5, wood: 1.3, cloth: 0.6 };
/** `c`: colour relative to its own mean, stored as 0.25. `n`: slopes in red and green, roughness in blue. Both are plain grey until the files arrive, so materials may be built at any time. */
interface Pair { c: N; n: N }
const pairs = new Map<Scanned, Pair>(); const one = (r: number, g: number, b: number) => { const t = new DataTexture(new Uint8Array([r, g, b, 255]), 1, 1); t.needsUpdate = true; return t; };
const pair = (s: Scanned) => { let q = pairs.get(s); if (!q) pairs.set(s, q = { c: texture(one(64, 64, 64)), n: texture(one(128, 128, 217)) }); return q; };
let asked: Promise<void> | null = null;
/** Fetches every scan once, for all levels together. A file that cannot be had leaves its surface plain. */
export function loadScans(progress: (share: number) => void = () => {}): Promise<void> {
  const l = new TextureLoader(); let done = 0; const get = async (f: string, srgb: boolean) => { const t: Texture = await l.loadAsync(`assets/skins/${f}.webp`); if (srgb) t.colorSpace = SRGBColorSpace; t.wrapS = t.wrapT = RepeatWrapping; t.anisotropy = 8; return t; };
  return asked ??= Promise.all(SCANNED.map(async s => { try { const [c, n] = await Promise.all([get(`${s}-c`, true), get(`${s}-n`, false)]), q = pair(s); q.c.value = c; q.n.value = n; } catch (e) { console.error(`the scan of ${s} could not be fetched`, e); } progress(++done / SCANNED.length); })).then(() => {});
}
/** Reads a scan on the three planes through `p`, weighted by `w`, at two sizes so that its repeat does not show: colour relative to the mean, slope in the space of `p`, roughness. */
export function readScan(name: Scanned, p: N, w: N, slow: N, size = SIZE[name]) {
  const S = pair(name), far = smoothstep(0.3, 0.7, slow).mul(0.5).add(0.12), read = (t: N, q: N) => [t.sample(q.zy), t.sample(q.xz), t.sample(q.xy)], a = p.div(size).add(0.37), b = p.div(size * 2.73).add(0.81);
  const sum = (t: N[]) => t[0].mul(w.x).add(t[1].mul(w.y)).add(t[2].mul(w.z)), s = (t: N) => { const n = t.xy.mul(2).sub(1).toVar(); return n.negate().div(max(float(1).sub(dot(n, n)), 0.08).sqrt()); };
  const tilt = (t: N[]) => { const x = s(t[0]), y = s(t[1]), z = s(t[2]); return vec3(0, x.y, x.x).mul(w.x).add(vec3(y.x, 0, y.y).mul(w.y)).add(vec3(z.x, z.y, 0).mul(w.z)); }, n1 = read(S.n, a), n2 = read(S.n, b);
  return { c: mix(sum(read(S.c, a)).rgb, sum(read(S.c, b)).rgb, far).mul(4), g: tilt(n1).add(tilt(n2).mul(0.6)), r: mix(sum(n1).z, sum(n2).z, far) };
}
export interface Laid { /** Metres to one repeat. */ size?: number; /** Depth of the relief, 1 as scanned. */ deep?: number; /** How much of the scan's light and dark comes through, 0 to 1. */ strong?: number; /** For things that travel or turn: the pattern belongs to the thing, not to the place. */ travels?: boolean }
/**
 * Lays a scan over any material a level already has: its light and dark, its relief and its roughness, under the level's own colours and patterns.
 * One line for each material: `overlay(myStone, 'masonry')`. Give the material its colorNode and normalNode first.
 */
export function overlay<M extends MeshStandardNodeMaterial>(m: M, name: Scanned, o: Laid = {}): M {
  const p = o.travels ? positionLocal : positionWorld, n = o.travels ? TSL.normalLocal as N : normalWorldGeometry, k = abs(n).pow(4), w = k.div(k.x.add(k.y).add(k.z).max(1e-4)), slow = mx_noise_float(p.mul(0.19)).mul(0.5).add(0.5);
  const q = readScan(name, p, w, slow, o.size), lum = dot(q.c, vec3(0.3, 0.59, 0.11)), c = (m.colorNode ?? materialColor) as N, view = (v: N) => ((o.travels ? TSL.modelViewMatrix : cameraViewMatrix) as N).mul(vec4(v, 0)).xyz, g = q.g.sub(n.mul(dot(q.g, n))).mul(o.deep ?? 1);
  m.colorNode = c.rgb.mul(mix(vec3(1), mix(q.c, vec3(lum), 0.5), o.strong ?? 0.85)) as Node<'vec3'>; m.roughnessNode = mix(m.roughnessNode ?? materialRoughness, q.r, 0.45); m.normalNode = ((m.normalNode ?? normalView) as N).sub(view(g)).normalize(); return m;
}
