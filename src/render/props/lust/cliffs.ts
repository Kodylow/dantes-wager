import { BoxGeometry, Group, Matrix4, Mesh, Vector2, Vector3, type Object3D, type PerspectiveCamera } from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import * as TSL from 'three/tsl';
import type { Solid } from '../../../sim/types.ts';
import { rng } from '../../../sim/math.ts';
import level from '../../../levels/lust.ts';
import { AXIS } from '../../../levels/lust/plan.ts';
import { mx_noise_float } from '../../noise.ts';
import { Copies, has, stood } from '../pieces.ts';
import { Crags, loadCrags, type Country } from '../wood/crags.ts';
import type { Tick } from '../types.ts';
import { rock } from './matter.ts';
import { tint } from './sculpt.ts';

/*
 * The rock of the second circle wears the scanned cliffs that the Dark Wood was given (wood/crags.ts). Ledges have it at its own size; the walls of the
 * hall and the face the storm beats on have it several times larger, so that one scanned bed is as high as a house.
 */
/* eslint-disable @typescript-eslint/no-explicit-any */
type N = any; const T = TSL as unknown as Record<keyof typeof TSL, N>;
const w = T.positionWorld, patch = (size: number) => T.smoothstep(-0.45, 0.35, mx_noise_float(w.mul(1 / size)));
/** Wet slate, nearly without colour: the storm has had it. `lit` is the light on what lies beyond the live shadow; deep down there is none. */
const NEAR: Country = { tint: [0.8, 0.87, 1], grey: 0.75, lit: patch(16).mul(0.55).add(0.4).mul(T.smoothstep(-52, -22, w.y)) };
const WALLS: Country = { tint: [0.62, 0.68, 0.8], grey: 0.8, lit: patch(34).mul(T.smoothstep(-60, 20, w.y).mul(0.8).add(0.08)) };
const BIG = 4.6, stub = (s: Solid) => s.h.x < 2 && s.h.z < 2, plain = (s: Solid) => ['rock', 'ice'].includes(s.skin ?? 'rock') && s.h.y >= 1.3 && !/^(isle-|float|menhir|tooth|ruin|risen|rungs|cliff|portal|lintel)/.test(s.id);
/** Whether this stone is a pinnacle no wider than two strides, which grown rock stands in for. */
export const needle = (s: Solid) => plain(s) && stub(s) && has('tooth-a', 'tooth-b');
/** Whether this stone wears the scans, over a dark body of its own. */
export const clad = (s: Solid) => plain(s) && !stub(s);
/** A great wall that stands in no one's way: middle and half sizes, in metres of the level. */
export type Wall = [c: [number, number, number], h: [number, number, number], yaw?: number];

