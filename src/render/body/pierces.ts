import type { Act, Take } from './takes.ts';

/** The blows of the spear. Each was done by a man with a spear, in a film made for it, and read off the film joint by joint (tools/swordsman/spear.py); a second of a clip is a second of that film, which is some four times too slow. So these maps say how fast he truly is:
 *  he gathers in the time the button gives him, and all the speed is in the drive. */
const film = (clip: string, map: [number, number][], span: number, more: Partial<Take> = {}): Take => ({ at: 0, clip: 'hero/spear-' + clip, map, flow: true, span, ...more });
/** Under him in the air, as with the sword: one leg goes with the thrust, the other against it. */
const KICK: Take['legs'] = [[0, -0.1, -0.62, 0.3, 0.12, -0.72, -0.1], [0.11, -0.12, -0.5, -0.34, 0.12, -0.8, 0.42], [0.42, -0.12, -0.62, -0.1, 0.12, -0.78, 0.24]];
export const PIERCE_ACTS: Record<string, Act> = {
  'hero/pierce1': { takes: [film('thrust', [[0, 2.2], [0.1, 3.0], [0.2, 3.5], [0.3, 4.1], [0.46, 5.0], [0.7, 5.7]], 0.12)], go: [[0, 0], [0.2, 10, -0.12], [0.34, 10, -0.12], [0.7, 0]] },
  // Low, drawn back only half way, and then from the shoulder, at the throat.
  'hero/pierce2': { takes: [film('thrust', [[0, 2.5], [0.08, 3.0], [0.18, 3.5], [0.27, 3.8]], 0.1), film('high', [[0.24, 0.9], [0.3, 1.25], [0.38, 1.72], [0.48, 2.3], [0.62, 3.1], [0.82, 3.6]], 0.1, { at: 0.24 })], go: [[0, 0], [0.18, 10, -0.12], [0.38, 8, -0.1], [0.52, 8, -0.1], [0.82, 0]] },
  // He folds up behind the point, and waits there for one breath; then everything he has goes into one step.
  'hero/pelian': { takes: [film('pelian', [[0, 0.3], [0.16, 1.2], [0.3, 2.3], [0.46, 3.0], [0.6, 3.5], [0.8, 3.75], [1.15, 3.9]], 0.15)], go: [[0, 0], [0.3, 0], [0.46, -10, 0.06], [0.7, -8, 0.06], [1.15, 0]] },
  // Once round with the whole length of it. The turn is in the recording.
  'hero/haft': { takes: [film('whirl', [[0, 0.6], [0.1, 1.2], [0.18, 1.95], [0.24, 2.5], [0.34, 2.9], [0.5, 3.05], [0.86, 3.2]], 0.1)], go: [[0, 0], [0.17, 0], [0.24, 38], [0.34, 74], [0.42, 80], [0.6, 62], [0.86, 0]] },
  // From the floor up through him, off both legs.
  'hero/rip': { takes: [film('rip', [[0, 0.3], [0.15, 1.05], [0.2, 1.3], [0.26, 1.6], [0.34, 1.86], [0.5, 2.0], [0.72, 1.8], [0.95, 1.5]], 0.12)], go: [[0, 0], [0.24, 12, -0.12, 0, -0.1], [0.5, 12, -0.12, 0, -0.1], [0.95, 0]] },
  // The hand is empty from the tick he lets go.
  'hero/cast': { takes: [film('throw', [[0, 0.7], [0.14, 1.35], [0.28, 1.98], [0.4, 2.35], [0.6, 2.9], [0.8, 3.4]], 0.12)] },
  // An arm flung out to meet it, and what it brings with it carries the arm back to his ear: the end of the throw, seen backwards.
  'hero/recall': { takes: [film('throw', [[0, 2.35], [0.12, 2.18], [0.2, 1.85], [0.36, 1.2], [0.55, 0.85]], 0.1)] },
  'hero/skewer1': { takes: [film('thrust', [[0, 2.8], [0.11, 3.5], [0.24, 4.2], [0.42, 5.0]], 0.08, { loose: true, legs: KICK })], go: [[0, 0, 0, 0, 0, -6], [0.11, 0, 0, 0, 0, -16], [0.42, 0]] },
  'hero/skewer2': { takes: [film('pelian', [[0, 1.9], [0.1, 2.35], [0.2, 3.0], [0.34, 3.5], [0.6, 3.8]], 0.08, { loose: true, legs: [[0, -0.12, -0.5, 0.3, 0.14, -0.55, 0.3], [0.2, -0.14, -0.62, -0.42, 0.14, -0.82, 0.5], [0.6, -0.12, -0.74, 0.1, 0.12, -0.66, -0.05]] })], go: [[0, 0, 0, 0, 0, 8], [0.2, 0, 0, 0, 0, -18], [0.6, 0]] },
  // The rip, seen backwards: held up over his head, and down with both hands and all his weight.
  'hero/pin': { takes: [film('rip', [[0, 2.5], [0.13, 2.05], [0.24, 1.25], [0.32, 1.02], [0.62, 0.98]], 0.09, { loose: true, legs: [[0, -0.12, -0.6, -0.1, 0.12, -0.7, 0.1], [0.13, -0.14, -0.46, 0.5, 0.14, -0.4, 0.54], [0.24, -0.14, -0.55, -0.3, 0.14, -0.62, -0.1], [0.62, -0.14, -0.6, -0.25, 0.14, -0.72, 0]] })], go: [[0, 0, 0, 0, 0, 6], [0.13, 0, 0, 0.12, 0, 22], [0.24, 0, 0, 0.04, 0, -36], [0.34, 0, 0, 0, 0, -32], [0.62, 0, 0, 0, 0, -12]] },
};
