import { Color, DataTexture, LinearFilter, LinearMipmapLinearFilter, MeshStandardNodeMaterial, RepeatWrapping, RGBAFormat, type Material, type Node } from 'three/webgpu';
import { attribute, cos, dFdx, dFdy, cross, dot, float, floor, fract, fwidth, max, min, mix, normalize, normalLocal, positionLocal, select, sin, smoothstep, texture, transformNormalToView, uniform, vec2, vec3, vec4, abs } from 'three/tsl';
import { rng } from '../sim/math.ts';
import { readScan, SCANNED, type Scanned } from './skins/scans.ts';
import { worn } from './skins/wear.ts';

/*
 * One material per skin. All detail comes from two small tileable relief maps baked on the CPU at first use and read triplanar at
 * several scales. Each texel stores height, its two slopes and a crack mask, so relief normals are exact, mip-mapped and cheap.
 */
type F = Node<'float'>; type V = Node<'vec3'>; type V4 = Node<'vec4'>;
interface Look {
  dark: number; base: number; light: number; rough: number; tex: 'stone' | 'fibre';
  /** Texture periods in metres: broad forms, then surface grain. */
  macro: number; fine: number; bump: number; crack: number; strata: number; metal?: number; wet?: number; vein?: number; /** How deep the scanned relief reads. */ deep?: number; ripple?: number; rust?: number; glassy?: number;
}
const LOOKS: Record<string, Look> = {
  rock: { deep: 1.5, dark: 0x171316, base: 0x453d3f, light: 0x9a8f88, rough: 0.92, tex: 'stone', macro: 6.5, fine: 1.7, bump: 1.15, crack: 0.8, strata: 0.75, wet: 0.45 },
  masonry: { deep: 1.2, dark: 0x211a18, base: 0x5a4e48, light: 0xc2b29e, rough: 0.88, tex: 'stone', macro: 4.7, fine: 1.3, bump: 0.8, crack: 0.5, strata: 0.15, wet: 0.35 },
  ice: { dark: 0x070d12, base: 0x263944, light: 0x93a7b3, rough: 0.3, tex: 'stone', macro: 8, fine: 2.3, bump: 0.55, crack: 0.3, strata: 0.25, glassy: 1 },
  iron: { deep: 1, dark: 0x0c0b0d, base: 0x47444b, light: 0x9a9498, rough: 0.5, tex: 'stone', macro: 5, fine: 0.9, bump: 0.5, crack: 0.1, strata: 0, metal: 0.45, rust: 0.8, wet: 0.2 },
  earth: { deep: 1.4, dark: 0x130d0a, base: 0x443327, light: 0x776050, rough: 1, tex: 'stone', macro: 5.3, fine: 1.1, bump: 1.35, crack: 0.65, strata: 0.35, wet: 0.7 },
  marble: { deep: 0.7, dark: 0x3b3431, base: 0xb3a798, light: 0xe6ddcf, rough: 0.42, tex: 'stone', macro: 9, fine: 3.1, bump: 0.35, crack: 0.45, strata: 0, vein: 0.55 },
  bark: { deep: 1.5, dark: 0x0d0908, base: 0x3a2d26, light: 0x83705e, rough: 1, tex: 'fibre', macro: 3.1, fine: 1.1, bump: 1.6, crack: 0.7, strata: 0, wet: 0.3 },
  flesh: { dark: 0x230d0d, base: 0x74493f, light: 0xb58470, rough: 0.55, tex: 'fibre', macro: 6.1, fine: 1.9, bump: 0.9, crack: 0.45, strata: 0, wet: 0.8 },
  sand: { deep: 1.1, dark: 0x38241a, base: 0x86643f, light: 0xc39b69, rough: 1, tex: 'stone', macro: 9, fine: 0.9, bump: 0.45, crack: 0, strata: 0.3, ripple: 1 },
};

