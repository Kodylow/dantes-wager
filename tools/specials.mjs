/** node tools/specials.mjs [--out shots/specials] [--port 5377]: the pages, the four slots and a lesson, photographed in the running game. */
import { mkdirSync, writeFileSync } from 'node:fs'; import { openGame, photograph } from './lab/page.mjs';
const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf('--' + k); return i < 0 ? d : a[i + 1]; }, out = opt('out', 'shots/specials'), only = opt('only', 'pages,fight').split(','); mkdirSync(out, { recursive: true });
const { page: p, errors: errs, load, close } = await openGame({ port: +opt('port', 5377), width: 1280 });
const snap = async name => { writeFileSync(`${out}/${name}.png`, await photograph(p, 'png')); console.log(name); };
if (await load(opt('level', 'yard'))) {
  await p.evaluate(() => { const g = window.__g, d = g.post.render.bind(g.post); let dark = false; g.post.render = (...a) => { if (!dark) d(...a); }; window.__dark = v => { dark = v; }; const u = window.__ui; u.hud.cards = true; u.hud.always = true; });
  if (only.includes('pages')) for (const q of ['pause', 'specials', 'moves']) { await p.evaluate(q => { const m = window.__ui.menus; m.close(); q === 'pause' ? m.pause() : m.open(q); for (let i = 0; i < 3; i++) window.__g.frame(0); }, q); await snap(q); }
  if (only.includes('fight')) {
    await p.evaluate(() => { const g = window.__g; window.__ui.menus.close(); g.paused = false; window.__ui.hud.halted = false; });
    const go = (n, inp = {}, until = '') => p.evaluate(([n, inp, until]) => { const g = window.__g, s = g.sim, N = { mx: 0, mz: 0, look: 0 }; let end = -1; for (let i = 0; i < n; i++) { window.__dark(i < n - 1 || !!until); g.ctl.read = () => ({ ...N, ...inp }); g.frame(1 / 60); if (until && eval(until)) { end = i; break; } } window.__dark(false); if (until) g.frame(0); return end; }, [n, inp, until]);
    console.log('foes', await go(500, {}, "s.fight.live().filter(e => Math.hypot(e.p.x - s.player.p.x, e.p.z - s.player.p.z) < 4).length > 1")); await snap('ready');
    await go(60); console.log('called', await go(80, { ask: 1 }, 's.calling.going')); console.log('lands', await go(90, {}, "s.calling.going?.open >= 0")); await go(14); await snap('lands'); await go(1, { ask: 1 }); await go(4, {}); await snap('answered'); await go(14, {}); await snap('after');
  }
}
await close(); if (errs.length) { console.error('ERRORS\n' + [...new Set(errs)].slice(0, 12).join('\n')); process.exit(1); }
