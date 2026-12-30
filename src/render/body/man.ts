/** What a man's body can do, and how to tell whether a pose or a take keeps to it: the one table of figures for all who make motion here. Where they come from: docs/MOTION.md.
 *  Plain numbers and no three.js, so that a test, a tool and the game itself can read it. A body faces -Z, its left hand towards -X, arms out and palms down at rest; every joint's turn is against the joint above it. */
export type Quat = readonly [number, number, number, number]; type Vec = readonly [number, number, number];
/** Degrees each joint may go: [least, most]. Clinical ranges, and past them only what a trained man under load is known to do. */
export const LIMITS = {
  /** Head against chest: chin to chest is up. */ 'neck nods': [-60, 60], 'neck turns': [-80, 80], 'neck tips': [-45, 45],
  /** Chest against hips: bowing is up. */ 'back bows': [-35, 90], 'back turns': [-45, 45], 'back tips': [-35, 35],
  /** The upper arm against the chest: how far it goes behind him. */ 'arm goes back': [-90, 65],
  /** A hinge: 0 is straight. */ 'elbow bends': [-8, 150],
  /** The forearm rolled either way from thumb up. */ 'forearm rolls': [-92, 92],
  /** To the palm is up, to the back down (a hand that bears weight: BEARING). */ 'wrist bends': [-65, 65], /** To the little finger is up, to the thumb down. */ 'wrist leans': [-25, 43],
  /** The thigh against the hips: lifted ahead is up. */ 'thigh lifts': [-40, 130], 'thigh spreads': [-35, 65],
  /** A hinge too. */ 'knee bends': [-8, 155],
  /** Toes up is up. */ 'ankle bends': [-60, 38],
} as const satisfies Record<string, readonly [number, number]>;
/** A hand pressed flat to a wall or the ground is bent back further than a man could bend it himself, and a foot on its toes the same. */
export const BEARING = { 'wrist bends': [-92, 65], 'ankle bends': [-70, 45] } as const satisfies Record<string, readonly [number, number]>;
export type Joint = keyof typeof LIMITS; export type Range = readonly [number, number];

const D = 180 / Math.PI, mul = (a: Quat, b: Quat): Quat => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
const inv = (q: Quat): Quat => [-q[0], -q[1], -q[2], q[3]], by = (q: Quat, v: Vec): Vec => { const [x, y, z, w] = q, a = 2 * (y * v[2] - z * v[1]), b = 2 * (z * v[0] - x * v[2]), c = 2 * (x * v[1] - y * v[0]); return [v[0] + w * a + y * c - z * b, v[1] + w * b + z * a - x * c, v[2] + w * c + x * b - y * a]; };
const wrap = (d: number) => ((d + 540) % 360) - 180, twist = (q: Quat, i: 0 | 1) => wrap(2 * Math.atan2(q[i], q[3]) * D);
/** Degrees between two turns. */
export const between = (a: Quat, b: Quat) => 2 * Math.acos(Math.min(1, Math.abs(a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3]))) * D;
/** Turn of a part of the body against the joint it hangs from, by name; a joint this body lacks is no turn at all. */
export type Pose = (joint: string) => Quat;
const TRUNK = ['Spine1', 'Spine2', 'Chest'], NECK = ['Neck1', 'Neck2', 'Head'], chain = (p: Pose, names: readonly string[]) => names.reduce<Quat>((q, n) => mul(q, p(n)), [0, 0, 0, 1]);
/** Nod, turn and tip of a part that stands upright at rest. */
const upright = (q: Quat): [number, number, number] => { const u = by(q, [0, 1, 0]); return [Math.atan2(-u[2], u[1]) * D, twist(q, 1), Math.asin(Math.max(-1, Math.min(1, u[0]))) * D]; };

