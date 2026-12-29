import { IcosahedronGeometry, type BufferGeometry, type Group, type Mesh } from 'three/webgpu';
import { Build, block, clamp01, fbm, finish, lathe, merge, meshOf, mix, noise, place, range, ridged, shade, sheet, smooth, tube, weld, type P3, type Rand } from './core.ts';
import { flameGeo } from './fire.ts';

export interface RockOpt { /** Half extents in metres. */ size?: P3; /** Icosphere subdivision: triangles = 20 * (detail + 1)^2. */ detail?: number; /** Number of cleavage planes. */ cuts?: number; /** Roughness of broken faces, 0..1. */ rough?: number }
/** Cleaved rock centred on the origin. */
export function rockGeo(rand: Rand, o: RockOpt = {}): BufferGeometry {
  const [sx, sy, sz] = o.size ?? [1, 0.8, 1], rough = o.rough ?? 0.5, s = weld(new IcosahedronGeometry(1, o.detail ?? 11)), ox = rand() * 100, oy = rand() * 100, cuts: number[][] = [];
  for (let i = 0; i < (o.cuts ?? 13); i++) { const y = range(rand, -0.8, 0.95), a = i * 2.4 + rand(), r = Math.sqrt(1 - y * y); cuts.push([Math.cos(a) * r, y, Math.sin(a) * r, range(rand, 0.5, 0.86)]); }
  const p = s.pos; for (let i = 0; i < p.length; i += 3) {
    const x = p[i], y = p[i + 1], z = p[i + 2]; let r = 1; for (const [a, b, c, d] of cuts) { const k = x * a + y * b + z * c; if (k > 0.01) r = Math.min(r, d / k); }
    const step = Math.floor(ridged(x * 1.1 + ox, y * 0.8, z * 1.1 + oy, 2) * 5) / 5, crack = Math.max(0, 1 - Math.abs(noise(x * 1.7 + oy, y * 1.2 + ox, z * 1.7)) * 14);
    r *= 1 + rough * (fbm(x * 3 + ox, y * 3 + oy, z * 3, 4) * 0.3 + (step - 0.4) * 0.26 - crack * 0.13); p[i] = x * r * sx; p[i + 1] = y * r * sy; p[i + 2] = z * r * sz;
  }
  return finish(s, 0.55, 0.3 + rand() * 0.4);
}
/** Rock bedded in the ground: origin at ground level. */
export function rock(rand: Rand, o: RockOpt & { skin?: string } = {}): Mesh { const h = (o.size ?? [1, 0.8, 1])[1]; return meshOf(place(rockGeo(rand, o), 0, h * 0.45), o.skin ?? 'rock'); }
/** Rounded, chipped ball of true radius `r`, centred, so it can roll. */
export function boulderGeo(rand: Rand, o: { r?: number; detail?: number } = {}): BufferGeometry { const r = o.r ?? 1.5; const s = weld(new IcosahedronGeometry(1, o.detail ?? 14)), ox = rand() * 100, p = s.pos, dents = Array.from({ length: 16 }, () => { const y = range(rand, -1, 1), a = rand() * 6.283, q = Math.sqrt(1 - y * y); return [Math.cos(a) * q, y, Math.sin(a) * q, range(rand, 0.88, 0.97)]; });
  for (let i = 0; i < p.length; i += 3) { const x = p[i], y = p[i + 1], z = p[i + 2]; let q = 1; for (const [a, b, c, d] of dents) { const k = x * a + y * b + z * c; if (k > 0.1) q = Math.min(q, d / k); } const crack = Math.max(0, 1 - Math.abs(noise(x * 1.5 + ox, y * 1.5, z * 1.5)) * 11); q = r * (q + fbm(x * 4 + ox, y * 4, z * 4, 4) * 0.1 - crack * 0.09); p[i] = x * q; p[i + 1] = y * q; p[i + 2] = z * q; }
  return finish(s, 0.6, 0.3 + rand() * 0.4); }
export function boulder(rand: Rand, o: { r?: number; detail?: number; skin?: string } = {}): Mesh { return meshOf(boulderGeo(rand, o), o.skin ?? 'rock'); }

