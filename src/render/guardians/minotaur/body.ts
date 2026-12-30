import { BufferGeometry, Float32BufferAttribute, Mesh, MeshBasicNodeMaterial, MeshStandardNodeMaterial, SphereGeometry, Vector3 } from 'three/webgpu';
import { mix, normalView, positionGeometry, float, color } from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng } from '../../../sim/math.ts';
import { noise3, sculpt, type Blob, type BoneDef, type Sculpt } from '../sculpt.ts';
import { mx_noise_float, mx_noise_vec3 } from '../../noise.ts';

type P3 = [number, number, number];
/** Rest pose: upright, 3.4 m at the shoulder, facing -Z. `L` is his left, at -X. */
export const AT = {
  pelvis: [0, 1.85, 0.1], spine: [0, 2.2, 0.08], chest: [0, 2.7, 0.05], neck: [0, 3.32, -0.05], head: [0, 3.5, -0.66],
  arm: [0.84, 3.2, 0.03], fore: [1.12, 2.32, 0.14], hand: [1.14, 1.42, -0.1], fist: [1.13, 1.2, -0.17],
  thigh: [0.4, 1.8, 0.08], shin: [0.52, 1.22, -0.3], cannon: [0.5, 0.62, 0.3], hoof: [0.5, 0.17, 0.02],
  jaw: [0, 3.3, -0.8], ear: [0.3, 3.62, -0.6], tail: [[0, 1.98, 0.42], [0, 1.72, 0.62], [0, 1.36, 0.7], [0, 0.98, 0.7]] as P3[],
} as const;
const both = (f: (s: number, n: 'L' | 'R') => Blob[]): Blob[] => [...f(-1, 'L'), ...f(1, 'R')];
const HIDE = 0x8a6a5a, HAIR = 0x1d1411, SCAR = 0x7f463a, HORN = 0x120d0b;
const sm = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** A man's ruined torso, on a bull's legs, under a bull's neck. */
export function makeBody(): Sculpt {
  const m = (s: number, [x, y, z]: readonly number[]): P3 => [x * s, y, z], bones: BoneDef[] = [
    { name: 'pelvis', at: AT.pelvis as never }, { name: 'spine', at: AT.spine as never, parent: 'pelvis' }, { name: 'chest', at: AT.chest as never, parent: 'spine' }, { name: 'neck', at: AT.neck as never, parent: 'chest' }, { name: 'head', at: AT.head as never, parent: 'neck' },
  ];
  for (const [s, n] of [[-1, 'L'], [1, 'R']] as const) bones.push({ name: 'arm' + n, at: m(s, AT.arm), parent: 'chest' }, { name: 'fore' + n, at: m(s, AT.fore), parent: 'arm' + n }, { name: 'hand' + n, at: m(s, AT.hand), parent: 'fore' + n }, { name: 'fist' + n, at: m(s, AT.fist), parent: 'hand' + n },
    { name: 'thigh' + n, at: m(s, AT.thigh), parent: 'pelvis' }, { name: 'shin' + n, at: m(s, AT.shin), parent: 'thigh' + n }, { name: 'cannon' + n, at: m(s, AT.cannon), parent: 'shin' + n }, { name: 'hoof' + n, at: m(s, AT.hoof), parent: 'cannon' + n });
  AT.tail.forEach((at, i) => bones.push({ name: 'tail' + i, at, parent: i ? 'tail' + (i - 1) : 'pelvis' }));
  const blobs: Blob[] = [
    // Barrel: narrow starved waist, then the weight of the shoulders.
    { bone: 'pelvis', a: [-0.2, 1.86, 0.12], b: [0.2, 1.86, 0.12], ra: 0.36, k: 0.25, tint: 0x50372e }, { bone: 'pelvis', a: [0, 1.7, 0.02], ra: 0.27, k: 0.2, tint: 0x3a2620 },
    { bone: 'spine', a: [0, 2.08, 0.08], b: [0, 2.42, 0.1], ra: 0.36, rb: 0.39, k: 0.25, flat: [1.12, 1, 0.92] },
    { bone: 'chest', a: [0, 2.68, 0.08], b: [0, 3.05, 0.1], ra: 0.5, rb: 0.54, k: 0.28, flat: [1.18, 1, 0.94] },
    { bone: 'chest', a: [-0.5, 3.2, 0.08], b: [0.5, 3.2, 0.08], ra: 0.4, k: 0.25 },
    // Hump and neck: as thick as a man is tall.
    { bone: 'chest', a: [0, 3.42, 0.24], b: [0, 3.0, 0.42], ra: 0.42, rb: 0.24, k: 0.3 },
    { bone: 'neck', a: [0, 3.42, 0.08], b: [0, 3.6, -0.42], ra: 0.47, rb: 0.35, k: 0.28, tint: 0x3a2620 }, { bone: 'neck', a: [0, 3.2, -0.2], b: [0, 3.34, -0.55], ra: 0.32, rb: 0.25, k: 0.22, tint: 0x4a3028 },
    { bone: 'head', a: [0, 3.55, -0.58], b: [0, 3.5, -0.74], ra: 0.27, rb: 0.2, k: 0.15, tint: HAIR },
    // Spine and shoulder blades.
    { bone: 'spine', a: [0, 2.0, 0.42], b: [0, 2.6, 0.5], ra: 0.07, k: 0.12 },
    ...both((s, n) => [
      { bone: 'chest', a: [s * 0.18, 3.03, -0.36], b: [s * 0.56, 3.12, -0.3], ra: 0.25, rb: 0.2, k: 0.07, flat: [1.25, 0.95, 0.8] }, // breast
      { bone: 'chest', a: [s * 0.3, 3.2, 0.42], b: [s * 0.46, 2.78, 0.42], ra: 0.17, rb: 0.12, k: 0.1 },
      { bone: 'chest', a: [s * 0.58, 2.95, 0.18], b: [s * 0.4, 2.35, 0.16], ra: 0.2, rb: 0.1, k: 0.12 }, // flank
      { bone: 'spine', a: [s * 0.11, 2.52, -0.33], ra: 0.105, k: 0.05, flat: [1, 0.85, 0.7] }, { bone: 'spine', a: [s * 0.11, 2.31, -0.31], ra: 0.1, k: 0.05, flat: [1, 0.85, 0.7] }, { bone: 'spine', a: [s * 0.1, 2.1, -0.29], ra: 0.1, k: 0.05, flat: [1, 0.95, 0.7] },
      { bone: 'spine', a: [s * 0.36, 2.35, -0.08], b: [s * 0.3, 2.02, -0.08], ra: 0.11, rb: 0.13, k: 0.12 },
      // Arm.
      { bone: 'chest', a: [s * 0.3, 3.44, 0.1], b: [s * 0.76, 3.32, 0.06], ra: 0.27, rb: 0.24, k: 0.2 },
      { bone: 'arm' + n, a: [s * 0.86, 3.24, 0.03], b: [s * 0.98, 2.86, 0.07], ra: 0.36, rb: 0.23, k: 0.1 }, { bone: 'arm' + n, a: [s * 0.95, 2.98, -0.06], b: [s * 1.07, 2.52, -0.04], ra: 0.2, rb: 0.14, k: 0.07 }, { bone: 'arm' + n, a: [s * 0.98, 2.96, 0.17], b: [s * 1.12, 2.44, 0.22], ra: 0.21, rb: 0.13, k: 0.07 },
      { bone: 'arm' + n, a: [s * 1.02, 2.7, 0.08], b: [s * 1.12, 2.36, 0.12], ra: 0.17, rb: 0.15, k: 0.1 },
      { bone: 'fore' + n, a: [s * 1.12, 2.28, 0.1], b: [s * 1.15, 1.92, 0.02], ra: 0.22, rb: 0.2, k: 0.1 }, { bone: 'fore' + n, a: [s * 1.21, 2.22, 0.04], b: [s * 1.18, 1.7, -0.04], ra: 0.17, rb: 0.1, k: 0.06, tint: SCAR }, { bone: 'fore' + n, a: [s * 1.04, 2.18, 0.03], b: [s * 1.1, 1.68, -0.05], ra: 0.13, rb: 0.09, k: 0.06, tint: SCAR },
      { bone: 'fore' + n, a: [s * 1.14, 1.9, 0], b: [s * 1.14, 1.44, -0.09], ra: 0.17, rb: 0.125, k: 0.1, tint: SCAR },
      // Hand: heavy, half closed.
      { bone: 'hand' + n, a: [s * 1.14, 1.4, -0.1], b: [s * 1.13, 1.2, -0.15], ra: 0.13, rb: 0.14, k: 0.08, flat: [0.8, 1, 1.15] },
      ...[0, 1, 2, 3].flatMap((f): Blob[] => { const z = 0.02 - f * 0.1, x = s * (1.16 + (f === 1 || f === 2 ? 0.02 : 0)); return [{ bone: 'fist' + n, a: [x, 1.16, -0.13 + z], b: [x + s * 0.01, 0.98, -0.14 + z], ra: 0.056, rb: 0.052, k: 0.03 }, { bone: 'fist' + n, a: [x + s * 0.01, 0.98, -0.14 + z], b: [x - s * 0.11, 0.86, -0.14 + z], ra: 0.052, rb: 0.04, k: 0.025, tint: HORN }]; }),
      { bone: 'hand' + n, a: [s * 1.08, 1.28, -0.27], b: [s * 1.0, 1.08, -0.36], ra: 0.066, rb: 0.048, k: 0.04 },
      // Leg: a bull's, from the haunch down.
      { bone: 'thigh' + n, a: [s * 0.36, 1.84, 0.16], b: [s * 0.48, 1.42, -0.08], ra: 0.43, rb: 0.3, k: 0.14, tint: 0x4a322a }, { bone: 'thigh' + n, a: [s * 0.48, 1.45, -0.1], b: [s * 0.52, 1.22, -0.24], ra: 0.28, rb: 0.2, k: 0.1, tint: 0x3a2620 },
      { bone: 'shin' + n, a: [s * 0.52, 1.24, -0.2], b: [s * 0.5, 0.86, 0.1], ra: 0.2, rb: 0.13, k: 0.1, tint: 0x2c1d19 }, { bone: 'shin' + n, a: [s * 0.52, 1.3, 0.1], b: [s * 0.5, 0.74, 0.3], ra: 0.18, rb: 0.08, k: 0.08, tint: 0x2c1d19 }, { bone: 'shin' + n, a: [s * 0.5, 0.86, 0.12], b: [s * 0.5, 0.64, 0.28], ra: 0.12, rb: 0.11, k: 0.08, tint: 0x241815 },
      { bone: 'cannon' + n, a: [s * 0.5, 0.62, 0.28], b: [s * 0.5, 0.26, 0.09], ra: 0.13, rb: 0.125, k: 0.07, tint: 0x1c1311 }, { bone: 'cannon' + n, a: [s * 0.5, 0.27, 0.14], ra: 0.1, k: 0.05, tint: HORN },
      ...[-1, 1].map((q): Blob => ({ bone: 'hoof' + n, a: [s * 0.5 + q * 0.07, 0.24, 0.05], b: [s * 0.5 + q * 0.1, 0.05, -0.1], ra: 0.095, rb: 0.155, k: 0.012, flat: [0.72, 1, 1.2], tint: HORN })),
      { bone: 'hoof' + n, a: [s * 0.5, 0.3, -0.24], b: [s * 0.5, -0.04, -0.33], ra: 0.026, k: 0.02, cut: true }, { bone: 'hoof' + n, a: [s * 0.5 - 0.6, -0.42, -0.05], b: [s * 0.5 + 0.6, -0.42, -0.05], ra: 0.42, k: 0.01, flat: [1, 1, 2.5], cut: true },
    ]),
    ...AT.tail.map((a, i): Blob => ({ bone: 'tail' + i, a, b: AT.tail[i + 1] ?? [0, 0.62, 0.66], ra: 0.075 - i * 0.012, rb: i === 3 ? 0.05 : 0.063 - i * 0.012, k: 0.05, tint: 0x2c1d19 })),
    // The mortal blow, given once above and never healed; and one from later.
    { bone: 'chest', a: [0.14, 3.22, -0.6], b: [0.05, 2.74, -0.52], ra: 0.045, rb: 0.03, k: 0.07, cut: true }, { bone: 'spine', a: [-0.46, 2.52, -0.3], b: [-0.16, 2.2, -0.44], ra: 0.03, rb: 0.02, k: 0.05, cut: true },
  ];
  const relief = (x: number, y: number, z: number) => {
    const ax = Math.abs(x); let r = noise3(x * 3.1, y * 3.1, z * 3.1) * 0.014 + noise3(x * 9, y * 9, z * 9) * 0.006;
    const line = (d: number, w: number, k: number) => k * Math.exp(-((d / w) ** 2)), front = sm(-0.05, -0.2, z), back = sm(0.1, 0.25, z);
    // Ribs, where the flesh has left them.
    if (y > 2.38 && y < 3.0 && ax < 0.78) { const w = sm(2.38, 2.5, y) * (1 - sm(2.85, 2.97, y)) * sm(0.2, 0.34, ax); r += (Math.abs(Math.sin((y - ax * 0.36 + z * 0.28) * 21)) - 0.55) * 0.05 * w; }
    // The front, cut as an engraver would: breastbone, under the breast, the belly's ladder, the groin.
    if (ax < 0.8 && y > 1.8 && y < 3.4) {
      r -= front * (line(ax, 0.028, 0.045) * sm(1.95, 2.1, y) + line(y - 2.84 - ax * ax * 0.55, 0.04, 0.065) * sm(0.66, 0.5, ax) + (y < 2.8 ? sm(0.25, 0.16, ax) * (line(y - 2.62, 0.024, 0.034) + line(y - 2.42, 0.024, 0.036) + line(y - 2.2, 0.024, 0.032)) + line(ax - 0.245, 0.03, 0.036) * sm(2.0, 2.15, y) : 0) + line(y - 1.9 - ax * 0.6, 0.035, 0.045) * sm(0.05, 0.2, ax));
      r += front * sm(2.9, 3.0, y) * Math.sin(Math.atan2(y - 3.25, ax + 0.05) * 34) * 0.008 * sm(0.1, 0.25, ax);
      // Backbone, shoulder blades, the long cords beside the spine.
      r += back * (-line(ax - 0.1, 0.035, 0.03) + line(ax, 0.045, 0.03) * (0.6 + 0.4 * Math.sin(y * 48)) - line(Math.hypot(ax - 0.4, (y - 2.95) * 0.7) - 0.24, 0.035, 0.05) + line(ax - 0.2, 0.06, 0.018));
    }
    if (y > 3.0 && z < 0 && ax < 0.45) r += Math.sin(x * 34 + y * 4) * 0.009 * (1 - sm(0.3, 0.45, ax));
    // Arms: heads of the shoulder, cords of the forearm, a vein or two.
    if (ax > 0.7 && y > 1.45 && y < 3.5) {
      const ang = Math.atan2(z - 0.04, ax - 1.06); r -= line(y - 2.84 + Math.abs(z - 0.04) * 0.75, 0.035, 0.04) * sm(0.86, 0.96, ax) + line(z - 0.06, 0.028, 0.035) * sm(2.35, 2.5, y) * sm(2.85, 2.7, y);
      if (y < 2.3) r += Math.sin(ang * 7 + y * 3) * 0.011 * sm(1.5, 1.75, y); const q = noise3(x * 7, y * 3.2, z * 7 + 5); r += 0.014 * Math.max(0, 1 - Math.abs(q) * 8);
      // His own teeth: broken crescents, healed over one another.
      if (y < 2.2) for (const [cy, cz, rad] of [[1.98, -0.12, 0.12], [1.72, -0.16, 0.1], [1.84, 0.13, 0.12]]) { const d = Math.hypot(y - cy, (z - cz) * 1.6), a = Math.atan2(z - cz, y - cy), e = Math.abs(d - rad); if (e < 0.04) r -= (1 - e / 0.04) * 0.034 * Math.max(0, Math.sin(a * 9 + cy * 20)); }
    }
    // Haunch and thigh: long muscles under a hide too tight for them.
    if (y < 1.9 && y > 1.15) r += Math.sin(Math.atan2(z, ax - 0.45) * 5 + y * 2.4) * 0.016 * sm(1.15, 1.35, y) * sm(1.95, 1.75, y);
    return r;
  };
  const near = (x: number, y: number, z: number, p: P3, r: number) => Math.max(0, 1 - Math.hypot(x - p[0], y - p[1], z - p[2]) / r);
  return sculpt({
    bones, blobs, cell: 0.033, relief, colour: HIDE, roughness: 0.78, grain: 0.42, grainScale: 11, rand: rng(1214),
    tufts: [
      { bones: ['neck', 'head', 'chest', 'armL', 'armR'], count: 7600, len: 0.44, width: 0.05, flow: [0, -1, 0.3], lift: 0.27, tint: HAIR, where: (x, y, z) => sm(3.02, 3.4, y + z * 0.12 + noise3(x * 3, y * 3, z * 3) * 0.12 - Math.max(0, Math.abs(x) - 0.75) * 0.25) },
      { bones: ['chest', 'neck'], count: 900, len: 0.4, width: 0.045, flow: [0, -1, -0.05], lift: 0.3, tint: HAIR, where: (x, y, z) => z < -0.2 ? sm(0.3, 0.02, Math.abs(x)) * sm(2.6, 3.0, y) : 0 },
      { bones: ['chest', 'spine'], count: 700, len: 0.3, width: 0.045, flow: [0, -1, 0.15], lift: 0.4, tint: HAIR, where: (x, y, z) => z > 0.28 ? sm(0.3, 0.05, Math.abs(x)) : 0 },
      { bones: ['pelvis', 'thighL', 'thighR', 'spine'], count: 4200, len: 0.24, width: 0.04, flow: [0, -1, 0.1], lift: 0.25, tint: 0x1f1512, where: (x, y, z) => sm(2.16, 1.9, y + noise3(x * 4, y * 4, z * 4) * 0.1) },
      { bones: ['shinL', 'shinR', 'cannonL', 'cannonR'], count: 1100, len: 0.17, width: 0.034, flow: [0, -1, 0.35], lift: 0.4, tint: 0x18100e, where: (_x, y, z) => z > 0.05 || y < 0.42 ? 1 : 0.35 },
      { bones: ['foreL', 'foreR'], count: 420, len: 0.13, width: 0.026, flow: [0, -1, 0.4], lift: 0.5, tint: 0x1c1310, where: (_x, y, z) => z > 0.05 && y > 1.6 ? 1 : 0.08 },
      { bones: ['tail3'], count: 330, len: 0.34, width: 0.04, flow: [0, -1, 0], lift: 0.3, tint: HAIR, where: (x, y, z) => near(x, y, z, [0, 0.72, 0.68], 0.35) > 0 ? 1 : 0 },
    ],
  });
}