/** Follows the eye, and lays out again what is near it when it has moved. */
function follow(g: Group, on: Object3D, share: (eye: Vector3, look: Vector2) => void) {
  const eye = new Vector3(1e6, 0, 0), dir = new Vector3(0, 0, -1), was = new Vector3(), had = new Vector2(), look = new Vector2(); on.frustumCulled = false;
  on.onBeforeRender = (_r, _s, c) => { if (!(c as PerspectiveCamera).isPerspectiveCamera || (c as PerspectiveCamera).fov === 90) return; eye.setFromMatrixPosition(c.matrixWorld); dir.set(0, 0, -1).transformDirection(c.matrixWorld); };
  const tick: Tick = (_t, _d, sim, scene) => {
    if (scene?.eye && scene.look) { eye.copy(scene.eye as Vector3); dir.copy(scene.look as Vector3).sub(eye).normalize(); } else if (eye.x > 9e5) eye.copy(sim.player.p as Vector3);
    look.set(dir.x, dir.z).normalize(); if (was.distanceToSquared(eye) < 0.2 && look.dot(had) > 0.999) return; was.copy(eye); had.copy(look); share(eye, look);
  }; g.userData.tick = tick;
}
/** The ledges. */
export function ledges(): Group {
  const r = rng(505), g = new Group(), all = level.solids.filter(s => clad(s)), anchor = new Mesh(new BoxGeometry(0.01, 0.01, 0.01), rock()); g.add(anchor);
  // Each goes down into the dark, further than anyone can see.
  const deep = all.map(s => { const top = s.c.y + s.h.y, h = Math.max(s.h.y, 17); return { ...s, c: { ...s.c, y: top - h }, h: { ...s.h, y: h } }; }), c = new Crags(deep.map(s => ({ s, /* No stone may stand up at a brink and hide the leap. */ held: true, earth: false })), deep.map(s => ({ s, form: 'rock' })), () => -1e3, r, NEAR);
  g.add(c.root); g.userData.ready = loadCrags().then(k => { c.fill(k); }); follow(g, anchor, (e, l) => c.share(e.x, e.z, l, 0.35, 125, 0.7)); return g;
}
/** The great walls, and something solid and dark behind them, or the sky would show between the scanned faces. */
export function walls(list: Wall[]): Group {
  const r = rng(909), g = new Group(), box = ([c, h, yaw = 0]: Wall, k: number, less = 0): Solid => ({ id: 'crag', c: { x: c[0] / k, y: c[1] / k, z: c[2] / k }, h: { x: (h[0] - less) / k, y: h[1] / k, z: (h[2] - less) / k }, yaw });
  const dress = list.map(q => box(q, BIG)), c = new Crags(dress.map(s => ({ s, held: false, earth: false })), dress.map(s => ({ s, form: 'rock' })), () => -1e3, r, WALLS); c.root.scale.setScalar(BIG); g.add(c.root);
  const body = new Mesh(mergeGeometries(list.map(q => { const s = box(q, 1, 1.6), b = new BoxGeometry(s.h.x * 2, s.h.y * 2, s.h.z * 2); b.deleteAttribute('uv'); return tint(b.rotateY(s.yaw).translate(s.c.x, s.c.y - 1.6, s.c.z), 0x585c66); }))!, rock()); g.add(body);
  g.userData.ready = loadCrags().then(k => { c.fill(k); }); follow(g, body, (e, l) => c.share(e.x / BIG, e.z / BIG, l, 0.35, 90, 0.8)); return g;
}
/** Spires bent by the wind, bed upon bed. Everything that stands here long enough leans the way the storm turns. */
export interface Spire { x: number; z: number; base: number; top: number; r: number; bend: number; toward?: [number, number]; /** A pillar: as wide above as below. */ even?: boolean }
export function needles(list: Spire[]): Group {
  const g = new Group(), at = new Map<string, Matrix4[]>([['tooth-a', []], ['tooth-b', []]]), r = rng(77); if (!has('tooth-a', 'tooth-b')) return g;
  for (const s of list) {
    const dx = s.x - AXIS.x, dz = s.z - AXIS.z, l = Math.hypot(dx, dz) || 1, [wx, wz] = s.toward ?? [dz / l, -dx / l], H = s.top - s.base, n = Math.max(1, Math.round(H / (s.r * 6))), lean = (t: number) => s.bend * t ** 2.2;
    for (let i = 0; i < n; i++) { const a = i / n, b = (i + 1) / n, h = H / n, d = (lean(b) - lean(a)) / h, wide = s.r * 2.5 * (s.even ? 1 - (i % 3) * 0.05 : 1 - a * 0.62), foot = lean(a); at.get(i % 2 ? 'tooth-a' : 'tooth-b')!.push(new Matrix4().makeTranslation(s.x + wx * foot, s.base + H * a, s.z + wz * foot).multiply(new Matrix4().makeRotationX(Math.atan(d) * wz)).multiply(new Matrix4().makeRotationZ(-Math.atan(d) * wx)).multiply(stood(i % 2 ? 'tooth-a' : 'tooth-b', [0, 0, 0], [wide, h * 1.14, wide * (0.8 + r() * 0.3)], r() * 6.28, false, [0, 0]))); }
  }
  for (const [n, m] of at) if (m.length) g.add(new Copies(n, m, { tint: [0.5, 0.54, 0.64], grey: 0.5, grain: 2.2 }, 24, false)); return g;
}
/** The pinnacles he steps on: broad at the brink, whatever they are below. */
export function steps(): Group {
  const g = new Group(), all = level.solids.filter(needle), at: Record<string, Matrix4[]> = { 'tooth-a': [], 'tooth-b': [] };
  all.forEach((s, i) => { const x = s.h.x * 2, z = s.h.z * 2, n = i % 2 ? 'tooth-a' : 'tooth-b'; let y = s.c.y + s.h.y + 0.02, k = 1.12; for (let j = 0; j < 4; j++) { const h = Math.max(x, z) * (2.6 + (j * 7 % 3) * 0.3); at[n]!.push(stood(n, [s.c.x, y, s.c.z], [x * k, h, z * k], s.yaw + j * 1.57, true, j ? [0.04, -0.03] : [0, 0])); y -= h * 0.8; k *= 1.16; } });
  for (const [n, m] of Object.entries(at)) if (m.length) g.add(new Copies(n, m, { tint: [0.6, 0.63, 0.72], grey: 0.4, grain: 1.6 }, 22, true)); return g;
}
