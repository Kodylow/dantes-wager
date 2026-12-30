import type { Solid, V3 } from '../../types.ts';
import { clamp, v } from '../../math.ts';

/** Every measure of Minos' fight, metres and seconds, shared by the sim and the picture. All in his own frame: he judges from the far end of his hall, near x 0, z 0,
 *  the floor of the hall is y 0, he faces +Z, his right hand is towards -X. Below the waist he is one tail, and the round pillars of the hall are lengths of it. */
export const M = {
  /** The king from the waist up. */
  size: { shoulder: 14, half: 8, chin: 17.5, brow: 22, crown: 30, upper: 11, fore: 11.5, hand: 5.5 },
  /** The floor: six bands across the hall, near him to far. */
  court: { half: 21, z0: 18, d: 10, rows: 6, thick: 6 }, wall: 24, vault: 40,
  pillar: { r: 2.5, x: 12, z: [28, 40, 52, 64] },
  /** The tail where it lies about the king, once he has girded himself: the road up to him. */
  coil: { c: v(0, 0, 6), r0: 18, r1: 11, y0: 3, y1: 29.5, a0: -1.25, a1: Math.PI * 4 - 0.62, n: 140, wide: 3.6 },
  knot: { c: v(0, 29.6, 18.5), r: 7.6 },
} as const;
export type Hand = 'L' | 'R';
export const HANDS: readonly Hand[] = ['L', 'R'];
/** +1 for the hand at +X, his left. */
export const side = (h: Hand) => h === 'L' ? 1 : -1;

export interface Post { i: number; x: number; z: number }
/** The eight round pillars, two rows of four. He draws one in for each of the first eight sentences. */
export const PILLARS: Post[] = M.pillar.z.flatMap((z, k) => [-1, 1].map((s, j) => ({ i: k * 2 + j, x: s * M.pillar.x, z })));
/** Which pillar goes with which sentence: from the door inwards, so that the hall falls towards him. */
export const DRAWN = [6, 7, 4, 5, 2, 3, 0, 1];

export const rowZ = (r: number) => M.court.z0 + (r + 0.5) * M.court.d;
export const rowOf = (z: number) => Math.floor((z - M.court.z0) / M.court.d);
export const ROWS = Array.from({ length: M.court.rows }, (_, i) => i);

/** Where the coil hangs away, by its stones. */
const GAPS = [[24, 29], [64, 70], [104, 111]];
export interface Step { i: number; a: number; p: V3; /** The coil hangs away here: run along the wall of the one above. */ gap: boolean }
export const COIL: Step[] = Array.from({ length: M.coil.n }, (_, i) => { const C = M.coil, u = i / (C.n - 1), a = C.a0 + (C.a1 - C.a0) * u, r = C.r0 + (C.r1 - C.r0) * u; return { i, a, p: v(C.c.x + Math.sin(a) * r, C.y0 + (C.y1 - C.y0) * u, C.c.z + Math.cos(a) * r), gap: GAPS.some(([a, b]) => i >= a && i < b) }; });
/** Metres along the coil for a stone of it. */
export const strideOf = (i: number) => { const a = COIL[Math.min(i, M.coil.n - 2)].p, b = COIL[Math.min(i, M.coil.n - 2) + 1].p; return Math.hypot(a.x - b.x, a.z - b.z); };
/** Where the coil above stands up beside the gap: a wall to run on. */
export const WALLS = GAPS.map(([a, b]) => { const s = COIL[Math.round((a + b - 1) / 2)], r = Math.hypot(s.p.x - M.coil.c.x, s.p.z - M.coil.c.z) - 2.6; return { from: a, to: b, a: s.a, p: v(M.coil.c.x + Math.sin(s.a) * r, s.p.y + 2.4, M.coil.c.z + Math.cos(s.a) * r), h: v(strideOf(a) * (b - a) / 2 + 0.6, 3.4, 1.2) }; });
/** Where along the coil somebody stands, or -1. */
export function stepOf(p: V3): number { let best = -1, d = 4.5; for (const s of COIL) { const q = Math.hypot(p.x - s.p.x, p.z - s.p.z) + Math.abs(p.y - s.p.y) * 0.5; if (q < d) { d = q; best = s.i; } } return best; }

