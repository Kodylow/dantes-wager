import type { Act, Take } from './takes.ts';
import { PIERCE_ACTS } from './pierces.ts';

/** Seconds of `hero/combo` at which each cut passes through what it cuts, and between them the moments at which the follow-through of one has become the wind-up of the next. */
const L1 = 1.0, L2 = 1.51, L5 = 3.29, B1 = 1.27, B2 = 1.85;

const CRASH: [number, number][] = [[0, 2.9], [0.42, 3.32], [0.7, 3.6], [1.05, 3.95], [1.6, 4.5]];
const chain = (map: [number, number][], span: number, one = ''): Take => ({ at: 0, clip: 'hero/chain' + one, map, flow: true, span });

const WARD: Take = { at: 0, clip: 'hero/beat', map: [[0, 0.12], [0.1, 0.17], ...Array.from({ length: 20 }, (_, i): [number, number] => [1.5 + i * 1.4, i & 1 ? 0.17 : 0.195])], span: 0.09 };

/** What his own blows need that no recording has: the hips that go down into a cut and the shoulders that go on round after it, so that each leaves him wound for the next. The clips are the plain ones and keep their contacts.
 *  Keys are against the move's own clock (moves.ts); the blade has passed when the turn is in its middle. */
export const BLOW_ACTS: Record<string, Act> = {
  // He is struck, from each of four sides. The clip begins at the blow, for the blow is not his to prepare; what was struck gives at once, and he is upright behind his point again as the game hands him back.
  ...Object.fromEntries((['front', 'back', 'left', 'right'] as const).flatMap((q): [string, Act][] => { const s = q[0].toUpperCase(); return [
    [`hero/stagger/${q}`, { takes: [{ at: 0, clip: `hero/reel${s}`, map: [[0, 0.32], [0.06, 0.42], [0.16, 0.58], [0.36, 0.86], [0.6, 1.2]], flow: true, span: 0.05 }] }], [`hero/flinch/${q}`, { takes: [{ at: 0, clip: `hero/wince${s}`, map: [[0, 0.32], [0.05, 0.4], [0.12, 0.52], [0.32, 0.86]], flow: true, span: 0.05 }] }]]; })),
  // Nine metres in a quarter of a second. He is thrown flat out along the ground, one leg left behind, and comes up through the cut.
  'hero/dash': { takes: [{ at: 0, clip: 'hero/blow-dash', map: [[0, 0.17], [0.22, 0.54], [0.48, 0.88], [0.85, 1.3]], flow: true, span: 0.12 }], go: [[0, 0, 0, 0, 0, -8], [0.08, 12, 0, 0, 0, -16], [0.22, 12, 0, 0, 0, -4], [0.6, 0]] },
  // From twice as far: the whole of him goes in behind the point, as low as a man can go, and it is the point that arrives.
  'hero/dash/far': { takes: [{ at: 0, clip: 'hero/sprint', map: [[0, 0.06], [0.1, 0.18]], span: 0.06, loose: true }, { at: 0.1, clip: 'hero/leap', map: [[0.1, 0.3], [0.22, 0.52], [0.34, 0.78], [0.6, 1.12]], span: 0.09 }], go: [[0, 0, 0, -0.06, 0, -12], [0.05, 10, 0, 0.04, 0, -38], [0.12, 6, 0, 0.04, 0, -26], [0.22, 0, 0, -0.04, -0.1, -8], [0.36, 0, 0, -0.06, -0.12, -4], [0.6, 0]] },
  // The other way of answering one at his back: the point goes first, under his own arm, and he comes round after it. The clip turns him itself (see `about` in skin.ts).
  'hero/turn/behind': { takes: [{ at: 0, clip: 'hero/behind', map: [[0, 0.17], [0.08, 0.3], [0.16, 0.46], [0.3, 0.68], [0.6, 1]], span: 0.13 }], go: [[0, 0, 0, -0.04], [0.16, 0, 0, -0.06, -0.06], [0.6, 0]] },
  'hero/turn': { takes: [{ at: 0, clip: 'hero/turn-cut', map: [[0, 0.25], [0.167, 0.6], [0.2, 0.66], [0.36, 0.95], [0.66, 1.5]], flow: true, span: 0.07 }], go: [[0, 0], [0.14, 12], [0.24, 12], [0.66, 0]] },
  // Off his feet, over his own shoulder, on to a knee and up. From the side he is spun to face it as he goes.
  ...Object.fromEntries((['front', 'back', 'left', 'right'] as const).map((q): [string, Act] => { const b = q === 'back', y = q === 'left' ? 80 : q === 'right' ? -80 : 0; return [`hero/down/${q}`, { takes: [{ at: 0, clip: b ? 'hero/downB' : 'hero/downF', map: b ? [[0, 0.32], [0.18, 0.52], [0.38, 0.76], [0.56, 1.05], [0.74, 1.3], [1.05, 1.75]] : [[0, 0.32], [0.22, 0.64], [0.54, 1.12], [0.74, 1.34], [1.05, 1.8]], flow: true, span: 0.06, loose: true }], ...(y ? { go: [[0, 0], [0.18, y], [0.62, y * 0.9], [1.05, 0]] as const } : {}) }]; })),
  // The four cuts are one unbroken take of a filmed swordsman, put on true joints (tools/swordsman): where one ends the next is already wound. A press goes on along it; without one he slows in the wound pose and comes back to his guard.
  'hero/light1': { takes: [{ at: 0, clip: 'hero/five', map: [[0, 0.22], [0.15, 0.63], [0.3, 1.09], [0.62, 1.18]], flow: true, span: 0.13 }], go: [[0, 0], [0.12, -10], [0.2, -10], [0.62, 0]] },
  'hero/light2': { takes: [{ at: 0, clip: 'hero/five', map: [[0, 1.06], [0.14, 1.52], [0.29, 1.98], [0.62, 2.08]], flow: true, span: 0.1 }] },
  'hero/light3': { takes: [{ at: 0, clip: 'hero/five', map: [[0, 1.98], [0.13, 2.41], [0.3, 3.17], [0.46, 3.59], [0.7, 3.69]], flow: true, span: 0.1 }], go: [[0, 0], [0.11, 22, 0, 0, -0.08], [0.32, 22, 0, 0, -0.08], [0.7, 0]] },
  'hero/light4': { takes: [{ at: 0, clip: 'hero/five', map: [[0, 3.59], [0.31, 4.53], [0.45, 4.733], [0.95, 4.733]], flow: true, span: 0.1 }, { at: 0.52, clip: 'hero/stance', map: [[0.52, 0], [0.95, 0.12]], span: 0.34 }], go: [[0, 0], [0.25, 8], [0.4, 8], [0.95, 0]] },
  // One recording each, by the same tool: he draws back from where the sword hangs, and the hips bring it round.
  'hero/heavy': { takes: [{ at: 0, clip: 'hero/hew', map: [[0, 0.3], [0.22, 0.82], [0.4, 1.21], [0.5, 1.55], [0.62, 1.7], [1, 1.7]], flow: true, span: 0.12 }, { at: 0.6, clip: 'hero/stance', map: [[0.6, 0], [1, 0.12]], span: 0.34 }], go: [[0, 0], [0.3, 9], [0.55, 9], [0.95, 0]] },
  'hero/riposte': { takes: [{ at: 0, clip: 'hero/riposte-cut', map: [[0, 0.16], [0.2, 0.45], [0.25, 0.6], [0.33, 0.86], [0.46, 1.08], [0.8, 1.42]], flow: true, span: 0.08 }], go: [[0, 0], [0.1, 0], [0.2, 6, -0.05], [0.25, 6, -0.05, 0, -0.16], [0.33, 4, -0.03, 0, -0.24], [0.6, 0]] },
  // The same answer in two other ways, on the same clock. B: laid on his collar and drawn out through him with a turn of the hips. C: in under his arm, and through the belly from left to right.
  'hero/riposte-b': { takes: [{ at: 0, clip: 'hero/draw-cut', map: [[0, 0.16], [0.2, 0.46], [0.25, 0.52], [0.33, 0.7], [0.46, 0.96], [0.8, 1.45]], flow: true, span: 0.08 }], go: [[0, 0], [0.1, 0], [0.2, 12, 0, -0.06, -0.1], [0.25, 12, 0, -0.08, -0.2], [0.33, 8, 0, -0.04, -0.2], [0.6, 0]] },
  'hero/riposte-c': { takes: [{ at: 0, clip: 'hero/under-cut', map: [[0, 0.16], [0.2, 0.47], [0.25, 0.56], [0.33, 0.72], [0.46, 0.95], [0.8, 1.45]], flow: true, span: 0.08 }] },
  // A man behind him. The turn itself is the game's (22 radians a second), and the clip has just that much taken out of it.
  // Blade up, and behind it a man who stands: he does not cower from what he means to turn. The same take the beat is of, at the moment before it, and he breathes there for as long as it is held.
  'hero/parry': { takes: [WARD] }, 'hero/guard': { takes: [WARD] },
  // Something struck it. The blade gives to the blow, his back foot takes it, and it is up again.
  'hero/guardHit': { takes: [{ at: 0, clip: 'hero/beat', map: [[0, 0.2], [0.05, 0.27], [0.12, 0.29], [0.3, 0.17]], span: 0.05 }], go: [[0, 0], [0.05, 0, 0, -0.03, 0.05, 7], [0.3, 0]] },
  // The blow is met at the first picture and beaten aside; where that leaves his arm the riposte begins.
  'hero/parryR': { takes: [{ at: 0, clip: 'hero/parry', map: [[0, 3.55], [0.08, 3.8], [0.2, 4.25], [0.42, 5.0]], flow: true, span: 0.06 }] },
  'hero/parryL': { takes: [{ at: 0, clip: 'hero/parry', map: [[0, 0.95], [0.08, 1.2], [0.2, 1.65], [0.42, 2.25]], flow: true, span: 0.06 }] },
  'hero/rise': { takes: [{ at: 0, clip: 'hero/blow-rise', map: [[0, 0.3], [0.24, 0.71], [0.46, 1.02], [0.92, 1.54]], flow: true, span: 0.12 }], go: [[0, 0], [0.16, 16], [0.4, 16], [0.92, 0]] },
  // In the air the arms and the trunk cut as they do on the ground; the legs, with nothing under them, scissor against each cut, tuck for the round one and are thrown back before the one that goes down.
  'hero/sky1': { takes: [{ at: 0, clip: 'hero/combo', map: [[0, L1 - 0.26], [0.11, L1], [0.24, B1], [0.42, B1 + 0.06]], flow: true, span: 0.09, loose: true, legs: [[0, -0.1, -0.62, -0.28, 0.12, -0.72, 0.3], [0.11, -0.12, -0.78, 0.18, 0.12, -0.5, -0.3], [0.3, -0.1, -0.8, 0.3, 0.12, -0.55, -0.2], [0.42, -0.1, -0.78, 0.26, 0.12, -0.6, -0.1]] }], go: [[0, 0, 0, 0, 0, -6, -6], [0.11, -10, 0, 0, 0, -14, 8], [0.3, -10, 0, 0, 0, -8, 10], [0.42, 0]] },
  'hero/sky2': { takes: [{ at: 0, clip: 'hero/combo', map: [[0, B1 + 0.04], [0.11, L2 + 0.06], [0.24, B2], [0.42, B2 + 0.06]], flow: true, span: 0.07, loose: true, legs: [[0, -0.1, -0.8, 0.3, 0.12, -0.55, -0.2], [0.11, -0.12, -0.5, -0.32, 0.12, -0.78, 0.2], [0.3, -0.12, -0.52, -0.2, 0.12, -0.82, 0.3], [0.42, -0.12, -0.6, -0.1, 0.12, -0.78, 0.24]] }], go: [[0, 0, 0, 0, 0, -8, 8], [0.11, 16, 0, 0, 0, -14, -10], [0.3, 16, 0, 0, 0, -6, -10], [0.42, 0]] },
  'hero/sky3': { takes: [{ at: 0, clip: 'hero/blow-wheel', map: [[0, 0.4], [0.18, 0.663], [0.34, 0.92], [0.6, 1.15]], flow: true, span: 0.08, loose: true, legs: [[0, -0.12, -0.55, -0.1, 0.12, -0.8, 0.25], [0.16, -0.12, -0.4, -0.12, 0.14, -0.62, 0.3], [0.32, -0.16, -0.62, 0.3, 0.2, -0.45, -0.25], [0.6, -0.12, -0.8, 0.25, 0.12, -0.62, -0.1]] }], go: [[0, 0, 0, 0, 0, -8, 0], [0.18, 0, 0, 0.02, 0, -12, 8], [0.6, 0]] },
  'hero/smash': { takes: [{ at: 0, clip: 'hero/combo', map: [[0, L5 - 0.38], [0.14, L5 - 0.2], [0.23, L5], [0.32, L5 + 0.12], [0.6, L5 + 0.2]], flow: true, span: 0.08, loose: true, legs: [[0, -0.12, -0.6, -0.1, 0.12, -0.7, 0.1], [0.13, -0.14, -0.5, 0.5, 0.14, -0.42, 0.52], [0.23, -0.14, -0.55, -0.3, 0.14, -0.62, -0.1], [0.6, -0.14, -0.6, -0.25, 0.14, -0.72, 0]] }], go: [[0, 0, 0, 0, 0, 6], [0.13, 0, 0, 0.12, 0, 24], [0.23, 8, 0, 0.04, 0, -34], [0.34, 8, 0, 0, 0, -30], [0.6, 0, 0, 0, 0, -12]] },
  'hero/wheel': { takes: [{ at: 0, clip: 'hero/blow-wheel', map: [[0, 0.3], [0.28, 0.652], [0.46, 0.88], [0.66, 1.12], [1, 1.5]], flow: true, span: 0.13 }], go: [[0, 0], [0.2, 16], [0.4, 16], [1, 0]] },
  'hero/gathered': { takes: [{ at: 0, clip: 'hero/blow-gathered', map: [[0, 0.33], [0.14, 0.695], [0.3, 0.89], [0.72, 1.27], [1.05, 1.57]], flow: true, span: 0.09 }], go: [[0, 0], [0.1, 8], [0.4, 8], [1.05, 0]] },
  // The chain of the gate: one performance from end to end (tools/blender/chain.py), at the game's own clock, so a second of the blow is a second of the clip. Each blow is a stretch of it, and where one ends the next has begun.
  'hero/ring1': { takes: [chain([[0, 0], [0.29, 0.29], [0.42, 0.42], [0.76, 0.5]], 0.13)] },
  'hero/ring2': { takes: [chain([[0, 0.42], [0.29, 0.71], [0.42, 0.84], [0.8, 0.92]], 0.11)] },
  'hero/ring3': { takes: [chain([[0, 0.84], [0.42, 1.26], [0.7, 1.54], [1.05, 1.64]], 0.13)] },
  'hero/mill': { takes: [chain([[0, 1.54], [0.41, 1.95], [0.73, 2.27], [1.06, 2.6], [1.36, 2.9], [1.75, 3]], 0.13)] },
  'hero/crash': { takes: [chain(CRASH, 0.13), { ...chain(CRASH, 0.04), at: 0.25, loose: true }, { ...chain(CRASH, 0.05), at: 0.66 }] },
  // The same circles with nothing under him: trunk, arms and chain are the performance's own, a little quicker; the legs scissor against each, spread for the whole one and are flung up before the one that comes down.
  'hero/airring1': { takes: [{ ...chain([[0, 0.12], [0.14, 0.29], [0.25, 0.42], [0.42, 0.47]], 0.08), loose: true, legs: [[0, -0.1, -0.62, -0.28, 0.12, -0.72, 0.3], [0.14, -0.12, -0.78, 0.22, 0.12, -0.5, -0.32], [0.42, -0.1, -0.78, 0.26, 0.12, -0.6, -0.14]] }] },
  'hero/airring2': { takes: [{ ...chain([[0, 0.47], [0.14, 0.71], [0.25, 0.84], [0.42, 0.89]], 0.07), loose: true, legs: [[0, -0.1, -0.78, 0.26, 0.12, -0.6, -0.14], [0.14, -0.12, -0.5, -0.34, 0.12, -0.78, 0.22], [0.42, -0.12, -0.6, -0.1, 0.12, -0.78, 0.24]] }] },
  'hero/airring3': { takes: [{ ...chain([[0, 0.89], [0.18, 1.08], [0.34, 1.29], [0.42, 1.42], [0.62, 1.54]], 0.08), loose: true, legs: [[0, -0.12, -0.6, -0.1, 0.12, -0.8, 0.24], [0.18, -0.24, -0.56, -0.14, 0.24, -0.6, 0.2], [0.34, -0.28, -0.62, 0.22, 0.26, -0.52, -0.2], [0.62, -0.12, -0.8, 0.22, 0.12, -0.62, -0.1]] }] },
  'hero/aircrash': { takes: [{ ...chain([[0, 3.2], [0.13, 3.42], [0.25, 3.6], [0.36, 3.68], [0.62, 3.95]], 0.09), loose: true, legs: [[0, -0.12, -0.6, -0.1, 0.12, -0.7, 0.1], [0.13, -0.16, -0.48, 0.5, 0.16, -0.4, 0.54], [0.25, -0.16, -0.52, -0.32, 0.16, -0.6, -0.1], [0.62, -0.14, -0.6, -0.22, 0.14, -0.72, 0]] }],
    /* The leap of the recording is taken out again: up there it is the game that carries him. */ go: [[0, 0, 0, -0.46], [0.03, 0, 0, -0.78], [0.06, 0, 0, -1.01], [0.09, 0, 0, -1.07], [0.12, 0, 0, -1.04], [0.15, 0, 0, -0.87], [0.18, 0, 0, -0.55], [0.21, 0, 0, -0.27], [0.24, 0, 0, 0.12], [0.27, 0, 0, 0.21], [0.4, 0, 0, 0.23], [0.62, 0, 0, 0.17]] },
  ...PIERCE_ACTS,
  'hero/peel': { takes: [chain([[0, 0], [0.46, 0.46], [0.74, 0.74], [1.1, 1.1]], 0.13, '/peel')] },
  'hero/noose': { takes: [chain([[0, 0], [0.39, 0.39], [0.68, 0.68], [1.05, 1.05]], 0.13, '/noose')] },
  'hero/hook': { takes: [chain([[0, 0], [0.25, 0.25], [0.6, 0.6], [0.95, 0.95]], 0.12, '/hook')] },
};
