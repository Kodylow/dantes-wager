/** node tools/way/look.mjs [level] [--at 4] [--idle 26] [--w 1440] [--port 5395] [--out shots/way]
 *  Bot-plays to a route point, stands there doing nothing until the game tells him how to get on, then holds the sight, then opens the great map. Photographs each, and says what was told and when. */
import { mkdirSync, writeFileSync } from 'node:fs'; import { openGame, photograph, playTo } from '../lab/page.mjs';
const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf('--' + k); return i < 0 ? d : a[i + 1]; }, level = a[0] && !a[0].startsWith('--') ? a[0] : 'wood', at = +opt('at', 4), out = opt('out', 'shots/way'); mkdirSync(out, { recursive: true });
const { page: p, errors, load, close } = await openGame({ port: +opt('port', 5395), width: +opt('w', 1440) }), shot = async n => writeFileSync(`${out}/${level}-${at}-${n}.png`, await photograph(p, 'png')), draw = () => p.evaluate(async () => { for (let k = 0; k < 3; k++) { window.__g.frame(1 / 60); await new Promise(requestAnimationFrame); } });
if (await load(level)) {
  await p.evaluate(playTo, [at, false]); await p.evaluate(() => { const { hud } = window.__ui; window.__g.bot = null; window.__g.ctl.read = () => window.__in; window.__in = { mx: 0, mz: 0, sprint: false, jump: false, attack: false, parry: false, dodge: false, interact: false, sense: false }; hud.cards = true; hud.subtitle(null); });
  // Time passes without being drawn.
  const told = await p.evaluate(secs => { const g = window.__g, { hud } = window.__ui, said = [], t0 = g.sim.time; let was = ''; for (let k = 0; k < secs * 60; k++) { for (const e of g.sim.step(window.__in)) hud.event(e); hud.update(g.sim, 1 / 60); const e = document.querySelector('.hint'), t = e.classList.contains('on') ? e.textContent : ''; if (t && t !== was) said.push([+(g.sim.time - t0).toFixed(1), t]); was = t; } return said; }, +opt('idle', 26));
  console.log(told.map(x => x.join('s  ')).join('\n') || 'nothing was told'); await draw(); await shot('idle');
  await p.evaluate(() => { window.__in.sense = true; const g = window.__g, { hud } = window.__ui; for (let k = 0; k < 40; k++) { for (const e of g.sim.step(window.__in)) hud.event(e); hud.update(g.sim, 1 / 60); } }); await draw(); await shot('sight');
  await p.evaluate(() => { window.__in.sense = false; window.__ui.menus.map(); }); await shot('map');
  if (a.includes('--phone')) { await p.evaluate(() => window.__ui.menus.close()); await p.setViewportSize({ width: 390, height: 780 }); await draw(); await shot('phone'); }
}
await close(); if (errors.length) { console.error([...new Set(errors)].slice(0, 8).join('\n')); process.exit(1); }
