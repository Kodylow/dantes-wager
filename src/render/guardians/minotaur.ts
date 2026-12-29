import { Group } from 'three/webgpu';
import type { Sim } from '../../sim/sim.ts';
import type { Minotaur } from '../../sim/guardians/minotaur.ts';
import type { GuardianRig } from './index.ts';
export function minotaurRig(_g: Minotaur, _sim: Sim): GuardianRig { return { root: new Group(), update() {} }; }
