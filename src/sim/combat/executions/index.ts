/** Every long finisher. One line each; the name here is its id everywhere. */
import { cast } from './cast.ts';
import { colossus } from './colossus.ts';
import { dust } from './dust.ts';
import { found } from './found.ts';
import { furnace } from './furnace.ts';
import { lifted } from './lifted.ts';
import { nailed } from './nailed.ts';
import { scissors } from './scissors.ts';
import type { Execution } from './types.ts';

export const EXECUTIONS = { scissors, furnace, colossus, lifted, nailed, cast, found, dust } satisfies Record<string, Execution>;
export type ExecutionId = keyof typeof EXECUTIONS;
/** What the fight needs of them, for `FINISH`. */
export const LONG = EXECUTIONS as Record<ExecutionId, Pick<Execution, 'dur' | 'kill' | 'gap' | 'stops'>>;
export const executionOf = (id: string): Execution | null => (id in EXECUTIONS ? EXECUTIONS[id as ExecutionId] : null);
