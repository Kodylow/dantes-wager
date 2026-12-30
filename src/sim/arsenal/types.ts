import type { FoeMove, HeroMove } from '../combat/moves.ts';
import type { Cast as Base, Element, Live, Nature, Power as BasePower, Status, Weapon as BaseWeapon } from '../combat/elements.ts';
export type { Element, Nature, Status } from '../combat/elements.ts';
import type { V3 } from '../types.ts';

/** The contract in `combat/elements.ts`, with the few things the runtime needs beyond it. Every radius is a true edge: what is drawn must match it. */
export interface Cast extends Base {
  /** Let go of where this one ends or falls: a brand that leaves a fire. */
  leaves?: Cast;
  /** Beam: radians a second that it can follow its mark. */
  bend?: number;
  /** Rain: seconds a spot is seen before it falls. */
  warn?: number;
  /** Wall: metres before the caster, thickness, seconds to rise, and the poise it takes before it breaks. */
  ahead?: number; thick?: number; rise?: number; hold?: number;
}
/** What the renderer and the sound read, beyond `Live`. Written only by `Casts`. */
export interface Out extends Live {
  cast: Cast; hero: boolean;
  /** Radius, half width, or length of a beam, now. */
  r: number;
  /** Rain: where each spot falls. Wall: poise left, and the id of the solid it stands as. */
  spots?: V3[]; hold?: number; solid?: string;
}

/** Where an idea comes from. `ours`: what the poem does not say. */
export interface Source { ref: string; line: string; ours: string }

/** Asked for, not cast. */
export interface Power extends BasePower {
  id: PowerId; name: string; element: Element; casts: readonly Cast[];
  /** Foes it catches in the middle of a blow are opened, as by a parry. */
  opens?: boolean;
  source: Source; /** The decision it asks of the player. */ asks: string; /** Level where it is given. */ from: string;
}
export type PowerId = 'lucia' | 'fire' | 'bulwark' | 'hand';
/** `wound`: the first such blow on a foe opens a wound; a later one closes it and gives the hero back this much health. */
export interface ArmsMove extends HeroMove { wound?: number; /** At its first contact something leaves the hand, or comes back to it. See sim/warrior. */ lets?: true; /** Metres he keeps from the one he strikes, where that is not arm's length. */ keep?: number }
export interface Weapon extends Omit<BaseWeapon, 'moves'> {
  id: WeaponId; name: string; moves: Partial<Record<'light' | 'heavy' | 'dash' | 'turn' | 'plunge' | 'riposte' | /** The first blow with it, as he takes it up in a fight. */ 'swap', string>>;
  source: Source; asks: string; from: string; /** Level where it is given up. */ until?: string;
}
export type WeaponId = 'blade' | 'spear' | 'chain';

export interface CastMove extends FoeMove { casts?: readonly { at: number; cast: Cast }[]; element?: Element; charge?: number }
export type Trait =
  /** Turns aside the same move twice running, and answers it. */
  | 'logician'
  /** Bursts where it falls. */
  | 'embers';
export interface Foe {
  id: FoeId; name: string; hp: number; poise: number; r: number; speed: number;
  /** Metres it likes to keep. */ keep: number;
  moves: Record<string, CastMove>; trait?: Trait;
  takes: Nature;
  /** Ready and facing him, it turns light cuts aside as an umbra does, and after two of them answers with one of these. */
  guards?: readonly string[];
  source: Source; asks: string; levels: readonly string[];
}
export type FoeId = 'ember' | 'scourger' | 'cherub';

/** For effects and sound. `turned`: sent back at whoever threw it. */
export type CastEvent = { p: V3; id: number; element: Element } & (
  | { t: 'let' | 'end' | 'break' | 'join' | 'turned' | 'taken' } | { t: 'quell'; by: Element } | { t: 'spot'; r: number });
export type StatusEvent = { t: 'status'; target: string; kind: Status; on: boolean; p: V3 };
