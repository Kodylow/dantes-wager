import { Color, type DirectionalLight, type FogExp2, Group, type HemisphereLight, Mesh, PointLight, type Scene as World, Vector3, type Object3D } from 'three/webgpu';
import type { Scene } from '../../../story/types.ts';
import type { Tick } from '../types.ts';
import { clamp, hash, noise, smooth, Soup } from './stone-geo.ts';
import { face, sky } from './stone-cliff.ts';
import { stoneMaterial } from './stone-mat.ts';
import type { Now } from './sets-kit.ts';

/** The air of a stage while its scene is on: how much of the level's sun and sky light is left, and the smoke. */
export interface Air { sun: number; fill: number; fog: number; thick: number; lamp: number }
/** A stage in real stone and real light. It draws nothing until its scene is on; then it dims the level's sun, since it stands far outside the level and nothing there shades it, and gives everything back when the scene ends.
 *  `lamp` is made with the level, never later, or the card would build every shader again. */
export function place(scene: Scene, air: Air, run: (n: Now, time: number, dt: number) => void): { root: Group; g: Group; lamp: PointLight } {
  const root = new Group(), g = new Group(), lamp = new PointLight(air.lamp, 0, 26, 1.7), at = new Vector3(), cam = new Vector3(); g.visible = false; root.add(g, lamp);
  let undo: (() => void) | null = null; const smoke = new Color(air.fog);
  const enter = () => {
    let top: Object3D = root; while (top.parent) top = top.parent; const w = top as World, back: (() => void)[] = [];
    // The level's pit walls and sky ride with the camera, so while a stage is up they are taken down.
    for (const c of top.children) if (c.visible && !c.frustumCulled && (c.renderOrder <= -6 || c.userData.common)) { c.visible = false; back.push(() => { c.visible = true; }); }
    for (const c of top.children) { const l = c as DirectionalLight & HemisphereLight, k = l.isHemisphereLight ? air.fill : l.isDirectionalLight ? l.castShadow ? air.sun : air.fill : 0; if (k) { const old = l.intensity; l.intensity = old * k; back.push(() => { l.intensity = old; }); } }
    const f = w.fog as FogExp2 | null; if (f) { const c = f.color.clone(), d = f.density; f.color.copy(smoke); f.density = air.thick; back.push(() => { f.color.copy(c); f.density = d; }); }
    const sky = w.background as Color | null; if (sky?.isColor) { const c = sky.clone(); sky.copy(smoke); back.push(() => { sky.copy(c); }); }
    const e = w.environmentIntensity; w.environmentIntensity = e * air.fill; back.push(() => { w.environmentIntensity = e; }); undo = () => back.forEach(b => b());
  };
  root.userData.tick = ((time, dt, _sim, on) => {
    const live = on?.id === scene.id; if (live && !undo) enter(); if (!live && undo) { undo(); undo = null; lamp.intensity = 0; } g.visible = live; if (!on || !live) return;
    // A number may stand for several pictures, so the camera is asked where it is, and the act how long it lasts.
    const u = on.u, c = on.eye ?? scene.shots[on.shot]!.from, long = scene.shots.reduce((t, s, i) => t + (Math.floor(s.cue?.[0] ?? i) === on.shot ? s.dur : 0), 0); root.getWorldPosition(at);
    cam.set(c.x, c.y, c.z).sub(at); run({ i: on.shot, u, t: u * long, cam }, time % 3600, dt);
  }) satisfies Tick;
  return { root, g, lamp };
}
export interface Ditch { half: number; near: number; far: number; seed: number; /** Height of the ground, from its own unevenness. */ floor?: (x: number, z: number, y: number) => number; rocks?: number; tint?: [number, number, number] }
/** The bottom of a ditch between its two cliffs, in the level's own rock. Runs along z, from `near` (greatest) to `far`. */
export function ditch(o: Soup, d: Ditch): (x: number, z: number) => number {
  const T = d.tint ?? [0.112, 0.115, 0.128], len = d.near - d.far, S = d.seed, tone = (x: number, y: number, z: number) => { const t = 0.86 + noise(z / 7 + x / 9, y / 8, S) * 0.34; return [T[0] * t, T[1] * t, T[2] * t]; };
  const ground = (x: number, z: number) => { const e = Math.max(0, Math.abs(x) - d.half * 0.55), y = (noise(x * 0.7, S, z * 0.7) - 0.5) * 0.24 + (noise(x * 2.6, S + 2, z * 2.6) - 0.5) * 0.10 + e * e * 0.055 * (0.5 + noise(x * 0.4, S + 4, z * 0.4)); return d.floor ? d.floor(x, z, y) : y; };
  const nx = Math.round(d.half * 2 / 0.45), nz = Math.round(len / 0.5); o.grid(nx, nz, (i, j) => { const x = -d.half - 1.5 + (d.half * 2 + 3) * i / nx, z = d.near - len * j / nz, y = ground(x, z); return o.vert(x, y, z, tone(x, y, z), clamp((noise(x * 2.6, S + 2, z * 2.6) - 0.62) * 1.6, 0, 0.5)); });
  for (const e of [-1, 1]) { const nu = Math.round(len / 1.1), rows = 34; o.grid(nu, rows, (i, j) => { const z = e < 0 ? d.near - len * i / nu : d.far + len * i / nu, foot = ground(e * d.half, z) - 1, top = 15 + sky(z, S + e, 0.8), y = foot + (top - foot) * j / rows, h = Math.max(0, y - foot - 1.2), out = smooth(0, 5, h) * clamp(face(z, y, S + e * 3, 0.62), -1, 9) + h * 0.12 + (noise(z / 1.7, y / 1.5, S) - 0.5) * 0.7; return o.vert(e * (d.half + out), y, z, tone(e * 9, y, z), j === rows ? 0.35 : clamp(noise(z / 1.7, y / 1.5, S) - 0.7, 0, 0.3)); }); }
  for (let k = 0; k < (d.rocks ?? 60); k++) { const r = 0.12 + hash(k, S, 1) ** 3 * 1.15, e = k % 2 ? 1 : -1, x = e * (d.half * (0.62 + hash(k, S, 2) * 0.42)), z = d.far + hash(k, S, 3) * len, y = ground(x, z) + r * 0.25, q = hash(k, S, 5) * 0.5 + 0.55; o.grid(11, 7, (i, j) => { const a = i / 11 * Math.PI * 2, b = (j / 7 - 0.5) * Math.PI, X = Math.cos(a) * Math.cos(b), Y = Math.sin(b), Z = -Math.sin(a) * Math.cos(b), n = 0.72 + noise(X * 1.3 + k, Y * 1.3, Z * 1.3 + 7) * 0.6; return o.vert(x + X * r * n, y + Y * r * n * q, z + Z * r * n, tone(x, y, z), 0.12); }); }
  return ground;
}
/** A mesh of the level's stone; `laid` for walls that were built. */
export function stone(o: Soup, laid = false): Mesh { const m = new Mesh(o.build(), stoneMaterial(false, laid)); m.castShadow = m.receiveShadow = true; return m; }
/** A vault of laid blocks across a ditch, broken off at the ends given, each from -1 (left bank) to 1 (right). */
export function arch(o: Soup, a: { half: number; z: number; deep: number; thick: number; spring: number; rise: number; from: number; to: number; seed: number }) {
  const n = 46, T = [0.12, 0.12, 0.13], at = (t: number) => { const s = Math.min(1, Math.max(-1, t)); return { x: s * a.half, y: a.spring + a.rise * Math.sqrt(Math.max(0, 1 - s * s * 0.94)) }; }, p = (i: number, up: number, side: number) => {
    const end = i === 0 || i === n, rag = end ? (hash(Math.round(up * 3), Math.round(side * 5), a.seed + i) - 0.5) * 0.09 : 0, t = a.from + (a.to - a.from) * i / n + rag, q = at(t), w = at(t + 0.01), dx = w.x - q.x, dy = w.y - q.y, l = Math.hypot(dx, dy) || 1, k = (up - 0.5) * a.thick + (noise(i * 0.7, up * 3, side * 3 + a.seed) - 0.5) * 0.16; return [q.x - dy / l * k, q.y + dx / l * k, a.z + (side - 0.5) * a.deep + (noise(i * 0.6, up * 2 + 9, side * 2) - 0.5) * 0.14]; };
  const strip = (m: number, f: (i: number, j: number) => number[]) => o.grid(n, m, (i, j) => { const [x, y, z] = f(i, j); return o.vert(x!, y!, z!, T, j === 0 || j === m ? 0.3 : 0, 0, 1); });
  strip(4, (i, j) => p(i, 1, 1 - j / 4)); strip(4, (i, j) => p(i, 0, j / 4)); strip(3, (i, j) => p(i, j / 3, 1)); strip(3, (i, j) => p(i, 1 - j / 3, 0));
  for (const [i, s] of [[0, 1], [n, -1]] as const) o.grid(3, 3, (u, v) => { const [x, y, z] = p(i, v / 3, s > 0 ? u / 3 : 1 - u / 3); return o.vert(x!, y!, z!, T, 0.2, 0, 1); });
}
