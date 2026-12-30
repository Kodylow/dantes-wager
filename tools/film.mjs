/** node tools/film.mjs [level] [--secs 20] [--from 0] [--after <trigger>: from when the bot has fired it] [--who expert|novice|poet|chain] [--seed 1] [--w 640] [--fps 30] [--port 5461] [--out shots/film.mp4] [--dry]
 *  Films the bot playing a level, or a fight in `gym`, `arena` or `proving`, through the real game: every frame is drawn, however slowly, and played back at full speed.
 *  This is how motion is judged where there is no graphics card. Needs ffmpeg. Also writes a contact sheet beside the film, two frames a second,
 *  and which tick of the game each frame shows, from which tools/film.sound.mjs makes the sound. `--dry` writes that alone and draws nothing. */
import { mkdirSync, writeFileSync } from 'node:fs'; import { dirname } from 'node:path'; import { spawn, spawnSync } from 'node:child_process'; import { openGame } from './lab/page.mjs';
const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf('--' + k); return i < 0 ? d : a[i + 1]; }, level = a[0] && !a[0].startsWith('--') ? a[0] : 'arena', out = opt('out', 'shots/film.mp4'), fps = +opt('fps', 30), n = Math.round(+opt('secs', 20) * fps); mkdirSync(dirname(out), { recursive: true }); const dry = a.includes('--dry'), ticks = [];
const { page, errors, load, close } = await openGame({ port: +opt('port', 5461), width: +opt('w', 640) });
if (await load(level)) {
  await page.evaluate(async ([from, who, seed, after]) => {
    const g = window.__g, { Bot, EXPERT, NOVICE } = await import('/src/bot/bot.ts'), { Poet } = await import('/tools/lab/poet.ts'), { Warden } = await import('/tools/lab/warden.ts'), s = g.sim; g.paused = true; const bot = who === 'poet' ? new Poet(s, seed) : who === 'chain' ? new Warden(s, seed) : new Bot(s, who === 'novice' ? NOVICE : EXPERT, seed); g.bot = bot; bot.lies = []; /* he does not hold up his sight for the picture */
    await g.legion?.coming; // until then the dead cannot fall, and stand where they were killed
    while (s.time < from || s.cutscene || after && !s.fired.has(after) && s.time < 1200) { if (s.cutscene) s.endCutscene(); else s.step(bot.think()); }
  }, [+opt('from', 0), opt('who', 'expert'), +opt('seed', 1), opt('after', '')]);
  const start = await page.evaluate(dry => { const g = window.__g; if (dry) g.post.render = () => {}; return g.sim.tick; }, dry);
  const ff = !dry && spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(fps), '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '20', '-movflags', '+faststart', out], { stdio: ['pipe', 'inherit', 'inherit'] });
  const t0 = Date.now(); let i = 0;
  for (; i < n; i++) {
    const got = await page.evaluate(([dt, dry]) => { const g = window.__g, s = g.sim; if (s.done) return null; if (s.cutscene) s.endCutscene(); g.paused = false; g.frame(dt); g.paused = true; return [s.tick, dry ? '' : g.r.domElement.toDataURL('image/jpeg', 0.92)]; }, [1 / fps, dry]); if (!got) break; ticks.push(got[0]); if (dry) continue;
    if (!ff.stdin.write(Buffer.from(got[1].split(',')[1], 'base64'))) await new Promise(r => ff.stdin.once('drain', r));
    if (i % 60 === 59) console.log(`${i + 1}/${n} frames, ${((Date.now() - t0) / 1000 / (i + 1)).toFixed(2)} s each`);
  }
  writeFileSync(out.replace(/\.\w+$/, '.json'), JSON.stringify({ level, from: +opt('from', 0), who: opt('who', 'expert'), seed: +opt('seed', 1), fps, start, ticks }));
  if (dry) { await close(); process.exit(errors.length ? (console.error(errors.slice(0, 8).join('\n')), 1) : 0); }
  ff.stdin.end(); await new Promise(r => ff.on('close', r)); const sheet = out.replace(/\.\w+$/, '.jpg'), cols = 6, rows = Math.max(1, Math.ceil(i / fps * 2 / cols)); spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', out, '-vf', `fps=2,scale=320:-1,tile=${cols}x${rows}`, '-frames:v', '1', sheet], { stdio: 'inherit' }); console.log(out, sheet);
}
await close(); if (errors.length) { console.error('ERRORS\n' + [...new Set(errors)].slice(0, 8).join('\n').slice(0, 4000)); process.exit(1); }
