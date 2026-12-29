import type { Enemy } from '../../sim/sim.ts';
import type { Side } from '../../sim/combat/moves.ts';
import { UMB, type Set } from './foecuts.ts';
import { Motion, type Beat, type Opts } from './motion.ts';
import type { Act } from './takes.ts';
import type { Stance } from './anim.ts';

/** How one of the many dies: by what struck him, from where, how hard, and what he lost by it. Every kind has more than one way of doing it, and no two of the last few that fell are alike.
 *  `die/<kind>/<n>`: the second half of an even number is the first seen in a glass, for the blow from the other hand. */
const glass = (a: Act): Act => ({ takes: a.takes.map(k => ({ ...k, mirror: !k.mirror })), go: a.go?.map(([t, yaw, x = 0, y = 0, z = 0, back = 0, roll = 0]) => [t, -yaw, -x, y, z, back, -roll] as const) });

/** Struck by a cut that goes to the hero's left, from the front: he is turned to his right and falls that way. */
const SPIN: Act[] = [
  { takes: [{ at: 0, clip: 'umbra/deathL', map: [[0, 0.12], [0.1, 0.36], [0.3, 0.7], [0.52, 1.12]], rate: 1.3, span: 0.05, loose: true }], go: [[0, 0], [0.12, -62, 0.05, 0.04], [0.3, -150, 0.15, 0.02], [0.52, -205, 0.2], [0.8, -212, 0.2]] },
  { takes: [{ at: 0, clip: 'umbra/deathB', map: [[0, 0.16], [0.1, 0.3], [0.34, 0.66], [0.52, 0.94]], rate: 1.2, span: 0.05, loose: true }], go: [[0, 0, 0, 0, 0, 0, 0], [0.12, -80, 0, 0.1, 0, 0, -14], [0.34, -190, 0.1, 0.08, 0, 0, -10], [0.52, -235, 0.15], [0.8, -240, 0.15]] },
  { takes: [{ at: 0, clip: 'umbra/deathF', map: [[0, 0.7], [0.12, 0.92], [0.3, 1.3], [0.5, 1.7]], rate: 1.2, span: 0.05, loose: true }], go: [[0, 0], [0.12, -70, 0.05, 0.03, 0, 0, -8], [0.32, -140, 0.2, 0, 0, 0, 0], [0.55, -165, 0.25], [0.8, -168, 0.25]] },
  // Round once on failing legs, three steps with his hands before him, and down.
  { takes: [{ at: 0, clip: 'umbra/dieSpin', map: [[0, 0.06], [0.12, 0.24], [0.4, 0.62], [0.62, 0.86], [0.78, 1.12]], span: 0.06, loose: true }], go: [[0, 0], [0.12, -56, 0.05, 0.03, 0.05, 0, -8], [0.36, -150, 0.2, 0, 0.25], [0.78, -196, 0.35, 0, 0.6]] },
];
/** Without a head he stands a moment, as if he had not been told. */
const HEADLESS: Act[] = [
  { takes: [{ at: 0, clip: 'umbra/broken', map: [[0, 0], [1, 0.4]], span: 0.32 }, { at: 0.5, clip: 'umbra/deathF', map: [[0.5, 1.02], [0.7, 1.3], [0.98, 1.85]], span: 0.18, loose: true }], go: [[0, 0], [0.1, -16, 0, 0.06, 0.02, 5], [0.3, -24], [0.98, -30, 0, 0, -0.1]] },
  { takes: [{ at: 0, clip: 'umbra/staggerB', map: [[0, 0.02], [0.26, 0.16]], span: 0.08 }, { at: 0.26, clip: 'umbra/deathF', map: [[0.26, 0.8], [0.5, 1.12], [0.78, 1.85]], span: 0.16, loose: true }], go: [[0, 0], [0.26, 14, 0, 0, -0.05], [0.78, 22, 0, 0, -0.35]] },
  { takes: [{ at: 0, clip: 'umbra/deathB', map: [[0, 0.05], [0.24, 0.18], [0.48, 0.52], [0.7, 0.94]], rate: 1.1, span: 0.1, loose: true }], go: [[0, 0], [0.24, 10, 0, 0, 0.02, -4], [0.7, 24]] },
  { takes: [{ at: 0, clip: 'umbra/broken', map: [[0, 0.2], [1, 0.6]], span: 0.22 }, { at: 0.38, clip: 'umbra/deathL', map: [[0.38, 0.62], [0.62, 0.95], [0.84, 1.3]], span: 0.2, loose: true }], go: [[0, 0], [0.38, 12, 0, 0, 0, 0, 6], [0.84, 40]] },
  { takes: [{ at: 0, clip: 'umbra/dieDrop', map: [[0, 0.04], [0.2, 0.2], [0.42, 0.52], [0.62, 0.7], [0.82, 1.1]], span: 0.14, loose: true }], go: [[0, 0], [0.2, -8, 0, 0.02, 0.02, 4], [0.82, -26]] },
];
/** What is left when the rest has gone: a pair of legs, that fold where they stand. */
const HALF: Act[] = [
  { takes: [{ at: 0, clip: 'umbra/broken', map: [[0, 0], [2, 0.3]], span: 0.5 }, { at: 0.62, clip: 'umbra/deathL', map: [[0.62, 0.68], [0.95, 1.2]], span: 0.24, loose: true }], go: [[0, 0], [0.2, 8, 0, 0, 0, 0, 4], [0.62, 14, 0, 0, 0, 0, 0], [0.95, 26]] },
  { takes: [{ at: 0, clip: 'umbra/broken', map: [[0, 0], [2, 0.3]], span: 0.38 }, { at: 0.44, clip: 'umbra/deathF', map: [[0.44, 1.05], [0.8, 1.85]], span: 0.2, loose: true }], go: [[0, 0], [0.44, -10], [0.8, -16]] },
  { takes: [{ at: 0, clip: 'umbra/deathB', map: [[0, 0.1], [0.22, 0.3], [0.5, 0.7], [0.72, 1.0]], span: 0.16, loose: true }], go: [[0, 0], [0.72, 18]] },
  { takes: [{ at: 0, clip: 'umbra/dieDrop', map: [[0, 0.1], [0.24, 0.4], [0.5, 0.6], [0.74, 1.1]], span: 0.14, loose: true }], go: [[0, 0], [0.74, 20]] },
];
/** Shut like a knife on what went in. */
const FOLD: Act[] = [
  { takes: [{ at: 0, clip: 'umbra/staggerF', map: [[0, 0.06], [0.1, 0.2], [0.3, 0.24]], span: 0.04 }, { at: 0.28, clip: 'umbra/deathF', map: [[0.28, 0.96], [0.5, 1.3], [0.74, 1.85]], span: 0.14, loose: true }], go: [[0, 0], [0.09, 0, 0, 0.05, 0.14], [0.28, 6, 0, 0, 0.18], [0.74, 24]] },
  { takes: [{ at: 0, clip: 'umbra/staggerF', map: [[0, 0.06], [0.1, 0.2], [0.24, 0.23]], span: 0.04 }, { at: 0.22, clip: 'umbra/deathL', map: [[0.22, 0.5], [0.44, 0.82], [0.68, 1.2]], span: 0.14, loose: true }], go: [[0, 0], [0.09, 0, 0, 0.05, 0.14], [0.22, -12, 0, 0, 0.18], [0.68, -60, 0, 0, 0.2]] },
  { takes: [{ at: 0, clip: 'umbra/staggerF', map: [[0, 0.06], [0.08, 0.19]], span: 0.04 }, { at: 0.12, clip: 'umbra/deathB', map: [[0.12, 0.42], [0.34, 0.72], [0.5, 0.98]], rate: 1.1, span: 0.12, loose: true }], go: [[0, 0], [0.09, 0, 0, 0.04, 0.12], [0.5, 14, 0, 0, 0.3]] },
  { takes: [{ at: 0, clip: 'umbra/staggerF', map: [[0, 0.06], [0.1, 0.2], [0.2, 0.22]], span: 0.04 }, { at: 0.18, clip: 'umbra/dieDrop', map: [[0.18, 0.36], [0.36, 0.57], [0.6, 0.95]], span: 0.12, loose: true }], go: [[0, 0], [0.09, 0, 0, 0.05, 0.14], [0.18, 4, 0, 0, 0.18], [0.6, -20, 0, 0, 0.2]] },
];
/** Off his feet. The sim carries him; he turns over on the way. */
const FLUNG: Act[] = [
  { takes: [{ at: 0, clip: 'umbra/down', map: [[0, 0.12], [0.18, 0.4], [0.36, 0.56], [0.5, 0.75]], rate: 1.2, span: 0.04, loose: true }], go: [[0, 0], [0.16, 12, 0, 0.42, 0.25, 22], [0.36, 26, 0, 0.12, 0.55, 14], [0.42, 28, 0, 0, 0.62, 0], [0.52, 30, 0, 0.1, 0.8], [0.64, 32, 0, 0, 0.95]] },
  { takes: [{ at: 0, clip: 'umbra/launch', map: [[0, 0.06], [0.2, 0.4], [0.4, 0.5]], span: 0.04, loose: true }, { at: 0.4, clip: 'umbra/deathF', map: [[0.4, 1.5], [0.56, 1.85]], span: 0.1, loose: true }], go: [[0, 0], [0.18, 90, 0, 0.5, 0.25, 30], [0.36, 172, 0, 0.3, 0.5, 6], [0.46, 196, 0, 0, 0.65, 0], [0.56, 202, 0, 0.08, 0.8], [0.7, 206, 0, 0, 0.95]] },
  // Clean over, and on his face.
  { takes: [{ at: 0, clip: 'umbra/launch', map: [[0, 0.06], [0.16, 0.38], [0.5, 0.52]], span: 0.04, loose: true }, { at: 0.44, clip: 'umbra/deathF', map: [[0.44, 1.55], [0.6, 1.9]], span: 0.09, loose: true }], go: [[0, 0], [0.14, 4, 0, 0.55, 0.2, 80], [0.3, 8, 0, 0.55, 0.5, 210], [0.46, 12, 0, 0, 0.75, 352], [0.52, 12, 0, 0.06, 0.8, 360], [0.66, 14, 0, 0, 0.95, 360]] },
];
/** Driven into the ground from above. */
const CRUSH: Act[] = [
  { takes: [{ at: 0, clip: 'umbra/deathF', map: [[0, 1.0], [0.12, 1.2], [0.26, 1.6], [0.36, 1.85]], span: 0.06, loose: true }], go: [[0, 0], [0.12, 6, 0, -0.03, -0.05, -14], [0.3, 12, 0, 0.0, -0.1], [0.38, 13, 0, 0.09, -0.12], [0.5, 14, 0, 0, -0.14]] },
  { takes: [{ at: 0, clip: 'umbra/broken', map: [[0, 0.1], [1, 0.5]], span: 0.12 }, { at: 0.3, clip: 'umbra/deathL', map: [[0.3, 0.66], [0.52, 0.98], [0.7, 1.3]], span: 0.14, loose: true }], go: [[0, 0], [0.1, 0, 0, -0.05, 0, -8], [0.3, -10, 0, 0, 0, 0, -6], [0.7, -34]] },
  { takes: [{ at: 0, clip: 'umbra/deathB', map: [[0, 0.4], [0.16, 0.74], [0.3, 0.98]], rate: 1.2, span: 0.07, loose: true }], go: [[0, 0], [0.16, 18, 0, 0], [0.3, 30], [0.36, 32, 0, 0.08], [0.46, 34]] },
  // To his knees under it, as if he had been hung on strings.
  { takes: [{ at: 0, clip: 'umbra/dieDrop', map: [[0, 0.26], [0.12, 0.55], [0.3, 0.74], [0.46, 1.1]], span: 0.06, loose: true }], go: [[0, 0], [0.12, -6, 0, -0.03], [0.46, -20]] },
];
const LIFT: Act[] = [
  { takes: [{ at: 0, clip: 'umbra/launch', map: [[0, 0.06], [0.24, 0.42], [0.42, 0.5]], span: 0.05, loose: true }, { at: 0.42, clip: 'umbra/down', map: [[0.42, 0.48], [0.56, 0.75]], rate: 1.2, span: 0.08, loose: true }], go: [[0, 0], [0.2, 20, 0, 0.6, 0.15, 34], [0.36, 34, 0, 0.42, 0.28, 30], [0.48, 40, 0, 0, 0.34, 0], [0.56, 42, 0, 0.1, 0.38], [0.66, 43, 0, 0, 0.4]] },
  { takes: [{ at: 0, clip: 'umbra/deathB', map: [[0, 0.16], [0.3, 0.5], [0.5, 0.94]], span: 0.05, loose: true }], go: [[0, 0], [0.18, -50, 0, 0.45, 0.1, 10, 14], [0.36, -110, 0, 0.2, 0.2, 0, 8], [0.46, -140, 0, 0, 0.25], [0.7, -146, 0, 0, 0.28]] },
];
const KINDS = { spin: SPIN, headless: HEADLESS, half: HALF, fold: FOLD, flung: FLUNG, crush: CRUSH, lift: LIFT } as const;
export type Kind = keyof typeof KINDS;
/** The thrown and the bowled are here too: bodies that nothing holds. */
export const DIE_ACTS: Record<string, Act> = {
  ...Object.fromEntries(Object.entries(KINDS).flatMap(([k, v]) => [...v, ...v.map(glass)].map((a, i) => [`die/${k}/${i}`, a]))),
};
const lately: string[] = []; let turn = 0;
/** Chooses, and remembers what it chose. */
export function dieOf(e: Pick<Enemy, 'lost' | 'blow'>, side: Side): string {
  const b = e.blow!, k: Kind = e.lost.includes('half') ? 'half' : b.force >= 3.2 ? 'flung' : e.lost.includes('head') ? 'headless' : b.way === 'thrust' ? 'fold' : b.way === 'down' ? 'crush' : b.way === 'up' ? 'lift' : 'spin', n = KINDS[k].length;
  // Which way he is turned is the blade's to say; where that does not matter, he takes whichever was not seen lately.
  const right = (b.way === 'right') !== (side === 'back'), sided = k === 'spin' || (k === 'headless' || k === 'half') && (b.way === 'left' || b.way === 'right'); turn++;
  const all = [...Array(n * 2).keys()].filter(i => !sided || (i >= n) === right).map(i => `die/${k}/${i}`), age = (id: string) => { const i = lately.lastIndexOf(id); return i < 0 ? 99 : lately.length - i; }, twin = (id: string) => { const i = +id.split('/')[2]; return `die/${k}/${(i + n) % (2 * n)}`; };
  const id = all.map((c, i) => [c, Math.min(age(c), age(twin(c)) + 0.5) + ((i + turn) % all.length) * 0.01] as const).sort((x, y) => y[1] - x[1])[0][0]; lately.push(id); if (lately.length > 12) lately.shift(); return id;
}

