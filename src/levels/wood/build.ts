import type { Mover, Solid, V3 } from '../../sim/types.ts';
import { Kit } from '../kit.ts';

/** What a solid looks like. The level draws its own matter; see src/render/props/wood. */
export type Form = 'ground' | 'slope' | 'water' | 'floor' | 'rock' | 'cliff' | 'bank' | 'stone' | 'trunk' | 'stump' | 'log' | 'root' | 'thicket' | 'giant' | 'bough' | 'snag' | 'twisted' | 'boulder' | 'hidden';
/** A slope is stepped underfoot and drawn as one natural incline. */
export interface Ramp { a: [number, number, number]; b: [number, number, number]; w: number; h: number; form: Form }
/** A log that is upright until the player comes within `near` metres, then topples into its solid's place. */
export interface Falls { id: string; near: number }

/** What each form sounds like underfoot. */
const SKIN: Partial<Record<Form, string>> = { ground: 'earth', slope: 'earth', hidden: 'earth', trunk: 'bark', stump: 'bark', log: 'bark', root: 'bark', thicket: 'bark', giant: 'bark', snag: 'bark', twisted: 'bark', bough: 'bark' };

export class WoodKit extends Kit {
  forms: { s: Solid; form: Form }[] = []; falls: Falls[] = []; ramps: Ramp[] = []; /** The stretches of the flight, each from high to low. */ runs: Ramp[] = [];
  put(form: Form, x: number, top: number, z: number, w: number, d: number, h: number, o: { climb?: boolean; yaw?: number; id?: string } = {}): Solid {
    const s = this.slab(x, top, z, w, d, h, { ...o, skin: SKIN[form] ?? 'rock', hidden: true }); this.forms.push({ s, form }); return s;
  }
  /** Climbable standing tree with a broken, flat crown. */
  tree(x: number, base: number, top: number, z: number, w: number, d = w) { return this.put('trunk', x, top, z, w, d, top - base, { climb: true }); }
  /** Dead things that stand about, and mossed stones: sculpted figures, so the box only says where a body stops. `s`: their size against the usual. */
  snag(x: number, base: number, z: number, s = 1) { return this.put('snag', x, base + 3.6 * s, z, 2.3 * s, 2.3 * s, 4 * s); }
  twisted(x: number, base: number, z: number, s = 1) { return this.put('twisted', x, base + 9 * s, z, 2.8 * s, 2.8 * s, 10 * s); }
  boulder(x: number, base: number, z: number, s = 1) { return this.put('boulder', x, base + 0.85 * s, z, 1.9 * s, 1.7 * s, 1.4 * s); }
  /** Living giant: far too tall and sheer to climb. */
  giant(x: number, base: number, z: number, w = 3.4) { return this.put('giant', x, base + 34, z, w, w, 36); }
  /** Terraced ground from a to b, in rises the player walks over. */
  slope(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, w: number, h = 4, form: Form = 'slope') {
    this.ramps.push({ a: [x0, y0, z0], b: [x1, y1, z1], w, h, form }); const n = Math.max(1, Math.ceil(Math.abs(y1 - y0) / 0.36)), len = Math.hypot(x1 - x0, z1 - z0), yaw = Math.atan2(x1 - x0, z1 - z0);
    for (let i = 0; i < n; i++) { const u = (i + 0.5) / n; this.put('hidden', x0 + (x1 - x0) * u, y0 + (y1 - y0) * (n > 1 ? i / (n - 1) : 1), z0 + (z1 - z0) * u, w, len / n + 0.12, h, { yaw }); }
  }
  /** One stretch of the flight: a sloped floor between two banks that cannot be climbed. */
  run(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, w: number) {
    this.slope(x0, y0, z0, x1, y1, z1, w); this.runs.push(this.ramps.at(-1)!);
    const yaw = Math.atan2(x1 - x0, z1 - z0), len = Math.hypot(x1 - x0, z1 - z0) - 4, px = Math.cos(yaw), pz = -Math.sin(yaw), top = Math.max(y0, y1) + 3.8;
    for (const s of [-1, 1]) this.put('bank', (x0 + x1) / 2 + px * s * (w / 2 + 1.5), top, (z0 + z1) / 2 + pz * s * (w / 2 + 1.5), 4, len, 11, { yaw });
  }
  /** Log from a to b, its top level at y. */
  log(x0: number, z0: number, x1: number, z1: number, y: number, w = 2.4, near = 0, id?: string) {
    const s = this.put('log', (x0 + x1) / 2, y, (z0 + z1) / 2, w, Math.hypot(x1 - x0, z1 - z0), w * 0.9, { yaw: Math.atan2(x1 - x0, z1 - z0), id }); if (near) this.falls.push({ id: s.id, near }); return s;
  }
  /** A log of the flight that will not bear him twice: it lies in two lengths, and each goes down so long after he has set foot on the first (the triggers `crack-<id>`; life.ts shakes it for as long). */
  rotten(x0: number, z0: number, x1: number, z1: number, y: number, w: number, near: number, id: string) {
    const u = 0.54, x = x0 + (x1 - x0) * u, z = z0 + (z1 - z0) * u; this.log(x0, z0, x, z, y, w, near, id); this.log(x, z, x1, z1, y, w, near, `${id}-far`); this.rot.push({ id, x: x0, y, z: z0 });
  }
  rot: { id: string; x: number; y: number; z: number }[] = [];
  /** A great bough that breathes: a platform that moves along `path` (offsets from here) and rests at each end. */
  bough(id: string, x: number, top: number, z: number, w: number, d: number, path: V3[], o: Partial<Omit<Mover, 'id' | 'solid' | 'path'>> = {}): Mover { return this.mover(this.put('bough', x, top, z, w, d, 1.2, { id }), path, { id: `${id}-way`, pause: 1.6, speed: 2.6, ...o }); }
  /** Low root across the way, for vaulting. */
  root(x: number, base: number, z: number, w: number, h = 0.9, yaw = 0) { return this.put('root', x, base + h, z, w, 0.7, h + 0.4, { yaw }); }
  thicket(x: number, base: number, z: number, w: number, d: number, h: number, id?: string) { return this.put('thicket', x, base + h, z, w, d, h + 1, { id }); }
}
