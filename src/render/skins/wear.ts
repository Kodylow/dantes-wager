import { BufferAttribute, DataTexture, RepeatWrapping, type BufferGeometry, TextureLoader } from 'three/webgpu';
import * as TSL from 'three/tsl';
import { bare, wearing } from '../without.ts';
// TSL's published types do not follow long chains; see post/nodes.ts.
type N = any; const { attribute, cameraPosition, exp, max, dot, float, length, mix, positionWorld, smoothstep, texture, vec2, vec3 } = TSL as unknown as Record<keyof typeof TSL, N>;
/**
 * What use and time do to a surface. Grain that stands proud is rubbed: stone goes pale and smooth there, iron shows bright metal. Hollows keep dirt, which is dark, dull and dry.
 * tools/places/wear.py reads both from a scan's own relief and leaves them in the fourth channel of its colour, so they cost no read of their own.
 */
export interface Worn { /** Colour, linear. */ base: N; rough: N; metal: N; /** Light from all round that still reaches in. */ open: N }
export interface Use { /** The scan's fourth channel. */ mark: N; /** Slow change over metres, about 0 to 1: nothing wears evenly. */ slow: N; metal?: boolean; /** 0 to 1. */ rubbed?: number; dirt?: number; /** `baked()`, where the shape itself carries wear. */ shape?: N; /** Colour of what lies in the hollows. */ soil?: N }
export function worn(base: N, rough: N, metal: N, u: Use): Worn {
  if (bare()) return { base, rough, metal, open: float(1) };
  const k = u.mark.sub(0.75).mul(4).toVar(), uneven = smoothstep(0.15, 0.85, u.slow).toVar(), lum = dot(base, vec3(0.3, 0.59, 0.11)), edge = u.shape?.x ?? 0, pit = u.shape?.y ?? 0;
  // An edge of the shape is rubbed where its grain stands proud, so that the line of wear is ragged.
  const high = smoothstep(mix(0.45, 0.12, uneven), 0.95, k.add(float(edge).mul(1.1))).mul(u.rubbed ?? 0.8).mul(wearing).toVar(), low = smoothstep(-0.02, -0.62, k.sub(float(pit).mul(0.9))).mul(mix(1, 0.7, uneven)).mul(u.dirt ?? 0.8).mul(wearing).toVar();
  const soil = u.soil ?? vec3(0.021, 0.016, 0.012);
  if (u.metal) return { base: mix(mix(base, vec3(0.1, 0.036, 0.014).mul(uneven.mul(0.8).add(0.5)), low), vec3(0.56, 0.53, 0.5), high.mul(0.85)), rough: mix(mix(rough, 0.92, low), 0.24, high), metal: mix(metal.mul(low.oneMinus()), 1, high), open: low.mul(0.5).oneMinus().mul(u.shape?.z ?? 1) };
  return { base: mix(mix(base, soil.add(base.mul(0.18)), low.mul(0.82)), mix(vec3(lum), base, 0.7).mul(1.5).add(0.012), high.mul(0.7)), rough: mix(mix(rough, 0.97, low), rough.mul(0.6), high), metal, open: low.mul(0.55).oneMinus().mul(u.shape?.z ?? 1) };
}
/** Wear that a shape carries on its vertices: the attribute `wear`, four bytes, 0 to 1. x: how sharply it stands out there. y: how deep it lies. z: how much of the open air it sees. The last is free. */
export const baked = (): N => (attribute('wear', 'vec4') as N).clamp(0, 1).toVar();
/**
 * Works out x and y of `wear` from the shape alone, for things built in code. Call once on a finished geometry with enough vertices to show a change (a plain box has none to spare: bevel it).
 * `reach`: how much bend counts as a full edge; smaller finds gentler ones. z is left at 1 unless something has already been put there.
 */
