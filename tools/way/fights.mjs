/** node tools/way/fights.mjs [wood,limbo,arena-emperor] [--secs 6] [--w 1440] [--h 762] [--port 5396] [--out shots/fights]
 *  What stands on the screen in a fight. In each level the bot plays on until it has been in a fight for `secs` seconds, or a guardian has said something, and is photographed; three times a level.
 *  Prints every mark that is shown and warns of any whose middle lies in the middle third of the picture. */
import { mkdirSync, writeFileSync } from 'node:fs'; import { openGame, photograph } from '../lab/page.mjs';
const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf('--' + k); return i < 0 ? d : a[i + 1]; }, levels = (a[0] && !a[0].startsWith('--') ? a[0] : 'wood,limbo,arena-emperor').split(','), out = opt('out', 'shots/fights'), w = +opt('w', 1440); mkdirSync(out, { recursive: true });
const { page: p, errors, load, close } = await openGame({ port: +opt('port', 5396), width: w }); if (opt('h', 0)) await p.setViewportSize({ width: w, height: +opt('h', 0) });
let bad = 0;
for (const level of levels) {
  if (!await load(level)) continue;
  // The first frames are drawn before anyone moves: that is when each drawn body is told whose it is.
  await p.evaluate(async () => { for (let k = 0; k < 4; k++) { window.__g.frame(1 / 60); await new Promise(requestAnimationFrame); } });
  await p.evaluate(() => { const g = window.__g, { hud } = window.__ui; hud.cards = true; hud.cover(false); hud.subtitle(null); window.__fought = 0; g.ff(0); window.__bot2 = g.bot; });
  for (let shot = 0; shot < +opt('shots', 3); shot++) {
    const at = await p.evaluate(([secs, shot]) => {
      const g = window.__g, s = g.sim, bot = window.__bot2, { hud } = window.__ui; let fought = 0, hinted = 0; const end = s.tick + 60 * 420; g.bot = bot;
      while (s.tick < end && !s.done) {
        if (s.cutscene) { s.endCutscene(); continue; } for (const e of s.step(bot.think())) hud.event(e); hud.update(s, 1 / 60);
        const fight = s.inCombat || s.guardians.active; fought = fight ? fought + 1 : 0; hinted = fight && document.querySelector('.hint.on, .lesson.on') ? hinted + 1 : 0;
        if (fought > secs * 60 && (hinted > 20 || fought > secs * 60 + 1200) && s.player.state !== 'dead') break;
      }
      return { t: +s.time.toFixed(1), fought: +(fought / 60).toFixed(1), who: s.guardians.active?.spec.kind ?? s.enemies.filter(e => e.state !== 'idle' && e.state !== 'dormant' && e.state !== 'dead').length };
    }, [+opt('secs', 5), shot]);
    // The picture is drawn with time standing still, and marks are given time to come and go.
    await p.evaluate(async () => { const g = window.__g; g.paused = false; for (let k = 0; k < 3; k++) { g.frame(1 / 60); await new Promise(requestAnimationFrame); } await new Promise(r => setTimeout(r, 900)); });
    const marks = await p.evaluate(() => { const W = innerWidth, H = innerHeight, r = []; for (const e of document.querySelectorAll('#ui > *, .rivals > *')) { if (/^(cues|bars|curtain|unseen|rivals|guide)/.test(e.className)) continue; const c = getComputedStyle(e); if (c.visibility === 'hidden' || +c.opacity < 0.1) continue; const x0 = e.getBoundingClientRect(); if (!x0.width || !x0.height) continue; const q = document.createRange(); q.selectNodeContents(e); const b = q.getBoundingClientRect(), x = (b.left + b.right) / 2 / W, y = (b.top + b.bottom) / 2 / H; if (!b.width) continue; r.push({ cls: e.className, x: +x.toFixed(2), y: +y.toFixed(2), w: +(b.width / W).toFixed(2), h: +(b.height / H).toFixed(2), mid: b.left / W < 2 / 3 && b.right / W > 1 / 3 && b.top / H < 0.78 && b.bottom / H > 0.14, text: e.innerText.replace(/\s+/g, ' ').slice(0, 90) }); } return { root: document.querySelector('#ui').className, r }; });
    writeFileSync(`${out}/${level}-${shot}.png`, await photograph(p, 'png')); console.log(`${level} ${shot}`, JSON.stringify(at), `[${marks.root}]`); for (const m of marks.r) { if (m.mid) bad++; console.log(`  ${m.mid ? 'MIDDLE ' : ''}${m.cls}  at ${m.x},${m.y}  size ${m.w}x${m.h}  ${m.text}`); }
  }
}
await close(); if (errors.length) console.error([...new Set(errors)].slice(0, 8).join('\n')); console.log(bad ? `${bad} marks over the middle` : 'nothing over the middle'); process.exit(bad || errors.length ? 1 : 0);