export interface SpireOpt { h?: number; r?: number; /** 0 blunt, 1 needle. */ taper?: number; /** Radial and vertical divisions. */ res?: [number, number]; /** Shift of the summit, in metres. */ lean?: number }
/** One pinnacle, base at the origin, riven into vertical slabs and ledges. */
export function spireGeo(rand: Rand, o: SpireOpt = {}): BufferGeometry {
  const h = o.h ?? 30, r = o.r ?? h * 0.16, taper = o.taper ?? 0.85, [nu, nv] = o.res ?? [72, 60], ox = rand() * 100, oz = rand() * 100, la = rand() * 6.283, lean = o.lean ?? h * 0.06 * rand(), faces = 5 + Math.floor(rand() * 4), jit = Array.from({ length: faces }, () => [rand(), rand(), rand()]);
  return finish(sheet(nu, nv, (u, v) => {
    const a = -u * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), y = Math.pow(v, 0.92), f = u * faces, i = Math.floor(f), t = f - i, j = jit[i % faces];
    // Each slab is a flat face that ends at its own ledge, so the outline steps in instead of tapering like a cone.
    const top = 0.35 + j[0] * 0.75, drop = smooth(top - 0.015, top + 0.02, y), low = 0.12 + j[2] * 0.3, drop2 = smooth(low - 0.012, low + 0.015, y), flat = Math.cos(Math.PI / faces) / Math.cos((t - 0.5) * 2 * Math.PI / faces), cleft = Math.exp(-Math.pow(Math.min(t, 1 - t) * 9, 2)) * (0.1 + j[1] * 0.22);
    const beds = Math.floor(ridged(c * 0.8 + ox, y * h / r * 0.5, s * 0.8 + oz, 2) * 4) / 4;
    let q = (1 - taper * Math.pow(y, 1.25)) * (flat * (0.8 + j[1] * 0.45) - cleft - drop * 0.42 * (0.5 + j[1]) - drop2 * 0.26 * (0.3 + j[0])) + 0.12 * Math.pow(1 - y, 5);
    q += ((beds - 0.4) * 0.3 + (ridged(c * 1.3 + ox, y * h / r * 0.3, s * 1.3 + oz, 4) - 0.35) * 0.36) * (1 - y * 0.7) + fbm(c * 4 + ox, y * h / r * 1.3, s * 4 + oz, 3) * 0.2 * (1 - y * 0.6); q = Math.max(q, 0.012) * r * (1 - smooth(0.93, 1, y) * 0.8);
    const b = lean * y * y + noise(y * 2.2 + ox, 3, oz) * r * 0.35 * y; return [c * q + Math.cos(la) * b, y * h + (y > 0.02 ? noise(c * 2 + ox, y * 6, s * 2 + oz) * h * 0.02 : 0), s * q + Math.sin(la) * b];
  }, { loop: true, cap1: true }), 0.5, 0.35 + rand() * 0.3);
}
/** Cluster of pinnacles, tallest first. `h` is the summit height. */
export function spire(rand: Rand, o: SpireOpt & { count?: number; skin?: string } = {}): Mesh {
  const h = o.h ?? 30, r = o.r ?? h * 0.16, n = o.count ?? 4, g: BufferGeometry[] = [spireGeo(rand, { ...o, h, r })]; let a = rand() * 6.283;
  for (let i = 1; i < n; i++) { a += 1.6 + rand() * 1.6; const k = range(rand, 0.35, 0.8), d = r * range(rand, 0.65, 1.15); g.push(place(spireGeo(rand, { h: h * k, r: r * range(rand, 0.4, 0.75), taper: o.taper, res: [48, 40] }), Math.cos(a) * d, 0, Math.sin(a) * d)); }
  return meshOf(merge(g), o.skin ?? 'rock');
}
/** Cliff wall facing -Z: `w` wide along X, `h` high, base at the origin. An open shell for backdrops; nothing behind it. */
export function cliff(rand: Rand, o: { w?: number; h?: number; depth?: number; /** Pinnacles along the rim, 0..1. */ jag?: number; res?: [number, number]; skin?: string } = {}): Mesh {
  const w = o.w ?? 60, h = o.h ?? 40, D = o.depth ?? h * 0.22, jag = o.jag ?? 0.5, [nu, nv] = o.res ?? [150, 70], ox = rand() * 100, col = h * 0.13;
  return meshOf(finish(sheet(nu, nv, (u, v) => {
    const x = (u - 0.5) * w, k = x / col + ox + noise(x / col * 0.4 + ox, 5, 2) * 2.4, i = Math.floor(k), t = k - i, e = (q: number) => Math.abs(Math.sin(i * 127.1 + q * 311.7 + ox) * 43758.5) % 1, top = h * (1 - jag * 0.45 * e(1) + jag * 0.2 * noise(x / col * 2.3, ox, 1)), y = v * top;
    const cleft = Math.exp(-Math.pow(Math.min(t, 1 - t) * 8, 2)), l1 = 0.25 + e(3) * 0.3, l2 = 0.6 + e(4) * 0.3, step = smooth(l1 - 0.01, l1 + 0.012, v) * (0.12 + e(5) * 0.2) + smooth(l2 - 0.01, l2 + 0.012, v) * (0.1 + e(6) * 0.25);
    const z = D * (step + v * 0.25 - e(2) * 0.4 + cleft * 0.55 - (ridged(x / col * 0.9, y / col * 0.16 + ox, 3, 4) - 0.4) * 0.6 - fbm(x / col * 2, y / col * 1.3, ox, 3) * 0.4 - noise(x / col * 0.33 + ox, y / col * 0.12, 8) * 1.3 - (Math.floor(ridged(x / col * 0.35 + ox, y / col * 0.55, 6, 2) * 4) / 4 - 0.4) * 0.45 - Math.pow(1 - v, 8) * 0.4); return [x, y, z];
  }), 0.5), o.skin ?? 'rock');
}