export function bakeWear(g: BufferGeometry, reach = 0.35): BufferGeometry {
  const p = g.getAttribute('position'), n = g.getAttribute('normal'), ix = g.index, tri = (ix ?? p).count, at = new Map<string, number>(), id = new Uint32Array(p.count); let many = 0;
  // Corners split for their normals or their pictures are one place.
  for (let i = 0; i < p.count; i++) { const k = `${Math.round(p.getX(i) * 1e4)},${Math.round(p.getY(i) * 1e4)},${Math.round(p.getZ(i) * 1e4)}`; let q = at.get(k); if (q === undefined) at.set(k, q = many++); id[i] = q; }
  const P = new Float32Array(many * 3), M = new Float32Array(many * 3), bend = new Float32Array(many), sum = new Float32Array(many); for (let i = 0; i < p.count; i++) { const q = id[i]! * 3; P[q] = p.getX(i); P[q + 1] = p.getY(i); P[q + 2] = p.getZ(i); M[q] += n.getX(i); M[q + 1] += n.getY(i); M[q + 2] += n.getZ(i); }
  for (let q = 0; q < many * 3; q += 3) { const l = Math.hypot(M[q]!, M[q + 1]!, M[q + 2]!) || 1; M[q] /= l; M[q + 1] /= l; M[q + 2] /= l; }
  for (let t = 0; t < tri; t += 3) for (let e = 0; e < 3; e++) { const i = id[ix ? ix.getX(t + e) : t + e]!, j = id[ix ? ix.getX(t + (e + 1) % 3) : t + (e + 1) % 3]!; if (i === j) continue; const a = i * 3, b = j * 3, x = P[b]! - P[a]!, y = P[b + 1]! - P[a + 1]!, z = P[b + 2]! - P[a + 2]!, l = Math.hypot(x, y, z) || 1; bend[i]! += (x * M[a]! + y * M[a + 1]! + z * M[a + 2]!) / l; sum[i]!++; bend[j]! -= (x * M[b]! + y * M[b + 1]! + z * M[b + 2]!) / l; sum[j]!++; }
  const was = g.getAttribute('wear'), out = new Uint8Array(p.count * 4); for (let i = 0; i < p.count; i++) { const q = id[i]!, k = sum[q] ? bend[q]! / sum[q]! / reach : 0; out[i * 4] = Math.round(255 * Math.min(1, Math.max(0, -k))); out[i * 4 + 1] = Math.round(255 * Math.min(1, Math.max(0, k))); out[i * 4 + 2] = was ? Math.round(255 * was.getZ(i)) : 255; }
  g.setAttribute('wear', new BufferAttribute(out, 4, true)); return g;
}
const fine = texture((() => { const t = new DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1); t.needsUpdate = true; return t; })()) as N; let asked: Promise<void> | null = null;
export const fetchScratches = (): Promise<void> => asked ??= new TextureLoader().loadAsync('assets/skins/scratch.webp').then(t => { t.wrapS = t.wrapT = RepeatWrapping; t.anisotropy = 8; fine.value = t; }, e => { console.error('the scratches could not be fetched', e); });
/** Fine scratches and pits on the plane `p` in metres, gone eight metres from the eye: slope to add, and change of roughness. One read. */
export function scratches(p: N, size = 0.31): { slope: N; rough: N } {
  if (bare()) return { slope: vec2(0), rough: float(0) };
  const s = fine.sample(p.div(size)).xyz.sub(0.5).mul(2).toVar(), near = smoothstep(8, 2.5, length(positionWorld.sub(cameraPosition))).toVar(); return { slope: s.xy.mul(near).mul(wearing), rough: s.z.mul(near.mul(0.7).add(0.3)).mul(wearing) };
}
/** Why a wall is marked where it is. Metres, in the world. */
export interface Causes { /** x, y of the flame's foot, z, size: soot climbs from it and spreads as it climbs. */ fires?: readonly (readonly number[])[]; /** x, y, z where iron is let into the wall: rust runs down from it. */ irons?: readonly (readonly number[])[]; /** Height of the ground the wall drinks from. */ ground?: number; /** Noise about -0.5 to 0.5, drawn out downwards the way water runs. */ runs: N }
/**
 * Marks that have a cause: soot over fires, rust below iron, damp at a wall's foot with a pale line of salt where it dries. Give it the colour and roughness after `worn`, and only on what stands upright.
 * All of it is sums on the place, with no read of its own; each fire and iron adds a few, so name only those that are near a wall.
 */
export function marked(base: N, rough: N, c: Causes): { base: N; rough: N } {
  if (bare()) return { base, rough }; const w = positionWorld, ragged = c.runs; let soot: N = float(0), rust: N = float(0);
  for (const [x, y, z, s = 1] of c.fires ?? []) { const up = w.y.sub(y!).toVar(), wide = up.max(0).mul(0.3).add(2.3).mul(s); soot = max(soot, exp(length(w.xz.sub(vec2(x, z))).div(wide).pow(2).negate()).mul(smoothstep(-0.2, 1.3, up)).mul(smoothstep(8.5 * s, 2, up))); }
  for (const [x, y, z] of c.irons ?? []) { const down = float(y).sub(w.y).toVar(), off = length(w.xz.sub(vec2(x, z))).sub(0.6).max(0); rust = max(rust, smoothstep(down.max(0).mul(0.04).add(0.3), 0.02, off.add(ragged.abs().mul(0.5))).mul(smoothstep(-0.12, 0.1, down)).mul(smoothstep(5.5, 0.4, down))); }
  soot = smoothstep(0.12, 0.75, soot.add(ragged.mul(0.3))).mul(wearing).toVar(); rust = rust.mul(wearing);
  if (c.ground !== undefined) {
    const h = w.y.sub(c.ground).sub(ragged.mul(1.3)).toVar(), wet = smoothstep(0.85, 0.3, h).mul(wearing), salt = smoothstep(0.75, 0.95, h).mul(smoothstep(1.3, 1, h)).mul(wearing);
    base = mix(base.mul(mix(vec3(1), vec3(0.5, 0.52, 0.47), wet)), vec3(0.3, 0.29, 0.27), salt.mul(0.2)); rough = mix(rough, rough.mul(0.62), wet);
  }
  base = mix(base, base.mul(vec3(0.42, 0.24, 0.13)).add(vec3(0.055, 0.024, 0.007)), rust.mul(0.85)); return { base: mix(base, base.mul(0.12).add(0.0025), soot.mul(0.9)), rough: mix(rough, 0.96, soot) };
}
