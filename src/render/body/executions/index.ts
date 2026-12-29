/** The bodies of every long finisher, by the ids of `sim/combat/executions/index.ts`: leave one out and this does not compile. */
import type { ExecutionId } from '../../../sim/combat/executions/index.ts';
import type { Motion } from '../motion.ts';
import type { Act } from '../takes.ts';
import { STAND, type Cut } from './kit.ts';
import { furnace } from './furnace.ts';
import { scissors } from './scissors.ts';

export const CUTS: Record<ExecutionId, Cut> = { scissors, furnace };
const all = Object.entries(CUTS) as [ExecutionId, Cut][];
/** By the names the bodies ask for. */
export const EXECUTION_CUTS: Record<string, Motion> = Object.fromEntries(all.flatMap(([id, c]) => [[`finish/${id}/hero`, c.hero ?? STAND.hero], [`finish/${id}/foe`, c.foe ?? STAND.foe]]));
export const EXECUTION_ACTS: Record<string, Act> = Object.fromEntries(all.flatMap(([id, c]) => c.takes ? [[`finish/${id}/hero`, c.takes.hero], [`finish/${id}/foe`, c.takes.foe]] : []));