/** Every joint of a pose in degrees, in the terms of LIMITS. */
export function joints(p: Pose): { joint: Joint; side: '' | 'left' | 'right'; at: number }[] {
  const out: { joint: Joint; side: '' | 'left' | 'right'; at: number }[] = [], put = (joint: Joint, side: '' | 'left' | 'right', at: number) => out.push({ joint, side, at });
  const n = upright(chain(p, NECK)), b = upright(chain(p, TRUNK)); put('neck nods', '', n[0]); put('neck turns', '', n[1]); put('neck tips', '', n[2]); put('back bows', '', b[0]); put('back turns', '', b[1]); put('back tips', '', b[2]);
  for (const side of ['left', 'right'] as const) {
    const S = side === 'left' ? 'Left' : 'Right', k = side === 'left' ? -1 : 1, X: Vec = [k, 0, 0];
    const arm = by(mul(p(S + 'Shoulder'), p(S + 'Arm')), X); put('arm goes back', side, Math.asin(Math.max(-1, Math.min(1, arm[2]))) * D);
    // The bend of the elbow is how far the forearm has swung to the front of the arm; the rest of its turn is its roll.
    const fore = p(S + 'ForeArm'), f = by(fore, X), bent = Math.acos(Math.max(-1, Math.min(1, f[0] * k))) * D; put('elbow bends', side, f[2] > 0.02 && Math.abs(f[2]) > Math.abs(f[1]) ? -bent : bent);
    const hand = p(S + 'Hand'), a = by(inv(hand), X), roll = wrap((twist(fore, 0) + twist(hand, 0)) * -k); put('forearm rolls', side, roll);
    put('wrist bends', side, Math.atan2(a[1], Math.max(0.05, a[0] * k)) * D); put('wrist leans', side, Math.asin(Math.max(-1, Math.min(1, -a[2]))) * D);
    const t = by(p(S + 'Leg'), [0, -1, 0]); put('thigh lifts', side, Math.atan2(-t[2], t[1] > 0.3 ? -Math.hypot(t[0], t[1]) : Math.hypot(t[0], t[1])) * D); put('thigh spreads', side, Math.asin(Math.max(-1, Math.min(1, t[0] * k))) * D);
    const s = by(p(S + 'Shin'), [0, -1, 0]), kn = Math.acos(Math.max(-1, Math.min(1, -s[1]))) * D; put('knee bends', side, s[2] < -0.02 && Math.abs(s[2]) > Math.abs(s[0]) ? -kn : kn);
    const foot = by(p(S + 'Foot'), [0, 0, -1]); put('ankle bends', side, Math.asin(Math.max(-1, Math.min(1, foot[1]))) * D);
  }
  return out;
}
/** What a pose asks of a joint that no joint gives, and by how many degrees. `bears`: what has weight on it, 1 and 2 the feet, 4 and 8 the hands. */
export const strains = (p: Pose, bears = 0, spare = 0) => joints(p).flatMap(j => { const on = (j.joint === 'wrist bends' || j.joint === 'ankle bends') && bears & (j.side === 'left' ? 1 : 2) * (j.joint === 'wrist bends' ? 4 : 1), [a, b] = on ? BEARING[j.joint as keyof typeof BEARING] : LIMITS[j.joint], over = j.at < a ? a - j.at : j.at - b; return over > spare ? [{ ...j, over }] : []; });

