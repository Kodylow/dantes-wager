/** The bodies of every long finisher, by the ids of `sim/combat/executions/index.ts`: leave one out and this does not compile. */
import type { ExecutionId } from '../../../sim/combat/executions/index.ts';
import type { Motion } from '../motion.ts';
import type { Act } from '../takes.ts';
import { STAND, type Cut } from './kit.ts';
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
import { miser } from './miser.ts';
import { mire } from './mire.ts';
import { nailed } from './nailed.ts';
import { notch } from './notch.ts';
import { onward } from './onward.ts';
import { planted } from './planted.ts';
import { plucked } from './plucked.ts';
import { scissors } from './scissors.ts';
import { sheaf } from './sheaf.ts';
import { pazzi } from './pazzi.ts';
import { seat } from './seat.ts';
import { twain } from './twain.ts';
import { fallen } from './fallen.ts';
import { felled } from './felled.ts';
import { cords } from './cords.ts';
import { last } from './last.ts';
import { torn } from './torn.ts';
import { coin } from './coin.ts';
import { shears } from './shears.ts';
import { threshed } from './threshed.ts';
import { tomb } from './tomb.ts';
import { unseam } from './unseam.ts';

export const CUTS: Record<ExecutionId, Cut> = { unseam, scissors, furnace, colossus, pazzi, seat, coin, lifted, nailed, cast, found, dust, lantern, sheaf, breath, blind, goliath, flight, onward, gale, planted, gullet, mire, jaws, plucked, tomb, drowned, shears, threshed, flaming, lightning, torn, twain, felled, last, cords, miser, fallen, notch };
const all = Object.entries(CUTS) as [ExecutionId, Cut][];
/** The recordings of beasts that die by a long finisher. */
export const PREY: Record<string, { clip: string; rip?: Cut['rip'] }> = Object.fromEntries(all.flatMap(([id, c]) => c.prey ? [[`finish/${id}/foe`, { clip: `hound/${c.prey}`, rip: c.rip }]] : []));
/** What an archer's bow does while it is killed. */
export const BOWS: Record<string, NonNullable<Cut['shaft']>> = Object.fromEntries(all.flatMap(([id, c]) => c.shaft ? [[`finish/${id}/foe`, c.shaft]] : []));
/** For bodies that are moved by channels and not by bones. */
export const BEASTS: Record<string, NonNullable<Cut['beast']>> = Object.fromEntries(all.flatMap(([id, c]) => c.beast ? [[`finish/${id}/foe`, c.beast]] : []));
/** By the names the bodies ask for. */
export const EXECUTION_CUTS: Record<string, Motion> = Object.fromEntries(all.flatMap(([id, c]) => [[`finish/${id}/hero`, c.hero ?? STAND.hero], [`finish/${id}/foe`, c.foe ?? STAND.foe], [`finish/${id}/foe2`, c.foe2 ?? STAND.foe]]));
export const EXECUTION_ACTS: Record<string, Act> = Object.fromEntries(all.flatMap(([id, c]) => c.takes ? [[`finish/${id}/hero`, c.takes.hero], [`finish/${id}/foe`, c.takes.foe], ...(c.takes.foe2 ? [[`finish/${id}/foe2`, c.takes.foe2] as [string, Act]] : [])] : []));
