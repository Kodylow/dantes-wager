import { BufferAttribute, BufferGeometry, ConeGeometry, Float32BufferAttribute, Matrix4, Quaternion, SphereGeometry, Vector3 } from 'three/webgpu';
import { rng } from '../../../sim/math.ts';
import type { Sense } from '../../../sim/guardians/cerberus.ts';
import { noise3, sculpt, type Blob, type BoneDef, type Sculpt } from '../sculpt.ts';
type P3 = [number, number, number];
const HIDE = 0x6a5e54, BARE = 0x8a7466, MUD = 0x3a2f27, GUM = 0x7a201c, DEEP = 0x140303, NOSE = 0x0b0a0a;

/** Joints of the body, in his own space. The rig moves each one itself, so none has a parent. */
export const J = {
  pelvis: [0, 2.55, 2.9], loin: [0, 2.6, 1.4], ribs: [0, 2.5, -0.2], chest: [0, 2.6, -1.5], belly: [0, 1.55, 0.95],
} as Record<string, P3>;
export const NECK = 5, TAIL = 6;
export const neckRoot = (s: number): P3 => [s * 1.0, 2.8, -1.75];
export const neckEnd = (s: number): P3 => [s * 1.5, 3.25, -4.55];
export const tailAt = (i: number): P3 => [0, 2.85 - i * 0.24 - i * i * 0.012, 3.55 + i * 0.36];
/** Legs: hip, knee, ankle, foot, in the pose they were modelled. */
export const LEG: Record<string, [P3, P3, P3, P3]> = {};
for (const [n, s] of [['L', -1], ['R', 1]] as const) {
  LEG['f' + n] = [[s * 1.12, 2.55, -1.35], [s * 1.38, 1.5, -0.95], [s * 1.36, 0.42, -1.3], [s * 1.38, 0.13, -1.85]];
  LEG['h' + n] = [[s * 0.92, 2.55, 2.85], [s * 1.22, 1.6, 2.15], [s * 1.22, 0.92, 3.3], [s * 1.27, 0.15, 2.95]];
}
const mix = (a: P3, b: P3, t: number): P3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