/** The nine sentences: "as many times / As grades he wishes it should be thrust down" (5.11-12). Each is the punishment of its circle, brought into his hall. */
export type Sin = 'dark' | 'wind' | 'hail' | 'weights' | 'mire' | 'tombs' | 'flakes' | 'ditches' | 'ice';
export const SENTENCES: { sin: Sin; secs: number; say: string }[] = [
  { sin: 'dark', secs: 4.5, say: 'Once: Limbo. No light. Listen for the tail' },
  { sin: 'wind', secs: 6, say: 'Twice: the storm. {parry} Hold fast' },
  { sin: 'hail', secs: 6, say: 'Three times: the hail. Keep moving' },
  { sin: 'weights', secs: 7, say: 'Four times: the weights. Stand between the lanes' },
  { sin: 'mire', secs: 6.5, say: 'Five times: the marsh. {dodge} Tear loose' },
  { sin: 'tombs', secs: 6.5, say: 'Six times: the tombs. Off the lids that glow' },
  { sin: 'flakes', secs: 6.5, say: 'Seven times: the rain of fire. Never stand still' },
  { sin: 'ditches', secs: 7, say: 'Eight times: the ditches. The floor goes, band by band' },
  { sin: 'ice', secs: 6, say: 'Nine times: the ice. {attack} {attack} Break out' },
];
/** Lids of the sixth sentence: three across each band. */
export const TOMBS = ROWS.flatMap(r => [-14, 0, 14].map((x, c) => ({ i: r * 3 + c, x, z: rowZ(r), odd: (r + c) % 2 })));
export const TOMB = { w: 13, d: 9 };
/** Lanes of the fourth: z of each great stone, and which way it rolls. */
export const LANES = [24, 34, 44, 54, 64, 74];

/** The road of the ride on the opened tail: up through the vault over the place where the sword went in, along the back of the arch it makes in the open, over the crest, and down the far side of it through the vault nearer the king. He keeps to the outer side of the arch all the way, so he comes down with his back to the king. */
export function seamWay(o: V3) { const x = clamp(o.x, -9, 9), z = clamp(o.z, 30, 62), x2 = -x * 0.6, z2 = Math.max(27, z - 18); return { x, z, x2, z2, hole: v(x, M.vault - 4, z), top: v(x, M.vault + 9, z), far: v(x2, M.vault + 11, z2 + 3), lip: v(x2, M.vault + 6, z2 - 1.7), low: v(x2, 7, z2 - 1.7), foot: v(x2 + (x2 < 0 ? 3 : -3), 0.05, z2 - 4.6) }; }

export interface Limb { /** Middle of the palm. */ p: V3; /** 0 has the fingers pointing at +Z. */ yaw: number; /** 0 palm down, 1.57 fingers up. */ pitch: number; roll: number; /** 0 flat, 1 a fist. */ curl: number }
/** What the picture needs to pose him. `base` is his waist; the shoulders stand `lean` metres before it. */
export interface Frame { base: V3; lean: number; yaw: number; gaze: V3; jaw: number; L: Limb; R: Limb }
export function shoulderOf(f: Frame, h: Hand): V3 { const s = side(h) * M.size.half, c = Math.cos(f.yaw), q = Math.sin(f.yaw), l = f.lean; return v(f.base.x + s * c + l * q, f.base.y + Math.sqrt(Math.max(9, M.size.shoulder ** 2 - l * l)), f.base.z - s * q + l * c); }
export function headOf(f: Frame): V3 { const l = f.lean * 1.35, c = Math.cos(f.yaw), q = Math.sin(f.yaw); return v(f.base.x + l * q, f.base.y + Math.sqrt(Math.max(16, 20 ** 2 - l * l)), f.base.z + l * c + 1.5); }
export function wristOf(l: Limb): V3 { const k = M.size.hand * 0.62, c = Math.cos(l.pitch); return v(l.p.x - Math.sin(l.yaw) * k * c, l.p.y - Math.sin(l.pitch) * k, l.p.z - Math.cos(l.yaw) * k * c); }
export const box = (id: string, c: V3, hx: number, hy: number, hz: number, yaw = 0, climb = false): Solid => ({ id, c: { ...c }, h: v(hx, hy, hz), yaw, climb, skin: 'none', hidden: true });
/** A round thing made of two boxes. */
export const round = (id: string, c: V3, r: number, hy: number): Solid[] => [0, 1].map(k => box(`${id}${k ? 'b' : ''}`, c, r * 0.92, hy, r * 0.92, k * Math.PI / 4));
export const inHall = (p: V3, pad = 1): V3 => v(clamp(p.x, -M.court.half + pad, M.court.half - pad), 0, clamp(p.z, M.court.z0 + pad, M.court.z0 + M.court.d * M.court.rows - pad));
export type RideId = 'seam' | 'weigh' | 'gorge';
