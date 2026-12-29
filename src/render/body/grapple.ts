import type { Key } from './anim.ts';
import { UMB, type Set } from './foecuts.ts';
import { GUARD } from './herocuts.ts';
import { Motion } from './motion.ts';
import type { Act } from './takes.ts';

/** One of the many held before him: his back to the hero's chest, the arm locked under his jaw, and then the whole of him thrown. */
const HOLD: Key = { y: 0.74, z: -0.02, x: 0.08, pr: [0.14, 0.08, -0.06], ch: [0.08, 0.14, -0.08], hd: [0.2, 0.3, -0.24], L: [-0.1, 1.44, -0.3], R: [0.52, 1.12, -0.16], b: [0.7, -0.45, -0.5], curl: [0.8, 0.9], sw: [0.8, 0.4] };
const LEGS = { l: [-0.17, -0.42, 0.25], r: [0.18, -0.24, -0.35], quick: 0.16 } as const;
export const GRAPPLE_CUTS: Set = {
  'umbra/clasped': new Motion([[0, { y: 0.8, pr: [0.2, 0.2, 0], ch: [0.3, 0.2, 0], hd: [0.6, 0.1, 0.1], L: [-0.5, 1.5, -0.3], R: [0.5, 1.4, -0.3], b: [0.7, 0.4, -0.4], curl: [0, 0.6] }], [0.14, { ...HOLD, y: 0.7, pr: [0.3, -0.1, 0] }], [0.3, HOLD], [1, HOLD]], { base: UMB, lead: 0, steps: [[0, LEGS as never]] }),
  // The hold becomes the throw: hips under him, and everything from the back heel goes through the arm that had his neck.
  'hero/hurl': new Motion([
    [0, { y: 0.74, z: 0.05, pr: [0.08, 0.35, 0], ch: [0.06, 0.55, 0], hd: [-0.1, -0.7, 0], L: [-0.1, 1.42, -0.34], curl: [0.8, 1], R: [0.46, 1.1, -0.06], b: [0.6, 0.1, -0.7] }],
    [0.07, { y: 0.68, z: -0.12, pr: [-0.22, -0.2, 0], ch: [-0.2, -0.35, -0.06], hd: [0, 0.4, 0], L: [0.02, 1.46, -0.7], curl: [0.1, 1], R: [0.6, 1.2, 0.2], b: [0.7, 0.4, 0.4] }],
    [0.15, { y: 0.64, z: -0.24, pr: [-0.36, -0.55, 0], ch: [-0.36, -0.85, -0.1], hd: [0.2, 1.1, 0], L: [0.2, 1.36, -0.64], curl: [0, 1], R: [0.62, 1.3, 0.34], b: [0.7, 0.5, 0.4] }],
    [0.22, { y: 0.66, z: -0.24, pr: [-0.38, -0.6, 0], ch: [-0.42, -0.95, -0.1], hd: [0.25, 1.2, 0], L: [0.34, 1.14, -0.48], curl: [0.1, 1], R: [0.62, 1.24, 0.34], b: [0.7, 0.4, 0.4] }],
    [0.34, { y: 0.76, z: -0.08, pr: [-0.14, -0.2, 0], ch: [-0.2, -0.3, 0], L: [-0.24, 1.2, -0.36], R: [0.5, 1.06, 0.1], b: [0.5, 0, -0.8] }]], { base: GUARD, lead: 0.02, steps: [[0, { l: [-0.18, 0.1, 0.5], r: [0.2, 0.3, -0.5], quick: 0.08 }], [0.03, { l: [-0.12, -0.62, 0.15], r: [0.2, 0.42, -0.7], quick: 0.1 }]] }),
};
/** Thrown away like a sack, limbs after him; and what the ground does with him. */
export const GRAPPLE_ACTS: Record<string, Act> = {
  'fly/0': { takes: [{ at: 0, clip: 'umbra/launch', map: [[0, 0.2], [0.18, 0.42], [0.6, 0.55]], rate: 0.3, span: 0.07, loose: true }], go: [[0, 0], [0.09, 25, 0, -0.3, 0, -70, 20], [0.24, 60, 0, -0.2, 0, -160, 40], [0.55, 90, 0, 0.05, 0, -350, 20], [0.9, 110, 0, 0, 0, -560, 0]] },
  'fly/1': { takes: [{ at: 0, clip: 'umbra/staggerB', map: [[0, 0.2], [0.2, 0.42], [0.6, 0.62]], rate: 0.3, span: 0.07, loose: true }], go: [[0, 0], [0.09, -40, 0, -0.3, 0, -60, -30], [0.26, -130, 0, -0.2, 0, -90, -80], [0.55, -300, 0, 0.1, 0, -90, -150], [0.9, -480, 0, 0, 0, -90, -180]] },
  'die/slam/0': { takes: [{ at: 0, clip: 'umbra/deathF', map: [[0, 1.45], [0.14, 1.85]], span: 0.1, loose: true }], go: [[0, 20, 0, 0, 0, -8], [0.1, 60, 0, 0.16, -0.25, -16, 30], [0.24, 120, 0, 0, -0.5, 0, 0], [0.4, 150, 0, 0, -0.65]] },
  'die/slam/1': { takes: [{ at: 0, clip: 'umbra/down', map: [[0, 0.5], [0.16, 0.72], [0.4, 0.95]], span: 0.1, loose: true }], go: [[0, 160], [0.1, 190, 0, 0.18, -0.25, 10, 25], [0.24, 230, 0, 0, -0.5], [0.42, 262, 0, 0, -0.62]] },
};
