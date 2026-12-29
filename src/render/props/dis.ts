import type { PropSet } from './types.ts';
import { world } from './dis/world.ts';
/** Dis is one prop: the visible world has to turn over as a single thing. See dis/world.ts. */
const props: PropSet = { 'dis.world': world };
export default props;
