import { Group } from 'three/webgpu';
import type { PropSet, Tick } from './types.ts';
import { Land } from './wood/land.ts';
import { Life } from './wood/life.ts';
/** The Dark Wood draws its own world as one prop: still matter in Land, beasts and light in Life. */
const props: PropSet = {
  'wood.world': rand => {
    const g = new Group(), land = new Land(rand), life = new Life(land, rand); g.add(land.root, life.root); g.userData.world = { land, life }; // for tools/places/bounce.mjs
    const tick: Tick = (time, dt, sim, scene) => life.tick(time, dt, sim, scene); g.userData.tick = tick; return g;
  },
};
export default props;
