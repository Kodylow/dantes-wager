import { BufferAttribute, BufferGeometry, Float32BufferAttribute, Uint16BufferAttribute, Vector3 } from 'three/webgpu';
import { noise3, sculpt, type Blob, type BoneDef, type Tufts } from '../sculpt.ts';

/** Parts that are cut and forged rather than modelled: horns, teeth, wing skin, gaffs. They join the clay in one mesh, so that a devil is one draw. */
type P3 = [number, number, number];
export const lin = (c: number): P3 => [((c >> 16) & 255) / 255, ((c >> 8) & 255) / 255, (c & 255) / 255].map(v => v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4) as P3;
/** Glow kinds, stored per vertex: none, eye, inside of the mouth, edge of the hook, thin skin that lets light through. */
export const LIT = { none: 0, eye: 1, edge: 2, thin: 3 } as const;
type W = [number, number][];
export class Forge {
  pos: number[] = []; nor: number[] = []; tone: number[] = []; si: number[] = []; sw: number[] = []; lit: number[] = []; rip: number[] = []; idx: number[] = []; private id: Map<string, number>;
  constructor(bones: BoneDef[]) { this.id = new Map(bones.map((b, i) => [b.name, i])); }
  b(n: string) { const i = this.id.get(n); if (i === undefined) throw new Error(`no bone ${n}`); return i; }
  vert(p: Vector3, n: Vector3, c: P3, w: W, lit: number = 0, rip = 0) { this.rip.push(rip); this.pos.push(p.x, p.y, p.z); this.nor.push(n.x, n.y, n.z); this.tone.push(...c); const s = w.reduce((a, q) => a + q[1], 0) || 1; for (let i = 0; i < 4; i++) { this.si.push(w[i]?.[0] ?? 0); this.sw.push((w[i]?.[1] ?? 0) / s); } this.lit.push(lit); return this.pos.length / 3 - 1; }
  /** Take in a finished sculpture that uses the same bones. */
  clay(g: BufferGeometry) { const o = this.pos.length / 3, A = (n: string) => g.getAttribute(n).array, push = (t: number[], a: ArrayLike<number>) => { for (let i = 0; i < a.length; i++) t.push(a[i]); }; push(this.pos, A('position')); push(this.nor, A('normal')); push(this.tone, A('tone')); push(this.si, A('skinIndex')); push(this.sw, A('skinWeight')); const n = g.getAttribute('position').count; for (let i = 0; i < n; i++) { this.lit.push(0); this.rip.push(0); } for (const i of g.index!.array) this.idx.push(i + o); g.dispose(); }
  /** A tapering tube through `pts`. `w(t)` gives its bones along the way; `ridge` rings it like horn. */
  tube(pts: P3[], r: (t: number) => number, c: (t: number) => P3, w: (t: number) => W, o: { sides?: number; seg?: number; ridge?: number; rings?: number; lit?: (t: number) => number; flat?: number } = {}) {
    const S = o.sides ?? 6, N = o.seg ?? pts.length * 3, P = pts.map(p => new Vector3(...p)), at = (t: number) => { const f = t * (P.length - 1), i = Math.min(P.length - 2, Math.floor(f)), u = f - i, a = P[Math.max(0, i - 1)], b = P[i], q = P[i + 1], d = P[Math.min(P.length - 1, i + 2)]; return new Vector3(...(['x', 'y', 'z'] as const).map(k => 0.5 * (2 * b[k] + (q[k] - a[k]) * u + (2 * a[k] - 5 * b[k] + 4 * q[k] - d[k]) * u * u + (3 * b[k] - a[k] - 3 * q[k] + d[k]) * u ** 3)) as P3); };
    let up = new Vector3(0.31, 0.9, 0.3); const base = this.pos.length / 3;
    for (let i = 0; i <= N; i++) { const t = i / N, p = at(t), T = at(Math.min(1, t + 0.01)).sub(at(Math.max(0, t - 0.01))).normalize(), s = new Vector3().crossVectors(T, up).normalize(), v = new Vector3().crossVectors(s, T).normalize(); up = v; const R = r(t) * (1 + (o.ridge ?? 0) * Math.abs(Math.sin(t * Math.PI * (o.rings ?? 12)))); for (let k = 0; k < S; k++) { const a = k / S * Math.PI * 2, n = s.clone().multiplyScalar(Math.cos(a)).addScaledVector(v, Math.sin(a) * (o.flat ?? 1)); this.vert(p.clone().addScaledVector(n, R), n.normalize(), c(t), w(t), o.lit?.(t) ?? 0); } }
    for (let i = 0; i < N; i++) for (let k = 0; k < S; k++) { const a = base + i * S + k, b = base + i * S + (k + 1) % S; this.idx.push(a, b, a + S, b, b + S, a + S); }
  }
  ball(p: P3, r: number, c: P3, w: W, lit = 0, flat: P3 = [1, 1, 1]) { const base = this.pos.length / 3; for (let i = 0; i <= 4; i++) for (let k = 0; k < 7; k++) { const a = i / 4 * Math.PI, b = k / 7 * Math.PI * 2, n = new Vector3(Math.sin(a) * Math.cos(b), Math.cos(a), Math.sin(a) * Math.sin(b)); this.vert(new Vector3(p[0] + n.x * r * flat[0], p[1] + n.y * r * flat[1], p[2] + n.z * r * flat[2]), n, c, w, lit); } for (let i = 0; i < 4; i++) for (let k = 0; k < 7; k++) { const a = base + i * 7 + k, b = base + i * 7 + (k + 1) % 7; this.idx.push(a, b, a + 7, b, b + 7, a + 7); } }
  spike(a: P3, b: P3, r: number, c: P3, w: W, lit = 0) { this.tube([a, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], b], t => r * (1 - t * 0.96), () => c, () => w, { sides: 5, seg: 3, lit: () => lit }); }
  /** A skin stretched over a grid of points. `torn` is how far gone it is, 0 whole to 1: the hide burns the holes. */
  sheet(nu: number, nv: number, p: (u: number, v: number) => Vector3, c: (u: number, v: number) => P3, w: (u: number, v: number) => W, torn: (u: number, v: number) => number) {
    const base = this.pos.length / 3, e = 0.01; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const u = i / nu, v = j / nv, n = new Vector3().crossVectors(p(Math.min(1, u + e), v).sub(p(Math.max(0, u - e), v)), p(u, Math.min(1, v + e)).sub(p(u, Math.max(0, v - e)))).normalize(); if (n.z < 0) n.negate(); this.vert(p(u, v), n, c(u, v), w(u, v), LIT.thin, torn(u, v)); }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = base + j * (nu + 1) + i, b = a + 1, d = a + nu + 1; this.idx.push(a, b, d, b, d + 1, d); }
  }
  done(): BufferGeometry { const g = new BufferGeometry(), F = (n: string, a: number[], k: number) => g.setAttribute(n, new Float32BufferAttribute(a, k)); F('position', this.pos, 3); F('normal', this.nor, 3); F('tone', this.tone, 3); F('lit', this.lit, 1); F('rip', this.rip, 1); F('skinWeight', this.sw, 4); g.setAttribute('skinIndex', new Uint16BufferAttribute(this.si, 4)); g.setIndex(new BufferAttribute(new Uint32Array(this.idx), 1)); return g; }
}

