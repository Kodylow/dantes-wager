import type { PropSet } from './types.ts';
import { bowl } from './avarice/bowl.ts';
import { rollers, wheel } from './avarice/rollers.ts';
import { crowds } from './avarice/crowds.ts';
import { plutus } from './avarice/plutus.ts';
import { beacon, gate, drift, heap, litter, shade, spring } from './avarice/dressing.ts';
/** The fourth circle. `src/levels/avarice.ts` places every kind. */
const props: PropSet = { 'avarice-bowl': bowl, 'avarice-rollers': rollers, 'avarice-wheel': wheel, 'avarice-crowds': crowds, 'avarice-plutus': plutus, 'avarice-gate': gate, 'avarice-heap': heap, 'avarice-drift': drift, 'avarice-beacon': beacon, 'avarice-litter': litter, 'avarice-spring': spring, 'avarice-shade': shade };
export default props;
