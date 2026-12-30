/** node tools/lab/descent.ts [seed] — follow actual exits with no optional book rewards. */
import { LEVELS, ORDER } from '../../src/levels/index.ts';
import { PART } from '../../src/levels/order.ts';
import { Bot } from '../../src/bot/bot.ts';
import { Sim } from '../../src/sim/sim.ts';
import { arrive, leave, type Way } from '../../src/sim/passage.ts';
import { parseSave } from '../../src/save.ts';

const seed = Number(process.argv[2] ?? 1);
let id = ORDER[0]!, way: Way | null = null, visited = 0;
const choices: Record<string,string> = {};
for (let n=0; id!=='end'; n++) {
  if (n>ORDER.length+2*Object.keys(PART).length) throw Error('Cycle at '+id);
  if (!(id in PART) && !way) {
    if (id!==ORDER[visited]) throw Error('Expected '+ORDER[visited]+', reached '+id);
    visited++;
  }
  const s = arrive(LEVELS[id]!, way, l => new Sim(l,seed,{...choices}));
  const bot = new Bot(s);
  if (way?.at) {
    if (!s.fired.has(way.at)) throw Error('Missing entry '+way.at);
    bot.at(s.level.doors![way.at]!.i);
  }
  s.boons.wear([]);
  while(!s.done && s.tick<60*1800 && bot.stuck<60) {
    if(s.cutscene) s.endCutscene();
    s.step(bot.think());
  }
  if (!s.done || !s.going) throw Error(id+' stranded at '+bot.i+' after '+s.deaths+' deaths');
  console.log(id, s.tick, 'ticks', s.deaths, 'deaths →', s.going.level);
  Object.assign(choices,s.choices);
  const next = leave(s,way);
  id=s.going.level;
  if(id==='end') break;
  const parsed=parseSave(JSON.stringify({level:id,kept:null,way:next}));
  if (!parsed || (!!next !== !!parsed.way)) throw Error('Invalid transition to '+id);
  way=parsed.way ?? null;
}
if (visited!==ORDER.length) throw Error('Early ending after '+visited+' cantos');
console.log('Reached end through all',visited,'cantos');
