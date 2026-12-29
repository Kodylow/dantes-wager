import { Color, Group, SkinnedMesh, Sphere, Vector3, type BufferGeometry, type Object3D } from 'three/webgpu';
import type { Enemy, Player } from '../../sim/sim.ts';
import type { Pose as PoseName } from '../../story/types.ts';
import { T } from '../../sim/tuning.ts';
import { angDiff } from '../../sim/math.ts';
import { attach, clamp, Clip, ease, EVEN, Inertia, mix, REST, settle, Stepper, write, type Key, type Stance, type T3 } from './anim.ts';
import { Caps, Cloth, type Cap, type ClothSpec, type Frame } from './cloth.ts';
import { Geo } from './geo.ts';
import { bodyMaterial, look, type Look } from './material.ts';
import { away, FAR, HERO, near } from './scene.ts';
import { B, P, side, Skel, type Build, type Pose } from './skel.ts';

/** Everything that makes one figure itself. Geometry is cached by `id` and shared. */
export interface Def {
  id: string; build?: Build; scale?: number; glow?: number; sculpt: (g: Geo, k: Skel) => void; cloth?: ClothSpec[]; caps?: (k: Skel) => Cap[];
  stand?: Key; /** Used instead of `stand` whenever the scene asks for these. */ poses?: Partial<Record<PoseName, Key>>;
  /** Metres the body hovers (wind-borne souls) or sinks (souls set in tombs, mire or ice). */ lift?: number;
  wind?: T3; breath?: number; hunch?: number; feet?: boolean; lod?: number;
  extra?: (k: Skel, time: number, a: Actor) => void; /** Reach and thickness of what the hand holds, so that it rests on the ground and not in it. */ tip?: [number, number]; brute?: boolean; bow?: boolean;
}
const geos = new Map<string, BufferGeometry>();
const flat = (k: Skel, girth = 1): Cap[] => [
  { a: B.pelvis, pa: [0, -0.02, 0], b: B.chest, pb: [0, 0.02, 0], r: 0.145 * girth }, { a: B.chest, pa: [-0.09, 0.08, 0.01], b: B.chest, pb: [0.09, 0.08, 0.01], r: 0.135 * girth },
  ...[0, 1].flatMap(i => [{ a: B.thigh[i], pa: [0, 0, 0], b: B.shin[i], pb: [0, 0, 0], r: 0.088 * girth }, { a: B.shin[i], pa: [0, 0, 0], b: B.foot[i], pb: [0, 0, 0], r: 0.062 }, { a: B.arm[i], pa: [0, 0.01, 0], b: B.fore[i], pb: [0, 0, 0], r: 0.062 * (k.b.shoulder ?? 1) }, { a: B.fore[i], pa: [0, -0.03, 0], b: B.hand[i], pb: [0, 0, 0], r: 0.042 }] as Cap[]),
];
const S = new Vector3(), NOWIND = new Vector3();

