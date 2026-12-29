import type { Kit } from '../kit.ts';
import type { Mover, RouteMode, Solid, V3 } from '../../sim/types.ts';
import { v } from '../../sim/math.ts';

/** The fourth circle is a bowl centred on the origin. South (+z, where you come in) is 0 degrees and east (+x) is 90.
 *  The squanderers hold the east half, the hoarders the west, and they meet in the north at 180. */
export const BOWL = {
  floor: 34, moat: -16, shelf: -16, terrace: 36, rim: 76,
  shelfIn: 42, terraceIn: 75, rimIn: 86, rimOut: 100,
  /** Half angle of the notch cut in the south wall for the gate. */
  notch: 14, step: 12,
  ring: [48, 57, 68],
} as const;
const D = Math.PI / 180;
export const polar = (r: number, deg: number, y = 0): V3 => v(r * Math.sin(deg * D), y, r * Math.cos(deg * D));
type Opt = { climb?: boolean; skin?: string; id?: string };
/** Box whose width runs along the ring and whose depth points at the centre. */
export function arc(k: Kit, r: number, deg: number, top: number, w: number, d: number, h: number, o: Opt = {}): Solid {
  const p = polar(r, deg); return k.slab(p.x, top, p.z, w, d, h, { yaw: deg * D, ...o });
}
/** A climb with a face of limited height on a plain pier, so it can only be started from the ledge below it. */
export function face(k: Kit, r: number, deg: number, top: number, w: number, d: number, h: number, skin = 'masonry') {
  arc(k, r, deg, top, w, d, h, { climb: true, skin }); if (top - h > BOWL.shelf + 1) arc(k, r, deg, top - h, w - 0.4, d - 0.4, top - h - BOWL.shelf, { skin });
}
export const goArc = (k: Kit, mode: RouteMode, r: number, deg: number, y: number, rad?: number) => { const p = polar(r, deg); k.go(mode, p.x, y, p.z, rad); };

const less = (a: V3, b: V3): V3 => v(a.x - b.x, a.y - b.y, a.z - b.z);
/** Offsets for a mover that follows the ring from one bearing to another, at radius `r`. */
export function course(r: number, a0: number, a1: number): V3[] { const n = Math.max(2, Math.ceil(Math.abs(a1 - a0) / 6)), o = polar(r, a0); return Array.from({ length: n + 1 }, (_, i) => less(polar(r, a0 + (a1 - a0) * i / n), o)); }
type Roll = Partial<Omit<Mover, 'solid' | 'path'>>;
/** A weight that rolls round the ring from bearing to bearing and back, hurting whoever it meets. Square, so that its fixed box suits a round road. */
export function roller(k: Kit, r: number, a0: number, a1: number, floor: number, size: number, o: Roll = {}): Mover {
  const p = polar(r, a0); return k.mover(k.slab(p.x, floor + size, p.z, size * 0.9, size * 0.9, size, { yaw: (a0 + a1) / 2 * D, skin: 'weight', hidden: true }), course(r, a0, a1), { speed: 5, pause: 0.5, hit: { damage: 30, knock: 8 }, ...o });
}
/** A weight that rolls across the road, from the inner edge to the outer and back. */
export function crosser(k: Kit, deg: number, r0: number, r1: number, floor: number, size: number, o: Roll = {}): Mover {
  const p = polar(r0, deg), q = less(polar(r1, deg), p); return k.mover(k.slab(p.x, floor + size, p.z, size * 0.9, size * 0.9, size, { yaw: deg * D, skin: 'weight', hidden: true }), [v(), q], { speed: 5, pause: 0.6, hit: { damage: 30, knock: 6 }, ...o });
}

