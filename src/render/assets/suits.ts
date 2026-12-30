/** What Dante can be dressed in, and which clothes go over each. One body per suit, all on the same bones, so every move, weapon and scene fits all of them, and only the one he wears is fetched. tools/assets/sets.py fits the ten armour sets, tools/cloth cuts the clothes. No three.js here. */
import type { SetId } from '../../sim/warrior/sets.ts';
/** The armour sets of src/sim/warrior/sets.ts, of which `hawk` is Dante the Warrior as Kody chose him; and `pilgrim`, the first body, in a red robe. */
export type SuitId = 'pilgrim' | SetId;
type Dye = readonly [number, number, number];
/** The dye of a cloth, as light: its folds, its worn ridges, its mud and its gold thread stay as they were painted. */
const RED: Dye = [0.043, 0.0011, 0.0008], BLACK: Dye = [0.012, 0.0105, 0.012], WHITE: Dye = [0.2, 0.176, 0.138], GREEN: Dye = [0.0085, 0.028, 0.0125], BLUE: Dye = [0.006, 0.0125, 0.034];
export interface Garment { file: string; dye?: Dye }
/** The first cloth he ever wore is red; anything else is dyed anew. The `cowl` is his hood cut short at the root of the neck, so that the shoulders of the armour show. */
const cowl = (dye: Dye): Garment => ({ file: 'cloth/cowl', dye }), cape = (dye: Dye): Garment => ({ file: 'cloth/cape', dye });
export const CLOTHES: Record<Exclude<SuitId, 'pilgrim'>, readonly Garment[]> = {
  hawk: [{ file: 'cloth/hawk' }, { file: 'cloth/hawk-coat' }], strider: [cowl(RED), cape(RED)], ember: [cowl(RED), cape(RED)], florentine: [cowl(RED), cape(RED)],
  hound: [cowl(BLACK)], messenger: [cowl(WHITE)], labyrinth: [cape(RED)], weaver: [cowl(GREEN)], claws: [cowl(BLACK), cape(BLACK)], tower: [cowl(BLUE)], stars: [cowl(BLUE), cape(BLUE)],
};
export const SUITS = ['pilgrim', ...Object.keys(CLOTHES)] as readonly SuitId[];
/** The body that goes under his clothes. */
export const bodyOf = (s: SuitId) => s === 'pilgrim' ? 'hero' : s === 'hawk' ? 'hawk-bare2' : `set-${s}`;
