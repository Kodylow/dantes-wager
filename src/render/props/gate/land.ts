import { BackSide, BoxGeometry, BufferGeometry, Group, type Matrix4, Mesh, MeshBasicNodeMaterial, SphereGeometry, Vector3 } from 'three/webgpu';
import * as TSL from 'three/tsl';
import { PLAN } from '../../../levels/gate.ts';
import { BRIDGE } from '../../../levels/gate/barge.ts';
import { GYRE } from '../../../levels/gate/gyre.ts';
import { RING, ring } from './crowd.ts';
import { matter } from './matter.ts';
import { Copies, has, stood } from '../pieces.ts';
import { ground } from './ashlar.ts';
import { fbm, finish, merge, noise, sheet, tube } from './shape.ts';
import { mx_fractal_noise_float as fbmN } from '../../noise.ts';

const [A, B] = PLAN.lanes, ZM = (A.z1 + B.z0) / 2, RAD = (A.z0 + A.z1 - B.z0 - B.z1) / 4;
const wheels = (x: number, z: number) => Math.hypot(x - GYRE.x, z - GYRE.z);
/** How much of either wheel's road lies under a point: 1 on it, 0 in its breaks and beyond. */
function rim(x: number, z: number): number {
  const q = wheels(x, z), a = Math.atan2(z - GYRE.z, x - GYRE.x) * 180 / Math.PI; let best = 0;
  for (const w of [GYRE.outer, GYRE.inner]) { let k = Math.max(0, Math.min(1, ((w.r1 - w.r0) / 2 + 3 - Math.abs(q - (w.r0 + w.r1) / 2)) / 3)); for (const g of w.gaps) if (Math.abs(((a - g + 900) % 360) - 180) < w.step / 2 + 2) k = 0; best = Math.max(best, k); }
  return best;
}
/** The ring road stands proud of a pit; where the road breaks, so does this. */
function height(x: number, z: number): number {
  const n = fbm(x * 0.05, 1, z * 0.05) * 5, ax = Math.abs(x) - PLAN.bend, d = ax > 0 ? Math.abs(Math.hypot(ax, z - ZM) - RAD) : Math.min(Math.abs(z - (A.z0 + A.z1) / 2), Math.abs(z - (B.z0 + B.z1) / 2));
  const pit = PLAN.pit + n * 0.6 - 0.5; let road = Math.max(0, Math.min(1, (13.5 - d) / 3));
  if (ax < 0) { const l = z > ZM ? A : B; for (const [a, b] of [...l.gaps, ...l.pits]) if (x > a - 0.5 && x < b + 0.5) road *= Math.max(0, 1 - Math.min(x - a + 0.5, b + 0.5 - x) / 2); }
  let y = pit + (PLAN.road - 0.45 - pit) * road * road * (3 - 2 * road);
  const bank = Math.max(0, Math.min(1, (PLAN.bank.z1 + 4 - z) / 10)) * (z < PLAN.bank.z0 + 2.6 ? Math.max(0, 1 - (PLAN.bank.z0 + 2.6 - z) / 2.6) : 1); if (z < -240) y += (PLAN.bank.y - 1.2 + n * 0.5 - y) * bank;
  y = Math.max(y, pit + (GYRE.y - 0.45 - pit) * rim(x, z));
  // The plain climbs into crags at its edges, so it never simply ends.
  const edge = Math.min(1.7, Math.max(0, x > 0 ? x - 205 : -x - 352) / 60) + Math.min(0.75, Math.max(0, z + 42) / 20); return y + edge * edge * 34 + Math.min(1, edge) * Math.abs(n) * 5;
}
export function land(rand: () => number): Group {
  const g = new Group(), x0 = -425, x1 = 285, z0 = -324, z1 = 4, c = 2.6, NX = 5, NZ = 2;
  for (let i = 0; i < NX; i++) for (let j = 0; j < NZ; j++) {
    const w = (x1 - x0) / NX, d = (z1 - z0) / NZ, m = new Mesh(finish(sheet(Math.ceil(w / c), Math.ceil(d / c), (u, v) => { const x = x0 + (i + u) * w, z = z0 + (j + v) * d; return [x, height(x, z), z]; }, true), p => p.y < -58 ? 0.45 : 1), ground('road')); m.receiveShadow = true; g.add(m);
  }
  // Teeth in the pit, and the cage of rock the road runs through.
  const spikes: BufferGeometry[] = [], teeth: Record<string, Matrix4[]> = { 'tooth-a': [], 'tooth-b': [] }, spire = (x: number, y: number, z: number, h: number, r: number) => { if (has('tooth-a', 'tooth-b')) { const n = rand() < 0.5 ? 'tooth-a' : 'tooth-b', w = r * 2.7; teeth[n]!.push(stood(n, [x, y - 1.6, z], [w, h + 1.6, w * (0.75 + rand() * 0.4)], rand() * 6.28, true, [Math.PI + (rand() - 0.5) * 0.12, (rand() - 0.5) * 0.12])); return; } const k = rand() * 9, s = tube([0, 0.2, 0.45, 0.7, 0.9, 1].map(t => [x + noise(k, t * 3, 1) * r * 0.8, y + h * t, z + noise(k, t * 3, 5) * r * 0.8, r * (1 - t) ** 0.75 + 0.05] as [number, number, number, number]), 8), p = s.getAttribute('position'); for (let i = 0; i < p.count; i++) { const q = noise(p.getX(i) * 0.9, p.getY(i) * 0.35, p.getZ(i) * 0.9) * r * 0.45; p.setX(i, p.getX(i) + q); p.setZ(i, p.getZ(i) - q); } s.computeVertexNormals(); spikes.push(finish(s, q => Math.max(0.35, Math.min(1, (q.y + 64) / 12)))); };
  for (let i = 0; i < 90; i++) { const x = (rand() - 0.5) * 280, z = -127 - rand() * 40; if (x > -58 && x < 102 && rand() < 0.93) continue; spire(x, -64, z, 6 + rand() * 24, 1.4 + rand() * 2.6); }
  for (let i = 0; i < 60; i++) { const x = (rand() - 0.5) * 420, z = -200 - rand() * 46; if (x > -130 && x < -78 || wheels(x, z) < 72) continue; spire(x, -64, z, 10 + rand() * 26, 2 + rand() * 4); }
  for (let i = 0; i < 40; i++) { const a = rand() * RING, p = new Vector3(); ring(a, 24 + rand() * 30, p); if (Math.abs(p.x) < 60 && p.z > -100 || wheels(p.x, p.z) < 72) continue; spire(p.x, -58, p.z, 9 + rand() * 30, 2.5 + rand() * 4); }
  for (let i = 0; i < 34; i++) { const a = rand() * 6.28, r = rand() < 0.35 ? 38 + rand() * 5 : 76 + rand() * 40, x = GYRE.x + Math.cos(a) * r, z = GYRE.z + Math.sin(a) * r, d = a * 57.3; if (x > -205 || r < 45 && [256, 332].some(g => Math.abs(d - g) < 16) || r > 45 && (Math.abs(d - 198) < 12 || Math.abs(d - 90) < 12)) continue; spire(x, -64, z, r < 45 ? 5 + rand() * 7 : 12 + rand() * 34, 1.6 + rand() * 4); }
  if (spikes.length) { const s = new Mesh(merge(spikes), ground('rock')); s.castShadow = false; g.add(s); }
  for (const [n, at] of Object.entries(teeth)) if (at.length) { const o = new Copies(n, at, { tint: [0.62, 0.66, 0.7], grey: 0.85, foot: 5 }, 18, false); g.add(o); }
  // An aqueduct older than the ring, or a bridge that once left this place. It breaks the skyline and goes nowhere.
  const ruin: BufferGeometry[] = [], stoneAt = (x: number, y: number, z: number, w: number, h: number, d: number, tilt = 0) => { const b = new BoxGeometry(w, h, d, 3, 3, 3), p = b.getAttribute('position'); for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) + noise(p.getX(i) + x, p.getY(i) + y, p.getZ(i)) * 0.35, p.getY(i) + noise(p.getX(i) + x, p.getY(i), z) * 0.3, p.getZ(i) + noise(p.getX(i), p.getY(i) + y, p.getZ(i) + z) * 0.35); b.computeVertexNormals(); b.rotateZ(tilt); b.translate(x, y, z); ruin.push(finish(b)); };
  const arches = (x0: number, z: number, n: number, step: number, top: number, skew: number, gone: number) => { for (let i = 0; i <= n; i++) {
    const x = x0 + i * step, zz = z + i * skew, cut = Math.max(0, i - gone) * (5 + rand() * 3), t = top - cut, w = step * 0.24; for (let y = -64; y < t - 1; y += 4.2) stoneAt(x, y + 2.1, zz, w * (1.35 - (y + 64) / (top + 64) * 0.35), 4.3, 5.2, (rand() - 0.5) * 0.02);
    if (i < n && i !== gone) { const r = (step - w) / 2, cy = t - r - 1.5, m = i > gone ? 5 : 11; for (let k = 0; k < m; k++) { const a = (k + 0.5) / 11 * Math.PI; const b = new BoxGeometry(2.2, r * 0.31, 4.6); b.translate(r + 0.9, 0, 0); b.rotateZ(a); b.translate(x + step / 2, cy, zz + skew / 2); ruin.push(finish(b, 0.9)); } if (i < gone) for (let k = 0; k < 4; k++) if (rand() < 0.85) stoneAt(x + (k + 0.5) * step / 4, t + 0.6 + rand() * 0.8, zz, step / 4 * 0.95, 2.6 + rand() * 1.6, 5); }
  } };
  arches(-142, -147, 5, 17, -13, 1.2, 3); arches(118, -146, 5, 18, -9, -1.5, 2); arches(-6, -204, 6, 19, -18, -0.6, 3);
  // The bridge that once crossed Acheron. The barge fouls on it.
  const mid = (BRIDGE.z0 + BRIDGE.z1) / 2; arches(-228, mid, 8, 17, -34, 0, 9); arches(-24, mid, 8, 18, -37, 0, 2);
  // Rubble where towers meet the pit, so nothing rises from a clean line.
  for (const [x, z, r] of [[46, -160, 11], [59, -159, 9], [75, -164, 9], [1, -145, 22], [89, -132, 17], [-21, -138, 9], [-51, -137, 8], [-112, -201, 15], [-16, -240, 16], [58, -140, 9]]) for (let i = 0; i < 16; i++) { const a = rand() * 6.28, q = r * (0.85 + rand() * 0.4), w = 1 + rand() * 3; stoneAt(x + Math.cos(a) * q, -62 + rand() * 1.5, z + Math.sin(a) * q * 0.9, w, w * (0.5 + rand() * 0.6), w * (0.6 + rand() * 0.7), rand() * 1.4 - 0.7); }
  const R = new Mesh(merge(ruin), matter('masonry')); R.receiveShadow = true; g.add(R); return g;
}
/** The savage way in: two walls and a void, narrowing on the Gate. */
export function canyon(): Group {
  const g = new Group(), gs: BufferGeometry[] = [];
  for (const s of [-1, 1]) gs.push(finish(sheet(84, 44, (u, v) => { const z = 200 - u * 200, y = -62 + v * 190, r = Math.abs(noise(z * 0.035, y * 0.012, s * 4)) * 26 + Math.abs(noise(z * 0.11, y * 0.045, s * 9)) * 9 + fbm(z * 0.3, y * 0.22, s) * 3, b = Math.sin(y * 0.55 + noise(z * 0.05, y * 0.02, 2) * 6) * 0.9; return [s * (47 + r + b - Math.max(0, y - 40) * 0.22 + Math.max(0, 40 - z) * 0.55), y, z]; }, s > 0), p => Math.max(0.12, Math.min(1, (p.y + 40) / 60))));
  // A roof of stone teeth: "air without a star".
  const m = new Mesh(merge(gs), matter('rock')); m.receiveShadow = true; g.add(m); return g;
}