export function bodyClay(): Sculpt {
  const bones: BoneDef[] = Object.entries(J).map(([name, at]) => ({ name, at })), b: Blob[] = [], r = rng(606);
  // Barrel of ribs, tucked loin, and a belly that hangs like a sack.
  b.push({ bone: 'ribs', a: [0, 2.42, -1.2], b: [0, 2.45, 0.5], ra: 0.98, rb: 0.82, k: 0.35, flat: [1.18, 1, 1] }, { bone: 'loin', a: [0, 2.5, 0.5], b: [0, 2.68, 2.3], ra: 0.78, rb: 0.5, k: 0.35, flat: [1.1, 1, 1] });
  b.push({ bone: 'belly', a: [0, 1.5, 0.3], b: [0, 1.28, 1.4], ra: 0.62, rb: 0.7, k: 0.4, flat: [1.2, 0.85, 1], tint: BARE });
  b.push({ bone: 'loin', a: [0, 3.02, -0.4], b: [0, 3.05, 2.6], ra: 0.27, rb: 0.24, k: 0.4 });
  // The mass that carries three necks.
  b.push({ bone: 'chest', a: [0, 2.95, -1.75], b: [0, 2.98, -0.7], ra: 0.62, rb: 0.45, k: 0.45 }, { bone: 'chest', a: [-0.7, 2.25, -1.95], b: [0.7, 2.25, -1.95], ra: 0.78, rb: 0.78, k: 0.45 }, { bone: 'chest', a: [0, 1.75, -1.8], ra: 0.6, k: 0.5 });
  for (const s of [-1, 1]) {
    b.push({ bone: 'chest', a: [s * 0.95, 3.0, -1.0], b: [s * 1.1, 2.3, -1.65], ra: 0.42, rb: 0.5, k: 0.3 }, { bone: 'pelvis', a: [s * 0.52, 3.02, 2.55], b: [s * 0.6, 2.75, 3.35], ra: 0.34, rb: 0.38, k: 0.35 });
    const F = LEG[(s < 0 ? 'fL' : 'fR')], H = LEG[(s < 0 ? 'hL' : 'hR')], f = s < 0 ? 'fL' : 'fR', h = s < 0 ? 'hL' : 'hR';
    for (const [n, L] of [[f, F], [h, H]] as const) for (let i = 0; i < 4; i++) bones.push({ name: n + i, at: L[i] });
    b.push({ bone: f + 0, a: F[0], b: F[1], ra: 0.5, rb: 0.25, k: 0.28 }, { bone: f + 0, a: mix(F[0], F[1], 0.25), b: [F[1][0] - s * 0.05, F[1][1] + 0.1, F[1][2] + 0.18], ra: 0.32, rb: 0.17, k: 0.2 }, { bone: f + 1, a: F[1], b: F[2], ra: 0.25, rb: 0.135, k: 0.14 }, { bone: f + 1, a: mix(F[1], F[2], 0.15), b: mix(F[1], F[2], 0.55), ra: 0.24, rb: 0.13, k: 0.14 }, { bone: f + 2, a: F[2], b: [F[3][0], 0.2, F[3][2] + 0.2], ra: 0.16, rb: 0.19, k: 0.12, tint: MUD });
    b.push({ bone: h + 0, a: H[0], b: H[1], ra: 0.56, rb: 0.28, k: 0.3 }, { bone: h + 0, a: [H[0][0], 2.2, 3.05], b: [H[1][0], 1.6, 2.5], ra: 0.42, rb: 0.24, k: 0.25 }, { bone: h + 1, a: H[1], b: H[2], ra: 0.27, rb: 0.12, k: 0.14 }, { bone: h + 1, a: mix(H[1], H[2], 0.2), b: mix(H[1], H[2], 0.6), ra: 0.22, rb: 0.12, k: 0.12 }, { bone: h + 2, a: H[2], b: [H[3][0], 0.24, H[3][2] + 0.1], ra: 0.13, rb: 0.15, k: 0.1, tint: MUD });
    // Hands more than paws: long knuckled fingers, spread.
    for (let i = 0; i < 4; i++) { const t = (i - 1.5) * 0.3, reach = 0.5 - Math.abs(i - 1.5) * 0.06; for (const [n, L, q] of [[f, F, 1.15], [h, H, 0.85]] as const) { const o: P3 = [L[3][0] + t * 0.22, 0.2, L[3][2] + 0.18], m: P3 = [L[3][0] + t * 0.62 * q, 0.24, L[3][2] - reach * 0.35 * q], e: P3 = [L[3][0] + t * 0.95 * q, 0.09, L[3][2] - reach * q]; b.push({ bone: n + 3, a: o, b: m, ra: 0.12, rb: 0.1, k: 0.05, tint: MUD }, { bone: n + 3, a: m, b: e, ra: 0.105, rb: 0.075, k: 0.03, tint: MUD }); } }
  }
  for (const [i, s] of [-1, 0, 1].entries()) for (let j = 0; j < NECK; j++) {
    const A = neckRoot(s), E = neckEnd(s), p = mix(A, E, j / NECK), q = mix(A, E, (j + 1) / NECK), w = (t: number) => 0.6 - 0.24 * Math.sqrt(t) + (s ? 0 : 0.02); bones.push({ name: `n${i}${j}`, at: p });
    b.push({ bone: `n${i}${j}`, a: p, b: q, ra: w(j / NECK), rb: w((j + 1) / NECK), k: j ? 0.12 : 0.4, flat: [0.9, 1.05, 1] });
    // Cords of the throat.
    b.push({ bone: `n${i}${j}`, a: [p[0], p[1] - w(j / NECK) * 0.85, p[2]], b: [q[0], q[1] - w((j + 1) / NECK) * 0.85, q[2]], ra: 0.13, rb: 0.13, k: 0.12 });
  }
  for (let i = 0; i < TAIL; i++) { bones.push({ name: `t${i}`, at: tailAt(i) }); b.push({ bone: `t${i}`, a: tailAt(i), b: tailAt(i + 1), ra: 0.2 - i * 0.026, rb: 0.174 - i * 0.026, k: i ? 0.05 : 0.25 }); }
  const bump = (x: number, c: number, w: number) => Math.max(0, 1 - ((x - c) / w) ** 2);
  const relief = (x: number, y: number, z: number) => {
    let d = noise3(x * 3.1, y * 3.1, z * 3.1) * 0.03 + noise3(x * 8, y * 8, z * 8) * 0.012; const ax = Math.abs(x);
    if (ax < 1.45 && z > -1.1 && z < 1.5 && y > 1.5) { const rib = Math.sin((z + (3 - y) * 0.28) * 14.5); d += (rib > 0 ? rib : rib * 1.25) * 0.08 * bump(y, 2.45, 0.85) * bump(z, 0.2, 1.4) * Math.min(1, ax * 1.4); }
    if (ax < 0.3 && y > 2.8 && z > -0.9) d += Math.max(0, Math.sin(z * 15)) * 0.075 * (1 - ax / 0.3);
    // Folds where the belly hangs from the ribs, and rings of loose hide round the necks.
    if (y < 1.85 && z > -0.6 && z < 2.3 && ax < 1.1) d += Math.sin(y * 20 + noise3(x * 2, 0, z * 2) * 2) * 0.02; if (z < -2.2) d += Math.sin(z * 11 + y * 5 + noise3(x * 2, y * 2, z) * 2.5) * 0.028;
    return d;
  };
  const patchy = (x: number, y: number, z: number) => noise3(x * 1.3 + 7, y * 1.3, z * 1.3) > -0.12 ? 1 : 0.08;
  return sculpt({
    bones, blobs: b, cell: 0.09, relief, colour: HIDE, roughness: 0.7, grain: 0.36, grainScale: 13, rand: r,
    tufts: [
      { count: 3600, len: 0.24, width: 0.06, flow: [0, -0.75, 1], lift: 0.22, where: (x, y, z) => patchy(x, y, z) * (y < 1.1 ? 0.25 : z > -1 && z < 1.5 && y < 2.7 ? 0.35 : 1) },
      { bones: ['chest', 'ribs', 'loin', 'pelvis', ...[0, 1, 2].flatMap(i => [0, 1, 2, 3, 4].map(j => `n${i}${j}`))], count: 1500, len: 0.42, width: 0.08, flow: [0, 0.1, 1], lift: 0.62, tint: 0x15110f, where: (x, y, z) => z < -1.6 ? (y > 3.0 + (-1.75 - z) * 0.16 ? 1 : 0.12) : Math.abs(x) < 0.35 && y > 2.95 ? 1 : 0 },
      { bones: [3, 4, 5].map(i => `t${i}`), count: 160, len: 0.3, width: 0.05, flow: [0, -0.6, 1], lift: 0.3, tint: 0x15110f },
    ],
  });
}