// --- authored motion ---------------------------------------------------------
const GUARD: Required<Key> = { ...REST, y: 0.875, pr: [-0.06, 0.25, 0], ch: [-0.1, 0.12, 0], hd: [0.08, -0.32, 0], L: [-0.27, 1.14, -0.22], R: [0.2, 1.08, -0.33], b: [-0.28, 0.72, -0.62], drawn: 1, curl: [0.6, 1], sw: [0.1, 0.15], splay: [0.25, 0.2] };
const CUTS = [
  // Falling diagonal from the right shoulder.
  new Clip([[0, { ch: [0, -0.3, 0], R: [0.36, 1.45, -0.12], b: [0.3, 0.85, 0.1] }], [0.07, { y: 0.9, ch: [0.08, -0.75, -0.08], hd: [0, 0.5, 0], R: [0.42, 1.68, 0.06], b: [0.45, 0.55, 0.7], L: [-0.24, 1.3, -0.38] }], [0.115, { y: 0.84, ch: [-0.1, -0.2, 0], hd: [0, 0.1, 0], R: [0.32, 1.6, -0.34], b: [0.55, 0.62, -0.5] }], [0.15, { y: 0.78, pr: [-0.18, 0.25, 0], ch: [-0.2, 0.2, 0.08], hd: [0.2, -0.3, 0], R: [0.08, 1.34, -0.5], b: [0.05, 0.02, -1], L: [-0.34, 1.15, 0.02] }], [0.205, { y: 0.75, pr: [-0.22, 0.4, 0], ch: [-0.3, 0.65, 0.1], hd: [0.25, -0.8, 0], R: [-0.3, 1.04, -0.32], b: [-0.85, -0.42, -0.3], L: [-0.42, 1.16, 0.16] }], [0.3, { y: 0.78, pr: [-0.18, 0.4, 0], ch: [-0.24, 0.7, 0.08], hd: [0.2, -0.85, 0], R: [-0.34, 1.02, -0.22], b: [-0.85, -0.3, 0.42], L: [-0.4, 1.12, 0.1] }], [0.44, { ch: [-0.12, 0.35, 0], hd: [0.1, -0.5, 0], R: [-0.08, 1.06, -0.34], b: [-0.62, 0.35, -0.7] }]], GUARD),
  // Level backhand, uncoiling left to right.
  new Clip([[0, { ch: [-0.1, 0.6, 0], hd: [0, -0.6, 0], R: [-0.3, 1.2, -0.24], b: [-0.8, 0.1, 0.4] }], [0.065, { y: 0.82, pr: [-0.1, 0.1, 0], ch: [-0.05, 0.85, 0.05], hd: [0, -0.8, 0], R: [-0.34, 1.36, -0.18], b: [-0.62, 0.22, 0.74], L: [-0.3, 1.25, -0.2] }], [0.11, { y: 0.79, ch: [-0.1, 0.4, 0], hd: [0, -0.35, 0], R: [-0.18, 1.36, -0.42], b: [-0.95, 0.1, -0.25] }], [0.15, { y: 0.78, pr: [-0.14, -0.15, 0], ch: [-0.12, -0.05, -0.04], hd: [0.1, 0.2, 0], R: [0.1, 1.35, -0.52], b: [-0.05, 0.06, -1], L: [-0.4, 1.1, 0.05] }], [0.205, { y: 0.79, pr: [-0.1, -0.3, 0], ch: [-0.06, -0.6, -0.08], hd: [0.05, 0.75, 0], R: [0.5, 1.4, -0.22], b: [0.93, 0.18, -0.2], L: [-0.46, 1.08, 0.2] }], [0.3, { y: 0.8, pr: [-0.08, -0.3, 0], ch: [-0.04, -0.72, -0.08], hd: [0.05, 0.85, 0], R: [0.52, 1.36, -0.08], b: [0.75, 0.3, 0.6], L: [-0.42, 1.08, 0.15] }], [0.44, { ch: [-0.05, -0.2, 0], hd: [0, 0.2, 0], R: [0.36, 1.2, -0.24], b: [0.3, 0.85, -0.3] }]], GUARD),
  // Both hands, full height, everything into the ground.
  new Clip([[0, { ch: [0, -0.2, 0], R: [0.3, 1.45, -0.2], b: [0.2, 0.9, 0.2], two: 0.3 }], [0.13, { y: 0.95, pr: [0.1, 0, 0], ch: [0.3, -0.08, 0], hd: [-0.25, 0.05, 0], R: [0.07, 1.86, -0.02], b: [0, 0.15, 1], two: 1, fp: [0.3, 0] }], [0.2, { y: 0.9, pr: [-0.1, 0, 0], ch: [0, 0, 0], R: [0.05, 1.82, -0.34], b: [0, 0.95, 0.25], two: 1 }], [0.26, { y: 0.74, pr: [-0.3, 0, 0], ch: [-0.38, 0, 0], hd: [0.45, 0, 0], R: [0.04, 1.3, -0.52], b: [0, 0.02, -1], two: 1 }], [0.31, { y: 0.64, pr: [-0.42, 0, 0], ch: [-0.55, 0, 0], hd: [0.6, 0, 0], R: [0.03, 1.05, -0.42], b: [0, -0.35, -0.9], two: 1 }], [0.43, { y: 0.66, pr: [-0.4, 0, 0], ch: [-0.5, 0, 0], hd: [0.55, 0, 0], R: [0.03, 1.06, -0.4], b: [0, -0.32, -0.92], two: 1 }], [0.66, { two: 0 }]], GUARD),
];
const STEPS: Stance[] = [{ l: [-0.16, 0.36, 0.5], r: [0.12, -0.42, -0.05], quick: 0.12 }, { l: [-0.13, -0.42, 0.05], r: [0.17, 0.36, -0.5], quick: 0.12 }, { l: [-0.17, 0.42, 0.4], r: [0.13, -0.5, -0.05], quick: 0.2 }];
const FIGHT: Stance = { l: [-0.17, 0.2, 0.5], r: [0.15, -0.22, -0.02], quick: 0.18 };
const PARRY = new Clip([[0, { R: [0.12, 1.3, -0.34], b: [-0.6, 0.7, -0.35] }], [0.05, { y: 0.8, pr: [0.02, 0.25, 0], ch: [0.04, 0.1, 0], R: [0.24, 1.56, -0.4], L: [-0.22, 1.5, -0.4], b: [-0.97, 0.16, -0.15], curl: [0.1, 1] }], [0.24, { y: 0.8, pr: [0.02, 0.25, 0], ch: [0.04, 0.1, 0], R: [0.24, 1.55, -0.39], L: [-0.22, 1.48, -0.39], b: [-0.97, 0.18, -0.15], curl: [0.1, 1] }], [0.42, {}]], GUARD);
const RIPOSTE = new Clip([[0, { R: [0.24, 1.55, -0.4], b: [-0.97, 0.16, -0.1] }], [0.09, { y: 0.84, ch: [0.06, -0.55, -0.05], hd: [0, 0.5, 0], R: [0.52, 1.52, -0.3], b: [0.35, 0.9, -0.2], L: [-0.4, 1.2, -0.1] }], [0.4, {}]], GUARD);
const PRONE: Key = { y: 0.15, z: -0.1, pr: [-1.47, 0, 0.05], ch: [0, 0.1, 0.05], hd: [0.1, 0.9, 0], L: [-0.36, 1.72, -0.06], R: [0.42, 1.36, -0.08], FL: [-0.16, 0.1, 0.72], FR: [0.13, 0.1, 0.74], fp: [1.35, 1.35], splay: [0.5, 0.1], curl: [0.3, 0.3] };
const KNEEL: Key = { y: 0.5, FL: [-0.12, 0.1, 0.4], FR: [0.12, 0.1, 0.4], fp: [1.35, 1.35], splay: [0.16, 0.16], fy: [0, 0] };
const DEATH = new Clip([[0, {}], [0.14, { y: 0.84, ch: [0.35, 0.2, 0.1], hd: [0.4, 0, 0], L: [-0.45, 1.3, 0.1], R: [0.46, 1.25, 0.12], FL: [-0.12, 0.08, -0.05], FR: [0.12, 0.08, 0.15] }], [0.5, { ...KNEEL, ch: [-0.15, 0.1, 0.05], hd: [-0.5, 0, 0], L: [-0.3, 0.92, 0], R: [0.3, 0.92, 0] }], [0.72, { ...KNEEL, y: 0.47, ch: [-0.3, 0.1, 0.1], hd: [-0.6, 0, 0], L: [-0.28, 0.9, -0.1], R: [0.3, 0.9, -0.08] }], [1.05, PRONE], [1.13, { ...PRONE, y: 0.17 }], [1.25, PRONE]]);
/** The same key with the whole body turned by `a` on the spot. */
const spun = (a: number, k: Key): Key => { const s = Math.sin(a), c = Math.cos(a), q = (v: T3): T3 => [v[0] * c + v[2] * s, v[1], -v[0] * s + v[2] * c], [x, , z] = q([k.x ?? 0, 0, k.z ?? 0]), pr = k.pr ?? [0, 0, 0], fy = k.fy ?? REST.fy; return { ...k, x, z, pr: [pr[0], pr[1] + a, pr[2]], FL: q(k.FL ?? REST.FL), FR: q(k.FR ?? REST.FR), fy: [fy[0] + a, fy[1] + a] }; };
/** Thrown off the feet and onto the back. */
const FLUNG = new Clip([[0, {}], [0.09, { y: 0.9, z: 0.12, pr: [0.2, 0, 0], ch: [-0.35, 0, 0.1], hd: [-0.5, 0, 0], L: [-0.42, 1.3, -0.45], R: [0.42, 1.25, -0.45], FL: [-0.12, 0.1, -0.1], FR: [0.14, 0.08, 0.12] }], [0.28, { y: 0.66, z: 0.55, pr: [0.85, 0, 0.05], ch: [0.1, 0, 0.1], hd: [-0.45, 0, 0], L: [-0.62, 1.62, -0.3], R: [0.66, 1.6, -0.2], FL: [-0.16, 0.42, -0.3], FR: [0.16, 0.26, -0.16], fp: [-0.7, -0.5] }], [0.44, { y: 0.17, z: 0.85, pr: [1.5, 0, 0.06], ch: [0.12, 0, 0], hd: [0.2, 0.2, 0], L: [-0.68, 1.62, 0.04], R: [0.7, 1.56, 0.04], FL: [-0.2, 0.34, 0.12], FR: [0.22, 0.22, 0.05], fp: [-0.9, -0.7], splay: [0.3, 0.5] }], [0.54, { y: 0.21, z: 0.93, pr: [1.42, 0, 0.06], ch: [-0.12, 0, 0], hd: [-0.35, 0.3, 0], L: [-0.62, 1.5, -0.06], R: [0.66, 1.46, -0.04], FL: [-0.2, 0.2, 0.14], FR: [0.24, 0.3, 0.3], fp: [-0.9, -0.4], splay: [0.3, 0.6] }], [0.7, { y: 0.15, z: 0.95, pr: [1.47, 0, 0.08], ch: [0.04, 0, 0.08], hd: [0, 0.8, 0.1], L: [-0.66, 1.5, 0.04], R: [0.56, 1.1, 0.06], FL: [-0.2, 0.09, 0.14], FR: [0.24, 0.12, 0.26], fp: [-0.9, -0.6], fy: [0.5, -0.7], splay: [0.3, 0.9] }]]);
/** Turned right round by the cut, dead before the knees fold. */
const WHIRL = [1, -1].map(q => new Clip([[0, {}], [0.1, spun(0.55 * q, { y: 0.9, ch: [0.15, 0.75 * q, -0.2 * q], hd: [0.2, 0.7 * q, 0], L: [-0.62, 1.32, -0.1], R: [0.62, 1.3, -0.05] })], [0.28, spun(1.9 * q, { y: 0.8, ch: [-0.15, 0.45 * q, 0.15 * q], hd: [-0.3, 0.3 * q, 0.2], L: [-0.66, 1.2, 0.1], R: [0.66, 1.18, 0.1], FL: [-0.1, 0.09, -0.14], FR: [0.12, 0.12, 0.18], fp: [0, 0.6] })], [0.46, spun(2.65 * q, { ...KNEEL, y: 0.52, ch: [0.12, -0.1 * q, 0.1], hd: [0.3, 0, 0], L: [-0.4, 1.05, 0.1], R: [0.42, 1.05, 0.08] })], [0.78, spun(2.85 * q, PRONE)], [0.86, spun(2.85 * q, { ...PRONE, y: 0.18 })], [0.96, spun(2.85 * q, PRONE)]]));
/** Pinned from behind: chest out, then flat. Clock starts as the blade goes in. */
const PINNED = new Clip([[0, { y: 0.9, pr: [-0.1, 0, 0], ch: [0.4, 0, 0], hd: [0.5, 0, 0], L: [-0.55, 1.4, 0.05], R: [0.55, 1.36, 0.08] }], [0.11, { y: 0.66, pr: [-0.4, 0, 0], ch: [0.35, 0, 0], hd: [0.55, 0, 0], L: [-0.6, 1.5, -0.1], R: [0.6, 1.46, -0.1], FL: [-0.13, 0.1, 0.3], FR: [0.13, 0.1, 0.36], fp: [1.1, 1.2] }], [0.26, { ...PRONE, y: 0.18, ch: [0.15, 0, 0] }], [0.36, { ...PRONE, y: 0.2 }], [0.48, PRONE]]);
const DOWN = new Clip([[0, { y: 0.93, R: [0.3, 1.75, -0.2], L: [-0.4, 1.55, -0.2], b: [0, -0.4, -0.9], drawn: 1, curl: [0.3, 1], FL: [-0.12, 0.3, 0.3], FR: [0.12, 0.5, -0.35], fp: [1, 0] }], [0.45, { y: 0.95, pr: [0.05, 0, 0], ch: [0.25, -0.3, 0], hd: [-0.3, 0, 0], R: [0.24, 1.9, 0], L: [-0.42, 1.6, -0.25], b: [0, -0.5, -0.86], drawn: 1, curl: [0.3, 1], FL: [-0.14, 0.42, 0.35], FR: [0.13, 0.55, -0.35], fp: [1.1, -0.2] }], [0.8, { y: 0.72, pr: [-0.4, 0.1, 0], ch: [-0.5, 0.2, 0], hd: [0.2, -0.1, 0], R: [0.1, 1.25, -0.5], L: [-0.15, 1.3, -0.5], b: [0, -0.92, -0.38], drawn: 1, curl: [0.5, 1], FL: [-0.15, 0.1, 0.42], FR: [0.14, 0.08, -0.34], fp: [0.8, 0] }], [1, { y: 0.52, pr: [-0.5, 0.1, 0], ch: [-0.5, 0.15, 0], hd: [0.2, -0.1, 0], R: [0.08, 1.08, -0.44], L: [-0.12, 1.15, -0.45], b: [0, -0.95, -0.3], drawn: 1, curl: [0.5, 1], FL: [-0.15, 0.17, 0.42], FR: [0.14, 0.08, -0.32], fp: [0.9, 0] }]]);
const SUNK: Key = { y: 0.52, pr: [-0.45, 0.1, 0], ch: [-0.4, 0.15, 0], hd: [0.2, 0, 0], R: [0.1, 1.1, -0.42], L: [-0.2, 1.12, -0.36], b: [0, -0.9, -0.42], drawn: 1, curl: [0.5, 1], splay: [0.3, 0.3] };
/** Cutscene stances. */
const SCENE: Record<PoseName, Key> = {
  stand: { L: [-0.25, 0.95, -0.08], R: [0.25, 0.95, -0.08] },
  kneel: { ...KNEEL, ch: [-0.18, 0, 0], hd: [-0.3, 0, 0], L: [-0.1, 1.08, -0.3], R: [0.1, 1.08, -0.3], curl: [0.2, 0.2], sw: [0.2, 0.2] },
  weep: { ...KNEEL, y: 0.46, pr: [-0.12, 0, 0], ch: [-0.6, 0, 0], hd: [-0.45, 0, 0], L: [-0.07, 1.56, -0.26], R: [0.07, 1.53, -0.27], curl: [0.35, 0.35], palm: [0, 0], sw: [-0.1, -0.1] },
  point: { ch: [0, 0.2, 0], hd: [0, -0.1, 0], R: [0.24, 1.5, -0.62], L: [-0.24, 0.98, -0.1], curl: [0.35, 0.08], sw: [0, 0.1] },
  reach: { pr: [-0.12, 0, 0], ch: [-0.22, 0, 0], hd: [0.35, 0, 0], L: [-0.2, 1.52, -0.52], R: [0.17, 1.62, -0.54], curl: [0.05, 0.05], sw: [0.1, 0.1] },
  fallen: { y: 0.15, pr: [1.45, 0, 0.08], ch: [0.05, 0, 0.1], hd: [0, 0.9, 0.1], L: [-0.62, 1.5, 0.02], R: [0.34, 1.02, 0.06], FL: [-0.18, 0.09, -0.78], FR: [0.2, 0.09, -0.62], fp: [-0.9, -0.6], fy: [0.5, -0.7], splay: [0.3, 1.1], curl: [0.3, 0.45] },
  sit: { y: 0.5, ch: [-0.18, 0, 0], hd: [-0.1, 0, 0], FL: [-0.14, 0.08, -0.4], FR: [0.14, 0.08, -0.36], L: [-0.17, 1.02, -0.36], R: [0.17, 1.02, -0.36], sw: [0.2, 0.2], splay: [0.3, 0.3] },
  embrace: { pr: [-0.05, 0, 0], ch: [-0.1, 0, 0], hd: [-0.2, 0.35, 0.15], L: [-0.08, 1.42, -0.42], R: [0.1, 1.22, -0.42], sw: [0.3, 0.3], curl: [0.25, 0.25] },
  frozen: { y: 0.9, pr: [-0.06, 0, 0], ch: [-0.28, 0, 0], hd: [-0.35, 0.15, 0.1], L: [0.1, 1.28, -0.2], R: [-0.08, 1.2, -0.22], sw: [0.25, 0.25], curl: [0.7, 0.7] },
};
// --- shades -------------------------------------------------------------------
const UMB: Required<Key> = { ...GUARD, y: 0.86, pr: [-0.12, 0.15, 0], ch: [-0.34, 0.1, 0], hd: [0.32, -0.15, 0], R: [0.2, 1.12, -0.36], L: [-0.3, 1.08, -0.3], b: [-0.66, 0.66, -0.36], curl: [0.25, 1] };
const U_BLOCK: Key = { y: 0.8, pr: [0, 0.2, 0], ch: [-0.08, 0.15, 0], hd: [0.12, -0.3, 0], R: [0.24, 1.5, -0.42], L: [-0.24, 1.44, -0.4], b: [-0.97, 0.2, -0.12] };
/** Bow in the right hand, string to the cheek. These hands are in body space: an aim must not ride the ribs. */
const BOW: Required<Key> = { ...REST, y: 0.9, ch: [-0.12, 0.25, 0], hd: [0.1, -0.2, 0], R: [0.27, 1.02, -0.3], L: [-0.25, 1.0, -0.12], b: [0.1, 0.9, -0.42], drawn: 1, curl: [0.4, 1] };
const A_WIND = new Clip([[0, { ...BOW, L: [0.0, 1.2, -0.3] }], [0.25, { y: 0.88, pr: [0, 0.6, 0], ch: [-0.02, 0.5, 0], hd: [0.02, -1.0, 0], R: [0.09, 1.38, -0.6], L: [0.05, 1.38, -0.44], b: [0.08, 0.99, 0], curl: [0.75, 1], sw: [0.45, 0.1] }], [0.7, { y: 0.88, pr: [0, 0.65, 0], ch: [0.04, 0.6, 0.04], hd: [0, -1.15, 0], R: [0.09, 1.42, -0.68], L: [-0.03, 1.46, -0.04], b: [0.08, 0.99, 0], curl: [0.8, 1], sw: [0.7, 0.1] }], [1, { y: 0.88, pr: [0, 0.65, 0], ch: [0.05, 0.62, 0.04], hd: [0, -1.18, 0], R: [0.09, 1.43, -0.68], L: [-0.03, 1.47, -0.02], b: [0.08, 0.99, 0], curl: [0.8, 1], sw: [0.7, 0.1] }]], BOW);
const A_LOOSE = new Clip([[0, { y: 0.88, pr: [0, 0.65, 0], ch: [0.05, 0.62, 0.04], hd: [0, -1.18, 0], R: [0.09, 1.43, -0.68], L: [-0.03, 1.47, 0], b: [0.08, 0.99, 0], curl: [0.1, 1], sw: [0.7, 0.1] }], [0.12, { y: 0.88, pr: [0, 0.7, 0], ch: [0.08, 0.75, 0.06], hd: [0, -1.3, 0], R: [0.12, 1.45, -0.68], L: [-0.24, 1.5, 0.22], b: [0.06, 0.8, -0.6], curl: [0, 1], sw: [0.6, 0.1] }], [0.55, { y: 0.88, pr: [0, 0.6, 0], ch: [0, 0.5, 0], hd: [0, -1, 0], R: [0.14, 1.34, -0.6], L: [-0.3, 1.3, 0.1], b: [0.06, 0.85, -0.5], curl: [0.2, 1] }], [1.3, BOW]], BOW);
const U_WIND = new Clip([[0, UMB], [0.3, { ch: [-0.1, -0.45, 0], hd: [0.1, 0.4, 0], R: [0.44, 1.5, 0.05], b: [0.5, 0.7, 0.5], L: [-0.3, 1.35, -0.45] }], [0.62, { y: 0.95, pr: [0.08, 0, 0], ch: [0.16, -0.75, -0.12], hd: [0, 0.65, 0], R: [0.4, 1.86, 0.08], b: [0.35, 0.72, 0.6], L: [-0.26, 1.42, -0.5] }], [1, { y: 0.88, pr: [-0.05, 0, 0], ch: [0.1, -0.85, -0.12], hd: [0, 0.75, 0], R: [0.44, 1.84, 0.12], b: [0.4, 0.5, 0.78], L: [-0.28, 1.36, -0.46] }]], UMB);
const U_CUT = new Clip([[0, { ch: [-0.2, -0.2, 0], R: [0.3, 1.6, -0.35], b: [0.4, 0.5, -0.7] }], [0.05, { y: 0.74, pr: [-0.3, 0, 0], ch: [-0.4, 0.2, 0], R: [0.06, 1.25, -0.5], b: [0, -0.05, -1] }], [0.13, { y: 0.68, pr: [-0.35, 0.2, 0], ch: [-0.5, 0.6, 0.1], hd: [0.4, -0.6, 0], R: [-0.3, 0.98, -0.3], b: [-0.8, -0.5, -0.1], L: [-0.4, 1.2, 0.15] }], [0.45, { y: 0.7, pr: [-0.32, 0.2, 0], ch: [-0.5, 0.55, 0.1], hd: [0.4, -0.6, 0], R: [-0.26, 0.96, -0.3], b: [-0.75, -0.6, -0.2], L: [-0.36, 1.1, 0.05] }], [0.8, {}]], UMB);
// A blow is always known by its light and its beat; the shape of the arc is what differs.
/** Low sweep, uncoiled from the left hip. */
const U_WIND2 = new Clip([[0, UMB], [0.3, { ch: [-0.3, 0.55, 0], hd: [0.25, -0.5, 0], R: [-0.16, 1.12, -0.32], b: [-0.75, -0.2, 0.3], L: [-0.4, 1.2, -0.2] }], [0.62, { y: 0.74, pr: [-0.12, 0.1, 0], ch: [-0.4, 0.95, 0.1], hd: [0.35, -0.9, 0], R: [-0.36, 1.12, -0.12], b: [-0.6, -0.25, 0.76], L: [-0.42, 1.36, 0.02] }], [1, { y: 0.7, pr: [-0.12, 0.12, 0], ch: [-0.42, 1.08, 0.1], hd: [0.38, -1.0, 0], R: [-0.4, 1.12, -0.04], b: [-0.42, -0.25, 0.87], L: [-0.46, 1.4, 0.08] }]], UMB);
const U_CUT2 = new Clip([[0, { y: 0.74, ch: [-0.3, 0.4, 0], R: [-0.2, 1.2, -0.45], b: [-0.9, -0.05, -0.4] }], [0.05, { y: 0.74, pr: [-0.22, 0, 0], ch: [-0.25, -0.1, 0], R: [0.1, 1.28, -0.52], b: [0, 0.05, -1], L: [-0.44, 1.2, 0.05] }], [0.13, { y: 0.78, pr: [-0.12, -0.25, 0], ch: [-0.05, -0.7, -0.12], hd: [0.1, 0.65, 0], R: [0.52, 1.5, -0.2], b: [0.85, 0.5, 0.1], L: [-0.46, 1.1, 0.18] }], [0.45, { y: 0.76, pr: [-0.12, -0.25, 0], ch: [-0.08, -0.7, -0.12], hd: [0.15, 0.6, 0], R: [0.5, 1.42, -0.1], b: [0.75, 0.5, 0.45], L: [-0.42, 1.08, 0.12] }], [0.8, {}]], UMB);
/** Both hands behind the point. */
const U_WIND3 = new Clip([[0, UMB], [0.3, { ch: [-0.2, -0.4, 0], hd: [0.2, 0.4, 0], R: [0.3, 1.3, -0.12], b: [-0.2, 0.25, -0.95], two: 0.6 }], [0.62, { y: 0.8, pr: [-0.02, -0.3, 0], ch: [-0.12, -0.75, 0], hd: [0.12, 0.95, 0], R: [0.34, 1.46, 0.1], b: [-0.42, 0.06, -0.9], two: 0.95 }], [1, { y: 0.76, pr: [0, -0.35, 0], ch: [-0.08, -0.85, 0], hd: [0.1, 1.05, 0], R: [0.36, 1.48, 0.16], b: [-0.5, 0.04, -0.86], two: 1 }]], UMB);
const U_CUT3 = new Clip([[0, { y: 0.76, ch: [-0.25, -0.2, 0], R: [0.16, 1.42, -0.36], b: [-0.12, 0, -1], two: 1 }], [0.05, { y: 0.7, pr: [-0.34, 0.1, 0], ch: [-0.35, 0.15, 0], hd: [0.45, -0.1, 0], R: [0.04, 1.42, -0.66], b: [0, -0.02, -1], two: 0.9 }], [0.13, { y: 0.68, pr: [-0.4, 0.15, 0], ch: [-0.38, 0.25, 0], hd: [0.5, -0.2, 0], R: [0.04, 1.42, -0.68], b: [0, -0.05, -1], two: 0.6 }], [0.42, { y: 0.7, pr: [-0.36, 0.1, 0], ch: [-0.4, 0.2, 0], hd: [0.45, -0.2, 0], R: [0.06, 1.32, -0.6], b: [-0.05, -0.3, -0.95], L: [-0.3, 1.1, -0.1] }], [0.8, {}]], UMB);
const BRU: Required<Key> = { ...REST, y: 0.86, pr: [-0.2, 0, 0], ch: [-0.42, 0, 0], hd: [0.55, 0, 0], L: [-0.44, 1.04, -0.32], R: [0.46, 1.0, -0.26], b: [0.12, -0.5, -0.85], drawn: 1, curl: [0.55, 1], sw: [0.45, 0.45], splay: [0.55, 0.55], fy: [0.35, -0.35] };
const B_WIND = new Clip([[0, BRU], [0.22, { y: 0.74, pr: [-0.3, 0, 0], ch: [-0.6, -0.3, 0], hd: [0.7, 0.2, 0], R: [0.36, 0.95, -0.2], b: [0.3, -0.6, 0.6], two: 0.6 }], [0.6, { y: 1.0, pr: [0.12, 0, 0], ch: [0.35, 0, 0], hd: [-0.05, 0, 0], R: [0.12, 2.05, -0.1], b: [0.05, 0.75, 0.65], two: 1, sw: [0.9, 0.9] }], [1, { y: 1.02, pr: [0.18, 0, 0], ch: [0.48, 0, 0], hd: [-0.25, 0, 0], R: [0.1, 2.1, 0.02], b: [0, 0.3, 0.95], two: 1, sw: [1, 1] }]], BRU);
const B_CUT = new Clip([[0, { y: 0.9, ch: [0, 0, 0], R: [0.08, 1.95, -0.4], b: [0, 0.9, -0.3], two: 1, sw: [0.8, 0.8] }], [0.07, { y: 0.68, pr: [-0.4, 0, 0], ch: [-0.6, 0, 0], R: [0.06, 1.35, -0.62], b: [0, -0.1, -1], two: 1 }], [0.13, { y: 0.58, pr: [-0.5, 0, 0], ch: [-0.75, 0, 0], hd: [0.9, 0, 0], R: [0.05, 1.12, -0.55], b: [0, -0.42, -0.9], two: 1 }], [0.75, { y: 0.6, pr: [-0.48, 0, 0], ch: [-0.72, 0, 0], hd: [0.75, 0, 0], R: [0.05, 1.12, -0.52], b: [0, -0.42, -0.9], two: 1 }], [1.22, {}]], BRU);
/** The second blow of a hurt brute: hauled round from the right, low. */
const B_WIND2 = new Clip([[0, BRU], [0.3, { y: 0.8, ch: [-0.4, -0.5, 0], hd: [0.45, 0.45, 0], R: [0.5, 1.05, 0], b: [0.75, -0.25, 0.4], two: 0.4 }], [0.65, { y: 0.8, pr: [-0.1, -0.3, 0], ch: [-0.2, -0.95, -0.12], hd: [0.3, 1.0, 0], R: [0.5, 1.3, 0.2], b: [0.62, 0.3, 0.72], two: 0.7, sw: [0.7, 0.8] }], [1, { y: 0.78, pr: [-0.1, -0.35, 0], ch: [-0.18, -1.12, -0.14], hd: [0.3, 1.15, 0], R: [0.5, 1.34, 0.28], b: [0.4, 0.3, 0.86], two: 0.7, sw: [0.7, 0.8] }]], BRU);
const B_CUT2 = new Clip([[0, { y: 0.78, ch: [-0.35, -0.4, 0], R: [0.45, 1.2, -0.35], b: [0.85, 0, -0.5], two: 0.8, sw: [0.7, 0.8] }], [0.07, { y: 0.72, pr: [-0.3, 0.1, 0], ch: [-0.5, 0.2, 0.05], hd: [0.6, -0.2, 0], R: [0.05, 1.14, -0.62], b: [-0.1, -0.12, -1], two: 0.9 }], [0.15, { y: 0.7, pr: [-0.3, 0.35, 0], ch: [-0.5, 0.85, 0.12], hd: [0.6, -0.8, 0], R: [-0.36, 1.12, -0.42], b: [-0.93, 0.05, -0.3], two: 0.9 }], [0.7, { y: 0.68, pr: [-0.32, 0.35, 0], ch: [-0.58, 0.85, 0.12], hd: [0.65, -0.8, 0], R: [-0.36, 1.05, -0.38], b: [-0.85, -0.35, -0.2], two: 0.8 }], [1.22, {}]], BRU);
const REEL: Key = { y: 0.78, pr: [0.12, 0, 0.05], ch: [0.4, 0.25, 0.12], hd: [0.45, 0.2, 0.2], L: [-0.55, 1.2, 0.1], R: [0.55, 1.12, 0.14], b: [0.5, -0.8, 0.2], sw: [0.2, 0.2] };