// --- those who saw it ---------------------------------------------------------------
const M = (beats: [number, Beat][], o: Opts = {}) => new Motion(beats, { base: UMB, lead: 0.02, ...o }), st = (l: [number, number, number], r: [number, number, number], quick = 0.16): Stance => ({ l, r, quick }), BACK = st([-0.2, 0.42, 0.5], [0.2, 0.0, -0.3]), WIDE = st([-0.24, 0.1, 0.5], [0.24, 0.5, -0.6]);
/** Two in five turn and run from it, and look round when their backs have been to it for too long. The sim says how far. */
export const AWE_ACTS: Record<string, Act> = (() => { const a: Act = { takes: [{ at: 0, clip: 'umbra/flee', map: [[0, 0.1], [0.16, 0.22]], rate: 1.35, span: 0.12, loose: true }], go: [[0, 0], [0.2, 165, 0, -0.03, 0, -6], [0.55, 192, 0, -0.02, 0, -10], [0.78, 300], [0.95, 360], [2, 360]] }; return { 'awe/3': a, 'awe/4': glass(a) }; })();
export const AWE_CUTS: Set = {
  // Both arms before the face, and away.
  'awe/0': M([[0, {}], [0.12, { y: 0.76, z: 0.1, pr: [0.14, -0.2, 0], ch: [0.16, -0.35, 0.05], hd: [-0.3, 0.6, 0.1], L: [-0.12, 1.62, -0.36], R: [0.2, 1.6, -0.36], b: [-0.5, 0.8, 0.1], curl: [0.05, 1] }], [0.42, { y: 0.74, z: 0.12, pr: [0.1, -0.3, 0], ch: [0.08, -0.45, 0.05], hd: [-0.2, 0.75, 0.1], L: [-0.1, 1.56, -0.4], R: [0.22, 1.5, -0.38], b: [-0.5, 0.8, 0.1], curl: [0.05, 1] }], [0.7, { y: 0.8, pr: [-0.04, 0, 0], ch: [-0.2, -0.1, 0], L: [-0.24, 1.3, -0.4], R: [0.22, 1.2, -0.4], b: [-0.3, 0.6, -0.7], curl: [0.1, 1] }], [0.95, {}]], { steps: [[0, BACK]], rest: [0.35, 0.45] }),
  // One hand flung up, the sword held out between them at the end of a straight arm.
  'awe/1': M([[0, {}], [0.13, { y: 0.8, z: 0.14, pr: [0.2, 0.4, 0], ch: [0.12, 0.4, -0.06], hd: [-0.15, -0.7, 0], L: [-0.4, 1.66, -0.24], R: [0.24, 1.36, -0.6], b: [-0.05, 0.25, -0.97], curl: [0, 1] }], [0.45, { y: 0.77, z: 0.12, pr: [0.14, 0.45, 0], ch: [0.06, 0.45, -0.06], hd: [-0.1, -0.8, 0], L: [-0.42, 1.5, -0.2], R: [0.22, 1.3, -0.62], b: [-0.05, 0.2, -0.97], curl: [0, 1] }], [0.72, { y: 0.82, L: [-0.36, 1.2, -0.26], R: [0.2, 1.2, -0.5], b: [-0.2, 0.3, -0.9] }], [0.95, {}]], { steps: [[0, WIDE]], rest: [0.35, 0.45] }),
  // Doubled away from it behind his own shoulder.
  'awe/2': M([[0, {}], [0.14, { y: 0.68, z: 0.08, pr: [0.02, -0.7, 0.05], ch: [-0.3, -0.7, 0.1], hd: [-0.3, 0.9, 0.25], L: [0.02, 1.58, -0.3], R: [0.4, 1.0, -0.1], b: [0.3, 0.3, 0.9], curl: [0.1, 1] }], [0.46, { y: 0.66, z: 0.1, pr: [0.0, -0.75, 0.05], ch: [-0.34, -0.75, 0.1], hd: [-0.2, 1.1, 0.2], L: [0.0, 1.5, -0.34], R: [0.4, 0.98, -0.1], b: [0.3, 0.3, 0.9], curl: [0.1, 1] }], [0.74, { y: 0.78, pr: [-0.1, -0.3, 0], ch: [-0.3, -0.2, 0], hd: [0.1, 0.5, 0], L: [-0.2, 1.3, -0.36], R: [0.3, 1.04, -0.3], b: [-0.1, 0.4, -0.9] }], [0.95, {}]], { steps: [[0, st([-0.12, 0.5, 0.2], [0.26, 0.14, -0.9])]], rest: [0.35, 0.45] }),
};
