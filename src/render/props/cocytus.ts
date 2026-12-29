import type { PropSet } from './types.ts';
import { giants } from './cocytus/giants.ts';
import { famine } from './cocytus/famine.ts';
import { souls } from './cocytus/souls.ts';
import { terrain } from './cocytus/terrain.ts';
/** Set dressing for Cocytus. Each prop stands at the world origin and places itself from `levels/cocytus/plan.ts`. */
const props: PropSet = { 'cocytus:terrain': terrain, 'cocytus:giants': giants, 'cocytus:souls': souls, 'cocytus:famine': famine };
export default props;