/* eslint-disable @typescript-eslint/no-explicit-any */
/** "That air for ever black": a lid of slow turning cloud, lightest at the horizon where the fog is. No stars. */
export function lid(time: unknown, flash: unknown, fog: number): Mesh {
  const { positionGeometry: P, vec3, mix, smoothstep, sin, cos } = TSL as unknown as Record<string, any>, t = time as any, a = P.y.mul(3).add(t.mul(0.012)), q = vec3(P.x.mul(cos(a)).sub(P.z.mul(sin(a))), P.y.mul(3.2), P.x.mul(sin(a)).add(P.z.mul(cos(a)))), n = fbmN(q.mul(2.6).add(fbmN(q.mul(1.3), 2).mul(0.9)), 5);
  const m = new MeshBasicNodeMaterial({ side: BackSide, depthWrite: false, fog: false }), c = (h: number) => vec3((h >> 16 & 255) / 255, (h >> 8 & 255) / 255, (h & 255) / 255).pow(2.2), up = smoothstep(0.0, 0.55, P.y);
  // Far over the river, something below the horizon is burning. It is where the whole poem is going.
  const below = smoothstep(0.26, 0.05, P.y).mul(smoothstep(-0.03, 0.14, P.y)).mul(smoothstep(0.35, 0.98, P.z.negate())).mul(n.mul(0.9).add(0.75).clamp(0, 1.4));
  m.colorNode = mix(c(fog), mix(c(0x07090b), c(0x46525a), smoothstep(-0.25, 0.65, n)), up).add(vec3(0.42, 0.085, 0.03).mul(below).mul(0.42)).add(vec3(0.55, 0.035, 0.008).mul((flash as any).mul(smoothstep(0.75, -0.05, P.y)).mul(smoothstep(-0.5, 0.5, n).add(0.25))));
  const o = new Mesh(new SphereGeometry(1, 32, 20), m); o.scale.setScalar(500); o.renderOrder = -10; o.frustumCulled = false; return o;
}