/** A bull's head, finer than the rest because it is what the player watches. Authored in the same space as the body. */
export function makeHead(): Sculpt {
  const blobs: Blob[] = [
    { bone: 'head', a: [0, 3.62, -0.66], b: [0, 3.52, -0.9], ra: 0.265, rb: 0.235, k: 0.12, flat: [1.08, 1, 1], tint: 0x33211c },
    { bone: 'head', a: [0, 3.52, -0.92], b: [0, 3.24, -1.34], ra: 0.215, rb: 0.15, k: 0.12, flat: [0.95, 1, 1] },
    { bone: 'head', a: [-0.07, 3.17, -1.42], b: [0.07, 3.17, -1.42], ra: 0.135, k: 0.08, flat: [1.1, 0.95, 1], tint: 0x1c1312 }, // the wet nose
    { bone: 'head', a: [-0.2, 3.74, -0.7], b: [0.2, 3.74, -0.7], ra: 0.13, k: 0.1, tint: HAIR }, // poll
    ...both(s => [
      { bone: 'head', a: [s * 0.16, 3.67, -0.94], b: [s * 0.265, 3.58, -0.88], ra: 0.075, rb: 0.07, k: 0.05, tint: 0x2a1b17 }, // brow
      { bone: 'head', a: [s * 0.2, 3.42, -0.86], b: [s * 0.15, 3.24, -1.1], ra: 0.13, rb: 0.09, k: 0.07 }, { bone: 'head', a: [s * 0.2, 3.38, -0.96], b: [s * 0.12, 3.28, -1.26], ra: 0.04, rb: 0.03, k: 0.05 },
      { bone: 'ear' + (s < 0 ? 'L' : 'R'), a: [s * 0.27, 3.6, -0.62], b: [s * 0.6, 3.52, -0.6], ra: 0.05, rb: 0.075, k: 0.05, flat: [1, 1, 0.5], tint: HAIR }, { bone: 'ear' + (s < 0 ? 'L' : 'R'), a: [s * 0.6, 3.52, -0.6], b: [s * 0.74, 3.46, -0.59], ra: 0.07, rb: 0.02, k: 0.04, flat: [1, 1, 0.5], tint: HAIR },
      { bone: 'head', a: [s * 0.245, 3.545, -0.97], ra: 0.052, k: 0.035, cut: true }, // socket
      { bone: 'head', a: [s * 0.085, 3.2, -1.565], b: [s * 0.125, 3.16, -1.5], ra: 0.038, rb: 0.03, k: 0.02, cut: true },
      { bone: 'head', a: [s * 0.13, 3.05, -1.46], b: [s * 0.19, 3.2, -1.02], ra: 0.018, rb: 0.016, k: 0.02, cut: true },
    ]),
    { bone: 'head', a: [-0.13, 3.045, -1.52], b: [0.13, 3.045, -1.52], ra: 0.02, k: 0.02, cut: true },
    { bone: 'jaw', a: [0, 3.24, -0.84], b: [0, 3.0, -1.36], ra: 0.17, rb: 0.092, k: 0.03, flat: [1, 0.72, 1], tint: 0x33211c },
  ];
  const relief = (x: number, y: number, z: number) => {
    const ax = Math.abs(x); let r = noise3(x * 7, y * 7, z * 7) * 0.007 + noise3(x * 21, y * 21, z * 21) * 0.0035;
    if (z < -0.95 && z > -1.4 && y > 3.2 && ax < 0.2) r += Math.sin((y * 0.75 - z) * 62) * 0.0055 * sm(0.2, 0.06, ax); // wrinkled bridge
    const e = Math.hypot(ax - 0.245, y - 3.545, z + 0.97); if (e > 0.06 && e < 0.16) r += Math.sin(e * 110) * 0.006; return r;
  };
  return sculpt({
    bones: [{ name: 'head', at: AT.head as never }, { name: 'jaw', at: AT.jaw as never, parent: 'head' }, { name: 'earL', at: [-0.3, 3.62, -0.6], parent: 'head' }, { name: 'earR', at: [0.3, 3.62, -0.6], parent: 'head' }],
    blobs, cell: 0.0195, relief, colour: 0x4c332b, roughness: 0.7, grain: 0.36, grainScale: 20, rand: rng(2712),
    tufts: [
      { bones: ['head'], count: 1500, len: 0.2, width: 0.03, flow: [0, -0.55, -0.75], lift: 0.5, tint: HAIR, where: (_x, y, z) => y > 3.62 && z > -0.98 ? 1 : 0 },
      { bones: ['jaw', 'head'], count: 420, len: 0.17, width: 0.022, flow: [0, -1, 0.3], lift: 0.35, tint: HAIR, where: (_x, y, z) => y < 3.16 && z > -1.35 ? 1 : 0 },
      { bones: ['earL', 'earR'], count: 260, len: 0.15, width: 0.022, flow: [0, -1, 0], lift: 0.3, tint: HAIR },
    ],
  });
}

