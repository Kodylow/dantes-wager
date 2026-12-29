/** Every long finisher. One line each; the name here is its id everywhere. */
import { blind } from './blind.ts';
import { breath } from './breath.ts';
import { cast } from './cast.ts';
import { colossus } from './colossus.ts';
import { drowned } from './drowned.ts';
import { flaming } from './flaming.ts';
import { dust } from './dust.ts';
import { flight } from './flight.ts';
import { found } from './found.ts';
import { furnace } from './furnace.ts';
import { gale } from './gale.ts';
import { goliath } from './goliath.ts';
import { gullet } from './gullet.ts';
import { jaws } from './jaws.ts';
import { lantern } from './lantern.ts';
import { lifted } from './lifted.ts';
import { lightning } from './lightning.ts';
import { mire } from './mire.ts';
import { nailed } from './nailed.ts';
import { onward } from './onward.ts';
import { planted } from './planted.ts';
import { plucked } from './plucked.ts';
import { scissors } from './scissors.ts';
import { sheaf } from './sheaf.ts';
import { pazzi } from './pazzi.ts';
import { seat } from './seat.ts';
import { coin } from './coin.ts';
import { shears } from './shears.ts';
import { threshed } from './threshed.ts';
import { tomb } from './tomb.ts';
import type { Execution } from './types.ts';

export const EXECUTIONS = { scissors, furnace, colossus, pazzi, seat, coin, lifted, nailed, cast, found, dust, lantern, sheaf, breath, blind, goliath, flight, onward, gale, planted, gullet, mire, jaws, plucked, tomb, drowned, shears, threshed, flaming, lightning } satisfies Record<string, Execution>;
export type ExecutionId = keyof typeof EXECUTIONS;
/** What the fight needs of them, for `FINISH`. */
export const LONG = EXECUTIONS as Record<ExecutionId, Pick<Execution, 'dur' | 'kill' | 'gap' | 'stops'>>;
export const executionOf = (id: string): Execution | null => (id in EXECUTIONS ? EXECUTIONS[id as ExecutionId] : null);
