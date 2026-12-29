import type { Level } from '../sim/types.ts';
import gym from './gym.ts';
import elements from './elements.ts';
import wood from './wood.ts';
import gate from './gate.ts';
import limbo from './limbo.ts';
import lust from './lust.ts';
import gluttony from './gluttony.ts';
import avarice from './avarice.ts';
import styx from './styx.ts';
import heresy from './heresy.ts';
import violence from './violence.ts';
import malebolge from './malebolge.ts';
import cocytus from './cocytus.ts';
import dis from './dis.ts';
import arena from './arena.ts';
/** Play order. */
export const ORDER = ['wood', 'gate', 'limbo', 'lust', 'gluttony', 'avarice', 'styx', 'heresy', 'violence', 'malebolge', 'cocytus', 'dis'];
export const LEVELS: Record<string, Level> = { gym, elements, wood, gate, limbo, lust, gluttony, avarice, styx, heresy, violence, malebolge, cocytus, dis, arena };
