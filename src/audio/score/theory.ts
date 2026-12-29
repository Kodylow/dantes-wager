import type { Rnd } from '../sfx/dsp.ts';

/** Notes are written as scale degrees (0 = the final, 7 = its octave) so one tune can be bent into any mode. */
export const MODES = {
  ionian: [0, 2, 4, 5, 7, 9, 11], dorian: [0, 2, 3, 5, 7, 9, 10], phrygian: [0, 1, 3, 5, 7, 8, 10],
  lydian: [0, 2, 4, 6, 7, 9, 11], aeolian: [0, 2, 3, 5, 7, 8, 10],
} as const;
export type Mode = keyof typeof MODES;
export const semis = (mode: Mode, deg: number) => { const o = Math.floor(deg / 7); return 12 * o + MODES[mode][deg - 7 * o]; };

/** The leitmotif: seven notes in three feet, like a tercet. It steps up once, as if to refuse, then falls a fifth in broken thirds.
 *  Two properties the levels lean on: in canon with itself one foot later it moves in thirds, and against its own mirror it meets at a unison on the fourth note. */
export const MOTIF = [4, 5, 4, 2, 3, 1, 0];
/** Turned upside down about the third degree, the same tune climbs from the final to the fifth. */
export const invert = (m: number[]) => m.map(d => 4 - d);
/** Harmony under the motif: [note index, root degree]. */
export type Roots = [number, number][];
export const FALL: Roots = [[0, 0], [3, -2], [4, -1], [6, 0]];
export const RISE: Roots = [[0, 0], [3, 5], [5, 3], [6, 0]];
export const RETRO: Roots = [[0, 0], [1, -1], [3, -2], [4, 0]];

/** The degree a perfect fifth above `d`; where the mode only offers a tritone, the sixth is sung instead. */
export const fifth = (mode: Mode, d: number) => semis(mode, d + 4) - semis(mode, d) === 7 ? d + 4 : d + 5;
export const starts = (durs: number[]) => { let t = 0; return durs.map(d => { const s = t; t += d; return s; }); };
export const pick = <T>(r: Rnd, a: readonly T[]): T => a[Math.floor(r() * a.length)];
/** Terza rima: aba bcb cdc. Line n rhymes with letter 0, 1, 2 ... and lines that rhyme share a pitch level and ornament. */
export const rhyme = (n: number) => Math.floor(n / 3) + (n % 3 === 1 ? 1 : 0);