export class Actor {
  root: Object3D = new Group(); k: Skel; def: Def; look: Look; caps: Caps; cloth: Cloth[]; body: SkinnedMesh; time = 0;
  private inner = new Group(); private w: Frame = { x: 0, y: 0, z: 0, sin: 0, cos: 1, s: 1 }; private o = new Float32Array(P.N); private o2 = new Float32Array(P.N); private inert = new Inertia(); private feet = new Stepper();
  private last = { x: 0, y: 0, z: 0, yaw: 0, st: '', t: 0, vy: 0, time: 0, kind: '' }; private yo = 0; private ox = 0; private oy = 0; private oz = 0; private fresh = true;
  private vx = 0; private vz = 0; private lx = 0; private lz = 0; private ux = 0; private uz = 0; private tr = 0; private sq = 0; private sv = 0; private fight = 0; private drawn = 0; private over = 0; private overKind = ''; private wind = new Vector3(); private dir = { x: 0, z: 1 };
  /** Bowstring: 0 slack, 1 at the cheek. */ draw = 0; /** The arrow has left the string. */ spent = false; private guard = 0; private carry = { id: '', x: 0, y: 0, z: 0 }; private sink = 0; private limb = [0, 1, 2, 3].map(() => ({ x: 0, y: 0, z: 0, fx: 0, fy: 0, fz: 0, s: 1, rate: 5 })); private cph = 0;
  constructor(d: Def) {
    this.def = d; const k = this.k = new Skel(d.build), s = this.w.s = d.scale ?? 1; this.look = look(d.glow ?? 0);
    let g = geos.get(d.id); if (!g) { const b = new Geo(k); b.lod = d.lod ?? 1; d.sculpt(b, k); g = b.build(); geos.set(d.id, g); }
    const m = this.body = new SkinnedMesh(g, bodyMaterial()); m.bind(k.skeleton, m.matrixWorld.identity()); m.castShadow = m.receiveShadow = true; m.userData.look = this.look; m.boundingSphere = new Sphere(new Vector3(0, 1, 0), 3);
    this.inner.add(...k.bones, m); this.root.add(this.inner); this.root.scale.setScalar(s); this.root.userData.glow = this.look.glow;
    this.caps = new Caps(d.caps?.(k) ?? flat(k)); this.cloth = (d.cloth ?? []).map(c => new Cloth(c, k, this.look)); for (const c of this.cloth) this.inner.add(c.mesh);
  }
  get speed() { return Math.hypot(this.vx, this.vz); }
  get tris() { return this.root.children[0].children.reduce((n, m) => n + ((m as SkinnedMesh).geometry?.index?.count ?? 0) / 3, 0); }
  // --- frame plumbing ---
  private toLocal(x: number, y: number, z: number, o: Pose, i: number) { const w = this.w, dx = (x - w.x) / w.s, dz = (z - w.z) / w.s; o[i] = dx * w.cos - dz * w.sin; o[i + 1] = (y - w.y) / w.s; o[i + 2] = dx * w.sin + dz * w.cos; }
  /** Absorb teleports and snaps in the simulation so the visible body stays continuous. */
  private begin(dt: number, st: string) {
    const r = this.root, p = r.position, yaw = r.rotation.y, L = this.last; let dx = p.x - L.x, dy = p.y - L.y, dz = p.z - L.z; const jump = Math.hypot(dx, dy, dz);
    if (this.fresh || jump > 3 * Math.max(1, this.w.s)) { this.fresh = true; this.yo = this.ox = this.oy = this.oz = this.vx = this.vz = this.lx = this.lz = this.ux = this.uz = this.sq = this.sv = this.tr = 0; dx = dy = dz = 0; this.inert.first = true; for (const c of this.cloth) c.reset(); }
    else {
      const d = angDiff(yaw, L.yaw), m = 18 * dt + 0.02; if (Math.abs(d) > m) this.yo -= d - Math.sign(d) * m;
      if (dt > 0) this.tr += (clamp(d / dt, -9, 9) - this.tr) * clamp(dt * 9);
      if (st === 'climb') { const h = Math.hypot(dx, dz), q = 7 * dt + 0.04; if (h > q) { this.ox -= dx * (1 - q / h); this.oz -= dz * (1 - q / h); } }
      if ((st === 'ground' || st === 'attack' || st === 'foe') && Math.abs(dy) < 0.7) this.oy -= dy - this.ride;
    }
    const e = Math.exp(-dt * 13); this.yo *= Math.exp(-dt * 16); this.ox *= e; this.oy *= e; this.oz *= e; const w = this.w, a = yaw + this.yo; w.x = p.x + this.ox; w.y = p.y + this.oy - this.sink; w.z = p.z + this.oz; w.sin = Math.sin(a); w.cos = Math.cos(a);
    const s = w.s, sy = Math.sin(yaw), cy = Math.cos(yaw); this.inner.rotation.y = this.yo; this.inner.position.set((this.ox * cy - this.oz * sy) / s, (this.oy - this.sink) / s, (this.ox * sy + this.oz * cy) / s);
    L.x = p.x; L.y = p.y; L.z = p.z; L.yaw = yaw; this.time += dt; return { dx, dy, dz };
  }
  private ride = 0;
  /** Holds taken on something that moves go with it. */
  private follow(s: { id: string; c: { x: number; y: number; z: number } } | null | undefined) {
    const c = this.carry; this.ride = 0; if (!s) { c.id = ''; return; }
    if (c.id === s.id) { const x = s.c.x - c.x, y = s.c.y - c.y, z = s.c.z - c.z; if ((x || y || z) && Math.hypot(x, y, z) < 1.5) { this.ride = y; for (const f of this.feet.f) { f.x += x; f.y += y; f.z += z; f.fx += x; f.fy += y; f.fz += z; } for (const l of this.limb) { l.x += x; l.y += y; l.z += z; l.fx += x; l.fy += y; l.fz += z; } this.cx += x; this.cy += y; this.cz += z; } }
    c.id = s.id; c.x = s.c.x; c.y = s.c.y; c.z = s.c.z;
  }
  private vel(x: number, z: number, dt: number) {
    const a = clamp(dt * 16), ox = this.vx, oz = this.vz; this.vx += (x - this.vx) * a; this.vz += (z - this.vz) * a; if (dt <= 0) return;
    const ax = (this.vx - ox) / dt, az = (this.vz - oz) / dt, w = this.w, lx = (ax * w.cos - az * w.sin) / w.s, lz = (ax * w.sin + az * w.cos) / w.s;
    // Weight carries on when the feet stop, then comes back past the middle.
    this.ux += (clamp(lx, -70, 70) * 2.6 - this.lx * 100 - this.ux * 11) * dt; this.uz += (clamp(lz, -70, 70) * 2.6 - this.lz * 100 - this.uz * 11) * dt; this.lx = clamp(this.lx + this.ux * dt, -1.3, 1.3); this.lz = clamp(this.lz + this.uz * dt, -1.3, 1.3);
  }
  private finish(dt: number, floor = this.w.y, grounded = true) {
    const o = this.o; if (this.sq || this.sv) { const n = Math.min(4, Math.ceil(dt * 120)); for (let i = 0; i < n; i++) { this.sv += (-this.sq * 190 - this.sv * 17) * dt / n; this.sq += this.sv * dt / n; } this.sq = clamp(this.sq, -0.42, 0.12); }
    const r = this.inert.apply(o, dt), q = this.o2; q.set(r); q[1] += this.sq; if (this.sq < 0) { q[3] += this.sq * 0.5; q[6] += this.sq * 0.7; q[9] -= this.sq * 0.8; } if (this.k.b.sheath) q[P.drawn] = this.drawn; this.rock(q, dt); if (floor > -1e5) this.rest(q); if (grounded) settle(this.k, q);
    const lift = this.def.lift ?? 0; if (lift) { q[1] += lift / this.k.legK; for (const i of [13, 16]) q[i] += lift; for (const i of [19, 22]) q[i] += lift; }
    this.k.solve(q, this.def.extra && (k => this.def.extra!(k, this.time, this)));
    this.skip ^= 1; if (this.cloth.length && !(this.far && this.skip)) { if (this.far) dt *= 2; this.caps.update(this.k, this.w); const wd = this.def.wind; this.wind.copy(NOWIND); if (wd) this.wind.set(wd[0] * this.w.cos + wd[2] * this.w.sin, wd[1], -wd[0] * this.w.sin + wd[2] * this.w.cos); this.wind.x += this.gx; this.wind.z += this.gz; for (const c of this.cloth) c.step(this.k, this.w, this.caps, dt, this.wind, floor, this.time); }
    this.fresh = false;
  }
  private far = false; private gx = 0; private gz = 0;
  /** Blows shake the trunk on a loose spring: pitch, roll and yaw, each with its speed. The head is thrown the other way first. */
  private shake = new Float32Array(6); private hp = Infinity; private pick = 0; private held = 0; private fell = ''; private gaze = 0; private still = 0; private skip = 0; private seen = true;
  /** `x`, `z`: which way the blow drives the body, in the world. */
  private jolt(x: number, z: number, amt: number) { const w = this.w, l = Math.hypot(x, z) || 1, q = this.shake; q[3] += (x * w.sin + z * w.cos) / l * amt; q[4] -= (x * w.cos - z * w.sin) / l * amt; q[5] += (this.flip ? 0.6 : -0.6) * amt; }
  private rock(q: Pose, dt: number) {
    const s = this.shake, n = Math.min(4, Math.ceil(dt * 120)); for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) { s[j + 3] += (-s[j] * 210 - s[j + 3] * 13) * dt / n; s[j] += s[j + 3] * dt / n; }
    if (Math.abs(s[0]) + Math.abs(s[1]) + Math.abs(s[2]) < 1e-4) return; const [a, b, c] = s; q[3] += a * 0.35; q[6] += a * 0.8; q[9] -= a * 1.1; q[5] += b * 0.3; q[8] += b * 0.8; q[11] -= b * 1.1; q[7] += c * 0.8; q[10] -= c * 1.2;
  }
  /** What is in the hand lies along the ground rather than passing into it. */
  private rest(q: Pose) {
    const t = this.def.tip; if (!t || q[P.drawn] < 0.5) return; const b = P.blade, l = Math.hypot(q[b], q[b + 1], q[b + 2]) || 1, y = q[b + 1] / l, low = clamp((t[1] + 0.02 - q[16]) / t[0], -1, 0.6); if (y >= low) return;
    const h = Math.hypot(q[b], q[b + 2]) || 1e-3, k = Math.sqrt(1 - low * low) / h; q[b] *= k; q[b + 2] *= k; q[b + 1] = low;
  }
  /** Turn the head, and a little of the chest, towards a point. `o` is still in rest space. */
  private watch(o: Pose, x: number, z: number, dt: number, amt: number, max = 1.15) {
    let a = 0; if (amt > 0) { const w = this.w; a = angDiff(Math.atan2(-(x - w.x), -(z - w.z)), Math.atan2(w.sin, w.cos)); a = Math.abs(a) > 2.3 ? 0 : clamp(a, -max, max) * amt; }
    this.gaze += (a - this.gaze) * clamp(dt * 9); o[7] += this.gaze * 0.22; o[10] += this.gaze * 0.7;
  }
  // --- shared movement ---
  /** Walk to sprint: hips, spine and arms driven by the stride the feet are really taking. */
  private stride(o: Pose, dt: number, st: Stance, armed: number, hunch = 0) {
    const g = this.feet.step(o, this.w, this.vx, this.vz, dt, st); if (!g.go) return g;
    const { run, sp, phase } = g, a = Math.PI * 2 * phase, c = Math.cos(a + 0.15), k = ease(sp / 1.2), spr = ease((sp - 4.2) / 3), w = this.w, fw = -(this.vx * w.sin + this.vz * w.cos) / (sp * w.s || 1);
    o[1] = mix(0.93, mix(0.885, 0.87, spr), run) - Math.cos(2 * (a - Math.PI * g.duty)) * mix(0.018, 0.042, run) * k; o[0] = -Math.sin(a + 0.6) * mix(0.025, 0.012, run) * k; o[2] = -0.03 * run;
    const tw = c * mix(0.1, 0.2, run) * k * fw; o[4] = -tw; o[7] = tw * mix(1.5, 2.3, run); o[10] = -tw * mix(0.5, 1.3, run); o[5] = Math.sin(a + 0.5) * 0.045 * k; o[8] = -o[5] * 1.4;
    const lean = mix(0.03, mix(0.13, 0.3, spr), run) * fw; o[3] = -lean * 0.55; o[6] = -lean * 0.9 - hunch; o[9] = lean * 1.1 + hunch * 0.85 + Math.cos(2 * a) * 0.02 * run;
    for (let i = 0; i < 2; i++) {
      const s = side(i), q = (i ? 1 : -1) * c * fw, f = q * 0.5 + 0.5, h = P.hand[i], fl = [mix(0.24, mix(0.17, 0.12, spr), run), mix(0.99, mix(1.26, 1.4, spr), run), mix(-0.2, mix(-0.3, -0.36, spr), run)], bk = [mix(0.27, 0.33, run), mix(0.95, mix(1.06, 1.1, spr), run), mix(0.14, mix(0.17, 0.27, spr), run)];
      const m = armed * i * ease((sp - 1.8) / 1.8), x = mix(mix(bk[0], fl[0], f), 0.36, m * 0.8), y = mix(mix(bk[1], fl[1], f), 0.98, m * 0.8), z = mix(mix(bk[2], fl[2], f), 0.08, m * 0.75); o[h] = mix(o[h], s * x, k); o[h + 1] = mix(o[h + 1], y, k); o[h + 2] = mix(o[h + 2], z, k); o[P.swiv[i]] = mix(0.05, 0.12, run); o[P.curl[i]] = Math.max(o[P.curl[i]] * (1 - k), mix(0.35, 0.72, run)); o[P.splay[i]] = 0.06;
    }
    const ar = k * ease((sp - 1.8) / 1.8); if (armed) { o[30] = mix(o[30], 0.25, ar); o[31] = mix(o[31], -0.28, ar); o[32] = mix(o[32], 0.93, ar); } return g;
  }
  /** Weight shifts that belong on top of any grounded motion. */
  private weight(o: Pose) { const sp = Math.min(1, Math.hypot(this.vx, this.vz) / this.w.s / 7), roll = clamp(-this.lx * 0.32 + this.tr * sp * 0.075, -0.42, 0.42); o[5] += roll * 0.7; o[8] += roll * 0.5; o[11] -= roll * 0.75; o[0] -= roll * 0.12; const f = clamp(this.lz * 0.34, -0.32, 0.36); o[3] += f * 0.7; o[6] += f * 0.5; o[9] -= f * 0.7; o[10] += clamp(this.tr * 0.05, -0.35, 0.35); }
  private breathe(o: Pose, amt = 1) { const b = Math.sin(this.time * 1.7), c = Math.sin(this.time * 0.53); o[1] += b * 0.004 * amt - 0.004; o[6] += b * 0.018 * amt; o[13] += b * 0.006 * amt; o[16] += b * 0.006 * amt; o[0] += c * 0.012 * amt; o[5] += c * 0.012 * amt; o[10] += Math.sin(this.time * 0.37 + 1) * 0.08 * amt; }

  // --- Dante --------------------------------------------------------------------
  player(p: Player, dt: number) {
    const L = this.last, o = this.o, w = this.w, was = L.st, st = p.state, fresh = this.fresh, H = HERO, at = this.root.position;
    H.on = true; H.x = at.x; H.y = at.y; H.z = at.z; H.thrust = p.move?.kind === 'takedown' ? Math.max(0, p.move.dur * 0.82 - p.t) : 0; const foe = H.next; H.next = H.foe; H.foe = foe; H.next.d = Infinity; this.follow(p.climb?.s ?? p.on); this.sink += ((p.sink || 0) * 1.4 - this.sink) * clamp(dt * 8); this.begin(dt, st); const now = this.fresh, enter = now || was !== st || p.t < L.t - 1e-4 || (p.move?.kind ?? '') !== L.kind;
    this.fight = Math.max(0, this.fight - dt * (p.state === 'ground' && Math.hypot(p.vel.x, p.vel.z) > 6 ? 3 : 1)); this.over = Math.max(0, this.over - dt); if (st === 'attack' || st === 'parry') this.fight = 3.5; if (st === 'climb' || st === 'dive' || st === 'dead' || st === 'move' && p.move?.kind !== 'takedown') this.fight = 0;
    const s = Math.sin(p.yaw), c = Math.cos(p.yaw), lvx = p.vel.x * c - p.vel.z * s, lvz = p.vel.x * s + p.vel.z * c, hsp = Math.hypot(lvx, lvz), moving = st === 'move' || st === 'dive' || st === 'climb'; this.vel(moving ? 0 : p.vel.x, moving ? 0 : p.vel.z, dt);
    if (enter) {
      const wasAir = was === 'air' || was === 'dive' || was === 'move' || was === 'climb' || was === 'dodge', g = st === 'ground' || st === 'attack' || st === 'parry' || st === 'hurt' || st === 'dodge';
      if (now) this.feet.place(w, EVEN); else if (g && wasAir) this.feet.grab(this.o2, w, w.y);
      if (st === 'ground' && was === 'air') this.sv -= clamp((-L.vy - 2) * 0.42, 0, 9); if (st === 'ground' && was === 'dive') this.sv -= 7; if (st === 'hurt') { this.sv -= 1.6; this.jolt(p.vel.x, p.vel.z, 8); }
      if (st === 'ground' && was === 'move' && L.kind === 'takedown') { this.over = 0.42; this.overKind = 'down'; this.fight = 2; } else if (st === 'ground' && was === 'parry' && L.t < T.parryDur - 0.06) { this.over = 0.4; this.overKind = 'riposte'; } else if (st !== 'ground') this.over = 0;
      if (st === 'dodge' || st === 'hurt') { const h = hsp || 1; this.dir = hsp > 0.2 ? { x: lvx / h, z: lvz / h } : { x: 0, z: 1 }; } if (st === 'climb' || st === 'move') this.hold(now);
      this.inert.cut(st === 'attack' ? 0.028 : st === 'parry' ? 0.022 : st === 'hurt' ? 0.03 : st === 'dodge' ? 0.045 : st === 'ground' && was === 'attack' ? 0.11 : st === 'climb' ? 0.06 : 0.075);
    }
    this.drawn += ((this.fight > 0 || p.move?.kind === 'takedown' ? 1 : 0) - this.drawn) * clamp(dt * (this.fight > 0 || p.move ? 30 : 9)); if (fresh) this.drawn = this.fight > 0 ? 1 : 0;
    let floor = w.y, grounded = true; const u = p.move ? clamp(p.t / p.move.dur) : 0;
    switch (st) {
      case 'air': this.air(o, p, hsp); grounded = false; floor = -1e6; break;
      case 'climb': this.climb(o, p, dt); grounded = false; floor = -1e6; break;
      case 'fly': case 'dive': this.dive(o, p); grounded = false; floor = -1e6; break;
      case 'move': grounded = false; floor = -1e6; if (p.move!.kind === 'takedown') { DOWN.at(u, o); attach(this.k, o); } else if (p.move!.kind === 'mantle' || p.move!.kind === 'wallrun') this.mantle(o, p, u); else this.vault(o, p, u); break;
      case 'dodge': if (this.dir.z < -0.45) { this.roll(o, clamp(p.t / T.dodgeDur)); grounded = false; } else this.evade(o, clamp(p.t / T.dodgeDur), dt); break;
      case 'attack': { CUTS[p.combo].at(p.t, o); attach(this.k, o); this.feet.step(o, w, this.vx, this.vz, dt, STEPS[p.combo], false); break; }
      case 'parry': PARRY.at(p.t, o); attach(this.k, o); this.feet.step(o, w, this.vx, this.vz, dt, FIGHT, false); break;
      case 'hurt': { const e = 1 - ease(p.t / 0.32), d = this.dir; write(o, GUARD); o[1] = 0.84; o[3] = d.z * 0.25 * e; o[6] = d.z * 0.55 * e - 0.1; o[8] = -d.x * 0.45 * e; o[7] = 0.5 * e; o[9] = -d.z * 0.3 * e; o[12] -= 0.2 * e; o[13] += 0.2 * e; attach(this.k, o); this.feet.step(o, w, this.vx, this.vz, dt, FIGHT, false); break; }
      case 'dead': DEATH.at(Math.min(p.t, 1.25), o); attach(this.k, o); grounded = false; break;
      default: {
        const f = this.fight > 0 ? 1 : 0; if (this.over > 0 && this.overKind === 'down' && hsp < 2) write(o, SUNK); else if (this.over > 0 && this.overKind === 'riposte') RIPOSTE.at(0.4 - this.over, o); else write(o, f ? GUARD : REST);
        const g = this.stride(o, dt, f ? FIGHT : EVEN, f); this.weight(o); this.breathe(o, g.go ? 0.3 : 1); const foe = HERO.foe; this.watch(o, foe.x, foe.z, dt, foe.d < 11 ? 1 - 0.4 * clamp(hsp / 7) : 0);
        // Left alone he rests a hand on the hilt, settles on one hip and looks about.
        this.still = g.go || f || p.cold > 0.05 || this.sink > 0.1 ? 0 : this.still + dt; const i = ease((this.still - 1.2) / 1.1); if (i) { const t = this.still, hip = ease((t - 1.2) / 1.6) * (Math.sin(t * 0.31) > -0.4 ? 1 : 0.4), look = Math.sin(t * 0.43) * Math.max(0, Math.sin(t * 0.19 + 0.6)); o[12] = mix(o[12], -0.21, i); o[13] = mix(o[13], 1.06, i); o[14] = mix(o[14], -0.17, i); o[28] = 0.25 * i; o[0] += 0.03 * hip; o[1] -= 0.012 * hip; o[5] += 0.05 * hip; o[8] -= 0.07 * hip; o[7] += look * 0.16; o[10] += look * 0.55; o[9] += 0.06 * i; }
        // Cold: hunched, arms in, shaking.
        const cold = p.cold || 0; if (cold > 0.05) { const q = Math.sin(this.time * 47) * 0.012 * cold; o[6] -= 0.3 * cold + q; o[9] += 0.12 * cold; o[8] += q; if (!g.go) { o[12] = mix(o[12], 0.1, cold); o[13] = mix(o[13], 1.24, cold) + q; o[14] = mix(o[14], -0.25, cold); if (!f) { o[15] = mix(o[15], -0.08, cold); o[16] = mix(o[16], 1.17, cold) - q; o[17] = mix(o[17], -0.26, cold); } } }
        if (this.sink > 0.1) { const m = clamp(this.sink); o[12] = mix(o[12], -0.55, m); o[13] = mix(o[13], 1.52, m); o[15] = mix(o[15], 0.55, m); o[16] = mix(o[16], 1.56, m); o[6] += Math.sin(this.time * 3.1) * 0.1 * m; } attach(this.k, o);
      }
    }
    const cl = p.climb; this.gx = p.inWind ? 7 : 0; this.gz = 0; if (cl) { this.gx *= cl.nz; }
    this.finish(dt, floor, grounded); L.st = st; L.t = p.t; L.vy = p.vel.y; L.kind = p.move?.kind ?? '';
  }
  private air(o: Pose, p: Player, hsp: number) {
    const vy = p.vel.y, long = ease((hsp - 2) / 4), up = ease((vy + 4.5) / 10), fall = ease((-vy - 11) / 8), fl = Math.sin(this.time * 13), left = this.feet.phase < 0.5, sg = left ? 1 : -1; write(o, REST);
    // Full stride at the top of the leap, gathering for the ground on the way down.
    o[1] = 0.95; o[3] = mix(-0.12, 0.05, 1 - up) * long - 0.05; o[6] = -0.12 - 0.12 * up; o[9] = 0.18; o[7] = sg * 0.3 * up * long;
    const fr = [mix(0.12, 0.12, up), mix(0.2, 0.5, up), mix(-0.26, mix(-0.18, -0.52, long), up)], bk = [0.12, mix(0.3, mix(0.3, 0.42, long), up), mix(0.04, mix(0.12, 0.56, long), up)], a = left ? 18 : 21, b = left ? 21 : 18, sa = left ? -1 : 1;
    o[a] = sa * fr[0]; o[a + 1] = fr[1]; o[a + 2] = fr[2]; o[b] = -sa * bk[0]; o[b + 1] = bk[1]; o[b + 2] = bk[2]; o[left ? 24 : 25] = mix(0.1, 0.35, up); o[left ? 25 : 24] = mix(0.5, 1.25, up);
    const ha = left ? 15 : 12, hb = left ? 12 : 15; o[ha] = -sa * mix(0.5, 0.26, up); o[ha + 1] = mix(1.5, 1.68, up); o[ha + 2] = mix(-0.22, -0.4, up); o[hb] = sa * mix(0.54, 0.44, up); o[hb + 1] = mix(1.42, 1.34, up); o[hb + 2] = mix(-0.08, 0.26, up);
    if (fall) { o[13] += fall * (0.15 + fl * 0.12); o[16] += fall * (0.15 - fl * 0.12); o[12] -= 0.1 * fall; o[15] += 0.1 * fall; o[20] += fl * 0.12 * fall; o[23] -= fl * 0.12 * fall; o[3] -= 0.2 * fall; } o[33] = o[34] = 0.15; attach(this.k, o); if (this.fight > 0) { o[30] = 0.3 * this.w.cos; o[31] = -0.1; o[32] = 0.9; }
  }
  private dive(o: Pose, p: Player) {
    const t = p.t, d = p.move?.dur ?? 1e6 /* riding the wind: the swan, held */, end = clamp((t - (d - 0.36)) / 0.36), a = ease(t / 0.4), b = ease((t - 0.2) / Math.max(0.3, d - 0.6)), tk = ease(end * 1.6); write(o, REST); o[1] = 0.95;
    // Swan out, tip over, then a last tuck so the feet come round to meet the ground.
    o[3] = -(a * 1.15 + b * 1.35) * (1 - ease(end)) - Math.PI * 2 * ease(end); o[6] = mix(0.28 * a, -0.7, tk); o[9] = mix(0.4 * a, -0.4, tk); const wob = Math.sin(this.time * 9) * 0.03;
    for (let i = 0; i < 2; i++) { const s = side(i), h = P.hand[i], f = P.foot[i]; o[h] = s * mix(mix(0.3, 0.66, a), 0.17, tk); o[h + 1] = mix(mix(1.3, 1.56 + wob * s, a), 0.86, tk); o[h + 2] = mix(mix(-0.1, 0.06, a), -0.42, tk); o[f] = s * mix(0.06, 0.1, tk); o[f + 1] = mix(mix(0.25, 0.1, a), 0.52, tk); o[f + 2] = mix(0.1 + 0.05 * i * a, -0.3, tk); o[P.fpitch[i]] = mix(1.3 * a, 0.2, tk); o[P.curl[i]] = mix(0.05, 0.6, tk); }
    if (p.state === 'fly') o[5] = -p.lean * 0.5;
    attach(this.k, o, 3, true); this.spinFeet(o);
  }
  /** Feet follow the hips when the whole body turns over. */
  private spinFeet(o: Pose) { for (const i of [24, 25]) o[i] -= o[3]; }
  private roll(o: Pose, u: number) {
    const t = ease((u - 0.02) / 0.9), k = ease(u / 0.22) * (1 - ease((u - 0.72) / 0.28)); write(o, REST); o[1] = mix(0.9, 0.36, k); o[3] = -Math.PI * 2 * t; o[6] = -0.95 * k - 0.1; o[9] = -0.7 * k; o[8] = 0.15 * k;
    for (let i = 0; i < 2; i++) { const s = side(i), h = P.hand[i], f = P.foot[i]; o[h] = s * mix(0.26, 0.17, k); o[h + 1] = mix(1.15, 0.92, k); o[h + 2] = mix(-0.35, -0.4, k); o[f] = s * 0.1; o[f + 1] = mix(0.1, 0.56, k); o[f + 2] = mix(i ? -0.15 : 0.2, -0.26, k); o[P.fpitch[i]] = 0.5 * k; o[P.curl[i]] = 0.6; }
    attach(this.k, o, 3, true); this.spinFeet(o); for (const f of [19, 22]) o[f] = Math.max(o[f], 0.09);
  }
  private evade(o: Pose, u: number, dt: number) {
    const k = Math.sin(Math.PI * clamp(u * 1.15) ** 0.6), d = this.dir; write(o, this.fight > 0 ? GUARD : REST); o[1] = mix(0.9, 0.68, k); o[5] = d.x * 0.32 * k; o[8] = -d.x * 0.5 * k; o[3] = -d.z * 0.3 * k; o[6] = d.z * 0.05 - 0.2 * k; o[9] = 0.2 * k; o[0] = d.x * 0.08 * k; o[2] = d.z * 0.08 * k;
    o[12] = -0.42; o[13] = mix(1.1, 1.28, k); o[14] = -0.22; o[15] = 0.4; o[16] = 1.12; o[17] = -0.2; attach(this.k, o); this.feet.step(o, this.w, this.vx, this.vz, dt, { l: [-0.24, 0.12, 0.4], r: [0.24, -0.12, -0.3], quick: 0.17 }, false);
  }
  // --- walls ---
  /** Start hand and foot holds from the current body so contact is never snapped. */
  private hold(snap: boolean) { [12, 15, 18, 21].forEach((i, n) => { const l = this.limb[n], w = this.w, q = snap ? REST : null, o = this.o2; if (q) { l.s = 1; l.x = l.y = l.z = 1e9; return; } const x = o[i] * w.s, z = o[i + 2] * w.s; l.x = w.x + x * w.cos + z * w.sin; l.y = w.y + o[i + 1] * w.s; l.z = w.z - x * w.sin + z * w.cos; l.s = 1; }); }
  private climb(o: Pose, p: Player, dt: number) {
    const c = p.climb!, nx = c.nx, nz = c.nz, rx = nz, rz = -nx, r = this.root.position, top = c.s.c.y + c.s.h.y, bot = c.s.c.y - c.s.h.y;
    if (dt > 0) { const f = clamp(dt * 14); this.cvy += ((r.y - this.cy) / dt - this.cvy) * f; this.cvs += (((r.x - this.cx) * rx + (r.z - this.cz) * rz) / dt - this.cvs) * f; } this.cy = r.y; this.cx = r.x; this.cz = r.z; this.cvy = clamp(this.cvy, -5, 8); this.cvs = clamp(this.cvs, -4, 4);
    const sp = Math.hypot(this.cvy, this.cvs), rate = sp / 1.25, on = sp > 0.25; if (on) this.cph = (this.cph + rate * dt) % 1; write(o, REST);
    const wx = r.x - nx * 0.42, wz = r.z - nz * 0.42; let pull = 0;
    for (let n = 0; n < 4; n++) {
      const l = this.limb[n], hand = n < 2, i = n & 1, s = side(i), out = hand ? 0.035 : 0.115, ph = (this.cph + (n === 1 || n === 2 ? 0 : 0.5) + (hand ? 0 : 0.92)) % 1;
      const lead = 0.17, sx = s * (hand ? 0.23 : 0.17) + this.cvs * lead, y0 = r.y + (hand ? 1.76 + (i ? 0.07 : -0.05) * (on ? 0 : 1) : 0.36 + (i ? -0.08 : 0.08)) + this.cvy * lead, y = hand ? Math.min(y0, top - 0.09) : Math.max(y0, bot + 0.1), tx = wx + rx * sx + nx * out, tz = wz + rz * sx + nz * out, d = Math.hypot(l.x - tx, l.y - y, l.z - tz);
      if (l.x > 1e8) { l.x = tx; l.y = y; l.z = tz; } else if (l.s >= 1 && (on && ph < 0.4 && d > 0.1 || d > 0.62)) { l.s = 0; l.fx = l.x; l.fy = l.y; l.fz = l.z; l.rate = Math.max(5.5, rate / 0.4); }
      if (l.s < 1) { l.s = Math.min(1, l.s + l.rate * dt); const e = ease(l.s), b = Math.sin(Math.PI * l.s) * (hand ? 0.1 : 0.09); l.x = mix(l.fx, tx, e) + nx * b; l.y = mix(l.fy, y, e); l.z = mix(l.fz, tz, e) + nz * b; } else if (hand) pull += s;
      const a = hand ? P.hand[i] : P.foot[i]; this.toLocal(l.x, l.y, l.z, o, a); if (hand) { o[P.palm[i]] = 1; o[P.curl[i]] = l.s < 1 ? 0.1 : 0.42; o[P.swiv[i]] = 0.55; } else { o[P.fpitch[i]] = -0.35; o[P.fyaw[i]] = -s * 0.25; o[P.splay[i]] = 0.75; }
    }
    o[1] = 0.93 + clamp(this.cvy * 0.012, -0.04, 0.05); o[0] = pull * 0.05 + this.cvs * 0.02; o[2] = 0.03; o[3] = -0.06; o[6] = -0.1; o[9] = clamp(0.28 + this.cvy * 0.06, -0.35, 0.5); o[5] = -pull * 0.05 - this.cvs * 0.045; o[8] = -pull * 0.07; o[7] = pull * 0.12; o[10] = clamp(-this.cvs * 0.25, -0.7, 0.7); if (!on) this.breathe(o, 1); this.k.torso(o);
  }
  private flip = false; private cx = 0; private cy = 0; private cz = 0; private cvy = 0; private cvs = 0;
  /** Hands stay on the real lip while the body goes up past them. */
  private mantle(o: Pose, p: Player, u: number) {
    const m = p.move!, h = Math.hypot(m.to.x - m.from.x, m.to.z - m.from.z) || 1, fx = (m.to.x - m.from.x) / h, fz = (m.to.z - m.from.z) / h, rx = -fz, rz = fx, lx = m.to.x - fx * 0.45, lz = m.to.z - fz * 0.45, y = m.to.y; write(o, REST);
    const over = ease((u - 0.34) / 0.26), up = ease((u - 0.74) / 0.26); o[1] = mix(mix(0.93, 0.5, over), 0.86, up); o[3] = mix(mix(-0.06, -0.7, over), -0.14, up); o[6] = mix(mix(-0.1, -0.5, over), -0.12, up); o[9] = mix(mix(0.35, 0.6, over), 0.1, up); o[2] = mix(0.02, 0.0, up); o[5] = Math.sin(u * Math.PI) * 0.1;
    for (let i = 0; i < 2; i++) {
      const s = side(i), g = ease(u / 0.16), rel = ease((u - (i ? 0.82 : 0.7)) / 0.2), a = P.hand[i], l = this.limb[i], hx = lx + fx * 0.05 + rx * s * 0.25, hz = lz + fz * 0.05 + rz * s * 0.25; this.k.torso(o); this.toLocal(mix(l.x, hx, g), mix(l.y, y + 0.03 - 0.1 * (1 - over), g), mix(l.z, hz, g), o, a);
      this.k.toChest(s * 0.28, 1.0, -0.2, S); for (let q = 0; q < 3; q++) o[a + q] = mix(o[a + q], S.getComponent(q), rel); o[P.palm[i]] = (1 - over) * g; o[P.curl[i]] = mix(0.5, 0.1, over); o[P.swiv[i]] = mix(0.5, 0.75, over);
      // Toes scrabble on the face, then each knee comes up and over in turn.
      const f = P.foot[i], q0 = i ? 0.44 : 0.62, sw = ease((u - q0) / 0.26), scr = r3(u * 3 + i * 0.5), ry = this.root.position.y + 0.34 + scr * 0.2, wx = lx - fx * 0.12 + rx * s * 0.15, wz = lz - fz * 0.12 + rz * s * 0.15, tx = m.to.x + fx * (i ? 0.12 : -0.14) + rx * s * 0.12, tz = m.to.z + fz * (i ? 0.12 : -0.14) + rz * s * 0.12, gl = this.limb[2 + i], hh = Math.sin(Math.PI * sw);
      this.toLocal(mix(mix(gl.x, wx, g), tx, sw) - fx * hh * 0.1, mix(mix(gl.y, Math.min(ry, y - 0.1), g), y + 0.08, sw) + hh * 0.22, mix(mix(gl.z, wz, g), tz, sw) - fz * hh * 0.1, o, f); o[P.fpitch[i]] = mix(-0.2, 0, sw) + hh * 0.8; o[P.splay[i]] = mix(0.5, 0.35, sw);
    }
  }
  private vault(o: Pose, p: Player, u: number) {
    const m = p.move!, hop = m.kind === 'hop', k = Math.sin(Math.PI * clamp(u)), h = Math.hypot(m.to.x - m.from.x, m.to.z - m.from.z) || 1, fx = (m.to.x - m.from.x) / h, fz = (m.to.z - m.from.z) / h; write(o, REST);
    if (hop) { o[1] = mix(0.86, 0.84, k); o[3] = -0.2; o[6] = -0.25; o[9] = 0.35; const a = ease(u * 1.5), b = ease((u - 0.35) * 1.6); o[18] = -0.12; o[19] = 0.1 + Math.sin(Math.PI * b) * 0.35; o[20] = mix(0.4, 0.12, b); o[24] = 1 - b; o[21] = 0.12; o[22] = 0.08 + Math.sin(Math.PI * a) * 0.38; o[23] = mix(0.1, -0.24, a); o.set([-0.24, 1.3, -0.34, 0.34, 1.1, 0.16], 12); attach(this.k, o); return; }
    // Speed vault: weight on the left hand, legs swept past on the right.
    const kk = k ** 0.7; o[1] = mix(0.9, 0.3, kk); o[3] = -0.45 * k - 0.12; o[5] = 0.5 * k; o[8] = 0.15 * k; o[6] = -0.35 * k; o[9] = 0.45 * k; o[11] = -0.4 * k; o[4] = -0.25 * k; o[0] = 0.14 * k;
    o.set([mix(-0.1, 0.4, k), mix(0.12, 0.16, k), mix(0.3, 0.1, u)], 18); o.set([mix(0.1, 0.62, k), mix(0.12, 0.26, k), mix(-0.2, -0.32, k)], 21); o[24] = 0.9 * k; o[25] = 0.5 * k; o.set([-0.3, 1.2, -0.3, 0.5, 1.42, -0.12], 12); attach(this.k, o);
    const g = ease((u - 0.04) / 0.16) * (1 - ease((u - 0.62) / 0.18)); if (g) { const top = Math.max(m.from.y, m.to.y) + m.arc - 0.15, a = 12, x = o[a], y = o[a + 1], z = o[a + 2]; this.toLocal((m.from.x + m.to.x) / 2 + fz * 0.3, top + 0.06, (m.from.z + m.to.z) / 2 - fx * 0.3, o, a); o[a] = mix(x, o[a], g); o[a + 1] = mix(y, o[a + 1], g); o[a + 2] = mix(z, o[a + 2], g); o[33] = 0.05; }
  }

  // --- shades and demons -----------------------------------------------------------
  enemy(e: Enemy, dt: number) {
    // Out of the scene or beyond sight: nothing is drawn and nothing is worked out.
    const far = away(this.root.position), show = this.root.visible && near(far, this.seen); this.inner.visible = this.seen = show; if (!show) { this.fresh = true; this.hp = e.hp; return; }
    this.far = far > FAR.cloth; const cast = far < FAR.shadow; if (this.body.castShadow !== cast) { this.body.castShadow = cast; for (const c of this.cloth) c.mesh.castShadow = cast; }
    const awake = e.state !== 'idle' && e.state !== 'dead'; if (awake && far < HERO.next.d) { HERO.next.x = e.p.x; HERO.next.z = e.p.z; HERO.next.d = far; }
    const L = this.last, was = L.st, brute = !!this.def.brute, bow = !!this.def.bow, K = T.enemy[e.spawn.kind], o = this.o, base = brute ? BRU : bow ? BOW : UMB, st = e.state, { dx, dz } = this.begin(dt, 'foe'), now = this.fresh, enter = now || was !== st || (st === 'recover' || st === 'stagger') && e.t > L.t + 0.05;
    if (dt > 0) this.vel(clamp(dx / dt, -9, 9), clamp(dz / dt, -9, 9), dt);
    if (now) this.feet.place(this.w, EVEN);
    if (e.hp < this.hp && !now) this.jolt(e.p.x - HERO.x, e.p.z - HERO.z, (brute ? 5 : 11) * clamp((this.hp - e.hp) / 22, 0.5, 1.5)); this.hp = e.hp;
    if (enter && st === 'windup') this.pick = brute ? was === 'recover' ? 1 : 0 : (this.pick + 1 + (Math.random() * 2 | 0)) % 3;
    if (enter && st === 'dead') {
      // How it falls is told by what killed it: a blade from the shadows, a blow in the open, or one through its guard.
      const front = -((HERO.x - e.p.x) * this.w.sin + (HERO.z - e.p.z) * this.w.cos) > 0; this.held = was === 'idle' && HERO.thrust > 0 ? HERO.thrust + e.t : 0;
      this.fell = brute ? 'knees' : was === 'idle' ? front ? 'flung' : 'pinned' : was === 'stagger' ? (this.flip ? 'flung' : 'knees') : front ? ['whirl', 'flung', 'whirl'][this.pick % 3] : 'pinned';
    }
    if (enter && !(was === 'chase' && st === 'circle') && !(was === 'circle' && st === 'chase')) { this.overKind = st === 'recover' && was !== 'strike' && !(was === 'recover' && !this.overKind && e.t < L.t) ? 'flinch' : ''; this.flip = !this.flip; if (this.overKind || st === 'stagger') this.sv -= 1.8; this.inert.cut(st === 'strike' ? 0.02 : this.overKind || st === 'stagger' ? 0.03 : st === 'windup' ? 0.06 : 0.11); }
    const fight: Stance = brute ? { l: [-0.28, 0.12, 0.4], r: [0.28, -0.12, -0.4], quick: 0.34 } : FIGHT; let glow = 0xff7a1e, pow = 1, heat = 0, edge = 0, grounded = true, jitter = 0;
    this.over = Math.max(0, this.over - dt); if (e.guard < this.guard && !brute && !bow && (st === 'chase' || st === 'circle')) { this.over = 0.32; this.sv -= 0.8; this.inert.cut(0.02); } this.guard = e.guard; this.draw = 0; this.spent = bow && (st === 'strike' || st === 'recover' && !this.overKind);
    if (st === 'windup' && bow) { const u = clamp(1 - e.t / K.windup); A_WIND.at(u, o); attach(this.k, o, 0); this.draw = ease((u - 0.2) / 0.5); glow = 0xffe9b0; pow = 1 + u * 1.6; edge = 0.2 + u * 0.5; this.feet.step(o, this.w, this.vx, this.vz, dt, { l: [-0.16, 0.26, 0.9], r: [0.1, -0.28, 0.25], quick: 0.2 }, false); }
    else if (bow && (st === 'strike' || st === 'recover' && !this.overKind)) { A_LOOSE.at(st === 'strike' ? 0.15 - e.t : 0.15 + K.recover - e.t, o); attach(this.k, o, 0); glow = 0xffb060; this.feet.step(o, this.w, this.vx, this.vz, dt, { l: [-0.16, 0.26, 0.9], r: [0.1, -0.28, 0.25], quick: 0.2 }, false); }
    else if (st === 'windup') { const u = clamp(1 - e.t / K.windup); (brute ? this.pick ? B_WIND2 : B_WIND : [U_WIND, U_WIND2, U_WIND3][this.pick]).at(u, o); jitter = brute ? ease((u - 0.55) * 4) * 0.02 : 0; heat = brute ? ease(u * 1.8) : 0; edge = brute ? 0 : 0.25 + u * 0.5; glow = brute ? 0xff1200 : 0xffe9b0; pow = brute ? 1.5 + u * 2.5 : 1 + 1.4 * u; attach(this.k, o); this.feet.step(o, this.w, this.vx, this.vz, dt, u > 0.7 ? { l: [-0.17, 0.35, 0.4], r: [0.16, -0.42, 0], quick: 0.16 } : fight, false); }
    else if (st === 'strike' || st === 'recover' && !this.overKind) { (brute ? this.pick ? B_CUT2 : B_CUT : [U_CUT, U_CUT2, U_CUT3][this.pick]).at(st === 'strike' ? 0.12 - e.t : 0.12 + K.recover - e.t, o); glow = brute ? 0xff2a05 : 0xffb060; heat = brute ? (st === 'strike' ? 1 : clamp(e.t / K.recover) * 0.7) : 0; pow = 1.3; attach(this.k, o); if (brute && o[P.blade + 1] < 0) o[P.blade + 2] = Math.min(o[P.blade + 2], -0.7); /* bent double, the ribs would carry the hammer on between the feet */ this.feet.step(o, this.w, this.vx, this.vz, dt, { l: [-0.2, 0.4, 0.4], r: [0.18, -0.45, 0], quick: 0.14 }, false); }
    else if (st === 'recover') { const q = ease(e.t / 0.25); write(o, base); o[6] += 0.65 * q; o[7] = (this.flip ? 0.6 : -0.6) * q; o[8] = (this.flip ? -0.18 : 0.18) * q; o[9] += 0.35 * q; o[12] -= 0.15 * q; o[13] += 0.25 * q; attach(this.k, o); this.feet.step(o, this.w, this.vx, this.vz, dt, fight, false); }
    else if (st === 'stagger') { write(o, REEL, base); const s1 = Math.sin(this.time * 4.2), s2 = Math.sin(this.time * 2.7 + 1); o[5] += s1 * 0.09; o[8] += s2 * 0.12; o[6] += s1 * 0.06; o[11] += s2 * 0.2; o[0] = s1 * 0.05; glow = 0x7cc4ff; pow = 1.1 + s1 * 0.4; edge = 0.8; attach(this.k, o); this.feet.step(o, this.w, this.vx, this.vz, dt, { l: [-0.24, 0.05, 0.5], r: [0.26, 0.16, -0.5], quick: 0.2 }, false); }
    else if (st === 'dead') { const t = e.t - this.held; if (t < 0) { const q = ease(1 + t / 0.3); write(o, base); o[1] = 0.9; o[6] = mix(-0.2, 0.25, q); o[9] = mix(0.1, 0.55, q); o[12] -= 0.2 * q; o[13] += 0.35 * q; o[15] += 0.2 * q; o[16] += 0.3 * q; }
      else if (this.fell === 'flung') FLUNG.at(Math.min(t, 0.7), o); else if (this.fell === 'whirl') WHIRL[this.flip ? 0 : 1].at(Math.min(t, 0.96), o); else if (this.fell === 'pinned') PINNED.at(Math.min(t, 0.48), o); else DEATH.at(clamp(t * (brute ? 0.62 : 1.1), 0, brute ? 1.25 : 1.1), o); if (brute) o[P.drawn] = 1; attach(this.k, o); o[31] = mix(o[31], Math.min(0, o[31]) * 0.2, ease((t - 0.15) / 0.3)); grounded = false; pow = Math.max(0, 1 - e.t * 2.5); this.look.dissolve = ease((e.t - this.held - (brute ? 2 : 0.6)) / (brute ? 1.9 : 1.6)); glow = brute ? 0xff3a10 : 0x9fb6d0; if (this.look.dissolve > 0) pow = 0.5 * (1 - this.look.dissolve); }
    else { write(o, this.over > 0 ? U_BLOCK : st === 'idle' ? { ...base, y: 0.9, ch: [base.ch[0] * 0.8, 0, 0], hd: [0.05, 0, 0], R: [brute ? 0.46 : 0.3, 0.95, -0.12], b: bow ? BOW.b : [0.12, -0.5, -0.85], L: [brute ? -0.46 : -0.28, 0.95, -0.1] } : base); if (st === 'idle') { glow = 0x9a5a22; pow = 0.55; } const h = -base.ch[0], g = this.stride(o, dt, st === 'idle' ? EVEN : fight, 1, h); if (g.go && brute) { o[1] -= 0.05; o[12] = -0.46; o[15] = 0.46; o[5] *= 2.6; o[8] *= 2.2; o[28] = o[29] = 0.45; o[38] = o[39] = 0.4; } this.weight(o); this.breathe(o, brute ? 2 : 1.2);
      // It hunts with the head first: the hood turns to you as its doubt grows, before the body does.
      this.watch(o, HERO.x, HERO.z, dt, !HERO.on ? 0 : st === 'idle' ? ease(e.seen * 1.4) : 1, brute ? 0.7 : 1.2); attach(this.k, o); }
    if (st !== 'dead') this.look.dissolve = 0; if (jitter) { o[0] += Math.sin(this.time * 71) * jitter; o[2] += Math.sin(this.time * 83) * jitter; }
    const f = clamp(dt * 14), c = this.look.glow; TMP.setHex(glow).multiplyScalar(pow); c.r += (TMP.r - c.r) * f; c.g += (TMP.g - c.g) * f; c.b += (TMP.b - c.b) * f; this.look.heat += (heat - this.look.heat) * f; this.look.edge += (edge - this.look.edge) * f; if (now) { c.setRGB(TMP.r, TMP.g, TMP.b); }
    this.finish(dt, this.w.y, grounded); L.st = st; L.t = e.t;
  }

  // --- cutscenes ----------------------------------------------------------------------
  pose(p: PoseName, time: number) {
    const L = this.last, d = this.def; let dt = time - L.time; if (dt < 0 || dt > 0.5) { dt = 0; this.fresh = this.fresh || dt < 0; } L.time = time; const { dx, dz } = this.begin(dt, 'ground'), now = this.fresh, o = this.o, ch = L.st !== p;
    if (dt > 0) this.vel(dx / dt, dz / dt, dt); if (ch) this.inert.cut(0.18); const key = d.poses?.[p] ?? (p === 'stand' ? d.stand : undefined) ?? SCENE[p], still = p === 'stand' || p === 'point' || p === 'reach' || p === 'embrace';
    if (now || ch && still) { if (now) { const f = key; this.feet.place(this.w, { l: f.FL ? [f.FL[0], f.FL[2], f.fy?.[0] ?? 0.1] : [-0.1, 0.03, 0.14], r: f.FR ? [f.FR[0], f.FR[2], f.fy?.[1] ?? -0.1] : [0.11, -0.05, -0.18] }); } else this.feet.grab(this.o2, this.w, this.w.y); }
    write(o, key); let ground = still;
    if (d.lift && d.lift > 0) { ground = false; if (still) { o.set([-0.05, 0.16, 0.16], 18); o.set([0.06, 0.1, 0.06], 21); o[24] = 1.1; o[25] = 1.2; } o[1] += Math.sin(time * 1.1) * 0.03; o[5] += Math.sin(time * 0.8) * 0.05; }
    else if (still && d.feet !== false) { const st: Stance = { l: [-0.1, 0.03, 0.14], r: [0.11, -0.05, -0.18] }; const g = this.stride(o, dt, st, 0, d.hunch ?? 0); if (g.go) { if (d.stand?.drawn) o.set(d.stand.R ?? REST.R, 15); this.weight(o); } }
    if (p !== 'frozen' && p !== 'fallen') this.breathe(o, d.breath ?? 1); if (p === 'weep') { const s = Math.max(0, Math.sin(time * 2.1)) * Math.sin(time * 13); o[6] += s * 0.03; o[9] += s * 0.04; } if (p === 'fallen') o[6] += Math.sin(time * 1.1) * 0.012;
    if (key.drawn || d.stand?.drawn) o[P.drawn] = p === 'fallen' ? 0.999 : 1; if (d.build?.sheath) this.drawn = key.drawn ?? 0; attach(this.k, o); this.finish(dt, this.w.y, ground); L.st = p;
  }
}
const r3 = (x: number) => Math.sin(Math.PI * (x % 1));
const TMP = new Color();
