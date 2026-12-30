import type { PropSet } from './types.ts';
import { giants } from './cocytus/giants.ts';
import { cause, heaven } from './cocytus/cause.ts';
import { famine } from './cocytus/famine.ts';
import { sleepers } from './cocytus/sleepers.ts';
import { lakeworks } from './cocytus/lake.ts';
import { souls } from './cocytus/souls.ts';
import { wind } from './cocytus/wind.ts';
import { fangs } from './cocytus/fangs.ts';
import { crags } from './cocytus/crags.ts';
import { terrain } from './cocytus/terrain.ts';
/** Set dressing for Cocytus. Each prop stands at the world origin and places itself from `levels/cocytus/plan.ts`. */
const props: PropSet = { 'cocytus:terrain': terrain, 'cocytus:crags': crags, 'cocytus:fangs': fangs, 'cocytus:giants': giants, 'cocytus:souls': souls, 'cocytus:sleepers': sleepers, 'cocytus:lake': lakeworks, 'cocytus:wind': wind, 'cocytus:famine': famine, 'cocytus:cause': cause, 'cocytus:heaven': heaven };
export default props;
