import type { V3 } from '../../types.ts';
import { clamp, v } from '../../math.ts';
export { box } from '../minos/plan.ts';

/** Every measure of Charon's fight, metres and seconds, shared by the sim and the picture. All in the frame of his ship: she lies along Z with her deck at y 0, Dante comes aboard over the stern at +Z, and he has the bow.
 *  He stands on the bed of the river. While he kneels in it he looks like a tall man in a boat; when he gets up the mast comes to his breast. */
export const M = {
  /** Half the length of the ship and half her beam, the rail, and how thick her deck is. */ ship: { l: 24, w: 7, rail: 1.1, thick: 1.2 },
  mast: { z: -3, h: 15, r: 0.45 }, water: -3.2, bed: -15,
  /** The ferryman. `hip`: how high it is over the bed when he stands. */
  size: { hip: 17, shoulder: 10.5, half: 5.4, head: 14.2, crown: 17, upper: 6.4, fore: 6.2, hand: 3.4 },
  /** The oar, from the hand to the end of the blade. Once the blade is gone, the stave. */ oar: { l: 44, stave: 24, high: 0.7 },
  /** Holes he makes in her: three across, eight along. */ plank: { cols: 3, rows: 8 },
  /** Between the halves. */ rise: { gap: 3.6, deep: 2.2, wide: 4.2 },
  /** Along what is left, turned over. */ keel: { l: 11, w: 2.3, y: 1.2, x: 0 },
} as const;
export type Hand = 'L' | 'R';
export const HANDS: readonly Hand[] = ['L', 'R'];
/** +1 for his left, at +X when he faces +Z. */
export const side = (h: Hand) => h === 'L' ? 1 : -1;

/** Those who have paid already. Where each stands on the deck when Dante comes aboard. */
export const SOULS = Array.from({ length: 84 }, (_, i) => { const a = (i * 0.61803) % 1, b = (i * 0.75488 + 0.31) % 1, x = (a * 2 - 1) * (M.ship.w - 0.9), z = (b * 2 - 1) * (M.ship.l - 4) - 1; return { i, x, z: Math.abs(x) < 1.6 && z > 4 ? z - 18 : z }; });

export const cellOf = (p: V3) => { const c = Math.floor((p.x / M.ship.w + 1) / 2 * M.plank.cols), r = Math.floor((p.z / M.ship.l + 1) / 2 * M.plank.rows); return c < 0 || r < 0 || c >= M.plank.cols || r >= M.plank.rows ? -1 : r * M.plank.cols + c; };
export const cellAt = (i: number): V3 => { const c = i % M.plank.cols, r = Math.floor(i / M.plank.cols); return v(((c + 0.5) / M.plank.cols * 2 - 1) * M.ship.w, 0, ((r + 0.5) / M.plank.rows * 2 - 1) * M.ship.l); };
export const CELL = { x: M.ship.w / M.plank.cols, z: M.ship.l / M.plank.rows };

/** The two halves stand on their broken ends with their decks to each other, and the thwarts are the rungs: from one to the other and always higher. */
export interface Rung { i: number; /** +1 on the half that was the stern. */ s: 1 | -1; p: V3 }
export const RUNGS: Rung[] = [[1, -2, 0], [-1, 1.5, 0.6], [1, 2.6, 2.9], [-1, -0.6, 5.2], [1, -2.6, 7.5], [-1, 1.2, 9.8], [1, 2.2, 12.1], [-1, -0.8, 14.4]].map(([s, x, y], i) => ({ i, s: s as 1 | -1, p: v(x, y, s * (M.rise.gap + M.rise.deep / 2 + y * 0.05)) }));
export const rungOf = (p: V3) => { let b = -1, d = 2.6; for (const r of RUNGS) { const q = Math.abs(p.y - r.p.y) + Math.max(0, Math.abs(p.x - r.p.x) - M.rise.wide / 2) + Math.max(0, Math.abs(p.z - r.p.z) - M.rise.deep / 2); if (q < d) { d = q; b = r.i; } } return b; };

export interface Limb { /** Middle of the palm. */ p: V3; yaw: number; pitch: number; roll: number; /** 0 flat, 1 a fist. */ curl: number }
/** What the picture needs to pose him. `base` is his hip joint; the shoulders stand `lean` metres before it. */
export interface Frame { base: V3; lean: number; yaw: number; gaze: V3; jaw: number; L: Limb; R: Limb }
export function shoulderOf(f: Frame, h: Hand): V3 { const s = side(h) * M.size.half, c = Math.cos(f.yaw), q = Math.sin(f.yaw), l = f.lean; return v(f.base.x + s * c + l * q, f.base.y + Math.sqrt(Math.max(9, M.size.shoulder ** 2 - l * l)), f.base.z - s * q + l * c); }
export function headOf(f: Frame): V3 { const l = f.lean * 1.35, c = Math.cos(f.yaw), q = Math.sin(f.yaw); return v(f.base.x + l * q, f.base.y + Math.sqrt(Math.max(16, M.size.head ** 2 - l * l)), f.base.z + l * c); }
export const onDeck = (p: V3, pad = 1): V3 => v(clamp(p.x, -M.ship.w + pad, M.ship.w - pad), 0, clamp(p.z, -M.ship.l + pad, M.ship.l - pad));
export const onKeel = (p: V3, pad = 0.6): V3 => v(clamp(p.x, -M.keel.w + pad, M.keel.w - pad), M.keel.y, clamp(p.z, -M.keel.l + pad, M.keel.l - pad));
export type RideId = 'stave' | 'over' | 'vex';
