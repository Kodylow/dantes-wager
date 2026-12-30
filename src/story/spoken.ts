import type { Line, Shot } from './types.ts';
import TIMES from './spoken.times.json' with { type: 'json' };

/** The lines of the scenes that somebody has said aloud (tools/voice/cast.py): their files are public/assets/sound/voices/<key>.mp3, and here is how many seconds each one lasts.
 *  A line finds its recording by who says it and by its place in the poem, so the words on the screen can be corrected without losing the voice. One with no recording is hummed, as before. */
export const RECORDED = TIMES as Record<string, number>;
const slug = (s: string) => s.toLowerCase().replace(/^(the|a) /, '').replace(/[^a-z]+/g, '-').replace(/^-|-$/g, '');
export const keyOf = (l: Line) => l.ref ? `${l.ref.join('.')}.${slug(l.who)}` : '';
export const spoken = (l?: Line): number => l ? RECORDED[keyOf(l)] ?? 0 : 0;

/** The verses everything else falls silent for, before and after: the words over the gate, the angel, the last of Francesca, Farinata alone, what Brunetto taught, Ulysses' last, the stars. Any line inside one of these is great. */
const GREAT: [number, number, number][] = [[3, 1, 9], [5, 103, 107], [5, 137, 138], [5, 141, 142], [9, 91, 99], [10, 46, 48], [10, 91, 93], [15, 84, 85], [26, 112, 120], [26, 136, 142], [33, 73, 75], [34, 139, 139]];
export const great = (l: Line) => !!l.ref && GREAT.some(([c, a, b]) => l.ref![0] === c && l.ref![1] >= a && l.ref![2] <= b);
/** Seconds after the picture changes before a voice begins, and after it ends before the next picture. */
export const BREATH = 0.35, REST = 0.5, STILL = 1.3;
export const before = (l: Line) => great(l) ? STILL : BREATH;
/** A picture stays at least as long as what is said over it. What happens inside a shot is set by how far through it is, so it all still falls in place. */
export const roomy = (s: Shot): Shot => { const n = spoken(s.line); if (!n) return s; const need = before(s.line!) + n + (great(s.line!) ? STILL : REST); return need > s.dur ? { ...s, dur: Math.round(need * 100) / 100 } : s; };

/** All the shots of a scene, each as long as what is said over it. A line that runs on over the shots after it (`on`) has them all to be said in; if they are too short together, each gives in proportion. */
export function fit(shots: Shot[]): Shot[] {
  const out: Shot[] = []; for (let i = 0; i < shots.length;) {
    let j = i + 1; while (shots[j]?.on) j++; const run = shots.slice(i, j), l = run[0].line; i = j; if (run.length === 1 || !l) { out.push(...run.map(roomy)); continue; }
    const n = spoken(l), read = (l.plain ?? l.text).trim().split(/\s+/).length / 2.9 + 0.9, need = Math.max(read, n ? before(l) + n + (great(l) ? STILL : REST) : 0), have = run.reduce((a, s) => a + s.dur, 0), k = Math.max(1, need / have);
    out.push(...run.map((s, m) => ({ ...s, dur: Math.ceil(s.dur * k * 100) / 100, ...(m ? {} : { runs: true as const }) })));
  } return out;
}
