/** node tools/specials.film.mjs --part page|fight [--level slaughter] [--from 6] [--secs 15] [--w 960] [--fps 30] [--port 5391] [--out shots/specials/film.mp4]
 *  Films the choosing of the four, with real presses, or a fight in which they are called and answered. Everything on screen is in it, so each frame is a photograph of the page. */
import { mkdirSync } from 'node:fs'; import { dirname } from 'node:path'; import { spawn } from 'node:child_process'; import { openGame } from './lab/page.mjs';
const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf('--' + k); return i < 0 ? d : a[i + 1]; }, out = opt('out', 'shots/specials/film.mp4'), fps = +opt('fps', 30), part = opt('part', 'fight'), secs = +opt('secs', 15); mkdirSync(dirname(out), { recursive: true });
const { page: p, errors, load, close } = await openGame({ port: +opt('port', 5391), width: +opt('w', 960) });
if (!await load(opt('level', part === 'page' ? 'yard' : 'slaughter'))) { console.error(errors.slice(0, 5).join('\n')); process.exit(1); }
const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(fps), '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '20', '-movflags', '+faststart', out], { stdio: ['pipe', 'inherit', 'inherit'] });
let n = 0; const t0 = Date.now(), shot = async (times = 1) => { const b = await p.screenshot({ type: 'jpeg', quality: 90, timeout: 60000 }); for (let i = 0; i < times; i++) if (!ff.stdin.write(b)) await new Promise(r => ff.stdin.once('drain', r)); if (++n % 60 === 0) console.log(`${n} frames, ${((Date.now() - t0) / 1000 / n).toFixed(2)} s each`); };
if (part === 'page') {
  await p.evaluate(() => { const m = window.__ui.menus; m.close(); m.pause(); for (let i = 0; i < 3; i++) window.__g.frame(0); }); const hold = s => shot(Math.round(s * fps));
  await hold(1.2); await p.evaluate(() => window.__ui.menus.open('specials')); await hold(1.6);
  for (const k of (opt('take', 'slot0,cast,hook,fire,hand,slot0,rise,nine,mill')).split(',')) { const b = p.locator(`[data-key="${k}"]`); await b.hover(); await hold(0.35); await b.click(); await hold(0.75); }
  await hold(1);
} else {
  await p.evaluate(async ([from, set]) => {
    const g = window.__g, s = g.sim, { Caller } = await import('/tools/lab/caller.ts'); g.paused = true; const bot = window.__c = new Caller(s, set); const u = window.__ui; u.menus.close(); u.hud.cards = false; u.hud.always = true; u.hud.lessons.on = false; g.ctl.read = () => bot.think(); await g.legion?.coming;
    while (s.time < from || s.cutscene) { if (s.cutscene) s.endCutscene(); else s.step(bot.think()); }
  }, [+opt('from', 6), opt('set', 'rise,nine,mill,cast').split(',')]);
  for (let i = 0; i < secs * fps; i++) { if (await p.evaluate(dt => { const g = window.__g, s = g.sim; if (s.done) return true; if (s.cutscene) s.endCutscene(); g.paused = false; g.frame(dt); g.paused = true; return false; }, 1 / fps)) break; await shot(); }
  console.log(await p.evaluate(() => window.__c.log.join(' ')));
}
ff.stdin.end(); await new Promise(r => ff.on('close', r)); await close(); if (errors.length) { console.error('ERRORS\n' + [...new Set(errors)].slice(0, 8).join('\n').slice(0, 3000)); process.exit(1); }
