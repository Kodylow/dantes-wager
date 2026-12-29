/** node tools/bot.ts <level|all> [seeds]: bot playthroughs, up to 30 minutes of play each (levels run 15 to 25). Exit code 1 if the expert bot fails any run. */
import { LEVELS } from '../src/levels/index.ts';
import { Sim } from '../src/sim/sim.ts';
import { EXPERT, NOVICE, play } from '../src/bot/bot.ts';
const [which = 'all', seeds = '5'] = process.argv.slice(2); let bad = false;
for (const id of which === 'all' ? Object.keys(LEVELS) : [which]) for (const [name, pr] of [['expert', EXPERT], ['novice', NOVICE]] as const) for (let s = 1; s <= +seeds; s++) {
  const r = play(new Sim(LEVELS[id], s), pr, s, 1800); if (!r.ok && name === 'expert') bad = true;
  if (s === 1 || !r.ok) console.log(id, name, 'seed', s, JSON.stringify(r));
}
process.exit(bad ? 1 : 0);