export interface DripOpt { len?: number; r?: number; count?: number; skin?: string }
/** One dripstone hanging from the origin to y = -len. */
export function dripGeo(rand: Rand, len = 3, r = len * 0.13): BufferGeometry {
  const ox = rand() * 100, k = range(rand, 0.6, 1.1), n = Math.max(12, Math.min(34, Math.round(len * 7))); const pts: P3[] = Array.from({ length: n + 1 }, (_, i) => { const t = i / n; return [noise(t * 2 + ox, 1, 0) * r * 0.9 * t, r * 0.6 * (1 - t) - len * t, noise(t * 2, ox, 4) * r * 0.9 * t]; });
  return tube(pts, t => r * (Math.pow(1 - t, k) * (0.86 + 0.16 * noise(t * len * 2.6 / r * 0.13, ox, 0) + 0.1 * Math.sin(t * len * 9 + ox)) + 0.5 * Math.pow(1 - t, 9)) + r * 0.02, 16, { shape: (a, t) => 1 + (ridged(Math.cos(a) * 1.4 + ox, t * 1.2, Math.sin(a) * 1.4, 3) - 0.35) * 0.75 * (1 - t * 0.6), crease: 0.6, tone: 0.3 + rand() * 0.4 });
}
/** Cluster hanging from the origin (put it on a ceiling). */
export function stalactite(rand: Rand, o: DripOpt = {}): Mesh { const len = o.len ?? 3, r = o.r ?? len * 0.13, n = o.count ?? 6, g = [dripGeo(rand, len, r)]; for (let i = 1; i < n; i++) { const a = i * 2.4 + rand(), d = r * range(rand, 0.9, 2.3), k = range(rand, 0.18, 0.62); g.push(place(dripGeo(rand, len * k, r * range(rand, 0.35, 0.75)), Math.cos(a) * d, 0, Math.sin(a) * d)); } g.push(place(rockGeo(rand, { size: [r * 2.5, r * 0.55, r * 2.5], detail: 7 }), 0, r * 0.15)); return meshOf(merge(g), o.skin ?? 'rock'); }
/** The same thing growing from the floor. */
export function stalagmite(rand: Rand, o: DripOpt = {}): Mesh { const m = stalactite(rand, o); place(m.geometry, 0, 0, 0, 0, Math.PI); return m; }

/** One six-sided crystal, base at origin, clean faces and an off-centre point. */
export function crystalGeo(rand: Rand, h = 2, r = h * 0.14): BufferGeometry {
  const n = 5 + Math.floor(rand() * 2), ra = Array.from({ length: n }, () => range(rand, 0.72, 1.15)), aa = ra.map((_, i) => -(i + range(rand, -0.25, 0.25)) / n * 6.283), tip: P3 = [range(rand, -0.5, 0.5) * r, h, range(rand, -0.5, 0.5) * r], sh = ra.map(() => range(rand, 0.62, 0.88)), oy = rand() * 50, N = 10;
  return finish(sheet(n * 3, N, (u, v) => { const f = u * n, i = Math.floor(f + 1e-6), t = f - i, j = (i + 1) % n, i0 = i % n, sv = v * 1.0, P = (q: number): P3 => { const s = sh[q], k = sv < s ? 1 - sv * 0.22 : (1 - s * 0.22) * (1 - (sv - s) / (1 - s)); return [Math.cos(aa[q]) * ra[q] * r * k, 0, Math.sin(aa[q]) * ra[q] * r * k]; }, a = P(i0), b = P(j), c = v < 0.98 ? noise(f * 2.1 + oy, v * h / r * 0.5, oy) * r * 0.09 : 0; return [mix(a[0], b[0], t) + tip[0] * v * v + c, v * h, mix(a[2], b[2], t) + tip[2] * v * v + c]; }, { loop: true, cap0: true, cap1: true }), 0.3, 0.35 + rand() * 0.5, 0.6);
}
/** Burst of ice blades thrust out of the ground. */
export function iceShard(rand: Rand, o: { h?: number; count?: number; /** 0 upright, 1 splayed. */ splay?: number; skin?: string } = {}): Mesh {
  const h = o.h ?? 3, n = o.count ?? 9, g: BufferGeometry[] = [], sp = o.splay ?? 0.5;
  for (let i = 0; i < n; i++) { const a = i * 2.4 + rand() * 0.8, q = i ? Math.sqrt(i / n) : 0, k = i ? range(rand, 0.25, 0.75) * (1.1 - q * 0.4) : 1; g.push(place(crystalGeo(rand, h * k, h * k * range(rand, 0.09, 0.16)), Math.cos(a) * q * h * 0.22, -h * 0.05, Math.sin(a) * q * h * 0.22, -a + Math.PI / 2, (q * 0.9 + (i ? 0.1 : 0.06)) * sp * (0.7 + rand() * 0.5))); }
  g.push(place(rockGeo(rand, { size: [h * 0.32, h * 0.09, h * 0.32], detail: 7 }), 0, 0)); return meshOf(merge(g), o.skin ?? 'ice');
}
/** Loose small stones as one geometry: gravel, coals. */
export function rubbleGeo(rand: Rand, r: number, size: number, count: number): BufferGeometry { return merge(Array.from({ length: count }, () => { const a = rand() * 6.283, d = r * Math.sqrt(rand()), k = size * range(rand, 0.5, 1.3); return place(rockGeo(rand, { size: [k, k * 0.7, k], detail: 1, cuts: 6 }), Math.cos(a) * d, k * 0.3, Math.sin(a) * d); })); }
/** Scatter of broken stone in a disc of radius `r`. */
export function rubble(rand: Rand, o: { r?: number; count?: number; size?: number; dressed?: boolean; skin?: string } = {}): Mesh {
  const R = o.r ?? 2, s = o.size ?? 0.35, g: BufferGeometry[] = []; for (let i = 0; i < (o.count ?? 22); i++) { const a = rand() * 6.283, d = R * Math.pow(rand(), 0.7), k = s * Math.pow(rand(), 1.6) * 1.7 + s * 0.15, x = Math.cos(a) * d, z = Math.sin(a) * d; g.push(o.dressed && rand() < 0.6 ? place(block(rand, k * 2, k * 1.1, k * 1.3, 0.8, 2), x, k * 0.4, z, rand() * 6, range(rand, -0.5, 0.5), range(rand, -0.4, 0.4)) : place(rockGeo(rand, { size: [k, k * 0.7, k], detail: k > s ? 5 : 3, cuts: 9 }), x, k * 0.35, z, rand() * 6)); }
  return meshOf(merge(g), o.skin ?? (o.dressed ? 'masonry' : 'rock'));
}

