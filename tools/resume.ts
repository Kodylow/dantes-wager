/** node tools/resume.ts <level|all> [every]: plays each level with the bot, and at every checkpoint stops, writes the save, and goes on from it in a sim just made, as a player does who has closed the page. Exit code 1 if the way cannot be finished from one of them. */
import { LEVELS, ORDER } from '../src/levels/index.ts';
import { Bot } from '../src/bot/bot.ts';
import { Sim } from '../src/sim/sim.ts';
const [which = 'all', every = '1'] = process.argv.slice(2); let bad = false;
for (const id of which === 'all' ? ORDER : [which]) {
  const s = new Sim(LEVELS[id]!, 1), b = new Bot(s), saves: { text: string; i: number; won: number; at: string }[] = []; let none = 0, owed = false, size = 0, gap = 0, last = 0;
  while (!s.done && s.tick < 60 * 1800) { if (s.cutscene) s.endCutscene(); if (s.step(b.think()).some(e => e.t === 'checkpoint')) { if (owed) none++; owed = true; } const k = owed && s.keep(); if (k) { owed = false; const text = JSON.stringify(k); size = Math.max(size, text.length); gap = Math.max(gap, s.time - last); last = s.time; saves.push({ text, i: b.i, won: b['won'], at: (s.time / 60).toFixed(1) }); } }
  gap = Math.max(gap, s.time - last); const fails: string[] = [];
  for (const [n, k] of saves.entries()) {
    if (n % +every) continue; const t = new Sim(LEVELS[id]!, 1), ok = t.resume(JSON.parse(k.text)); if (!ok) { fails.push(`#${n} at ${k.at} min refused`); continue; }
    const c = new Bot(t); c.resume(c, k.i); c['cpI'] = k.i; c['cp'] = t.checkpoint; c['won'] = k.won; // the bot he was may not have looked about him yet since a guardian fell
    while (!t.done && t.tick < 60 * 1500 && c.stuck < 60) { if (t.cutscene) t.endCutscene(); t.step(c.think()); }
    if (!t.done) fails.push(`#${n} at ${k.at} min: stands at point ${c.i} of ${LEVELS[id]!.route.length}, deaths ${t.deaths}, from ${k.i}`);
  }
  if (fails.length || !s.done) bad = true; console.log(id, `${saves.length} saves, ${none} checkpoints that make none, largest ${(size / 1024).toFixed(1)} KB, longest gap ${gap.toFixed(0)} s`, fails.length ? fails : 'all finish');
}
process.exit(bad ? 1 : 0);
