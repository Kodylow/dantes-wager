import type { Solid, V3 } from '../../sim/types.ts';
import { v } from '../../sim/math.ts';
import { Kit } from '../kit.ts';
/** Shared measurements for Cocytus, used by the level, its scenes and its set dressing.
 *  The well is a ring round the world origin. `a` is degrees round it: 0 is where Dante arrives (+Z), growing to his left (31.83). */
export const RIM = 110, LAKE = -34;
export const NIMROD = { a: 0, r: 102 }, EPHIALTES = { a: 55, r: 105 }, ANTAEUS = { a: 98, r: 95 }, BRIAREUS = { a: 334, r: 103 };
/** Where the hand rests on the rim, and where it sets you down. */
export const PALM = { a: 98, r: 106.4, y: 0.5 }, SET_DOWN = { a: 109, r: 92 };
export const HOLE = { a: 243, r: 66 }, ALBERIGO = { a: 274, r: 33 }, BOCCA = { a: 214, r: 58.5 }, BROTHERS = { a: 119.5, r: 92 };
/** What beats the air at the centre. `a` is the way it faces. */
export const CAUSE = { a: 262 };
/** The way the palm goes, as points in Antaeus' own frame (x, height, r): up off the rim, then out over the dark. */
export const STOOP_PATH: [number, number, number][] = [[-1, 2.4, 105.8], [-12, 0.6, 103.4]];
/** The prison of Famine, built far outside the well where only the camera goes. */
export const MEW = v(900, 0, 0);
/** Where the light comes from; the ice lets it through. */
export const KEY = v(-0.62, 0.62, 0.48);
const rad = Math.PI / 180;
export const polar = (a: number, r: number, y = 0): V3 => v(-r * Math.sin(a * rad), y, r * Math.cos(a * rad));
export const yawAt = (a: number) => -a * rad;
/** Point in a giant's own frame: `x` metres along the rim (positive back the way you came), `r` metres from the well's centre line. */
export const local = (a: number, x: number, r: number, y = 0): V3 => { const c = Math.cos(a * rad), s = Math.sin(a * rad); return v(x * c - r * s, y, x * s + r * c); };

