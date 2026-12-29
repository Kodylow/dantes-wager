import { Group } from 'three/webgpu';
import type { PropSet, Tick } from './types.ts';
import { actors } from './styx/actors.ts';
import { Cue } from './styx/cue.ts';
import { dis } from './styx/dis.ts';
import { fleet } from './styx/fleet.ts';
import { marsh } from './styx/marsh.ts';
import { SEA } from '../../levels/styx.ts';
import { solids } from './styx/world.ts';

/** One prop dresses the whole level: it reads the level's solids and the story, and draws both. */
const props: PropSet = {
  'styx.world': rand => {
    const g = new Group(), cue = new Cue(); const city = dis(rand, cue); city.position.z = -SEA; g.add(solids(rand), marsh(rand, cue), city, actors(rand, cue), fleet(rand, cue));
    g.userData.tick = ((_t, _dt, sim, scene) => cue.update(sim, scene)) satisfies Tick; return g;
  },
};
export default props;
