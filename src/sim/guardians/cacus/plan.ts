import type { Solid, V3 } from '../../types.ts';
import { clamp, lerp, v } from '../../math.ts';

/** Every measure of Cacus' fight, in metres and seconds, shared by the rules and the picture. All of it is in the fight's own frame: the middle of the dike is the origin and the dike runs along Z.
 *  Dante comes by +Z. That half of the road breaks at `hinge`, and lies as a chute 48 m down into the hall under the bank he came by; the half that goes on, to -Z, stays. */
export const A = {
  /** The dike of the seventh ditch: half as wide, and half as long, as it is; how deep the serpents lie on either side. */ road: { half: 7, long: 65, thick: 3, ditch: 5.2 },
  /** The hall under it. The road tips from `hinge` down to `foot`, some 37 degrees, between walls of rock: that is the way in, and at the end the way out. */ cave: { deep: 48, hinge: 0, foot: 68.5, from: 62.5, to: 104.5, half: 20, sky: 11 },
  /** Four pillars nobody hewed. */ pillar: { r: 1.45, tall: 13 },
  /** His own: metres forward (+) and up from the middle of the ground under him. `hip` and `chest`: what the hind and the forelegs hang from. */
  body: { half: 1.15, long: 3.1, belly: 2.75, back: 4.75, crown: 6.95, fore: 1.95, hind: -1.95, hip: { f: -1.7, y: 4.1 }, chest: { f: 1.75, y: 3.9 }, waist: { f: 1.3, y: 4.7 }, nape: { f: 1.55, y: 6.35 } },
} as const;
/** All that stands in the hall is measured from here: `IN + 24` is its door, `IN + 66` its back wall. */ export const IN = A.cave.from - 24;
export const PILLARS = [v(-9, 0, IN + 37), v(9, 0, IN + 39.5), v(-8, 0, IN + 53.5), v(8.5, 0, IN + 55)].map((p, i) => ({ id: `pillar${i}`, p: v(p.x, -A.cave.deep, p.z) }));

/** The rooms he opens under a level, in the fight's frame: middle and half sizes. Nothing of the level's may stand in them, for it would stand in his hall; `lint` says so if it does. The road; the chute; the hall, and all that is torn out over it. */
export const ROOMS: { c: V3; h: V3 }[] = [{ c: v(0, 4, 0), h: v(A.road.half, 3.8, A.road.long - 1) }, { c: v(0, -A.cave.deep / 2 - 0.5, A.cave.from / 2), h: v(A.road.half + 1.9, A.cave.deep / 2, A.cave.from / 2) }, { c: v(0, -39.5, (A.cave.from + A.cave.to) / 2 + 0.5), h: v(A.cave.half + 2, 10.5, (A.cave.to - A.cave.from) / 2 + 1.5) }];

const smooth = (u: number) => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); };
/** How high the ground is at `z`. `tip`: 0 while the road is whole, 1 when that part of it lies in the cave. */
export const floorAt = (z: number, tip: number) => { const C = A.cave, u = clamp((z - C.hinge) / (C.foot - C.hinge), 0, 1); /* A little rounded at both ends, or a horse at a gallop would break its neck. */ const s = u < 0.06 ? u * u / 0.12 : u > 0.94 ? 0.94 - (1 - u) ** 2 / 0.12 : u - 0.03; return -C.deep * s / 0.94 * tip; };

