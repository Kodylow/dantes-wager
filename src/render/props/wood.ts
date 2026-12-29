import { Group } from 'three/webgpu';
import type { PropSet } from './types.ts';
import type { Sim } from '../../sim/sim.ts';
import { Land } from './wood/land.ts';
import { Life } from './wood/life.ts';
/** The Dark Wood draws its own world as one prop: still matter in Land, beasts and light in Life. */
const props: PropSet = {
  'wood.world': rand => {
    const g = new Group(), land = new Land(rand), life = new Life(land, rand); g.add(land.root, life.root);
    g.userData.tick = (time: number, dt: number, sim?: Sim) => life.tick(time, dt, sim); return g;
  },
};
export default props;
