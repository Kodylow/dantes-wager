import { Group } from 'three/webgpu';
import type { Sim } from '../../sim/sim.ts';
import type { Malebranche } from '../../sim/guardians/malebranche.ts';
import type { GuardianRig } from './index.ts';
export function malebrancheRig(_g: Malebranche, _sim: Sim): GuardianRig { return { root: new Group(), update() {} }; }
