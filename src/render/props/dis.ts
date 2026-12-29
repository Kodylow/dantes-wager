import { Group } from 'three/webgpu';
import type { PropSet } from './types.ts';
import { world } from './dis/world.ts';
/** Dis is one prop: the visible world has to turn over as a single thing. See dis/world.ts.
 *  `dis.stream` has nothing to show: it marks where the water is heard, "which not by sight is known" (34.129). */
const props: PropSet = { 'dis.world': world, 'dis.stream': () => new Group() };
export default props;
