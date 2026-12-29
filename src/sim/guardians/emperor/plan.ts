import type { Solid, V3 } from '../../types.ts';
import { lerp, v } from '../../math.ts';

/** Measures shared by the rules and the picture of Lucifer, in his own frame: the ice is y 0, he faces +Z, his right hand is on -X. They are the Dis level's (`src/levels/dis/shape.ts`), so that his body there can take over the fight. */
export const E = {
  collar: 46, heads: v(0, 84, 5), hip: -84, haunch: 29,
  /** The lake before him: rows of floes, then the hard court between his hands. */
  floe: { w: 14, d: 12, thick: 5, cols: 6, rows: 12, from: 318, lift: 3.1 }, court: { x: 42, z0: 100, z1: 174, w: 14, d: 12.33 },
  /** Root of the free arm in the ice, and the hand that is laid along it. */
  free: v(64, -6, 84), laid: v(-30, 7, 164),
  /** The scar, and the ice round it that Dante stands on. */
  brow: { c: v(0, 98, 13), r: 6.5 },
  /** The way down his side: between the hair and the crust, `half` metres wide each way. */
  flank: { x: 41, z: 6, top: 40, half: 6 },
} as const;
export const box = (id: string, c: V3, hx: number, hy: number, hz: number, yaw = 0, climb = false): Solid => ({ id, c: { ...c }, h: v(hx, hy, hz), yaw, climb, skin: 'none', hidden: true });

export interface Floe { id: string; i: number; row: number; p: V3 }
export const FLOES: Floe[] = Array.from({ length: E.floe.rows * E.floe.cols }, (_, n) => { const i = n % E.floe.cols, row = Math.floor(n / E.floe.cols); return { id: `floe${row}.${i}`, i, row, p: v((i - (E.floe.cols - 1) / 2) * E.floe.w, 0, E.floe.from - E.floe.d * (row + 0.5)) }; });
export const rowOf = (z: number) => Math.floor((E.floe.from - z) / E.floe.d);

/** Plates of the court. Three rows across and two ways between them never go, so that no blow can cut him off. */
export const PLATES = Array.from({ length: 36 }, (_, n) => { const i = n % 6, j = Math.floor(n / 6); return { id: `plate${i}.${j}`, p: v((i - 2.5) * E.court.w, 0, E.court.z0 + (j + 0.5) * E.court.d), kept: j % 2 === 0 || i === 1 || i === 4 }; });

/** The raised arm as a road: from the wrist, held up at his mouth, down to the elbow and up to the shoulder. */
export interface Step { i: number; p: V3; yaw: number; run: number }
const BONES: { p: V3; w: number }[] = [{ p: v(-26, 66, 50), w: 4.5 }, { p: v(-62, 38, 72), w: 5 }, { p: v(-54, 46.4, 8), w: 6 }], COUNT = [22, 32];
export const ROAD: Step[] = (() => {
  const out: Step[] = [];
  COUNT.forEach((n, k) => { const a = BONES[k].p, b = BONES[k + 1].p, run = Math.hypot(b.x - a.x, b.z - a.z) / n, yaw = Math.atan2(-(b.x - a.x), -(b.z - a.z)); for (let i = k ? 1 : 0; i <= n; i++) { const u = i / n; out.push({ i: out.length, p: v(lerp(a.x, b.x, u), lerp(a.y, b.y, u), lerp(a.z, b.z, u)), yaw, run }); } });
  return out;
})();
/** The shoulder, broad enough to stand and look up from. */
export const SHOULDER = v(-46, 46, 4);
/** Shelves of ice in the way down, by height: which side they leave open. */
export const SHELVES: { y: number; open: -1 | 0 | 1 }[] = [[26, 1], [14, -1], [1, 0], [-11, 1], [-22, -1], [-32, 1], [-41, 0], [-51, -1], [-60, 1], [-68, 0]].map(([y, open]) => ({ y, open: open as -1 | 0 | 1 }));
export type Face = 'pale' | 'red' | 'black';