/** One skull, in its own space: centre at the origin, looking down -Z, modelled with the jaw hanging. `OPEN` is how far. */
export const OPEN = 0.5, HINGE: P3 = [0, -0.16, 0.16];
export const EYE: P3 = [0.27, 0.2, -0.36];
export function headClay(sense: Sense): Sculpt {
  const r = rng(sense === 'ear' ? 11 : sense === 'nose' ? 23 : 37), b: Blob[] = [], long = sense === 'nose' ? 1.14 : sense === 'eye' ? 0.94 : 1, L = (z: number) => z < -0.3 ? -0.3 + (z + 0.3) * long : z;
  const jaw = (x: number, up: number, d: number): P3 => [x, HINGE[1] - Math.sin(OPEN) * d + Math.cos(OPEN) * up, HINGE[2] - Math.cos(OPEN) * d - Math.sin(OPEN) * up], up = (x: number, y: number, z: number): P3 => [x, y, L(z)];
  b.push({ bone: 'skull', a: [0, 0.1, 0.22], b: [0, 0.16, -0.12], ra: 0.43, rb: 0.36, k: 0.2, flat: [1.02, 0.86, 1] }, { bone: 'skull', a: [0, 0.02, 0.45], b: [0, -0.02, 0.95], ra: 0.42, rb: 0.42, k: 0.25 }, { bone: 'skull', a: [0, 0.38, 0.05], b: [0, 0.34, 0.5], ra: 0.09, rb: 0.12, k: 0.15 });
  // A long muzzle, a sunk bridge, and hanging flews.
  b.push({ bone: 'skull', a: up(0, 0.08, -0.3), b: up(0, -0.01, -1.24), ra: 0.27, rb: 0.165, k: 0.12, flat: [0.92, 0.8, 1], tint: 0x2b231e }, { bone: 'skull', a: up(0, 0.2, -0.35), b: up(0, 0.09, -1.2), ra: 0.085, rb: 0.075, k: 0.06, tint: 0x2b231e }, { bone: 'skull', a: up(0, 0.075, -1.37), ra: 0.095, k: 0.05, tint: NOSE, flat: [1.15, 0.85, 1] });
  for (const s of [-1, 1]) {
    b.push({ bone: 'skull', a: [s * 0.13, 0.33, -0.42], b: [s * 0.4, 0.29, -0.2], ra: 0.085, rb: 0.115, k: 0.06 }, { bone: 'skull', a: [s * 0.4, 0.02, -0.12], b: [s * 0.36, 0.06, 0.2], ra: 0.13, rb: 0.24, k: 0.14 });
    b.push({ bone: 'skull', a: up(s * 0.19, -0.07, -0.42), b: up(s * 0.115, -0.08, -1.22), ra: 0.09, rb: 0.08, k: 0.05, tint: 0x241c18 }, { bone: 'skull', a: up(s * 0.24, -0.1, -0.3), b: up(s * 0.2, -0.19, -0.75), ra: 0.055, rb: 0.05, k: 0.05, tint: MUD });
    b.push({ bone: 'jaw', a: [s * 0.33, -0.1, 0.18], b: jaw(s * 0.25, -0.02, 0.45), ra: 0.17, rb: 0.11, k: 0.1 }, { bone: 'jaw', a: jaw(s * 0.25, -0.02, 0.45), b: jaw(s * 0.1, 0.01, 1.32 * long), ra: 0.105, rb: 0.085, k: 0.07 });
    b.push({ bone: 'skull', a: [s * 0.47, -0.02, -0.4], b: [s * 0.36, 0.04, -0.75], ra: 0.1, k: 0.09, cut: true });
    // Sockets, nostrils, ears. The ear that hunts by sound is huge; one ear of his is torn.
    b.push({ bone: 'skull', a: [s * EYE[0], EYE[1], EYE[2] - 0.06], ra: sense === 'eye' ? 0.115 : 0.095, k: 0.04, cut: true }, { bone: 'skull', a: up(s * 0.06, 0.08, -1.49), ra: 0.035, k: 0.02, cut: true });
    const big = sense === 'ear' ? 1.45 : sense === 'eye' ? 0.72 : 0.95, torn = sense === 'ear' && s > 0, bone = s < 0 ? 'earL' : 'earR', tip: P3 = [s * (0.42 + 0.3 * big), 0.36 + 0.5 * big * (torn ? 0.55 : 1), 0.4 + 0.12 * big];
    b.push({ bone, a: [s * 0.34, 0.32, 0.26], b: tip, ra: 0.25 * Math.sqrt(big), rb: torn ? 0.16 : 0.05, k: 0.07, flat: [1, 1, 0.3] }, { bone, a: mix([s * 0.36, 0.42, 0.13], tip, 0.12), b: mix([s * 0.36, 0.42, 0.13], tip, 0.7), ra: 0.15 * Math.sqrt(big), rb: 0.04, k: 0.03, cut: true, flat: [1, 1, 0.35] });
    if (torn) for (const [x, y, w] of [[0.1, 0.02, 0.13], [-0.13, 0.13, 0.09], [0.16, -0.24, 0.08]]) b.push({ bone, a: [tip[0] + x, tip[1] + y, tip[2] - 0.3], b: [tip[0] + x - 0.03, tip[1] + y - 0.05, tip[2] + 0.3], ra: w, k: 0.015, cut: true });
  }
  b.push({ bone: 'jaw', a: jaw(0, -0.06, 0.4), b: jaw(0, -0.02, 1.22 * long), ra: 0.17, rb: 0.1, k: 0.1, flat: [1.1, 0.55, 1] }, { bone: 'jaw', a: jaw(0, -0.02, 1.33 * long), ra: 0.1, k: 0.08 });
  // Palate, tongue, and the black at the back.
  b.push({ bone: 'skull', a: up(0, -0.07, -0.25), b: up(0, -0.09, -1.12), ra: 0.13, rb: 0.09, k: 0.05, tint: GUM, flat: [1.2, 0.5, 1] }, { bone: 'jaw', a: jaw(0, 0.05, 0.3), b: jaw(0, 0.07, 1.15 * long), ra: 0.14, rb: 0.1, k: 0.03, tint: GUM, flat: [1.1, 0.42, 1] }, { bone: 'skull', a: [0, -0.2, 0.2], ra: 0.23, k: 0.08, tint: DEEP });
  b.push({ bone: 'skull', a: [0, -0.24, -0.12], b: [0, -0.2, 0.22], ra: 0.17, rb: 0.1, k: 0.05, cut: true });
  const relief = (x: number, y: number, z: number) => noise3(x * 5, y * 5, z * 5) * 0.012 + noise3(x * 14, y * 14, z * 14) * 0.004 + (y > 0.02 && z < -0.45 && z > -1.25 ? Math.sin(z * 30 + Math.abs(x) * 9) * 0.02 * Math.min(1, Math.abs(x) * 7) : 0);
  return sculpt({
    bones: [{ name: 'skull', at: [0, 0, 0] }, { name: 'jaw', at: HINGE, parent: 'skull' }, { name: 'earL', at: [-0.34, 0.34, 0.26], parent: 'skull' }, { name: 'earR', at: [0.34, 0.34, 0.26], parent: 'skull' }],
    blobs: b, cell: 0.045, relief, colour: 0x453b34, roughness: 0.72, grain: 0.4, grainScale: 26, rand: r,
    tufts: [
      // "Unctuous beard and black": wet ropes under the jaw.
      { bones: ['jaw'], count: 330, len: 0.42, width: 0.045, flow: [0, -1, 0.35], lift: 0.4, tint: 0x070606, where: (_x, y, z) => { const d = (HINGE[1] - y) * Math.cos(OPEN) - (HINGE[2] - z) * Math.sin(OPEN); return d > 0.02 ? 1 : 0; } },
      { bones: ['skull'], count: 1900, len: 0.13, width: 0.028, flow: [0, -0.2, 1], lift: 0.16, where: (x, y, z) => y < -0.12 && z < -0.3 ? 0 : z < -0.95 ? 0.12 : noise3(x * 4, y * 4, z * 4) > -0.25 ? 1 : 0.12 },
      { bones: ['skull'], count: 420, len: 0.44, width: 0.065, flow: [0, 0.15, 1], lift: 0.6, tint: 0x120f0d, where: (_x, y, z) => z > 0.3 && y > 0.05 ? 1 : 0 },
    ],
  });
}