// ---- relief maps ----
const N = 512;
/** Tileable value noise: `f` cells across the tile. */
function lattice(f: number, fy: number, r: () => number) {
  const g = new Float32Array(f * fy); for (let i = 0; i < g.length; i++) g[i] = r();
  return (u: number, v: number) => {
    const x = u * f, y = v * fy, xi = Math.floor(x), yi = Math.floor(y); let a = x - xi, b = y - yi; a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b);
    const x0 = ((xi % f) + f) % f, x1 = (x0 + 1) % f, y0 = (((yi % fy) + fy) % fy) * f, y1 = (y0 / f + 1) % fy * f;
    return (g[y0 + x0] * (1 - a) + g[y0 + x1] * a) * (1 - b) + (g[y1 + x0] * (1 - a) + g[y1 + x1] * a) * b;
  };
}
/** Tileable cells: distance to the nearest border, the cell's own random value, and the height of a plane tilted its own way, so stone breaks in flat chips. */
function cells(f: number, fy: number, r: () => number) {
  const px = new Float32Array(f * fy), py = new Float32Array(f * fy), id = new Float32Array(f * fy); for (let i = 0; i < px.length; i++) { px[i] = r(); py[i] = r(); id[i] = r(); }
  const lean = id.map(q => q * 40503.7 % 1 * 6.2832);
  return (u: number, v: number): [number, number, number] => {
    const x = u * f, y = v * fy, xi = Math.floor(x), yi = Math.floor(y); let d1 = 9, d2 = 9, w = 0, tilt = 0;
    for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const k = ((yi + j + fy) % fy) * f + (xi + i + f) % f, ex = xi + i + px[k] - x, ey = yi + j + py[k] - y, d = Math.hypot(ex, ey); if (d < d1) { d2 = d1; d1 = d; w = id[k]; tilt = ex * Math.cos(lean[k]) + ey * Math.sin(lean[k]); } else if (d < d2) d2 = d; }
    return [d2 - d1, w, tilt];
  };
}
/** World height (metres, for a tile one metre wide) is `AMP * h`; slopes are stored as 0.5 + slope / (2 * SLOPE). */
const AMP = 0.09, SLOPE = 2;
const sm = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
function bake(kind: 'stone' | 'fibre'): DataTexture {
  const r = rng(kind === 'stone' ? 71 : 1307), h = new Float32Array(N * N), c = new Float32Array(N * N), fib = kind === 'fibre';
  const oct = (fib ? [[7, 2], [17, 4], [41, 7], [97, 19]] : [[4, 4], [9, 9], [19, 19], [43, 43], [101, 101]]).map(([a, b]) => lattice(a, b, r)), wx = lattice(5, 5, r), wy = lattice(5, 5, r), wf = lattice(23, 23, r), wg = lattice(23, 23, r);
  const big = fib ? cells(9, 3, r) : cells(4, 4, r), small = fib ? cells(19, 5, r) : cells(11, 11, r), gate = lattice(4, 4, r), chips = cells(27, 27, r);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const u0 = x / N, v0 = y / N, u = u0 + (wx(u0, v0) - 0.5) * 0.12 + (wf(u0, v0) - 0.5) * 0.022, v = v0 + (wy(u0, v0) - 0.5) * 0.12 + (wg(u0, v0) - 0.5) * 0.022;
    let s = 0, a = fib ? 0.5 : 0.26, t = 0; for (const o of oct) { const n = o(u, v); s += a * (fib ? 1 - Math.abs(n * 2 - 1) : n); t += a; a *= fib ? 0.52 : 0.72; } s /= t;
    const [d, id, tb] = big(u, v), [e, ie, ts] = small(u, v), [, , tc] = chips(u0 + (u - u0) * 1.6, v0 + (v - v0) * 1.6), g = sm(0.35, 0.65, gate(u0, v0));
    const k = fib ? Math.max((1 - sm(0, 0.05, d)) * (0.45 + 0.55 * g), (1 - sm(0, 0.07, e)) * g * 0.6) : Math.max((1 - sm(0, 0.022, d)) * sm(0.5, 0.8, gate(u0, v0)), (1 - sm(0, 0.04, e)) * sm(0.68, 0.9, gate(v0, u0)) * 0.6);
    h[y * N + x] = s * (fib ? 0.62 : 0.5) + (fib ? 0 : tb * 0.26 + ts * 0.17 * (0.4 + 0.6 * g) + tc * 0.07) + id * (fib ? 0.2 : 0.16) + ie * 0.05 * g - k * (fib ? 0.3 : 0.13); c[y * N + x] = k;
  }
  let lo = 9, hi = -9; for (const q of h) { if (q < lo) lo = q; if (q > hi) hi = q; }
  const out = new Uint8Array(N * N * 4), at = (x: number, y: number) => h[((y + N) % N) * N + (x + N) % N], enc = (q: number) => Math.max(0, Math.min(255, Math.round((0.5 + q * AMP * N / 2 / (2 * SLOPE)) * 255)));
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = (y * N + x) * 4; out[i] = (at(x, y) - lo) / (hi - lo) * 255; out[i + 1] = enc(at(x + 1, y) - at(x - 1, y)); out[i + 2] = enc(at(x, y + 1) - at(x, y - 1)); out[i + 3] = 255 * c[y * N + x]; }
  const m = new DataTexture(out, N, N, RGBAFormat); m.wrapS = m.wrapT = RepeatWrapping; m.magFilter = LinearFilter; m.minFilter = LinearMipmapLinearFilter; m.generateMipmaps = true; m.anisotropy = 8; m.needsUpdate = true; return m;
}
const maps = new Map<string, DataTexture>();
const map = (k: 'stone' | 'fibre') => { let m = maps.get(k); if (!m) maps.set(k, m = bake(k)); return m; };

