/** What a long finisher is made of. One file of this folder each; `index.ts` lists them. How to add one: `docs/FINISHERS.md`.
 *
 *  Places are on a stage: the hero begins at the origin and looks along -Z, his right is +X, and the foe stands `gap` metres before him looking back. */
import type { Lost } from '../../types.ts';
import type { SinId } from '../../arsenal/sins.ts';
import type { FoeKind } from '../moves.ts';

export type P3 = readonly [number, number, number];
/** What a beat is, which says how it looks and sounds. */
export type BeatKind = 'start' | 'catch' | 'crack' | 'take' | 'stab' | 'pierce' | 'knee' | 'step' | 'tear' | 'lay' | 'hold' | 'cut' | 'slice' | 'boot' | 'fall' | 'slide' | 'climb' | 'wrench' | 'leap' | 'land' | 'lift' | 'slam' | 'press' | 'jaw' | 'pour' | 'rise' | 'burst' | 'freeze' | 'shatter' | 'raise' | 'toss' | 'gale' | 'mire' | 'claw' | 'flail' | 'pluck' | 'quake' | 'grind' | 'clap' | 'sink' | 'splash' | 'drown' | 'spill' | 'swing' | 'kindle' | 'thunder' | 'ring' | 'crush' | 'roll';
export interface Beat {
  at: number; kind: BeatKind; /** Sim ticks for which both are held. */ ticks: number;
  /** Share of full speed, and for how many of the game's own seconds from here. */ slow?: readonly [number, number];
  /** What the second foe loses, if this is when it dies. */ lost2?: readonly Lost[];
  /** What is taken off at this moment. The sim gives the body these when `at` is `kill`; before that they come off a man who still lives. */ lost?: readonly Lost[];
  /** Where it happens: a bone of one of them, or the point of a sword. */ on?: string;
  /** Which way the blood goes, on the stage. */ way?: P3;
}
export interface Shot {
  from: number; to: number;
  /** What `eye` and `look` are measured from, in stage axes: `stage` itself, or a bone (`foe.Neck1`), taken as it was when the shot began, or followed if `ride` is set. */ on: string; ride?: boolean;
  /** One point, or a move from the first to the second. */ eye: P3 | readonly [P3, P3]; look: P3 | readonly [P3, P3]; fov: number | readonly [number, number];
  /** 0 to 1: how the hand holds the camera. */ shake?: number; /** Radians the horizon leans. */ roll?: number; /** How soft the picture is before and behind what is looked at. */ blur?: number;
}
/** What the place and the moment must offer. The five elements: what he holds in his hand. `wall`: stone at the foe's back. `ledge`: a drop there. `pair`: a second foe within reach. `behind`: he has its back. `crowd`: three more close about. `last`: none is left standing but this one. `lying`: it is on the ground. `unaware`: it does not know he is there, and a blow would have been a silent kill. `standing`: it is on its feet and gives ground; only what is called by name does that yet. */
export type When = 'fire' | 'ice' | 'earth' | 'water' | 'wind' | 'wall' | 'ledge' | 'pair' | 'behind' | 'last' | 'lying' | 'crowd' | 'unaware' | 'standing';
/** What Dante says over it. `says`: lines by their ids in `story/verdicts.ts`. `blow`: the place in `stops` of the blow that ends the sentence, so that its last heavy word lands with it. `after`: it is spoken over the fallen body, so many seconds of the finisher after the kill, or as soon as it is still. */
export interface Verdict { says: readonly string[]; blow?: number; after?: true | number }
/** Metres it reaches, metres a second along and up, and what it costs them. */
export interface Thrown { r: number; push: number; up: number; dmg: number }
/** One moving lens for the whole of it, as a smooth curve: [second, eye, look, field of view]. `on`: `stage`, or a bone it goes along with. It comes out of the play camera and goes back to it by itself. */
export interface Lens { on: string; keys: readonly (readonly [number, P3, P3, number])[]; /** 0 to 1: how the hand holds it. */ shake?: number; blur?: number }
export interface Execution {
  /** Instead of `shots`, which are then left empty. */ lens?: Lens; dur: number; kill: number; gap: number; stops: readonly { at: number; ticks: number }[]; beats: readonly Beat[]; shots: readonly Shot[]; verdict?: Verdict;
  /** Where the hero has got to, on the stage, and degrees he has turned to his left. */ end: P3;
  /** How far behind the foe's starting place the stone, or the drop, must be. The sim slides the foe a little so that it is. */ wall?: number; edge?: number;
  /** Another foe held through it: where on the stage and which way it is turned, degrees to its left from facing him, and when it dies. It plays `finish/<id>/foe2`. */ second?: { at: P3; dies: number };
  /** The foe is swung about him like a flail: whoever is within `r` metres of him where it passes is thrown the way it goes. `turns`: [second, degrees to his left]. `ring`: when it dies, whoever is so near is thrown outward. */ swing?: Thrown & { turns: readonly (readonly [number, number])[] }; ring?: Thrown;
  /** Kept for the first of its sort that he ever kills (`sim/known.ts`), which then dies no other way if there is room. Afterwards it is one among the rest. */ first?: readonly string[];
  /** Kept for one man, or for one kind of man, by the `name` of the spawn, and never given to another. */ named?: string;
  /** Only for those guilty of one of these. */ sin?: readonly SinId[];
  on: readonly FoeKind[]; /** Clear floor needed about the foe, in metres. */ room: number; /** All of these, or it is not offered. `behind`, `lying`, `unaware` and `standing` are never offered to those that do not ask for them. */ when?: readonly When[]; /** The streak must stand at least so high, 0 to 3. */ tier?: number;
}
/** The stops are the beats that have `ticks`, but the world is never held longer than this: a hold of a sixth of a second, five times over, is seen as a picture that sticks. */
export const HOLD = { kill: 4, else: 2 };
export const make = (e: Omit<Execution, 'stops'>): Execution => ({ ...e, stops: e.beats.filter(b => b.ticks > 0).map(b => ({ at: b.at, ticks: Math.min(b.ticks, b.at === e.kill ? HOLD.kill : HOLD.else) })) });
/** Every place the lens is meant to stand, on the stage. */
export const eyes = (e: Pick<Execution, 'lens' | 'shots'>): P3[] => e.lens ? e.lens.on === 'stage' ? e.lens.keys.map(k => k[1]) : [] : e.shots.filter(s => s.on === 'stage').map(s => (typeof s.eye[0] === 'number' ? s.eye : s.eye[1]) as P3);