const merge = (gs: BufferGeometry[]): BufferGeometry => {
  const p: number[] = [], n: number[] = [], ix: number[] = []; for (const g of gs) { const o = p.length / 3; p.push(...g.attributes.position.array); n.push(...g.attributes.normal.array); const i = g.index; if (i) for (const q of i.array) ix.push(q + o); else for (let q = 0; q < g.attributes.position.count; q++) ix.push(q + o); g.dispose(); }
  const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(p, 3)); g.setAttribute('normal', new Float32BufferAttribute(n, 3)); g.setIndex(new BufferAttribute(new Uint32Array(ix), 1)); return g;
};
/** A curved fang or claw from `a` along `d`, bent toward `bend`. */
function fang(a: P3, d: P3, len: number, w: number, bend: P3 = [0, 0, 0]) {
  const g = new ConeGeometry(w, len, 6, 4), p = g.attributes.position as BufferAttribute; g.translate(0, len / 2, 0); const q = new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), new Vector3(...d).normalize());
  g.applyMatrix4(new Matrix4().makeRotationFromQuaternion(q)); for (let i = 0; i < p.count; i++) { const h = (p.getX(i) * d[0] + p.getY(i) * d[1] + p.getZ(i) * d[2]) / (Math.hypot(...d) * len), k = h * h * len; p.setXYZ(i, p.getX(i) + a[0] + bend[0] * k, p.getY(i) + a[1] + bend[1] * k, p.getZ(i) + a[2] + bend[2] * k); } g.computeVertexNormals(); return g;
}
/** Teeth in skull space; the lower row is relative to the hinge, with the jaw shut. */
export function teeth(sense: Sense) {
  const r = rng(sense.length * 7 + sense.charCodeAt(0)), long = sense === 'nose' ? 1.14 : sense === 'eye' ? 0.94 : 1, up: BufferGeometry[] = [], low: BufferGeometry[] = [], L = (z: number) => -0.3 + (z + 0.3) * long;
  for (const s of [-1, 1]) {
    up.push(fang([s * 0.125, -0.12, L(-1.14)], [s * 0.12, -1, 0], 0.34, 0.05, [0, 0, 0.35])); low.push(fang([s * 0.1, 0.03, -1.27 * long], [s * 0.25, 1, 0], 0.27, 0.042, [0, 0, 0.3]));
    for (let i = 0; i < 6; i++) { if (r() < 0.14) continue; const z = -0.4 - i * 0.115, k = 0.09 + r() * 0.07; up.push(fang([s * (0.2 - i * 0.009), -0.13, L(z)], [s * 0.15, -1, r() * 0.3 - 0.1], k, 0.034)); low.push(fang([s * (0.24 - i * 0.021), 0.06, (-0.52 - i * 0.115) * long], [s * 0.12, 1, r() * 0.3], k * 0.95, 0.03)); }
    up.push(fang([s * 0.045, -0.11, L(-1.27)], [0, -1, -0.15], 0.09, 0.024)); low.push(fang([s * 0.04, 0.05, -1.36 * long], [0, 1, -0.1], 0.08, 0.022));
  }
  return { up: merge(up), low: merge(low) };
}
/** Claws of one foot, relative to its last joint. */
export function claws(front: boolean) { const q = front ? 1.15 : 0.85, g: BufferGeometry[] = []; for (let i = 0; i < 4; i++) { const t = (i - 1.5) * 0.3, reach = 0.5 - Math.abs(i - 1.5) * 0.06; g.push(fang([t * 0.95 * q, -0.02, -reach * q + 0.02], [t * 0.3, 0.15, -1], front ? 0.36 : 0.22, 0.05, [0, -0.55, 0])); } return merge(g); }
/** A clot of earth. */
export function clot(seed: number, size: number, flat = 1) { const g = new SphereGeometry(size, 28, 18), p = g.attributes.position as BufferAttribute; for (let i = 0; i < p.count; i++) { const x = p.getX(i) / size, y = p.getY(i) / size, z = p.getZ(i) / size, k = 1 + noise3(x * 1.7 + seed, y * 1.7, z * 1.7) * 0.28 + noise3(x * 5 + seed, y * 5, z * 5) * 0.13 + noise3(x * 11, y * 11 + seed, z * 11) * 0.05; p.setXYZ(i, x * k * size, y * k * size * flat, z * k * size); } g.computeVertexNormals(); return g; }
