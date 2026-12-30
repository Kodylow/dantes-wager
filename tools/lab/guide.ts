/** node tools/lab/guide.ts [level ...]: the bot plays, and this counts what the guide found the quiet to say. Scenes are taken as watched. */
import { Bot } from '../../src/bot/bot.ts';
import { LEVELS, ORDER } from '../../src/levels/index.ts';
import { Sim } from '../../src/sim/sim.ts';
import { SCENES } from '../../src/story/index.ts';
import { Guide, momentOf } from '../../src/teach/guide.ts';
import { cantosOf } from '../../src/teach/where.ts';
for (const id of process.argv.length > 2 ? process.argv.slice(2) : ORDER) {
  const s = new Sim(LEVELS[id], 1), bot = new Bot(s), g = new Guide(SCENES), said = new Set<string>(), cantos: number[] = []; let was = g.now;
  while (!s.done && s.tick < 60 * 2400) {
    const scene = s.cutscene; if (scene) s.endCutscene(); else s.step(bot.think());
    g.update({ ...momentOf(s), scene }, scene ? 0 : 1 / 60);
    if (g.now && g.now !== was) { if (g.now.kind === 'canto') cantos.push(g.now.canto.n); else said.add(g.now.id); } was = g.now;
  }
  const missed = [...g.heard].filter(x => !said.has(x)), named = cantosOf(id).slice(id === 'styx' ? 0 : 1).map(c => c.n).filter(n => !cantos.includes(n));
  console.log(`${id.padEnd(10)} ${s.done ? 'finished' : 'NOT FINISHED'}  ${said.size} of ${g.heard.size} readings said${missed.length ? `, not ${missed.join(' ')}` : ''}; cantos named: ${cantos.join(' ') || '-'}${named.length ? `, NOT ${named.join(' ')}` : ''}`);
}