/** One foot's place in a stride: when it comes down, and for how much of the stride it bears. */
export interface Fall { at: number; duty: number }
export type Leg = 'HR' | 'HL' | 'FR' | 'FL';
export const LEGS: readonly Leg[] = ['HR', 'HL', 'FR', 'FL'];
/** How a horse goes, by what is known of real ones, on the left lead: a walk of four beats with two or three feet always down; a gallop of four, hind, hind, fore, fore, and then all of him off the ground with his legs gathered under him. */
const WALK: Record<Leg, Fall> = { HL: { at: 0, duty: 0.63 }, FL: { at: 0.25, duty: 0.63 }, HR: { at: 0.5, duty: 0.63 }, FR: { at: 0.75, duty: 0.63 } };
const GALLOP: Record<Leg, Fall> = { HR: { at: 0, duty: 0.27 }, HL: { at: 0.11, duty: 0.27 }, FR: { at: 0.32, duty: 0.26 }, FL: { at: 0.46, duty: 0.27 } };
/** 0 at a walk to 1 at a gallop. */ export const pace = (speed: number) => smooth((speed - 3) / 3.2);
/** Metres from one fall of a foot to the next of the same foot. He is near three times a horse's height, so he takes fewer and longer strides than one would at that speed (the same Froude number). */
export const stride = (speed: number) => lerp(clamp(2.6 + speed * 0.95, 2.6, 5.4), clamp(5.4 + speed * 0.44, 6.4, 12.2), pace(speed));
export const fall = (leg: Leg, speed: number, lead: number): Fall => { const g = lead < 0 ? leg : `${leg[0]}${leg[1] === 'L' ? 'R' : 'L'}` as Leg, k = pace(speed); return k > 0.5 ? GALLOP[g] : WALK[leg]; };
/** What the trunk does in a stride: metres up, and radians nose up. He is highest and level in the leap after the leading forefoot, nose up as the hind legs come under him, nose down over the forelegs. */
export function trunk(u: number, speed: number): { y: number; pitch: number } {
  const k = pace(speed), w = Math.PI * 2, go = clamp(speed / 1.5, 0, 1), hard = clamp(speed / 14, 0.45, 1); return { y: k * hard * 0.3 * Math.cos(w * (u - 0.87)) + (1 - k) * go * 0.05 * Math.cos(2 * w * (u - 0.12)), pitch: k * hard * 0.115 * Math.cos(w * (u - 0.04)) + (1 - k) * go * 0.018 * Math.sin(2 * w * u) };
}

/** What Dante does to him, 0 to 1 each. The hamstring; the flank where the sword stayed; the neck, burnt by his own dragon; the shoulder it went in by; the head that was beaten. */
export type Wound = 'thigh' | 'ribs' | 'flank' | 'burnt' | 'shoulder' | 'head';
export const WOUNDS: readonly Wound[] = ['thigh', 'ribs', 'flank', 'burnt', 'shoulder', 'head'];
/** A run of steps with Dante on him or in his power, one handing on to the next. */
export type RideId = 'theft' | 'haul' | 'tip' | 'sky' | 'back' | 'end' | 'after';
/** What the poem says, word for word (Longfellow). */
export const SAID = {
  comes: { text: 'Where is, where is the scoffer?', ref: [25, 18, 18] }, name: { text: 'That one is Cacus', ref: [25, 25, 25] }, fire: { text: 'And he sets fire to all that he encounters', ref: [25, 24, 24] }, theft: { text: 'the fraudulent theft he made', ref: [25, 29, 29] },
  lake: { text: 'Created oftentimes a lake of blood', ref: [25, 27, 27] }, road: { text: 'He goes not on the same road with his brothers', ref: [25, 28, 28] }, serpents: { text: 'Serpents as he had all along his back', ref: [25, 20, 20] }, mace: { text: 'The mace of Hercules', ref: [25, 32, 32] }, ten: { text: 'and he felt not ten', ref: [25, 33, 33] }, burned: { text: 'As he took fire, and burned', ref: [24, 101, 101] }, again: { text: 'Into himself they instantly returned', ref: [24, 105, 105] },
} as const satisfies Record<string, { text: string; ref: [number, number, number] }>;
/** The scoffer's blows: ten that he feels. Seconds each takes, once it is asked for. */
export const COUNT = 10;
export const box = (id: string, c: V3, hx: number, hy: number, hz: number, yaw = 0): Solid => ({ id, c: { ...c }, h: v(hx, hy, hz), yaw, skin: 'masonry', hidden: true });
