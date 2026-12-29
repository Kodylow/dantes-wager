import type { PropSet, Tick } from '../types.ts';
import { flock } from './east-flock.ts';
import { barrators, diviners, flatterers, hulls, panders, simonists } from './east-crowds.ts';
import { ditch } from '../../../levels/malebolge/layout.ts';
import type { Object3D } from 'three/webgpu';
/** The fog hides a ditch long before the renderer stops paying for it, so its people leave with the player. */
const near = (n: number, make: (r: () => number) => Object3D) => (rand: () => number) => { const o = make(rand), d = ditch(n), z = (d.za + d.zb) / 2; const own = o.userData.tick as Tick | undefined, tick: Tick = (t, dt, sim, scene) => { own?.(t, dt, sim, scene); o.visible = Math.abs(sim.player.p.z - z) < 62; }; o.userData.tick = tick; return o; };
/** Inhabitants of the arrival, ditches 1-5 and the chase. All are modelled in world space: place each once, at the origin. */
export const east: PropSet = {
  'malebolge:malebranche': () => flock(), 'malebolge:panders': near(1, panders), 'malebolge:flatterers': near(2, flatterers), 'malebolge:simonists': near(3, simonists),
  'malebolge:diviners': near(4, diviners), 'malebolge:barrators': barrators, 'malebolge:hulls': hulls,
};
