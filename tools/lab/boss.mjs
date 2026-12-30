/** node tools/lab/boss.mjs <level> --at 12,40.5 [--when "g.phase==='duel'"] [--more 0,1,2] [--w 960] [--live 2] [--port 5400] [--out shots/boss]
 *  The bot plays a guardian's arena, and the picture is taken at each second named; or from the first moment the guardian `g` is as `--when` says, and so many seconds after it.
 *  The last `--live` seconds go through the whole game, so that the lens and the moving pieces are where they would be. */
import { mkdirSync, writeFileSync } from 'node:fs'; import { openGame, photograph } from './page.mjs';
const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf('--' + k); return i < 0 ? d : a[i + 1]; }, level = a[0], out = opt('out', 'shots/boss'); mkdirSync(out, { recursive: true });
const { page: p, errors, load, close } = await openGame({ port: +opt('port', 5400), width: +opt('w', 960) });
if (await load(level)) {
  await p.evaluate(async seed => { const { Bot, EXPERT } = await import('/src/bot/bot.ts'), g = window.__g; g.paused = true; window.__bot = new Bot(g.sim, EXPERT, seed); }, +opt('seed', 1));
  const whens = opt('when', '') ? opt('when').split(';;') : [null], marks = opt('more', opt('at', '1')).split(',').map(Number);
  for (const [j, when] of whens.entries()) for (const [i, t] of marks.entries()) {
    const info = await p.evaluate(async ([when, t, first, live]) => { const G = window.__g, s = G.sim, b = window.__bot, f = when && first ? new Function('g', 's', `return ${when}`) : null; let k = 0; if (f) { while (!f(s.guardians.all[0], s) && k++ < 60 * 400 && !s.done) s.step(b.think()); window.__t0 = s.time; } const end = when ? window.__t0 + t : t; while (s.time < end - live && !s.done) s.step(b.think()); G.bot = b; const draw = G.post.render; G.post.render = () => {}; G.paused = false; for (let n = 0; n < 600 && s.time < end && !s.done; n++) G.frame(1 / 30); G.paused = true; G.post.render = draw; for (let n = 0; n < 3; n++) { G.frame(1 / 60); await new Promise(requestAnimationFrame); } const g = s.guardians.all[0]; return [+s.time.toFixed(1), g.phase, g.act?.kind ?? '', g.carry?.id ?? '', JSON.stringify(G.info())]; }, [when, t, i === 0, +opt('live', 2)]);
    writeFileSync(`${out}/${j}-${i}.png`, await photograph(p, 'png')); console.log(`${j}-${i}`, info.join(' '));
  }
}
await close(); if (errors.length) { console.error('ERRORS\n' + [...new Set(errors)].slice(0, 10).join('\n').slice(0, 5000)); process.exit(1); }
