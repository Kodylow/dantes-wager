/** node tools/horde/film.mjs [--level slaughter] [--at 0.5,2,4,8] [--strip 8 --every 0.1] [--when "s.rites.turners.at.length"] [--then "run before each tick from there on"] [--seed 1] [--port 54xx] [--out shots] [--w 960]: the test player wades in, and the game is photographed at those seconds (or, with --strip, so many times in a row from each). */
import { mkdirSync, writeFileSync } from 'node:fs'; import { openGame, photograph } from '../lab/page.mjs';
const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf('--' + k); return i < 0 ? d : a[i + 1]; }, out = opt('out', 'shots'), strip = +opt('strip', 1), every = +opt('every', 0.1); mkdirSync(out, { recursive: true });
const { page: p, errors, load, close } = await openGame({ port: +opt('port', 5420), width: +opt('w', 960) });
if (await load(opt('level', 'slaughter'))) {
  await p.waitForFunction(() => { const g = window.__g; g.paused = true; g.frame(1 / 60); g.paused = false; return !g.stage.loading; }, null, { timeout: 180000, polling: 500 });
  await p.evaluate(async () => { const g = window.__g, s = g.sim; await g.legion?.coming; while (s.cutscene) s.endCutscene(); g.ff(0); window.__bot = g.bot; window.__draw = g.steady.during.bind(g.steady); });
  await p.evaluate(w => { window.__when = w[0]; window.__then = w[1]; }, [opt('when', ''), opt('then', '')]);
  for (const at of opt('at', '0.5,2,4,8,14').split(',')) for (let k = 0; k < strip; k++) {
    const info = await p.evaluate(async t => { const g = window.__g, s = g.sim; g.bot = window.__bot; g.steady.during = () => {}; for (let n = 0; n < 6000 && s.time < t + (window.__off ?? 0); n++) { if (window.__off && window.__then) new Function('g', 's', window.__then)(g, s); g.frame(1 / 60); } if (window.__when) { const f = new Function('s', `return ${window.__when}`); for (let n = 0; n < 9000 && !f(s); n++) g.frame(1 / 60); window.__when = ''; window.__off = s.time - t; } g.steady.during = window.__draw; g.r.info.reset(); const c0 = performance.now(); g.frame(0.0001); await new Promise(requestAnimationFrame); const i = g.r.info.render, al = s.enemies.filter(e => e.state !== 'dead' && e.state !== 'dormant').length; return { t: +s.time.toFixed(2), awake: al, dead: s.enemies.filter(e => e.state === 'dead').length, calls: i.drawCalls, tris: Math.round(i.triangles / 1000) + 'k', state: s.player.state }; }, +at + k * every);
    const f = `${out}/horde-${at}-${String(k).padStart(2, '0')}.jpg`; writeFileSync(f, await photograph(p)); console.log(f, JSON.stringify(info));
  }
}
if (errors.length) console.log([...new Set(errors)].slice(0, 8).join('\n')); await close();