export type Matter = 'rock' | 'masonry' | 'ice' | 'drift' | 'unseen';
/** Everything in this level is drawn by its own merged geometry, so solids are hidden, and what they are drawn as lives here. */
export const matter = new Map<string, Matter>();
/** What each matter sounds like underfoot. */
const SKIN: Record<Matter, string> = { rock: 'rock', masonry: 'masonry', ice: 'ice', drift: 'snow', unseen: 'flesh' };
type O = { climb?: boolean; m?: Matter; h?: number; id?: string };
export class Ring extends Kit {
  /** Box placed on the ring: w along it, d across it, standing `h` tall under `top`. */
  arc(a: number, r: number, top: number, w: number, d: number, o: O = {}): Solid {
    const p = polar(a, r), s = this.slab(p.x, top, p.z, w, d, o.h ?? 44 + top, { id: o.id, yaw: yawAt(a), climb: o.climb, skin: SKIN[o.m ?? 'rock'] }); s.hidden = true; matter.set(s.id, o.m ?? 'rock'); return s;
  }
  /** Box in a giant's own frame, from x0..x1, r0..r1, y0..y1. */
  part(a: number, x0: number, x1: number, r0: number, r1: number, y0: number, y1: number, o: O = {}): Solid {
    const p = local(a, (x0 + x1) / 2, (r0 + r1) / 2), s = this.slab(p.x, y1, p.z, x1 - x0, r1 - r0, y1 - y0, { yaw: yawAt(a), climb: o.climb, skin: SKIN[o.m ?? 'unseen'] }); s.hidden = true; matter.set(s.id, o.m ?? 'unseen'); return s;
  }
  box(x: number, top: number, z: number, w: number, d: number, h: number, o: O = {}): Solid { const s = this.slab(x, top, z, w, d, h, { climb: o.climb, skin: SKIN[o.m ?? 'rock'] }); s.hidden = true; matter.set(s.id, o.m ?? 'rock'); return s; }
  /** A wall of ice along the ring that cannot be climbed. */
  ridge(a0: number, a1: number, r: number, h = 13) { const n = Math.max(1, Math.round((a1 - a0) * rad * r / 9)); for (let i = 0; i < n; i++) { const a = a0 + (i + 0.5) * (a1 - a0) / n; this.arc(a, r, LAKE + h, (a1 - a0) / n * rad * r + 1.4, 3, { m: 'ice', h: h + 1 }); } }
  spoke(a: number, r0: number, r1: number, h = 13) { this.arc(a, (r0 + r1) / 2, LAKE + h, 3, r1 - r0, { m: 'ice', h: h + 1 }); }
  to(mode: Parameters<Kit['go']>[0], a: number, r: number, y: number, rr?: number) { const p = polar(a, r); this.go(mode, p.x, y, p.z, rr); }
}
/** The hollow behind the margin where one of the giants "round about" (31.43) sleeps on his back; nobody names him. Ours. `a` is its frame; he lies along the rim, his feet toward the way in. */
export const SLEEPER = { a: 80, r: 156 };
/** How far belly and breast rise, and over how long. */
export const BREATH = { belly: 1.4, breast: 2.6, secs: 3.2, hold: 1.4 };
/** The rolling block in Caina: the frame it rolls in, and how big it is. */
export const ROLL = { a: 140, r: 105.3, size: 4.2 };
/** Standing shards that can be pushed over to make a road, by the block each stands on. `to` is the ring angle it falls toward; the one without falls outward, to the wall. One is rotten and breaks to `road` metres. */
export const FALLS: { id: string; a: number; r: number; to?: number; road?: number }[] = [{ id: 'fall0', a: 274, r: 65.5, to: 285 }, { id: 'fall2', a: 296, r: 65.5, to: 307, road: 6.6 }, { id: 'fallb', a: 296, r: 65.5 }];
export const FALL = { top: 6, length: 9.6 };
/** Ser Branca d'Oria, behind Alberigo in the poem and here behind a wall (33.134-141). */
export const BRANCA = { a: 296, r: 81.5 };
/** The wretches of Ptolomea who offer to open the ice for a promise. Only the honest have a `door`. */
export const OATHS: { id: string; a: number; r: number; door?: string }[] = [
  { id: 'o1', a: 349, r: 43, door: 'gate1' }, { id: 'o2', a: 352, r: 25 },
  { id: 'o3', a: 326, r: 44 }, { id: 'o4', a: 319, r: 36 }, { id: 'o5', a: 327, r: 20, door: 'gate2' },
  { id: 'o6', a: 306, r: 43 }, { id: 'o7', a: 298, r: 33 }, { id: 'o8', a: 305, r: 22 },
];
/** The hanging ice, over the last of the outer ring: what it covers, how high it hangs, and the wall that shuts it at the far end. */
export const FANGS = { a0: 309, a1: 341, r0: 57, r1: 78, y: 13.5, gate: 344, mid: { a: 326, r: 65.5 }, /** Columns, floor to roof: where, and how thick. */ posts: [[334, 73, 4.4], [320, 72, 3.6], [328.5, 58.5, 3.6]] as const };
/** The two frozen locks in Antenora, each in the beat of a brute. */
export const LOCKS = [{ a: 199, r: 58 }, { a: 217, r: 73.6 }];
/** Slabs that slide off before the beat of the wings with a wall of ice standing on them, as ring angle and radius at each end. */
export const SAILS: { from: [number, number]; to: [number, number]; face: number; w: number; speed: number }[] = [{ from: [269.5, 38], to: [230, 38], face: 246, w: 5.6, speed: 4 }];
/** Where the lake ends, under his knees. */
export const EXIT = { a: 247, r: 17.4 };
/** What is told him when the wind kills him. */ export const WIND_KILLS: [string, string] = ['The wind had you', 'It gives warning. Put stone or ice between you and it.'];