/** Slowed over the last degrees before a limit, never stopped dead at it. */
export const near = (x: number, [a, b]: readonly [number, number], m = 9) => x > b - m ? b - m * Math.exp(-(x - b + m) / m) : x < a + m ? a + m * Math.exp(-(a + m - x) / m) : x;
const onto = (a: Vec, b: Vec): Quat => { const q: Quat = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0], 1 + a[0] * b[0] + a[1] * b[1] + a[2] * b[2]], l = Math.hypot(...q) || 1; return [q[0] / l, q[1] / l, q[2] / l, q[3] / l]; };
/** A hand against its forearm, brought within what a wrist can do: for a limb that has been reached somewhere while the hand kept its own turn. `k`: -1 the left, 1 the right. */
export function wrist(q: Quat, k: number, how: boolean | { readonly bends: Range; readonly leans: Range }): Quat {
  const v = by(inv(q), [k, 0, 0]), b = near(Math.atan2(v[1], Math.max(0.05, v[0] * k)) * D, typeof how === 'object' ? how.bends : how ? BEARING['wrist bends'] : LIMITS['wrist bends']) / D, l = near(Math.asin(Math.max(-1, Math.min(1, -v[2]))) * D, typeof how === 'object' ? how.leans : LIMITS['wrist leans']) / D, to: Vec = [k * Math.cos(l) * Math.cos(b), Math.cos(l) * Math.sin(b), -Math.sin(l)]; return mul(q, onto(to, v));
}
/** A hand brought round so that its forearm rolls no further than it can. */
export function roll(fore: Quat, hand: Quat, k: number): Quat { const r = wrap((twist(fore, 0) + twist(hand, 0)) * -k), a = (near(r, LIMITS['forearm rolls']) - r) * -k / D / 2; return mul([Math.sin(a), 0, 0, Math.cos(a)], hand); }
/** The same for a foot against its shin. */
export function ankle(q: Quat, bears: boolean): Quat { const v = by(q, [0, 0, -1]), a = Math.asin(Math.max(-1, Math.min(1, v[1]))), b = near(a * D, bears ? BEARING['ankle bends'] : LIMITS['ankle bends']) / D, h = Math.hypot(v[0], v[2]); if (h < 1e-3) return q; return mul(onto(v, [v[0] / h * Math.cos(b), Math.sin(b), v[2] / h * Math.cos(b)]), q); }

/** How a man goes at each pace: [least, most]. `speed` m/s, `rate` steps a second, `step` metres, `down` the share of a stride each foot is on the ground, `lean` how far the chest is bowed ahead, `hips` and `chest` how far each swings round in a stride, all in degrees.
 *  He is an athlete: his step may be a little quicker or longer than most men's. */
export interface Gait { speed: number; rate: readonly [number, number]; step: readonly [number, number]; down: readonly [number, number]; lean: readonly [number, number]; hips: readonly [number, number]; chest: readonly [number, number] }
export const GAITS: Record<'walk' | 'run' | 'sprint', Gait> = {
  walk: { speed: 1.5, rate: [1.6, 2.3], step: [0.6, 0.95], down: [0.55, 0.68], lean: [-2, 12], hips: [4, 22], chest: [4, 30] },
  run: { speed: 4.6, rate: [2.6, 3.5], step: [1.25, 1.75], down: [0.22, 0.4], lean: [4, 26], hips: [8, 32], chest: [18, 60] },
  sprint: { speed: 7.6, rate: [3.4, 4.6], step: [1.65, 2.25], down: [0.16, 0.33], lean: [8, 32], hips: [10, 40], chest: [20, 66] },
};
/** The parts of a body start and end a movement one after another, from the ground up and from the trunk out: seconds each comes after the last. In a blow the last is the steel. */
export const LAG = { hips: 0, chest: 0.05, shoulder: 0.03, elbow: 0.04, wrist: 0.03 } as const;
/** Nothing of a man's turns faster than this, degrees a second: the arm of a pitcher does 4,000 about its own length, an elbow 2,300, a knee in a sprint 1,200. */
export const QUICK = { arm: 4200, elbow: 2600, wrist: 3000, thigh: 1500, knee: 2000, foot: 2200, back: 900, neck: 900 } as const;

/** Turn of a part in the body's own frame: its nod, turn and tip. */
export const chest = (p: Pose) => upright(chain(p, ['Hips', ...TRUNK])), head = (p: Pose) => upright(chain(p, ['Hips', ...TRUNK, ...NECK]));
/** The way the hips face: from one hip to the other, for they rock and tip as well. */
export const hips = (p: Pose) => { const x = by(p('Hips'), [1, 0, 0]); return Math.atan2(-x[2], x[0]) * D; };
export const facing = (p: Pose) => { const x = by(chain(p, ['Hips', ...TRUNK]), [1, 0, 0]); return Math.atan2(-x[2], x[0]) * D; };