/** Horns, teeth and eyes: hard things, rigid to the head or the jaw. In body rest space. */
export function makeHard(): { horns: Mesh; teeth: Mesh; eyes: Mesh } {
  const r = rng(77), geos: BufferGeometry[] = [];
  const horn = (s: number, end: number) => {
    const path = (t: number) => { const a: P3 = [0.2, 3.72, -0.66], b: P3 = [0.72, 3.72, -0.6], c: P3 = [1.08, 3.86, -0.95], d: P3 = [0.92, 4.12, -1.5], u = 1 - t, w = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t]; return new Vector3(s * (a[0] * w[0] + b[0] * w[1] + c[0] * w[2] + d[0] * w[3]), a[1] * w[0] + b[1] * w[1] + c[1] * w[2] + d[1] * w[3], a[2] * w[0] + b[2] * w[1] + c[2] * w[2] + d[2] * w[3]); };
    const N = 34, R = 14, pos: number[] = [], idx: number[] = [], seed = s * 3;
    for (let i = 0; i <= N; i++) {
      const t = i / N * end, p = path(t), T = path(Math.min(1, t + 0.01)).sub(path(Math.max(0, t - 0.01))).normalize(), X = new Vector3(0, 1, 0).cross(T).normalize(), Y = T.clone().cross(X);
      // Growth rings at the root, a clean point; the broken one ends in splinters.
      const rad = 0.125 * (1 - t) ** 0.8 * (1 + Math.sin(t * 90) * 0.05 * (1 - t)) + 0.006;
      for (let j = 0; j < R; j++) { const a = j / R * Math.PI * 2, broke = end < 1 && i > N - 3 ? (noise3(j * 1.3, 2, seed) * 0.1 - 0.01) * (i - N + 3) / 3 : 0, q = rad * (1 + noise3(j * 0.8, t * 9, seed) * 0.08) * (end < 1 && i === N ? 0.72 : 1); const v = p.clone().addScaledVector(X, Math.cos(a) * q).addScaledVector(Y, Math.sin(a) * q).addScaledVector(T, broke); pos.push(v.x, v.y, v.z); }
    }
    const tip = path(end).addScaledVector(path(end).sub(path(end - 0.02)).normalize(), end < 1 ? -0.09 : 0.02); pos.push(tip.x, tip.y, tip.z);
    for (let i = 0; i < N; i++) for (let j = 0; j < R; j++) { const a = i * R + j, b = i * R + (j + 1) % R; idx.push(a, b, a + R, b, b + R, a + R); } for (let j = 0; j < R; j++) idx.push(N * R + j, N * R + (j + 1) % R, pos.length / 3 - 1);
    const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(pos, 3)); g.setIndex(idx); const f = end < 1 ? g.toNonIndexed() : g; f.computeVertexNormals(); return f.index ? f.toNonIndexed() : f;
  };
  geos.push(horn(1, 1), horn(-1, 0.46));
  const g = mergeGeometries(geos)!, p = positionGeometry, hm = new MeshStandardNodeMaterial({ roughness: 0.42, side: 2 });
  const age = mx_noise_float(p.mul(12)).mul(0.5).add(0.5), root = p.x.abs().sub(0.3).mul(1.6).clamp(0, 1);
  hm.colorNode = mix(color(0x2a1d16), color(0xa8967a), root.mul(0.8).add(age.mul(0.2))).mul(age.mul(0.6).add(0.5)); hm.normalNode = normalView.add(mx_noise_vec3(p.mul(26)).mul(0.25)).normalize(); hm.roughnessNode = float(0.6).sub(root.mul(0.25));
  const horns = new Mesh(g, hm); horns.castShadow = true;
  const teeth: BufferGeometry[] = [];
  const tooth = (x: number, y: number, z: number, w: number, h: number) => { const k = new SphereGeometry(1, 6, 5); k.scale(w, h, w * 0.7); k.rotateX((r() - 0.5) * 0.4); k.rotateZ((r() - 0.5) * 0.3); k.translate(x, y, z); teeth.push(k); };
  for (let i = -3; i <= 3; i++) if (i !== 1) tooth(i * 0.026, 3.055 + r() * 0.012, -1.425 + Math.abs(i) * 0.012, 0.014, 0.05); for (const s of [-1, 1]) for (let i = 0; i < 5; i++) tooth(s * (0.1 + i * 0.012), 3.1 + i * 0.027, -1.3 + i * 0.075, 0.016, 0.034);
  const tm = new MeshStandardNodeMaterial({ color: 0x9a8a68, roughness: 0.4 });
  const eye = [-1, 1].map(s => { const k = new SphereGeometry(0.043, 14, 10); k.translate(s * 0.238, 3.545, -0.958); return k; });
  const em = new MeshBasicNodeMaterial(); const slit = p.y.sub(3.545).abs().mul(70).add(p.z.add(1.0).mul(8).abs()).clamp(0, 1); em.colorNode = mix(color(0xff4a12).mul(1.5), color(0x140403), slit);
  return { horns, teeth: new Mesh(mergeGeometries(teeth)!, tm), eyes: new Mesh(mergeGeometries(eye)!, em) };
}