// ---- level-wide surface weather, set by Stage ----
/** Rain-dark and glossy, 0..1. */ export const wetness = uniform(0);
/** Ash or snow lying on upward faces, 0..1, and its colour. */ export const settled = uniform(0); export const settledColor = uniform(new Color(0x8a8078));

const rgb = (h: number) => uniform(new Color(h)) as unknown as V;
/** Relief read on three planes: (height, crack) and the slope as a vector in the space of `p`. */
function triplanar(m: DataTexture, p: V, w: V, period: number, shift: number) {
  const q = p.div(period).add(shift), sx = texture(m, q.zy) as unknown as V4, sy = texture(m, q.xz) as unknown as V4, sz = texture(m, q.xy) as unknown as V4;
  const s = (t: V4) => t.yz.sub(0.5).mul(2 * SLOPE), a = s(sx), b = s(sy), c = s(sz);
  return { h: sx.x.mul(w.x).add(sy.x.mul(w.y)).add(sz.x.mul(w.z)) as F, k: sx.w.mul(w.x).add(sy.w.mul(w.y)).add(sz.w.mul(w.z)) as F, g: vec3(0, a.y, a.x).mul(w.x).add(vec3(b.x, 0, b.y).mul(w.y)).add(vec3(c.x, c.y, 0).mul(w.z)) as V };
}
const hash = (a: F, b: F) => fract(sin(a.mul(12.9898).add(b.mul(78.233))).mul(43758.5453)) as F;