export type Head = 'goat' | 'boar' | 'hound' | 'bat' | 'drake';
export interface Make {
  head: Head; /** Metres to the crown, about. */ scale: number; /** Thickness of trunk and limb. */ girth: number; /** Length of arm. */ arm: number; /** Curve of the back. */ hunch: number; belly: number;
  /** Reach of the wing, and how much of it hell has eaten. */ wing: number; torn: number; hide: number; skin: number; horn: 'ram' | 'lyre' | 'spear' | 'stub' | 'crown' | 'broken'; mane: number; tail: number; gaff: number; hook: number;
}
export const sides = [-1, 1] as const, LR = (s: number) => s < 0 ? 'L' : 'R';
/** Bones, at rest: standing on hooves, arms held off the flanks so that the clay does not join them, wings spread wide. */
export function bones(m: Make): BoneDef[] {
  const h = m.hunch, a = m.arm, w = m.wing, B: BoneDef[] = [
    { name: 'hips', at: [0, 0.98, 0.05] }, { name: 'spine', at: [0, 1.17, 0.05 + h * 0.3], parent: 'hips' }, { name: 'chest', at: [0, 1.4, 0.03 + h * 0.4], parent: 'spine' }, { name: 'neck', at: [0, 1.6, -0.06 + h * 0.1], parent: 'chest' }, { name: 'head', at: [0, 1.72, -0.18], parent: 'neck' }, { name: 'jaw', at: [0, 1.69, -0.2], parent: 'head' }, { name: 'tongue', at: [0, 1.655, -0.27], parent: 'jaw' },
    { name: 't1', at: [0, 0.98, 0.16], parent: 'hips' }, { name: 't2', at: [0, 0.8, 0.16 + 0.3 * m.tail], parent: 't1' }, { name: 't3', at: [0, 0.62, 0.16 + 0.62 * m.tail], parent: 't2' }, { name: 't4', at: [0, 0.6, 0.16 + 0.95 * m.tail], parent: 't3' }, { name: 'gaff', at: [0, 1.2, -0.6] },
  ];
  for (const s of sides) { const q = LR(s), g = 0.17 + m.girth * 0.05; B.push(
    { name: `arm${q}`, at: [s * g, 1.52, 0.02 + h * 0.3], parent: 'chest' }, { name: `fore${q}`, at: [s * (g + 0.2 * a), 1.52 - 0.24 * a, 0.06 + h * 0.3], parent: `arm${q}` }, { name: `hand${q}`, at: [s * (g + 0.42 * a), 1.52 - 0.46 * a, -0.02 + h * 0.3], parent: `fore${q}` },
    { name: `thigh${q}`, at: [s * 0.11, 0.95, 0.05], parent: 'hips' }, { name: `shin${q}`, at: [s * 0.14, 0.59, -0.12], parent: `thigh${q}` }, { name: `foot${q}`, at: [s * 0.13, 0.3, 0.15], parent: `shin${q}` },
    { name: `w1${q}`, at: [s * 0.09, 1.5, 0.13 + h * 0.4], parent: 'chest' }, { name: `w2${q}`, at: [s * 0.52 * w, 1.5 + 0.42 * w, 0.24], parent: `w1${q}` }); const W: P3 = [s * 1.0 * w, 1.5 + 0.62 * w, 0.18]; for (let i = 1; i < 5; i++) B.push({ name: `f${i}${q}`, at: W, parent: `w2${q}` }); }
  return B;
}
/** Tips of the wing's four fingers, at rest. */
export const tip = (m: Make, s: number, i: number): P3 => { const w = m.wing, [x, y, z] = ([[2.25, 0.86, 0.12], [2.3, 0.02, 0.16], [1.78, -0.62, 0.2], [1.05, -0.86, 0.24]] as P3[])[i - 1]; return [s * x * w, 1.5 + y * w, z]; };