export interface Piece { a0: number; a1: number; mid: number; r: number; y: number }
type SegOpt = Opt & { d?: number; r?: number; h?: number; mode?: RouteMode; route?: boolean; /** Also steer to the far end: for beams too narrow to cut across. */ tip?: boolean };
/** Lays a path round a ring, piece after piece. Lengths and gaps are metres along the ring's own radius. */
export class Path {
  private k: Kit; r: number; a: number; dir: 1 | -1; skin = 'masonry';
  constructor(k: Kit, r: number, a: number, dir: 1 | -1 = 1) { this.k = k; this.r = r; this.a = a; this.dir = dir; }
  private deg(m: number) { return m / this.r / D; }
  seg(gap: number, len: number, y: number, o: SegOpt = {}): Piece {
    const { d = 5, r = this.r, h = 60, mode = 'run', route = true, tip = false, ...s } = o;
    const a0 = this.a + this.dir * this.deg(gap), a1 = a0 + this.dir * this.deg(len), n = Math.ceil(len / 8);
    for (let i = 0; i < n; i++) {
      const m = a0 + (a1 - a0) * (i + 0.5) / n;
      // Neighbours overlap so that the outer edge has no notches.
      const w = len / n * (r / this.r) + (n > 1 ? d * len / n / r * 0.5 : 0);
      if (s.climb) face(this.k, r, m, y, w, d, Math.min(h, 12), s.skin ?? this.skin); else arc(this.k, r, m, y, w, d, Math.min(h, y - BOWL.shelf), { skin: this.skin, ...s });
      if (route) goArc(this.k, mode, r, m, y);
    }
    if (tip) goArc(this.k, 'run', r, a1 - this.dir * this.deg(0.8), y);
    this.a = a1; return { a0, a1, mid: (a0 + a1) / 2, r, y };
  }
  /** A gap too wide to leap, crossed on the back of a squared weight that slides along a rail to the next piece and back. */
  ferry(gap: number, y: number, o: Roll & { w?: number; h?: number } = {}): Mover {
    const { w = 4.4, h = 4.2, ...m } = o, a0 = this.a + this.dir * this.deg(w / 2 + 0.8), a1 = this.a + this.dir * this.deg(gap - w / 2 - 0.8), mid = (a0 + a1) / 2, n = Math.ceil(gap / 8);
    for (let i = 0; i < n; i++) arc(this.k, this.r, this.a + this.dir * this.deg(gap * (i + 0.5) / n), y - h, gap / n + 0.3, 1.5, 1.6, { skin: 'bark' });
    const p = polar(this.r, a0), car = this.k.slab(p.x, y, p.z, w, w, h, { yaw: mid * D, skin: 'iron', climb: true }), path = course(this.r, a0, a1), mv = this.k.mover(car, path, { speed: 4.5, pause: 1.6, ...m });
    this.k.ride(mv, path.length - 1); this.a += this.dir * this.deg(gap); return mv;
  }
  /** Low wall across the last piece, `m` metres past its start. */
  vault(p: Piece, m: number, d = 5, h = 1) { arc(this.k, p.r, p.a0 + this.dir * this.deg(m), p.y + h, 0.6, d, h, { skin: this.skin }); }
}

/** Ground, walls and death: rendered by the shell prop, so these boxes are invisible. */
export function shell(k: Kit) {
  const none = { skin: 'none' }, B = BOWL;
  for (let i = 0; i < 4; i++) k.slab(0, B.moat, 0, 2 * B.shelfIn + 4, 36, 3, { yaw: i * Math.PI / 4, ...none });
  for (let a = 0; a < 360; a += B.step) {
    const w = (r: number) => 2 * r * Math.tan(B.step / 2 * D), south = Math.min(a, 360 - a) < B.notch + 2;
    arc(k, (B.shelfIn + B.terraceIn) / 2, a, B.shelf, w(B.terraceIn), B.terraceIn - B.shelfIn, 10, none);
    if (south) continue;
    arc(k, (B.terraceIn + B.rimIn) / 2, a, B.terrace, w(B.rimIn), B.rimIn - B.terraceIn, 40, none);
    arc(k, (B.rimIn + B.rimOut) / 2, a, B.rim, w(B.rimOut), B.rimOut - B.rimIn, 80, none);
  }
}
