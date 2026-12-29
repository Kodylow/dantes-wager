import { Group } from 'three/webgpu';
import type { Asterion } from '../../../sim/guardians/asterion.ts';
import type { Sim } from '../../../sim/sim.ts';
import type { AsterionPart } from '../asterion.ts';

export function asterionStorm(_g: Asterion, _sim: Sim): AsterionPart { return { root: new Group(), update() {} }; }