function headClay(m: Make): { blobs: Blob[]; relief: (x: number, y: number, z: number) => number } {
  const H: P3 = [0, 1.72, -0.18], at = (x: number, y: number, z: number): P3 => [H[0] + x, H[1] + y, H[2] + z], o: Blob[] = [], add = (bone: string, a: P3, b: P3, ra: number, rb: number, k = 0.04, e: Partial<Blob> = {}) => o.push({ bone, a, b, ra, rb, k, ...e }), two = (f: (s: number) => void) => sides.forEach(f);
  const long = { goat: 0.27, boar: 0.25, hound: 0.25, bat: 0.12, drake: 0.33 }[m.head], drop = { goat: 0.1, boar: 0.06, hound: 0.05, bat: 0.05, drake: 0.05 }[m.head], fat = { goat: 0.052, boar: 0.068, hound: 0.045, bat: 0.055, drake: 0.045 }[m.head], dark = 0x1a0c0a;
  add('head', at(0, 0.035, 0.05), at(0, 0.03, -0.03), 0.098, 0.088, 0.05); add('neck', at(0, 0, 0.06), at(0, -0.16, 0.16), 0.085, 0.1, 0.06);
  add('head', at(0, 0.005, -0.05), at(0, -drop, -long), 0.07, fat, 0.05, { flat: m.head === 'boar' ? [1.1, 1, 1] : [0.85, 1, 1] });
  two(s => { add('head', at(s * 0.015, 0.07, -0.09), at(s * 0.095, 0.055, -0.035), 0.022, 0.024, 0.02); add('head', at(s * 0.07, -0.02, -0.05), at(s * 0.045, -drop * 0.6 - 0.01, -long * 0.6), 0.04, 0.03, 0.03); o.push({ bone: 'head', a: at(s * 0.07, 0.027, -0.095), ra: 0.024, k: 0.012, cut: true }); });
  // The jaw hangs a little at rest, so that there is a mouth to shut.
  const jy = -0.075, jl = long * 0.9, tilt = 0.075; two(s => add('jaw', at(s * 0.055, jy + 0.02, -0.01), at(s * 0.02, jy - drop * 0.7 - tilt, -jl), 0.032, 0.02, 0.014, { tint: m.hide })); add('jaw', at(0, jy - 0.025, -0.06), at(0, jy - drop * 0.7 - tilt - 0.005, -jl), 0.032, 0.024, 0.014);
  o.push({ bone: 'head', a: at(0, -0.055, -0.06), b: at(0, -drop - 0.045, -long * 0.9), ra: 0.02, rb: 0.022, k: 0.012, cut: true, tint: dark });
  if (m.head === 'boar') { add('head', at(0, -drop + 0.005, -long - 0.02), at(0, -drop + 0.005, -long - 0.045), 0.062, 0.058, 0.012, { flat: [1.1, 0.95, 0.5] }); two(s => { o.push({ bone: 'head', a: at(s * 0.028, -drop + 0.01, -long - 0.085), ra: 0.016, k: 0.008, cut: true }); add('head', at(s * 0.09, 0.0, 0.02), at(s * 0.1, -0.06, 0.02), 0.05, 0.045, 0.05); }); }
  if (m.head === 'goat') { add('head', at(0, 0.05, -0.08), at(0, -drop * 0.5 + 0.045, -long * 0.6), 0.04, 0.032, 0.03); two(s => o.push({ bone: 'head', a: at(s * 0.03, -drop + 0.008, -long - 0.04), ra: 0.012, k: 0.01, cut: true })); }
  if (m.head === 'hound') { add('head', at(0, -drop + 0.018, -long - 0.02), at(0, -drop + 0.012, -long - 0.03), 0.03, 0.026, 0.02); two(s => add('head', at(s * 0.035, -drop * 0.7 - 0.02, -long * 0.55), at(s * 0.03, -drop - 0.03, -long * 0.95), 0.028, 0.022, 0.02)); }
  if (m.head === 'bat') { add('head', at(0, -0.01, -long - 0.02), at(0, 0.055, -long + 0.015), 0.026, 0.012, 0.012, { flat: [1.5, 1, 0.5] }); two(s => { add('head', at(s * 0.045, -0.02, -long + 0.02), at(s * 0.06, 0.01, -long + 0.05), 0.02, 0.012, 0.012); add('head', at(s * 0.09, -0.01, 0.0), at(s * 0.08, -0.05, -0.03), 0.035, 0.03, 0.04); }); }
  if (m.head === 'drake') { add('head', at(0, -drop + 0.03, -long * 0.96), at(0, -drop + 0.005, -long - 0.02), 0.04, 0.025, 0.02); two(s => { add('head', at(s * 0.055, 0.075, -0.03), at(s * 0.085, 0.12, 0.09), 0.022, 0.008, 0.02); add('head', at(s * 0.07, -0.02, 0.02), at(s * 0.11, -0.03, 0.12), 0.025, 0.007, 0.02); o.push({ bone: 'head', a: at(s * 0.032, -drop + 0.03, -long - 0.03), ra: 0.01, k: 0.01, cut: true }); }); }
  const seed = m.scale * 40; return { blobs: o, relief: (x, y, z) => noise3(x * 26 + seed, y * 26, z * 26) * 0.0045 + Math.max(0, Math.sin((z * 1.0 + y * 0.5) * 95)) * 0.0045 * (z < H[2] - 0.1 && y > H[1] - drop - 0.04 ? 1 : 0.25) };
}
function bodyClay(m: Make): { blobs: Blob[]; relief: (x: number, y: number, z: number) => number } {
  const g = m.girth, hz = m.hunch, a = m.arm, o: Blob[] = [], add = (bone: string, p: P3, q: P3, ra: number, rb: number, k = 0.07, flat?: P3) => o.push({ bone, a: p, b: q, ra, rb, k, flat });
  // Trunk: keel of ribs, sucked-in waist, or the belly of the one who eats.
  add('hips', [-0.06, 0.97, 0.06], [0.06, 0.97, 0.06], 0.115 * g, 0.115 * g, 0.08); add('spine', [0, 1.02, 0.05 + hz * 0.1], [0, 1.24, 0.05 + hz * 0.32], 0.095 * g, 0.1 * g, 0.08); if (m.belly) add('spine', [0, 1.1, -0.04], [0, 1.18, -0.05], 0.17 * m.belly * g, 0.15 * m.belly * g, 0.1);
  add('chest', [0, 1.3, 0.04 + hz * 0.35], [0, 1.47, 0.02 + hz * 0.38], 0.145 * g, 0.155 * g, 0.09, [1.12, 1, 0.92]); add('chest', [0, 1.28, -0.09], [0, 1.45, -0.11], 0.04, 0.05, 0.07); add('chest', [0, 1.36, 0.14 + hz * 0.4], [0, 1.58, 0.1 + hz * 0.35], 0.06 * g, 0.07 * g, 0.08);
  add('neck', [0, 1.53, 0.01 + hz * 0.25], [0, 1.68, -0.11], 0.09 * g, 0.075 * g, 0.08);
  for (const s of sides) {
    const q = LR(s), x = 0.17 + g * 0.05;
    add('chest', [s * 0.04, 1.44, -0.08], [s * x * 0.8, 1.48, -0.05], 0.06 * g, 0.055 * g, 0.05); add('chest', [s * 0.05, 1.52, 0.11 + hz * 0.36], [s * x * 0.95, 1.55, 0.06 + hz * 0.3], 0.055 * g, 0.06 * g, 0.06);
    const Z = hz * 0.3, E: P3 = [s * (x + 0.2 * a), 1.52 - 0.24 * a, 0.06 + Z], D: P3 = [s * (x + 0.42 * a), 1.52 - 0.46 * a, -0.02 + Z], on = (t: number, dz = 0): P3 => [E[0] + (D[0] - E[0]) * t, E[1] + (D[1] - E[1]) * t, E[2] + (D[2] - E[2]) * t + dz];
    add(`arm${q}`, [s * x, 1.52, 0.02 + Z], [s * (x + 0.07 * a), 1.52 - 0.09 * a, 0.03 + Z], 0.074 * g, 0.064 * g, 0.06); add(`arm${q}`, [s * (x + 0.07 * a), 1.52 - 0.09 * a, 0.02 + Z], E, 0.052 * g, 0.037 * g, 0.05);
    add(`fore${q}`, on(0.02), on(0.4), 0.042 * g, 0.044 * g, 0.04); add(`fore${q}`, on(0.4), on(0.97), 0.039 * g, 0.026 * g, 0.04);
    // Fists, closed round the shaft, which lies along Z.
    add(`hand${q}`, on(1.12, -0.03), on(1.12, 0.03), 0.04, 0.04, 0.025); for (const f of [-0.045, -0.015, 0.015, 0.045]) add(`hand${q}`, on(1.24, f), [on(1.24)[0] - s * 0.035, on(1.24)[1] - 0.025, on(1.24, f)[2]], 0.0165, 0.015, 0.012);
    // Goat's legs: heavy haunch, knee forward, hock back, hoof.
    add(`thigh${q}`, [s * 0.11, 0.93, 0.07], [s * 0.145, 0.76, -0.03], 0.115 * g, 0.092 * g, 0.07); add(`thigh${q}`, [s * 0.145, 0.76, -0.03], [s * 0.14, 0.6, -0.11], 0.082 * g, 0.056 * g, 0.05); add(`shin${q}`, [s * 0.14, 0.59, -0.11], [s * 0.135, 0.47, 0.0], 0.055 * g, 0.056 * g, 0.04); add(`shin${q}`, [s * 0.135, 0.47, 0.0], [s * 0.13, 0.31, 0.15], 0.044 * g, 0.032, 0.04);
    add(`foot${q}`, [s * 0.13, 0.3, 0.15], [s * 0.13, 0.12, 0.045], 0.034, 0.03, 0.03); for (const t of sides) add(`foot${q}`, [s * 0.13 + t * 0.018, 0.09, 0.03], [s * 0.13 + t * 0.026, 0.028, -0.035], 0.028, 0.03, 0.014, [0.85, 1, 1.25]);
  }
  const seed = m.scale * 70 + m.torn * 9;
  return { blobs: o, relief: (x, y, z) => {
    let d = noise3(x * 9 + seed, y * 9, z * 9) * 0.007 + noise3(x * 22, y * 22 + seed, z * 22) * 0.004;
    const back = z - hz * 0.4; if (y > 1.16 && y < 1.48 && Math.abs(x) < 0.21) d += (m.belly ? 0.002 : 0.009) * Math.sin((y - Math.abs(x) * 0.35 + z * 0.35) * 105) * Math.min(1, Math.abs(x) * 12) * (back < 0.12 ? 1 : 0.4);
    if (Math.abs(x) < 0.05 && z > 0.05 && y > 0.95) d += 0.011 * Math.max(0, Math.sin(y * 92)) * (1 - Math.abs(x) / 0.05); // the knuckles of the spine
    if (y < 0.95 && Math.abs(x) > 0.05 && y > 0.15) d += 0.005 * Math.sin(Math.atan2(z, x) * 5 + y * 26); // cords of the leg
    return d; } };
}
/** The whole body of one devil: clay, then horn, tooth, wing and iron, as one geometry. */
export function devil(m: Make, rand: () => number): { geometry: BufferGeometry; bones: BoneDef[] } {
  const B = bones(m), F = new Forge(B), body = bodyClay(m), head = headClay(m), black = lin(0x0b0807), horn = lin(0x4a4034), hornTip = lin(0x15100d), tooth = lin(0xb09a78), iron = lin(0x33302f), mix = (a: P3, b: P3, t: number): P3 => [0, 1, 2].map(i => a[i] + (b[i] - a[i]) * t) as P3, H = 1.72, Z = -0.18, on = (n: string, w = 1): W => [[F.b(n), w]];
  const fur: Tufts[] = [{ bones: ['thighL', 'thighR', 'shinL', 'shinR'], count: Math.round(150 * m.mane), len: 0.1, width: 0.02, flow: [0, -1, 0.35], lift: 0.3 }, { bones: ['chest', 'neck'], count: Math.round(170 * m.mane), len: 0.13, width: 0.022, flow: [0, -0.8, 0.6], lift: 0.65, where: (x, y, z) => z > -0.02 && y > 1.38 && Math.abs(x) < 0.16 ? 1 : 0 }];
  F.clay(sculpt({ bones: B, blobs: body.blobs, relief: body.relief, cell: 0.034, colour: m.hide, tufts: fur, rand }).mesh.geometry);
  F.clay(sculpt({ bones: B, blobs: head.blobs, relief: head.relief, cell: 0.0155, colour: m.hide, tufts: m.head === 'goat' ? [{ bones: ['jaw'], count: Math.round(60 * m.mane), len: 0.17, width: 0.016, flow: [0, -1, -0.15], lift: 0.1, where: (_x, y) => y < 1.62 ? 1 : 0 }] : [], rand }).mesh.geometry);
  // Face: eyes deep under the brow, teeth, tongue, ears.
  const long = { goat: 0.27, boar: 0.25, hound: 0.25, bat: 0.12, drake: 0.33 }[m.head], drop = { goat: 0.1, boar: 0.06, hound: 0.05, bat: 0.05, drake: 0.05 }[m.head], ey: P3 = lin(0xff7a22);
  for (const s of sides) {
    F.ball([s * 0.062, H + 0.026, Z - 0.088], 0.0095, ey, on('head'), LIT.eye, [1, 0.6, 1]);
    for (let i = 0; i < 5; i++) { const t = 0.4 + i * 0.13, l = (i === 3 ? 0.042 : 0.02) * (m.head === 'boar' ? 0.7 : 1); F.spike([s * (0.042 - t * 0.014), H - 0.035 - drop * t, Z - long * t], [s * (0.044 - t * 0.012), H - 0.035 - drop * t - l, Z - long * t], 0.0065, tooth, on('head')); F.spike([s * (0.04 - t * 0.016), H - 0.062 - (drop * 0.7 + 0.075) * t, Z - long * 0.9 * t], [s * (0.042 - t * 0.016), H - 0.045 - (drop * 0.7 + 0.075) * t + l * 0.6, Z - long * 0.9 * t], 0.006, tooth, on('jaw')); }
    if (m.head === 'boar') F.tube([[s * 0.045, H - 0.12, Z - 0.17], [s * 0.1, H - 0.1, Z - 0.23], [s * 0.115, H - 0.01, Z - 0.25], [s * 0.085, H + 0.06, Z - 0.22]], t => 0.0175 * (1 - t * 0.85), t => mix(tooth, horn, 0.5 - t * 0.5), () => on('jaw'), { sides: 6, seg: 8 });
    const e = m.head === 'bat' ? [0.13, 0.24, 0.05, 0.05] : m.head === 'hound' ? [0.1, 0.17, 0.07, 0.032] : m.head === 'goat' ? [0.2, -0.05, 0.05, 0.03] : [0.13, 0.08, 0.08, 0.032]; F.tube([[s * 0.075, H + 0.045, Z + 0.05], [s * (0.075 + e[0] * 0.5), H + 0.06 + e[1] * 0.55, Z + 0.05 + e[2] * 0.3], [s * (0.075 + e[0]), H + 0.045 + e[1], Z + 0.05 + e[2]]], t => e[3] * Math.sin(Math.PI * Math.min(1, 0.25 + t * 0.75)) + 0.002, t => mix(lin(m.hide), lin(m.skin), 0.3 + t * 0.4), () => on('head'), { sides: 6, seg: 5, flat: 0.35 });
    horns(s);
  }
  // The tongue lies in the jaw, and is thrust out at the signal.
  F.tube([[0, H - 0.075, Z - 0.05], [0, H - 0.1 - drop * 0.3, Z - long * 0.5], [0, H - 0.112 - drop * 0.6, Z - long * 0.8]], t => 0.02 * (1 - t * 0.5), () => lin(0x6a1512), () => on('tongue'), { sides: 6, seg: 5, flat: 0.45 });
  function horns(s: number) {
    const c = (t: number) => mix(horn, hornTip, t), tube = (p: P3[], r: number, seg = 14, rings = 16) => F.tube(p.map(q => [s * q[0], H + q[1], Z + q[2]] as P3), t => r * (1 - t * 0.93), c, () => on('head'), { sides: 7, seg, ridge: 0.14, rings });
    switch (m.horn) {
      case 'ram': tube([[0.05, 0.1, 0.03], [0.14, 0.2, 0.09], [0.25, 0.16, 0.18], [0.29, 0.01, 0.17], [0.25, -0.1, 0.06], [0.22, -0.06, -0.04], [0.27, 0.0, -0.07]], 0.058, 26, 26); break;
      case 'lyre': tube([[0.045, 0.1, 0.04], [0.09, 0.24, 0.1], [0.19, 0.4, 0.2], [0.17, 0.58, 0.23], [0.12, 0.7, 0.17]], 0.03, 20, 24); break;
      case 'spear': tube([[0.045, 0.1, 0.03], [0.085, 0.27, 0.05], [0.15, 0.44, 0.02], [0.2, 0.6, -0.06]], 0.028, 14, 18); break;
      case 'stub': tube([[0.055, 0.1, -0.01], [0.1, 0.17, -0.05], [0.115, 0.24, -0.11]], 0.026, 8, 7); break;
      case 'crown': tube([[0.05, 0.1, 0.02], [0.1, 0.2, 0.12], [0.13, 0.25, 0.27]], 0.024, 10, 10); tube([[0.09, 0.06, 0.07], [0.16, 0.12, 0.17], [0.21, 0.13, 0.29]], 0.02, 8, 8); tube([[0.02, 0.125, 0.0], [0.03, 0.2, 0.08], [0.03, 0.27, 0.18]], 0.017, 8, 8); break;
      case 'broken': if (s > 0) tube([[0.05, 0.1, 0.02], [0.17, 0.2, 0.02], [0.32, 0.24, -0.05], [0.4, 0.36, -0.13]], 0.037, 16, 18); else F.tube([[-0.05, H + 0.1, Z + 0.02], [-0.1, H + 0.15, Z + 0.02], [-0.15, H + 0.185, Z + 0.01]], t => 0.037 - t * 0.008, t => t > 0.9 ? tooth : horn, () => on('head'), { sides: 7, seg: 5, ridge: 0.14, rings: 6 }); break;
    }
  }
  // Spines down the back and a barb to the tail.
  const tz = 0.16 + 0.95 * m.tail, tb = ['hips', 't1', 't2', 't3', 't4']; F.tube([[0, 0.98, 0.08], [0, 0.97, 0.16], [0, 0.8, 0.16 + 0.3 * m.tail], [0, 0.62, 0.16 + 0.62 * m.tail], [0, 0.6, tz]], t => (0.062 * (1 - t) ** 1.3 + 0.013) * (0.6 + m.girth * 0.4) * (1 + 0.12 * Math.sin(t * 70)), t => mix(lin(m.hide), black, t * 0.7), t => { const f = t * 4, i = Math.min(3, Math.floor(f)), u = f - i; return [[F.b(tb[i]), Math.max(0, 0.5 - u) + 1e-4], [F.b(tb[i + 1]), 0.5 + Math.min(u, 0.5)], ...(i < 3 ? [[F.b(tb[i + 2]), Math.max(0, u - 0.5)] as [number, number]] : [])]; }, { sides: 7, seg: 26 }); F.tube([[0, 0.6, tz - 0.06], [0.0, 0.61, tz + 0.06], [0, 0.63, tz + 0.2]], t => t < 0.35 ? 0.012 + t * 0.12 : 0.054 * (1 - t) / 0.65 + 0.002, () => black, () => on('t4'), { sides: 4, seg: 7, flat: 0.35 });
  if (m.head === 'drake' || m.head === 'boar') for (let i = 0; i < 7; i++) { const t = i / 6, y = 1.64 - t * 0.6, z = 0.08 + m.hunch * 0.32 * Math.sin(Math.PI * (0.3 + t * 0.5)) + 0.07 * m.girth; F.spike([0, y, z - 0.03], [0, y + 0.05, z + 0.1 + 0.05 * Math.sin(t * 3)], 0.018, horn, on(t < 0.3 ? 'neck' : t < 0.65 ? 'chest' : 'spine')); }
  // Claws.
  for (const s of sides) { const x = 0.17 + m.girth * 0.05, hx = x + 0.42 * m.arm, hy = 1.52 - 0.46 * m.arm, hz = -0.02 + m.hunch * 0.3; for (let i = 0; i < 4; i++) { const z = hz - 0.045 + i * 0.03; F.spike([s * (hx + 0.015), hy - 0.075, z], [s * (hx - 0.055), hy - 0.1, z - 0.01], 0.01, hornTip, on(`hand${LR(s)}`)); } wing(s); }
  function wing(s: number) {
    const q = LR(s), w = m.wing, N = (n: string) => F.b(n + q), S = B.find(b => b.name === `w1${q}`)!.at, E = B.find(b => b.name === `w2${q}`)!.at, W = B.find(b => b.name === `f1${q}`)!.at, bone = lin(m.hide), thin = lin(m.skin), T = [1, 2, 3, 4].map(i => tip(m, s, i)), V = (p: P3) => new Vector3(...p);
    F.tube([S, [S[0] * 0.5 + E[0] * 0.5, S[1] * 0.45 + E[1] * 0.55 - 0.03, S[2] * 0.5 + E[2] * 0.5], E], t => (0.044 - t * 0.017) * (0.7 + m.girth * 0.3), () => bone, t => t > 0.92 ? [[N('w1'), 1], [N('w2'), 1]] : [[N('w1'), 1]], { sides: 7, seg: 6 });
    F.tube([E, [(E[0] + W[0]) / 2, (E[1] + W[1]) / 2 + 0.02, (E[2] + W[2]) / 2], W], t => 0.029 - t * 0.008 + 0.008 * Math.sin(t * 9) * (1 - t), () => bone, t => t < 0.08 ? [[N('w1'), 1], [N('w2'), 1]] : [[N('w2'), 1]], { sides: 7, seg: 6 });
    F.tube([W, [W[0] + s * 0.03, W[1] + 0.13, W[2] - 0.05], [W[0] + s * 0.1, W[1] + 0.17, W[2] - 0.15]], t => 0.02 * (1 - t * 0.92), t => mix(horn, hornTip, t), () => [[N('w2'), 1]], { sides: 5, seg: 5 });
    T.forEach((p, i) => F.tube([W, [(W[0] + p[0]) / 2 + s * 0.05 * w * (i < 2 ? 0.4 : 1), (W[1] + p[1]) / 2 + 0.06 * w, (W[2] + p[2]) / 2 + 0.02], p], t => 0.0165 * (1 - t * 0.8), t => mix(bone, black, t * 0.6), () => [[N(`f${i + 1}`), 1]], { sides: 5, seg: 7 }));
    // The skin hangs from finger to finger like wet leather, scalloped, burnt through.
    const ray = (i: number, t: number) => { const p = T[i], b = Math.sin(Math.PI * t); return new Vector3(W[0] + (p[0] - W[0]) * t + s * 0.05 * w * (i < 2 ? 0.4 : 1) * b, W[1] + (p[1] - W[1]) * t + 0.06 * w * b, W[2] + (p[2] - W[2]) * t + 0.02 * b); }, seed = m.scale * 31 + s * 5 + m.torn * 17;
    const tone = (u: number, v: number): P3 => { const vein = Math.abs(noise3(u * 4 + seed, v * 9, 3)) < 0.1 ? 0.45 : 1, k = (0.65 + 0.35 * noise3(u * 7, v * 5 + seed, 1)) * vein * (1.15 - 0.5 * v); return [thin[0] * k, thin[1] * k, thin[2] * k]; }, torn = (u: number, v: number) => (v > 0.35 ? noise3(u * 5 + seed, v * 6, seed) * 0.5 + 0.5 : 0) * (0.55 + v * 0.6) * m.torn + (v > 0.86 && noise3(u * 9 + seed, 1, 2) > 0.5 - m.torn ? 0.6 * m.torn : 0);
    for (let i = 0; i < 3; i++) F.sheet(8, 9, (u, v) => { const t = v * (1 - 0.24 * Math.sin(Math.PI * u)), a = ray(i, t), b = ray(i + 1, t); return a.lerp(b, u).add(new Vector3(0, 0, 0.09 * w * Math.sin(Math.PI * u) * v)); }, tone, (u, _v) => [[N(`f${i + 1}`), 1 - u + 1e-4], [N(`f${i + 2}`), u + 1e-4]], torn);
    const hip = V([s * 0.09, 1.02, 0.15]), arm = (u: number) => u < 0.5 ? V(S).lerp(V(E), u * 2) : V(E).lerp(V(W), u * 2 - 1); F.sheet(11, 9, (u, v) => { const low = hip.clone().lerp(V(T[3]), u); low.y += 0.24 * w * Math.sin(Math.PI * u); const seam = ray(3, v).sub(V(W).lerp(V(T[3]), v)).multiplyScalar(u ** 3); return arm(u).lerp(low, v).add(seam).add(new Vector3(0, 0, 0.1 * w * Math.sin(Math.PI * u) * Math.sin(Math.PI * v))); }, tone, (u, v) => [[N(u < 0.5 ? 'w1' : 'w2'), (1 - v) * (1 - Math.max(0, u * 4 - 3)) + 1e-4], [N('f4'), v * u + (1 - v) * Math.max(0, u * 4 - 3) + 1e-4], [F.b('spine'), v * (1 - u) + 1e-4]], torn);
  }
  // The gaff: ash pole, iron socket, a spike and a long backward hook. Authored along -Z from its bone.
  const G: P3 = [0, 1.2, -0.6], gl = m.gaff, gz = (z: number, y = 0, x = 0): P3 => [x, G[1] + y, G[2] - z], wood = lin(0x2a1d14), k = m.hook, gw = on('gaff');
  F.tube([gz(-1.15 * gl), gz(-0.4 * gl, 0.012), gz(0.4 * gl, -0.008), gz(1.12 * gl)], t => 0.0175 + 0.002 * Math.sin(t * 40), t => mix(wood, black, 0.3 + 0.3 * Math.sin(t * 19)), () => gw, { sides: 7, seg: 14, lit: () => 2.2 });
  F.tube([gz(1.0 * gl), gz(1.12 * gl), gz(1.24 * gl)], t => 0.025 + 0.004 * Math.sin(t * 9), () => iron, () => gw, { sides: 7, seg: 4 }); F.spike(gz(1.2 * gl), gz(1.52 * gl), 0.022, iron, gw, LIT.edge);
  F.tube([gz(1.18 * gl), gz(1.36 * gl, -0.03 * k), gz(1.47 * gl, -0.15 * k), gz(1.4 * gl, -0.28 * k), gz(1.24 * gl, -0.32 * k), gz(1.13 * gl, -0.25 * k)], t => 0.02 * (1 - t * 0.88), () => iron, () => gw, { sides: 6, seg: 18, lit: t => t > 0.35 ? LIT.edge : 0 });
  return { geometry: F.done(), bones: B };
}
