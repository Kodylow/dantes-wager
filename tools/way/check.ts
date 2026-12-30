/** node tools/way/check.ts <level|all> [seed]: the bot plays, and the map's guess of where he is on the way is held against where the bot knows it is.
 *  `lag`: points behind the bot. `lead`: points ahead of it. `lost`: the longest the map thought him lost, and where. */
import { LEVELS, ORDER } from '../../src/levels/index.ts'; import { Sim } from '../../src/sim/sim.ts'; import { Bot } from '../../src/bot/bot.ts'; import { Way } from '../../src/teach/way.ts'; import { DT } from '../../src/sim/math.ts';
import { goesOn } from '../../src/bot/through.ts';
const [which = 'all', seed = '1'] = process.argv.slice(2); let bad = 0;
for (const id of which === 'all' ? ORDER : which.split(',')) {
  const s = new Sim(LEVELS[id]!, +seed), bot = new Bot(s, undefined, +seed), way = new Way(s.level); let off = 0, n = 0, worst = 0, at = '', lost = 0, where = 0, ms = 0;
  while ((!s.done || goesOn(s, bot)) && s.time < 1800 && bot.stuck < 14) { if (s.cutscene) { s.endCutscene(); continue; } s.step(bot.think()); const t = performance.now(); way.update(s, DT); ms += performance.now() - t; n++; const d = way.i - bot.i; if (Math.abs(d) > 4) off++; if (Math.abs(d) > Math.abs(worst)) { worst = d; at = `bot ${bot.i} (${s.level.route[bot.i]?.mode}) map ${way.i} ${s.time.toFixed(0)}s`; } if (way.lost > lost) { lost = way.lost; where = way.i; } }
  const ok = s.done && way.i >= s.level.route.length - 3; if (!ok) bad++; console.log(id.padEnd(10), s.done ? 'done' : 'STOPPED', `end ${way.i}/${s.level.route.length - 1}`, `off by more than 4 for ${(off / n * 100).toFixed(1)}%`, `worst ${worst}: ${at}`, `lost ${lost.toFixed(0)}s at ${where}`, `${(ms / n * 1000).toFixed(1)} µs a tick`);
}
process.exit(bad ? 1 : 0);
