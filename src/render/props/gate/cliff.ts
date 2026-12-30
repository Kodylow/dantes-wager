import { BoxGeometry, Float32BufferAttribute, Group, Mesh, Vector2, type Object3D } from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import * as TSL from 'three/tsl';
import type { Solid } from '../../../sim/types.ts';
import { rng } from '../../../sim/math.ts';
import { mx_noise_float } from '../../noise.ts';
import { ground } from './ashlar.ts';
import { Crags, loadCrags, type Country, type Slab } from '../wood/crags.ts';

/* The two walls of the savage way in: the wood's scanned cliffs (wood/crags.ts), five times as large, so that one scanned ledge is as high as a house. */
const BIG = 5;
/* eslint-disable @typescript-eslint/no-explicit-any */
type N = any; const T = TSL as unknown as Record<keyof typeof TSL, N>;
const w = T.positionWorld;
/** Light comes in over the left wall, so only the upper part of the right one has it. */
const HELL: Country = { tint: [0.8, 0.87, 0.95], grey: 0.88, lit: T.smoothstep(-6, 34, w.y.add(mx_noise_float(w.mul(0.035)).mul(26)).add(w.x.mul(0.16))) };
/** The rest of the level at its own size: every box of rock wears scanned ledges, and living rock breaks through the tops. */
const LOW: Country = { ...HELL, lit: T.smoothstep(-0.5, 0.4, mx_noise_float(w.mul(0.05))).mul(0.5).add(0.45) };
export function crags(rocks: readonly Solid[], all: readonly Solid[]) {
  const r = rng(4417), c = new Crags(rocks.map(s => ({ s, held: !!s.climb, earth: false })), all.map(s => ({ s, form: 'rock' })), () => -1e3, r, LOW), slabs: Slab[] = [];
  for (const s of rocks) { const top = s.c.y + s.h.y, n = Math.min(300, Math.floor(s.h.x * s.h.z * 4 / 36)); if (Math.min(s.h.x, s.h.z) > 2.6) for (let i = 0; i < n; i++) { const a = (r() * 2 - 1) * (s.h.x - 1.6), b = (r() * 2 - 1) * (s.h.z - 1.6), k = Math.cos(s.yaw), q = Math.sin(s.yaw); slabs.push({ x: s.c.x + a * k + b * q, z: s.c.z - a * q + b * k, y: top, gx: 0, gz: 0, s: 0.45 + r() ** 2 * 0.95, out: 0.06 + r() * 0.05 }); } }
  c.lay(slabs, r); const g = new Group(); g.add(c.root); g.userData.ready = loadCrags().then(k => { c.fill(k); }); return { g, share: (x: number, z: number, look: Vector2, cos: number) => c.share(x, z, look, cos, 125, 0.62) };
}
/** A buttress of the wall: middle, half sizes, turn, brink, in metres of the level. */
const crag = (x: number, z: number, hx: number, hz: number, yaw: number, top: number): Solid => ({ id: 'crag', c: { x: x / BIG, y: (top - 75) / BIG, z: z / BIG }, h: { x: hx / BIG, y: 75 / BIG, z: hz / BIG }, yaw } as Solid);
/** The walls of the whole hollow, far off, and those the river runs between: nine times as large, since nobody comes near. */
const VAST = 9;
export function basin() {
  const r = rng(1300), dress: Solid[] = [], put = (x: number, z: number, hx: number, hz: number, yaw: number, top: number) => dress.push({ id: 'crag', c: { x: x / VAST, y: (top - 100) / VAST, z: z / VAST }, h: { x: hx / VAST, y: 100 / VAST, z: hz / VAST }, yaw } as Solid);
  for (let x = -345; x < 290; x += 52) if (Math.abs(x) > 92) put(x + r() * 12, 22 + r() * 16 - Math.max(0, Math.abs(x + 60) - 200) * 0.1, 36, 26, (r() - 0.5) * 0.5, 26 + r() * 60);
  for (let z = -14; z > -330; z -= 50) { put(262 + r() * 22, z, 26, 36, (r() - 0.5) * 0.5, 14 + r() * 56); put(-402 - r() * 22, z, 26, 36, (r() - 0.5) * 0.5, 14 + r() * 56); }
  for (const s of [-1, 1]) for (let z = -360, i = 0; z > -900; z -= 58, i++) put(-58 + s * (178 - Math.min(60, i * 9) + r() * 30), z, 32, 40, (r() - 0.5) * 0.6, 6 + r() * 58);
  const c = new Crags(dress.map(s => ({ s, held: false, earth: false })), dress.map(s => ({ s, form: 'rock' })), () => -1e3, r, { ...HELL, lit: T.smoothstep(-0.35, 0.3, mx_noise_float(w.mul(0.012))).mul(T.smoothstep(-60, 10, w.y)) }), g = new Group();
  c.root.scale.setScalar(VAST); g.add(c.root);
  // Something solid behind the scanned faces, or the sky shows between them and the far walls look torn out of paper.
  const solid = new Mesh(mergeGeometries(dress.map(s => { const b = new BoxGeometry(s.h.x * 2 * VAST - 7, s.h.y * 2 * VAST, s.h.z * 2 * VAST - 7); b.rotateY(s.yaw); return b.translate(s.c.x * VAST, s.c.y * VAST - 3.5, s.c.z * VAST); }))!, ground('rock')); solid.geometry.setAttribute('ao', new Float32BufferAttribute(new Float32Array(solid.geometry.getAttribute('position').count).fill(0.42), 1)); g.add(solid); g.userData.ready = loadCrags().then(k => { c.fill(k); }); return { g, share: (x: number, z: number, look: Vector2, cos: number) => c.share(x / VAST, z / VAST, look, cos, 80, 0.4) };
}
export function cliffs(): Object3D & { share: (x: number, y: number, z: number, look: Vector2, cos: number) => void } {
  const r = rng(90210), dress: Solid[] = [];
  // Each side a row of buttresses, stepping in on the Gate, no two at the same depth; and a second, higher rank behind them.
  for (const s of [-1, 1]) {
    for (let z = 214, i = 0; z > 18; i++) { const half = 13 + r() * 9; dress.push(crag(s * (66 + (r() - 0.35) * 15 + (z > 150 ? -4 : 0) + Math.max(0, 60 - z) * 0.05), z - half, 22, half + 3, (r() - 0.5) * 0.5, 34 + r() * 46 + (i % 2) * 14)); z -= half * 2; }
    for (let z = 200; z > -10; z -= 46) dress.push(crag(s * (104 + r() * 10), z, 22, 27, (r() - 0.5) * 0.4, 96 + r() * 36));
    // The rock the Gate is let into.
    dress.push(crag(s * 47.5, -6, 21.5, 13, s * -0.1, 71 + r() * 6), crag(s * 44, -12, 19, 15, s * 0.12, 98 + r() * 10));
  }
  const c = new Crags(dress.map(s => ({ s, held: false, earth: false })), dress.map(s => ({ s, form: 'rock' })), () => -1e3, r, HELL), g = new Group() as unknown as ReturnType<typeof cliffs>;
  c.root.scale.setScalar(BIG); g.add(c.root); g.userData.ready = loadCrags().then(k => { c.fill(k); });
  g.share = (x, _y, z, look, cos) => c.share(x / BIG, z / BIG, look, cos, 90, 0.85); return g;
}
