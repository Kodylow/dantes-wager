import type { Level } from '../types.ts';
import type { GuardianKind } from './types.ts';
import cerberus from './arenas/cerberus.ts';
import minotaur from './arenas/minotaur.ts';
import malebranche from './arenas/malebranche.ts';
import geryon from './arenas/geryon.ts';
import lucifer from './arenas/lucifer.ts';
import nimrod from './arenas/nimrod.ts';
export const ARENAS: Record<GuardianKind, Level> = { cerberus, minotaur, malebranche, geryon, lucifer, nimrod };