// --- architecture --------------------------------------------------------
export type ColumnStyle = 'fluted' | 'round' | 'cluster';
export interface ColumnOpt { h?: number; r?: number; style?: ColumnStyle; /** Weathering 0..1. */ wear?: number; /** Break the shaft off at this fraction of its height. */ broken?: number; /** Fallen drums beside a broken one. */ fallen?: boolean; skin?: string }
const RING: [number, number][] = [[1.02, 0], [1.42, 0.02], [1.5, 0.12], [1.48, 0.24], [1.36, 0.33], [1.18, 0.37], [1.16, 0.46], [1.3, 0.52], [1.33, 0.6], [1.24, 0.68], [1.04, 0.74]];
/** Outline of four stout shafts with four thin ones between them. */
const clusterR = (a: number) => { let q = 0.62; for (let i = 0; i < 8; i++) { const big = i % 2 === 0, R = big ? 0.4 : 0.17, D = big ? 0.68 : 0.78, d = a - i * Math.PI / 4, k = Math.sin(d) * D, c = Math.cos(d); if (c > 0 && Math.abs(k) < R) q = Math.max(q, D * c + Math.sqrt(R * R - k * k)); } return q; };
function shaft(rand: Rand, h: number, r: number, style: ColumnStyle, wear: number, broken: boolean): BufferGeometry {
  const ox = rand() * 100, fl = 16, nu = style === 'fluted' ? fl * 5 : style === 'cluster' ? 64 : 32, nv = Math.max(10, Math.min(30, Math.round(h / r * 1.7)));
  return finish(sheet(nu, nv, (u, v) => {
    const a = -u * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), y = v * h, wy = y / r; let q = style === 'cluster' ? clusterR(a) : style === 'fluted' ? 1 - 0.13 * Math.pow(Math.abs(Math.sin(a * fl / 2)), 0.7) : 1; q *= 1 - 0.13 * v * v;
    const joint = style === 'cluster' ? 0 : Math.max(0, 1 - Math.abs((wy / 2.6 + ox) % 1 - 0.5) * 34) * 0.05, bite = Math.max(0, ridged(c * 1.1 + ox, wy * 0.35, s * 1.1, 3) - 0.5) * wear * 0.9; q += -joint - bite + fbm(c * 3 + ox, wy * 1.3, s * 3, 3) * 0.05 * wear;
    let yy = y; if (broken) { const cut = (fbm(c * 1.3 + ox, 0, s * 1.3, 3) * 1.6 + c * 0.55 + 0.4 * Math.floor(ridged(c + ox, 2, s, 2) * 4) / 4) * r; yy = Math.min(y, h - r * 1.1 + cut + (v - 1) * r * 0.2); }
    return [c * q * r, yy, s * q * r];
  }, { loop: true, cap1: true }), 0.55, 0.5);
}
export function columnGeo(rand: Rand, o: ColumnOpt = {}): BufferGeometry {
  const h = o.h ?? 9, r = o.r ?? h * 0.065, st = o.style ?? 'fluted', wear = o.wear ?? 0.5, b = o.broken, g: BufferGeometry[] = [], ph = r * 0.55, ring = (flip: boolean) => { const l = lathe(RING.map(([a, y]) => [a * r, y * r]), 28, { crease: 0.6 }); return flip ? place(l, 0, 0, 0, 0, Math.PI) : l; };
  g.push(place(block(rand, r * 3.3, ph, r * 3.3, wear), 0, ph / 2), place(ring(false), 0, ph)); const y0 = ph + r * 0.7, top = r * 2.1;
  if (b) { const sh = (h - y0 - top) * b; g.push(place(shaft(rand, sh, r, st, wear, true), 0, y0)); if (o.fallen !== false) { let d = r * 3; for (let i = 0; i < 3; i++) { const l = r * range(rand, 1.4, 3), a = rand() * 6.283; g.push(place(shaft(rand, l, r * 0.95, st, wear + 0.3, true), Math.cos(a) * d, r * 0.82, Math.sin(a) * d, rand() * 6.283, Math.PI / 2)); d += r * 1.6; } } return merge(g); }
  g.push(place(shaft(rand, h - y0 - top, r, st, wear, false), 0, y0));
  // Capital: a flared bell with two rows of stiff curling leaves under a slab.
  const cy = h - top, bell = (t: number) => r * (0.9 + 0.75 * t * t * t); g.push(place(lathe([[r * 0.9, -0.06 * r], [r * 1.12, 0], [r * 1.12, 0.1 * r], ...Array.from({ length: 7 }, (_, i): [number, number] => [bell(i / 6), r * (0.16 + i / 6 * 1.5)])], 24), 0, cy));
  for (const [n, y1, hh, off] of [[8, 0.15, 0.85, 0], [8, 0.5, 1.15, 0.5]]) for (let i = 0; i < n; i++) { const a = (i + off) / n * 6.283; g.push(place(finish(sheet(6, 7, (u, v) => { const x = (u - 0.5) * 2, w = r * 0.42 * Math.sin(Math.PI * Math.min(1, 0.25 + v * 0.72)) * (1 + 0.12 * Math.sin(v * 22)), out = bell((y1 + v * hh) / 1.7) + r * (0.07 + 0.5 * Math.pow(v, 4) - Math.abs(x) * 0.12); return [-x * w, r * (y1 + hh * (v - 0.55 * Math.pow(Math.max(0, v - 0.7), 1.3))), out]; }), 0.8), 0, cy, 0, a)); }
  g.push(place(block(rand, r * 3.5, r * 0.42, r * 3.5, wear), 0, h - r * 0.21)); return merge(g);
}
/** Column from floor to `h`, or snapped with `broken`. Origin at the base. */
export function column(rand: Rand, o: ColumnOpt = {}): Mesh { return meshOf(columnGeo(rand, o), o.skin ?? 'marble'); }
export const brokenColumn = (rand: Rand, o: ColumnOpt = {}) => column(rand, { broken: 0.35 + rand() * 0.35, ...o });

