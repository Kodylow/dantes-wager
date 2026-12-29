import type { PropSet } from '../types.ts';
import { thievesSet } from './sets-thieves.ts';
import { ulyssesSet } from './sets-ulysses.ts';
import { bertranSet } from './sets-bertran.ts';
/** Stages used only by cutscenes, built far outside the level (see SETS in layout.ts). */
export const sets: PropSet = { 'malebolge:set-thieves': thievesSet, 'malebolge:set-ulysses': ulyssesSet, 'malebolge:set-bertran': bertranSet };
