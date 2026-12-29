import { Group } from 'three/webgpu';
import type { Emperor } from '../../../sim/guardians/emperor.ts';
import type { Sim } from '../../../sim/sim.ts';
import type { EmperorPart } from '../emperor.ts';
export function emperorStorm(_g: Emperor, _sim: Sim): EmperorPart { return { root: new Group(), update() {} }; }