function build(name: string, climb: boolean, solid: boolean): Material {
  const L = LOOKS[name], m = new MeshStandardNodeMaterial(), M = map(L.tex);
  const P = (positionLocal as unknown as V).toVarying() as V, N0 = normalize((normalLocal as unknown as V).toVarying()).toVar() as V;
  // Attributes exist only on Stage geometry. x worn, y occlusion, z edge, w facet (+) or laid courses (-); and x local x, y random, z local z, w yaw.
  // Clamped: multisampled edges extrapolate varyings past the triangle, and one bad pixel becomes a glowing orb under bloom.
  const fx = (solid ? (attribute('aFx', 'vec4') as unknown as V4).clamp(vec4(0, 0, 0, -1), vec4(1)).toVar() : vec4(climb ? 0.5 : 0, 1, 0, 0)) as V4, loc = (solid ? attribute('aLoc', 'vec4') : vec4(0, 0.5, 0, 0)) as V4;
  const face = cross(dFdx(P), dFdy(P)), flat = face.div(max(face.length(), 1e-9)), facing = flat.mul(select(dot(flat, N0).lessThan(0), float(-1), float(1)));
  const n = normalize(mix(N0, facing, max(fx.w, 0).mul(0.85))).toVar() as V, up = n.y, side = smoothstep(0.75, 0.35, abs(up)).toVar() as F;
  const a4 = n.mul(n).mul(n).mul(n), w = a4.div(a4.x.add(a4.y).add(a4.z)).toVar() as V;
  const A = triplanar(M, P, w, L.macro, 0.137), B = triplanar(M, P, w, L.fine, 0.611), rnd = loc.y;
  const slow = (texture(M, P.xz.add(vec2(P.y.mul(0.31), P.y.mul(0.17))).div(43)) as unknown as V4).x.toVar() as F;
  let g = A.g.add(B.g.mul(0.55)) as V, h = A.h.mul(0.55).add(B.h.mul(0.45)).toVar() as F, crack = max(A.k, B.k.mul(0.5)).mul(L.crack).toVar() as F;
  let mark: F | null = null, rough = float(L.rough) as F, metal = float(L.metal ?? 0) as F;
  // Broad light-to-dark sweep of the surface, then its own grain.
  let col = mix(rgb(L.dark), rgb(L.base), smoothstep(0.12, 0.55, h.add(slow.sub(0.5).mul(0.9)))) as V;
  col = mix(col, rgb(L.light), smoothstep(0.55, 0.95, h.add(slow.sub(0.5).mul(0.35))).mul(0.55)) as V;
  // The scan gives what noise cannot: the way real stone breaks, stains and catches light. The palette above keeps the hue each level was tuned to.
  if ((SCANNED as readonly string[]).includes(name)) {
    const q = readScan(name as Scanned, P, w, slow) as { c: V; g: V; r: F; mark: F }, lum = dot(q.c, vec3(0.3, 0.59, 0.11)); col = mix(rgb(L.dark), rgb(L.base), 0.72).mul(mix(q.c, vec3(lum), 0.45)).mul(slow.mul(0.7).add(0.85)) as V;
    mark = q.mark; g = q.g.mul((L.deep ?? 1) / L.bump).add(A.g.mul(0.35)) as V; rough = mix(float(L.rough), q.r, 0.7) as F; h = mix(h, lum.mul(0.5).clamp(0, 1), 0.6).toVar() as F; crack = crack.mul(0.35).toVar() as F;
  }
  if (L.strata) { // Beds: the same relief stretched flat, so layers wander, thicken and pinch out.
    const s = texture(M, vec2(P.x.add(P.z).mul(0.021), P.y.mul(0.16).add(slow.mul(0.12)))) as unknown as V4, k = side.mul(L.strata);
    col = col.mul(mix(float(1), s.x.mul(1.5).add(0.3), k)) as V; g = g.add(vec3(0, s.z.sub(0.5).mul(2.4), 0).mul(k)) as V;
  }
  if (L.vein) { const d = abs(A.h.sub(0.5).add(slow.sub(0.5).mul(0.4))), e = d.div(A.g.length().mul(0.5).add(0.08)), v = smoothstep(0.09, 0, e).add(smoothstep(0.4, 0, e).mul(0.25)); col = mix(col, rgb(L.dark), v.mul(L.vein)) as V; }
  if (L.rust) { const r = smoothstep(0.34, 0.8, A.h.add(slow.sub(0.5).mul(0.6)).add(B.h.sub(0.5).mul(0.3))).mul(L.rust).toVar(); col = mix(col, mix(rgb(0x2a130b), rgb(0x7a3a1a), B.h), r) as V; metal = metal.mul(r.oneMinus()) as F; rough = mix(rough, float(0.95), r) as F; }
  if (L.ripple) { const q = P.x.mul(5.2).add(P.z.mul(8.4)).add(A.h.mul(9)).add(slow.mul(14)), f = smoothstep(0.7, 0.98, up).mul(fwidth(q).mul(0.6).oneMinus().clamp(0, 1)); g = g.add(vec3(0.53, 0, 0.85).mul(cos(q)).mul(f).mul(0.75 * L.ripple)) as V; col = col.mul(sin(q).mul(f).mul(0.14).add(1)) as V; }
  if (L.glassy) { // Deep blue where clear, white where bruised and along fractures.
    const milk = smoothstep(0.28, 0.85, B.h.mul(0.4).add(slow.mul(0.4)).add(A.h.mul(0.3))); col = mix(rgb(0x0b2a3c), col, milk.mul(0.8).add(0.2)) as V; const f = smoothstep(0.35, 0.9, A.k); col = mix(col, rgb(L.light), f.mul(0.75)) as V; rough = mix(float(0.12), float(0.55), max(milk, f)) as F;
  }
  if (solid) { // Laid courses on dressed surfaces that are not already built from separate blocks.
    const on = smoothstep(0.5, 0.9, fx.w.negate()).toVar() as F, cy = cos(loc.w), sy = sin(loc.w), T = vec3(cy, 0, sy.negate()), S = vec3(sy, 0, cy), top = up.greaterThan(0.7), alongZ = abs(dot(n, T)).greaterThan(abs(dot(n, S)));
    const U = select(top, loc.x, select(alongZ, loc.z, loc.x)), Vv = select(top, loc.z, P.y), dU = select(top, T, select(alongZ, S, T)), dV = select(top, S, vec3(0, 1, 0));
    const ch = select(top, float(1.12), float(0.46)), wob = A.h.sub(0.5).mul(0.09), row = floor(Vv.add(wob).div(ch)), bw = select(top, float(1.35), float(0.8)).mul(hash(row, float(3)).mul(0.5).add(0.8)), uu = U.add(wob).div(bw).add(hash(row, float(7))), cu = floor(uu), id = hash(cu, row).toVar();
    const fu = fract(uu).sub(0.5), fv = fract(Vv.add(wob).div(ch)).sub(0.5), du = abs(fu).negate().add(0.5).mul(bw), dv = abs(fv).negate().add(0.5).mul(ch), near = smoothstep(0.35, 0.06, fwidth(Vv).add(fwidth(U)).mul(0.5)).mul(on);
    const edge = min(du, dv).add(B.h.sub(0.5).mul(0.035)), joint = smoothstep(0.035, 0.006, edge).mul(near).toVar(), bev = smoothstep(0.085, 0.02, edge).mul(near), dir = select(du.lessThan(dv), dU.mul(select(fu.lessThan(0), float(-1), float(1))), dV.mul(select(fv.lessThan(0), float(-1), float(1))));
    g = g.sub(dir.mul(bev).mul(0.75)).add(dU.mul(id.sub(0.5)).add(dV.mul(hash(row, cu).sub(0.5))).mul(near).mul(0.16)) as V;
    col = col.mul(mix(float(1), id.mul(0.55).add(0.72), on)) as V; crack = max(crack, joint) as F;
  }
  const wear = max(fx.x, fx.z.mul(0.85).mul(smoothstep(0.25, 0.7, B.h.add(slow.sub(0.3).mul(0.5))))).toVar() as F;
  col = col.mul(rnd.mul(0.5).add(0.75)) as V;
  col = mix(col, rgb(L.light).mul(h.mul(0.5).add(0.72)), wear.mul(0.78)) as V;
  if (!L.glassy) rough = mix(rough, float(L.rough * 0.8), wear) as F;
  col = col.mul(crack.mul(0.8).oneMinus()) as V;
  let open = float(1) as F; if (mark) { const u = worn(col, rough, metal, { mark, slow, metal: name === 'iron', rubbed: 0.6, dirt: 0.7 }); col = u.base; rough = u.rough; metal = u.metal; open = u.open; }
  // Water runs down faces in streaks and lies in the hollows of floors.
  const run = (texture(M, vec2(P.x.add(P.z).mul(0.19), P.y.mul(0.012))) as unknown as V4).x, wet = mix(smoothstep(0.52, 0.34, h.mul(0.5).add(slow.mul(0.5))), smoothstep(0.5, 0.72, run), side).mul(wetness.mul(0.8).add(L.wet ?? 0).clamp(0, 1)).mul(wear.mul(0.7).oneMinus()).toVar();
  col = col.mul(wet.mul(0.5).oneMinus()) as V; rough = mix(rough, float(0.2), wet.mul(0.85)) as F;
  const lie = smoothstep(0.55, 0.9, up.add(B.h.sub(0.5).mul(0.35))).mul(settled).mul(smoothstep(0.35, 0.65, slow.mul(0.6).add(h.mul(0.5)))).mul(wet.oneMinus()).toVar();
  col = mix(col, (settledColor as unknown as V).mul(B.h.mul(0.3).add(0.8)), lie) as V; rough = mix(rough, float(0.95), lie) as F;
  const ao = fx.y.mul(crack.mul(0.6).oneMinus()).mul(h.mul(0.5).add(0.65).clamp(0, 1)).toVar() as F;
  const k = float(L.bump).mul(wet.mul(up.max(0)).mul(0.8).oneMinus()).mul(lie.mul(0.5).oneMinus()), t = g.sub(n.mul(dot(g, n)));
  m.colorNode = vec4(col.mul(fx.y.mul(0.6).add(0.4)).clamp(0, 1), 1); const N1 = normalize(n.sub(t.mul(k))).toVar(), dn = fwidth(N1); // Relief too fine for the pixel becomes roughness, not sparkle.
  m.roughnessNode = rough.mul(rough).add(dot(dn, dn).mul(0.35).min(0.5)).sqrt().clamp(0.14, 1); m.metalnessNode = metal.clamp(0, 1); m.aoNode = ao.mul(open).clamp(0.02, 1); m.normalNode = normalize(transformNormalToView(N1));
  m.name = `${solid ? 'solid' : 'skin'}:${name}${climb ? ':climb' : ''}`; return m;
}

const cache = new Map<string, Material>();
const get = (name: string, climb: boolean, solid: boolean) => { if (!LOOKS[name]) name = 'rock'; const key = `${name}|${climb}|${solid}`; let m = cache.get(key); if (!m) cache.set(key, m = build(name, climb, solid)); return m; };
/** Material for a Solid.skin, usable on any geometry that has normals (props too). Always shared. `climb` gives the paler worn tone of handled stone. */
export function skin(name = 'rock', climb = false): Material { return get(name, climb, false); }
/** Same surface for Stage's merged geometry, which carries the aFx and aLoc attributes. */
export function solidSkin(name = 'rock'): Material { return get(name, false, true); }
export const SKINS = Object.keys(LOOKS);
