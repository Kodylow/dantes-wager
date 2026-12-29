/** One act shown by several recordings, cut where the body is going fastest. Between two of them the bones keep the speed they had, so a cut reads as one motion.
 *  An act says, against the game's own clock, which clip is on and which of its moments must fall on which of the game's; and, over all of it, where the whole body goes: a spin, a step past a man, a flight. */
import type { Marks } from '../assets/index.ts';

export interface Take {
  /** In the air: where the ankles hang below the hips, in hip heights: [second, left foot right, up, back, right foot right, up, back]. */ legs?: readonly (readonly [number, number, number, number, number, number, number])[];
  /** From this second of the cue. */ at: number; /** A recording, or null for the procedural pose of the same name. */ clip: string | null;
  /** The clip's contact falls here: [second of the cue, second of the clip]. With neither this nor `map`, contacts are the move's own. */ hit?: readonly [number, number];
  /** Or moment by moment: [second of the cue, second of the clip]; past the last it runs on at `rate`. */ map?: readonly (readonly [number, number])[]; rate?: number; /** The moments are passed through at an even pace, with no jolt where one ends and the next begins; and the feet and the blade go by the move's own contacts. */ flow?: boolean;
  /** Seen in a glass. */ mirror?: boolean; /** Seconds the last pose takes to give way. */ span?: number; /** Feet bear nothing: it falls or flies. */ loose?: boolean; /** One of two bodies recorded together: nothing about it is put right. */ whole?: boolean; /** From this second of the cue it lies, or goes down on the ground, and is kept touching it. */ fallen?: number;
}
/** [second, degrees turned to its left, metres right, up, back, degrees thrown on its back, degrees rolled to its left] */
export type Way = readonly [number, number, number?, number?, number?, number?, number?];
export interface Act { takes: readonly Take[]; go?: readonly Way[] }

export const takeAt = (a: Act, t: number) => { let i = 0; while (i < a.takes.length - 1 && t >= a.takes[i + 1].at) i++; return i; };
/** The second of the clip to show, where the take says so itself. `null`: it goes by its contact. */
export function mapped(k: Take, t: number, m: Marks): number | null {
  const M = k.map; if (!M) return null; const n = M.length - 1; if (t <= M[0][0]) return M[0][1]; if (t >= M[n][0]) return Math.min(m.dur, M[n][1] + (t - M[n][0]) * (k.rate ?? 1));
  let i = 0; while (t >= M[i + 1][0]) i++; const h = M[i + 1][0] - M[i][0], u = (t - M[i][0]) / h; if (!k.flow) return M[i][1] + (M[i + 1][1] - M[i][1]) * u;
  const pace = (j: number) => (M[j + 1][1] - M[j][1]) / (M[j + 1][0] - M[j][0]), at = (j: number) => { if (j === 0) return pace(0); if (j === n) return k.rate ?? pace(n - 1); const a = pace(j - 1), b = pace(j), p = M[j][0] - M[j - 1][0], q = M[j + 1][0] - M[j][0], w1 = 2 * q + p, w2 = q + 2 * p; return a * b <= 0 ? 0 : (w1 + w2) / (w1 / a + w2 / b); };
  const u2 = u * u, u3 = u2 * u; return (2 * u3 - 3 * u2 + 1) * M[i][1] + (u3 - 2 * u2 + u) * h * at(i) + (3 * u2 - 2 * u3) * M[i + 1][1] + (u3 - u2) * h * at(i + 1);
}
/** Where the body is on its way. Never overshoots a key. */
export function wayAt(go: readonly (Way | readonly number[])[], t: number, out: number[]) {
  const n = go.length - 1; let i = 0; while (i < n - 1 && t > go[i + 1][0]) i++; const a = go[i], b = go[Math.min(n, i + 1)], h = b[0] - a[0] || 1, u = Math.min(1, Math.max(0, (t - a[0]) / h)), u2 = u * u, u3 = u2 * u;
  const slope = (j: number, c: number) => { if (j <= 0 || j >= n) return 0; const p = ((go[j][c] ?? 0) - (go[j - 1][c] ?? 0)) / (go[j][0] - go[j - 1][0]), q = ((go[j + 1][c] ?? 0) - (go[j][c] ?? 0)) / (go[j + 1][0] - go[j][0]); return p * q <= 0 ? 0 : 2 * p * q / (p + q); };
  for (let c = 1; c < 7; c++) { const x = a[c] ?? 0, y = b[c] ?? 0; out[c - 1] = (2 * u3 - 3 * u2 + 1) * x + (u3 - 2 * u2 + u) * h * slope(i, c) + (3 * u2 - 2 * u3) * y + (u3 - u2) * h * slope(Math.min(n, i + 1), c); } return out;
}
