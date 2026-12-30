/** node tools/resume.ts <level|all> [every]: plays each circle with the bot, into the ground of its guardian and out again where it has one, and at every checkpoint stops, writes the save, and goes on from it in a sim just made, as a player does who has closed the page. Exit code 1 if the way cannot be finished from one of them. */
import { LEVELS, ORDER } from '../src/levels/index.ts';
import { Bot } from '../src/bot/bot.ts';
import { parseSave } from '../src/save.ts';
import { arrive, leave, type Way } from '../src/sim/passage.ts';
import { Sim } from '../src/sim/sim.ts';
const [which = 'all', every = '1'] = process.argv.slice(2); let bad = false;
interface At { s: Sim; b: Bot; way: Way | null }
/** On into the next place of the same circle, as the game goes. Null when the circle is done. */
const next = (a: At): At | null => { const way = leave(a.s, a.way), to = a.s.going?.level; if (!way || !to) return null; const s = arrive(LEVELS[to]!, way, l => new Sim(l, 1)), b = new Bot(s); if (way.at) { if (!s.fired.has(way.at)) throw new Error(`${to}: did not come in by ${way.at}`); b.at(s.level.doors![way.at]!.i); } return { s, b, way: ORDER.includes(to) ? null : way }; };
for (const id of which === 'all' ? ORDER : [which]) {
  const first = new Sim(LEVELS[id]!, 1); let a: At | null = { s: first, b: new Bot(first), way: null }, end = a; const saves: { text: string; i: number; won: number; at: string }[] = []; let none = 0, size = 0, gap = 0, total = 0; const parts: string[] = [];
  for (; a; a = next(a)) {
    const { s, b, way } = end = a; let owed = false, last = 0; parts.push(s.level.id);
    while (!s.done && s.tick < 60 * 1800) { if (s.cutscene) s.endCutscene(); if (s.step(b.think()).some(e => e.t === 'checkpoint')) { if (owed) none++; owed = true; } const k = owed && s.keep(); if (k) { owed = false; const text = JSON.stringify({ level: s.level.id, kept: k, ...way ? { way } : {} }); size = Math.max(size, text.length); gap = Math.max(gap, s.time - last); last = s.time; saves.push({ text, i: b.i, won: b['won'], at: ((total + s.time) / 60).toFixed(1) }); } }
    gap = Math.max(gap, s.time - last); total += s.time; if (!s.done) break;
  }
  const fails: string[] = [];
  for (const [n, k] of saves.entries()) {
    if (n % +every) continue; const v = parseSave(k.text); if (!v) { fails.push(`#${n} at ${k.at} min rejected by parseSave`); continue; } const t = new Sim(LEVELS[v.level]!, 1), ok = t.resume(v.kept); if (!ok) { fails.push(`#${n} at ${k.at} min refused`); continue; }
    const c = new Bot(t); c.resume(c, k.i); c['cpI'] = k.i; c['cp'] = t.checkpoint; c['won'] = k.won; // the bot he was may not have looked about him yet since a guardian fell
    for (let q: At | null = { s: t, b: c, way: v.way ?? null }; q; q = next(q)) {
      const { s, b } = q; while (!s.done && s.tick < 60 * 1500 && b.stuck < 60) { if (s.cutscene) s.endCutscene(); s.step(b.think()); }
      if (!s.done) { fails.push(`#${n} (${v.level}) at ${k.at} min: stands at point ${b.i} of ${s.level.route.length} of ${s.level.id}, deaths ${s.deaths}, from ${k.i}`); break; }
    }
  }
  if (fails.length || !end.s.done) bad = true; console.log(parts.join(', '), `${saves.length} saves, ${none} checkpoints that make none, largest ${(size / 1024).toFixed(1)} KB, longest gap ${gap.toFixed(0)} s`, fails.length ? fails : 'all finish');
}
process.exit(bad ? 1 : 0);
