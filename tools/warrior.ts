/** node tools/warrior.ts [level] [seconds] [seeds]: the same fight by the bot, which has only the sword, and by a player who fights in rhyme with all three. Prints how far each gets and how many tercets and cantos he makes. */
import { LEVELS } from '../src/levels/index.ts'; import { Sim } from '../src/sim/sim.ts'; import { Bot } from '../src/bot/bot.ts'; import { Poet } from './lab/poet.ts';
const [level = 'slaughter', secs = '40', seeds = '6'] = process.argv.slice(2), row = (o: Record<string, unknown>) => console.log(Object.entries(o).map(([k, v]) => `${k} ${v}`).join('  '));
for (const who of ['bot', 'poet'] as const) {
  const n: Record<string, number> = { dead: 0, tercets: 0, cantos: 0, broken: 0, hurt: 0, died: 0, thrown: 0, hooked: 0 }, voices: Record<string, number> = {};
  for (let q = 1; q <= +seeds; q++) {
    const s = new Sim(LEVELS[level]!, q), b = who === 'bot' ? new Bot(s, undefined, q) : new Poet(s, q); while (s.time < +secs && !s.done) { if (s.cutscene) { s.endCutscene(); continue; }
      for (const e of s.step(b.think())) { if (e.t === 'verse') { n[e.kind === 'tercet' ? 'tercets' : e.kind === 'canto' ? 'cantos' : e.kind === 'broken' ? 'broken' : 'lines'] = (n[e.kind === 'tercet' ? 'tercets' : e.kind === 'canto' ? 'cantos' : e.kind === 'broken' ? 'broken' : 'lines'] ?? 0) + 1; if (e.voice) voices[e.voice] = (voices[e.voice] ?? 0) + 1; } if (e.t === 'kill') n.dead++; if (e.t === 'hurt') n.hurt++; if (e.t === 'death') n.died++; if (e.t === 'spear' && e.phase === 'thrown') n.thrown++; if (e.t === 'hooked') n.hooked++; } }
  }
  row({ who, ...Object.fromEntries(Object.entries(n).map(([k, v]) => [k, (v / +seeds).toFixed(1)])) }); if (who === 'poet') row(voices);
}