export type ArchKind = 'pointed' | 'round';
/** Points of an arch from left springing to right, in XY, springing line at y = 0. `sharp` above 1 makes a pointed arch taller. */
export function archCurve(span: number, kind: ArchKind = 'pointed', n = 24, sharp = 1.15): [number, number][] {
  if (kind === 'round') return Array.from({ length: n + 1 }, (_, i) => { const a = Math.PI * (1 - i / n); return [Math.cos(a) * span / 2, Math.sin(a) * span / 2]; });
  const R = span * sharp, cx = R - span / 2, a1 = Math.acos(cx / R), l: [number, number][] = Array.from({ length: n / 2 + 1 }, (_, i) => { const a = Math.PI - a1 * i / (n / 2); return [cx + Math.cos(a) * R, Math.sin(a) * R]; }); return [...l, ...l.slice(0, -1).reverse().map(([x, y]): [number, number] => [-x, y])];
}
export interface ArchOpt { span?: number; /** Springing height. */ h?: number; depth?: number; /** Thickness of the ring and piers. */ thick?: number; kind?: ArchKind; piers?: 'blocks' | 'columns' | 'none'; /** Fraction of stones fallen from the crown, 0..1. */ ruin?: number; skin?: string }
/** Free-standing arch in the XY plane, opening along Z, origin between the piers at floor level. */
export function arch(rand: Rand, o: ArchOpt = {}): Mesh {
  const span = o.span ?? 5, h = o.h ?? 5, d = o.depth ?? 1.2, th = o.thick ?? span * 0.16, kind = o.kind ?? 'pointed', ruin = o.ruin ?? 0, g: BufferGeometry[] = [], n = Math.max(12, Math.round(span * 1.9 / th) * 2), c = archCurve(span + th, kind, n), gap = 0.5 + range(rand, -0.12, 0.12);
  for (let i = 0; i < n; i++) { const [x0, y0] = c[i], [x1, y1] = c[i + 1], u = (i + 0.5) / n; if (Math.abs(u - gap) < ruin / 2) continue; const len = Math.hypot(x1 - x0, y1 - y0), key = !ruin && kind === 'round' && Math.abs(u - 0.5) < 0.5 / n; g.push(place(block(rand, len * 0.985, th * (key ? 1.5 : range(rand, 0.95, 1.08)), d * range(rand, 0.95, 1.04), 0.45, 2), (x0 + x1) / 2, h + (y0 + y1) / 2, 0, 0, 0, Math.atan2(y1 - y0, x1 - x0))); }
  // Hood mould: a thin outer course that throws a hard shadow line.
  const oc = archCurve(span + th * 2.15, kind, n); for (const s of [-1, 1]) { const run = ruin ? oc.filter((_, i) => Math.abs(i / n - gap) > ruin / 2 && (i / n < gap) === (s < 0)) : s < 0 ? oc : []; if (run.length > 2) g.push(tube(run.map(([x, y]): P3 => [x, h + y, 0]), d * 0.56, 8, { flat: th * 0.2 / (d * 0.56) })); }
  for (const s of [-1, 1]) { const x = s * (span + th) / 2; if (o.piers === 'none') break; if (o.piers === 'columns') { g.push(place(columnGeo(rand, { h, r: th * 0.36, style: 'cluster' }), x)); continue; } let y = 0; g.push(place(block(rand, th * 1.5, th * 0.55, d * 1.3, 0.5), x, th * 0.27)); y = th * 0.5; while (y < h - 0.05) { const bh = Math.min(h - y, th * range(rand, 0.55, 0.85)); g.push(place(block(rand, th * range(rand, 0.96, 1.14), bh * 0.985, d * range(rand, 0.94, 1.08), 0.5, 2), x + range(rand, -0.02, 0.02) * th, y + bh / 2)); y += bh; } g.push(place(block(rand, th * 1.4, th * 0.28, d * 1.25, 0.4), x, h)); }
  return meshOf(merge(g), o.skin ?? 'masonry');
}
/** One ribbed vault bay, centred, on four clustered piers. Repeat at w and d intervals for a nave. */
export function vault(rand: Rand, o: { w?: number; d?: number; h?: number; /** Hole broken in the webbing, 0..1. */ ruin?: number; piers?: boolean; skin?: string } = {}): Mesh {
  const w = o.w ?? 8, d = o.d ?? 8, h = o.h ?? 9, ruin = o.ruin ?? 0, g: BufferGeometry[] = [], sharp = 1.05, rise = (t: number, s: number) => { const R = s * sharp, cx = R - s / 2, x = Math.min(Math.abs(t), s / 2); return Math.sqrt(Math.max(0, R * R - (x + cx) * (x + cx))); }, k = rise(0, w) / rise(0, d), Y = (x: number, z: number) => Math.max(rise(x, w), rise(z, d) * k), rr = Math.min(w, d) * 0.028, ox = rand() * 100, N = 38;
  const web = sheet(N, N, (u, v) => { const j = Math.sin(u * Math.PI) * Math.sin(v * Math.PI) * ruin * w * 0.02, x = (u - 0.5) * w + noise(u * 61, v * 61, ox) * j, z = (0.5 - v) * d + noise(u * 61, ox, v * 61) * j; return [x, h + Y(x, z) + fbm(x + ox, z, 0, 3) * 0.05, z]; }), hole = (i: number) => { const x = web.pos[i * 3], z = web.pos[i * 3 + 2]; return Math.hypot(x - w * 0.15, z + d * 0.1) + noise(x * 0.9 + ox, z * 0.9, 2) * 1.6 < ruin * w * 0.5; }, idx: number[] = [];
  for (let i = 0; i < web.idx.length; i += 3) if (!ruin || !hole(web.idx[i])) idx.push(web.idx[i], web.idx[i + 1], web.idx[i + 2]); const n0 = web.pos.length / 3, up = web.pos.map((q, i) => i % 3 === 1 ? q + 0.35 : q); g.push(finish({ pos: [...web.pos, ...up], idx: [...idx, ...idx.flatMap((_, i) => i % 3 ? [] : [idx[i] + n0, idx[i + 2] + n0, idx[i + 1] + n0])] }, 0.35, 0.35));
  const rib = (f: (t: number) => [number, number], r: number) => { const p: P3[] = Array.from({ length: 33 }, (_, i) => { const [x, z] = f(i / 32); return [x, h + Y(x, z) - r * 0.6, z]; }); g.push(tube(p, r, 8, { shape: a => 0.8 + 0.35 * Math.abs(Math.cos(a * 2)), crease: 0.5, tone: 0.65 })); };
  const X = w / 2, Z = d / 2; for (const s of [-1, 1]) { rib(t => [(t - 0.5) * w, s * Z], rr * 1.5); rib(t => [s * X, (t - 0.5) * d], rr * 1.5); rib(t => [(t - 0.5) * w, s * (t - 0.5) * d], rr); }
  g.push(place(rockGeo(rand, { size: [rr * 3, rr * 2.4, rr * 3], detail: 7, rough: 0.8 }), 0, h + Y(0, 0) - rr * 2.2)); if (o.piers !== false) for (const x of [-X, X]) for (const z of [-Z, Z]) g.push(place(columnGeo(rand, { h: h + 0.1, r: Math.min(w, d) * 0.058, style: 'cluster' }), x, 0, z));
  return meshOf(merge(g), o.skin ?? 'masonry');
}
/** Bar following a curve in XY, rectangular-ish with a moulded nose, `d` deep in Z. */
const bar = (p: [number, number][], r: number, d: number, tn = 0.5) => tube(p.map(([x, y]): P3 => [x, y, 0]), d, 8, { flat: r / d, shape: a => 0.82 + 0.25 * Math.abs(Math.sin(a * 2)), crease: 0.45, tone: tn });
const circle = (x: number, y: number, r: number, n = 28, a0 = 0, a1 = Math.PI * 2): [number, number][] => Array.from({ length: n + 1 }, (_, i) => { const a = mix(a0, a1, i / n); return [x + Math.cos(a) * r, y + Math.sin(a) * r]; });
/** Tall traceried window in XY facing -Z, sill at the origin. `glow` adds burning panes behind the tracery. */
export function gothicWindow(rand: Rand, o: { w?: number; h?: number; /** Lancets: 1, 2 or 4. */ lights?: number; glow?: boolean; /** Surrounding wall margin, 0 for none. */ wall?: number; ruin?: number; skin?: string } = {}): Group {
  const w = o.w ?? 3, h = o.h ?? 8, n = o.lights ?? 2, d = w * 0.1, r = w * 0.03, g: BufferGeometry[] = [], sp = h - w * 0.98, b = new Build(), ruin = o.ruin ?? 0;
  const leg = (c: [number, number][], y: number, y0 = 0): [number, number][] => [[c[0][0], y0], [c[0][0], (y + y0) / 2], ...c.map(([x, q]): [number, number] => [x, y + q]), [c[c.length - 1][0], (y + y0) / 2], [c[c.length - 1][0], y0]];
  for (const [k, q] of [[1.12, 2.4], [1.0, 1.5]]) g.push(place(bar(leg(archCurve(w * k), sp), r * q, d * q * 0.55), 0, 0, (1 - q) * d * 0.15));
  const light = (cx: number, lw: number, top: number) => { const s = top - lw * 0.95; g.push(bar(leg(archCurve(lw).map(([x, y]) => [x + cx, y]), s), r * 0.95, d * 0.5)); for (const q of [-1, 1]) g.push(bar(circle(cx + q * lw * 0.2, s + lw * 0.25, lw * 0.26, 10, q > 0 ? -1.2 : Math.PI - 1.1, q > 0 ? 1.4 : Math.PI + 1.2), r * 0.55, d * 0.3)); };
  const foil = (x: number, y: number, q: number, m: number) => { g.push(bar(circle(x, y, q), r * 0.95, d * 0.5)); for (let i = 0; i < m; i++) { if (rand() < ruin * 0.5) continue; const a = i / m * 6.283 + Math.PI / 2; g.push(bar(circle(x + Math.cos(a) * q * 0.52, y + Math.sin(a) * q * 0.52, q * 0.4, 14, a - 2.2, a + 2.2), r * 0.6, d * 0.33)); } };
  if (n === 1) light(0, w * 0.86, sp + w * 0.7); else { const top = sp + w * 0.12; for (const s of [-1, 1]) { if (n === 4) { for (const q of [-1, 1]) light(s * w * 0.25 + q * w * 0.12, w * 0.23, top - w * 0.22); foil(s * w * 0.25, top - w * 0.16, w * 0.085, 3); } light(s * w * 0.25, w * 0.47, top); } foil(0, sp + w * 0.42, w * 0.235, 6); }
  g.push(place(block(rand, w * 1.35, w * 0.12, d * 4, 0.4), 0, -w * 0.05)); for (let y = sp / 4; y < sp - 0.2; y += sp / 4) g.push(place(block(rand, w, r * 0.9, r * 0.9, 0.2, 1), 0, y));
  if (o.wall) { const W = w * 0.56 + o.wall, H = h + o.wall, a = leg(archCurve(w * 1.12, 'pointed', 40), sp), m = a.length - 1, z = d * 0.9; g.push(finish(sheet(m, 5, (u, v) => { const i = Math.round(u * m), [x, y] = a[i], t = i / m, e: [number, number] = i < 2 ? [-W, y] : i > m - 2 ? [W, y] : t < 0.36 ? [-W, mix(a[1][1], H, smooth(0, 0.36, t))] : t > 0.64 ? [W, mix(a[1][1], H, smooth(1, 0.64, t))] : [mix(-W, W, (t - 0.36) / 0.28), H], q = clamp01((v * 5 - 1) / 4); return v === 0 ? [x, y, d * 0.2] : [mix(x, e[0], q), mix(y, e[1], q), -z + noise(x * 2 + v * 4, y, 1) * 0.04]; }), 0.4)); }
  b.add(o.skin ?? 'masonry', merge(g)); if (o.glow) { const R = w * 1.15, top = Math.sqrt(R * R - (R - w / 2) ** 2); b.add('window', shade(finish(sheet(8, 20, (u, v) => { const y = v * (sp + top) * 0.995, e = y < sp ? w / 2 : Math.sqrt(R * R - (y - sp) ** 2) - R + w / 2; return [(u * 2 - 1) * e, y, d * 0.6]; }), 0.4, 0.55, 0), (x, y) => (0.25 + 0.75 * clamp01(1 - y / h)) * (0.65 + noise(x * 2, y * 1.3, 0) * 0.6))); } return b.done();
}
/** Coursed wall in XY facing -Z, base at the origin. `ruin` breaks the top. */
export function ruinWall(rand: Rand, o: { w?: number; h?: number; d?: number; stone?: number; ruin?: number; skin?: string } = {}): Mesh {
  const w = o.w ?? 6, h = o.h ?? 4, d = o.d ?? 0.8, s = o.stone ?? 0.55, ruin = o.ruin ?? 0.5, g: BufferGeometry[] = [], ox = rand() * 100, rows = Math.max(1, Math.round(h / s)); for (let j = 0; j < rows; j++) { const y = (j + 0.5) * h / rows; let x = -w / 2; while (x < w / 2 - 0.05) { const l = Math.min(w / 2 - x, s * range(rand, 1.1, 2.4)), lim = h * (1 - ruin * clamp01(0.35 + noise((x + l / 2) / w * 3 + ox, 1, 1) * 1.3)); if (y < lim) g.push(place(block(rand, l, h / rows * 1.01, d * range(rand, 0.93, 1.05), 0.55, 2), x + l / 2, y, 0, range(rand, -0.02, 0.02))); x += l; } } return meshOf(merge(g), o.skin ?? 'masonry');
}
/** Stone slab tomb. The lid is `userData.lid`, a child you can move: `open` 0..1 slides and tips it. `fire` lights the inside. */
export function tomb(rand: Rand, o: { l?: number; w?: number; h?: number; open?: number; fire?: boolean; /** A shrouded figure carved on the lid. */ effigy?: BufferGeometry; skin?: string } = {}): Group {
  const l = o.l ?? 2.6, w = o.w ?? 1.25, h = o.h ?? 1.05, t = w * 0.13, sk = o.skin ?? 'masonry', b = new Build(), open = o.open ?? 0.3, fr: BufferGeometry[] = [];
  fr.push(place(block(rand, w * 1.28, h * 0.16, l * 1.12, 0.5), 0, h * 0.08), place(block(rand, w * 1.14, h * 0.12, l * 1.05, 0.5), 0, h * 0.21)); const y = h * 0.26, hh = h - y;
  for (const s of [-1, 1]) {
    fr.push(place(block(rand, t, hh, l, 0.5), s * (w - t) / 2, y + hh / 2), place(block(rand, w - t * 1.6, hh, t, 0.5), 0, y + hh / 2, s * (l - t) / 2)); const n = Math.max(3, Math.round(l / 0.62)), pw = (l * 0.94) / n;
    for (let i = 0; i < n; i++) { const c = archCurve(pw * 0.72, 'pointed', 10), a: [number, number][] = [[c[0][0], 0], ...c.map(([x, q]): [number, number] => [x, hh * 0.42 + q]), [c[10][0], 0]]; fr.push(place(tube(a.map(([x, q]): P3 => [x, q, 0]), 0.035 * w, 5), s * w / 2, y + hh * 0.08, (i - (n - 1) / 2) * pw, Math.PI / 2)); }
    for (const e of [-1, 1]) fr.push(place(block(rand, t * 1.3, hh * 1.02, t * 1.3, 0.5, 2), s * w * 0.49, y + hh / 2, e * l * 0.49));
  }
  b.add(sk, ...fr); b.add('void', place(finish(sheet(2, 2, (u, v) => [(u - 0.5) * (w - t), 0, (0.5 - v) * (l - t)]), 0.5), 0, y + hh * 0.12));
  if (o.fire) b.add('flame', ...Array.from({ length: 6 }, (_, i) => flameGeo(rand, { w: w * 0.75, h: h * range(rand, 1.2, 1.9), at: [range(rand, -0.15, 0.15) * w, y + hh * 0.15, ((i + 0.5) / 6 - 0.5) * l * 0.75], cards: 1 }))).add('ember', place(rubbleGeo(rand, l * 0.3, 0.07, 26), 0, y + hh * 0.13, 0, 0, 0, 0, [w / l * 1.1, 1, 1.2]));
  const lh = h * 0.17, lid = new Build().add(sk, place(block(rand, w * 1.16, lh, l * 1.07, 0.55, 3), 0, lh / 2), o.effigy ? place(o.effigy, 0, lh * 1.05) : place(block(rand, w * 0.7, lh * 1.4, l * 0.86, 0.6), 0, lh * 1.2)).done(), pose = (k: number) => { lid.position.set(k * w * 0.62, h + 0.005 - k * h * 0.12, k * l * 0.05); lid.rotation.set(0, k * 0.22, -k * 0.42); }; pose(open); lid.userData.live = true;
  b.child(lid); const g = b.done(); g.userData.lid = lid; g.userData.open = pose; g.userData.mouth = [0, y + hh * 0.2, 0]; return g;
}
