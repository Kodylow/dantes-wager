/** node src/render/fight/court.mjs [--from 6] [--secs 4] [--every 1] [--w 768] [--level slaughter] [--port 5495] [--out shots/gore/court.mp4]
 *  Films the bot in the court with everything that came before still on the floor: the lead-in runs through the real frame, only undrawn. Prints the draws, triangles and dead at each second. */
import { spawn } from 'node:child_process'; import { openGame } from '../../../tools/lab/page.mjs';
const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf('--' + k); return i < 0 ? d : a[i + 1]; }, out = opt('out', 'shots/gore/court.mp4'), n = Math.round(+opt('secs', 4) * 30);
const { page, errors, load, close } = await openGame({ port: +opt('port', 5495), width: +opt('w', 768) });
if (await load(opt('level', 'slaughter'))) {
  await page.evaluate(async from => {
    const g = window.__g, { Bot, EXPERT } = await import('/src/bot/bot.ts'), s = g.sim; g.r.setAnimationLoop?.(null); g.paused = false; g.bot = new Bot(s, EXPERT, 1); const draw = g.post.render; for (let i = 0; i < 8; i++) g.frame(1 / 30); g.post.render = () => {};
    let i = 0; while (s.time < from && i++ < 9000) { if (s.cutscene) s.endCutscene(); g.frame(1 / 30); if (i % 60 === 0) await new Promise(r => setTimeout(r)); } delete g.post.render; g.post.render ??= draw; g.paused = true;
  }, +opt('from', 6));
  const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', '30', '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '17', out], { stdio: ['pipe', 'inherit', 'inherit'] }); let calls = 0, tris = 0;
  for (let i = 0; i < n; i++) {
    const q = await page.evaluate(() => { const g = window.__g, s = g.sim; if (s.cutscene) s.endCutscene(); g.paused = false; g.r.info.reset(); g.frame(1 / 30); g.paused = true; const R = g.r.info.render; return { shot: g.r.domElement.toDataURL('image/jpeg', 0.93), calls: R.drawCalls ?? R.calls, tris: R.triangles, dead: g.fx.fight.gore.dead.count, own: g.fx.fight.gore.corpses.length, up: s.enemies.filter(e => e.state !== 'dead' && e.state !== 'dormant').length, t: s.time }; });
    calls = Math.max(calls, q.calls); tris = Math.max(tris, q.tris); if (i % 30 === 0) console.log(`${q.t.toFixed(1)} s: ${q.calls} draws, ${Math.round(q.tris / 1000)}k triangles, ${q.up} up, ${q.dead} at rest, ${q.own} still falling`); if (!ff.stdin.write(Buffer.from(q.shot.split(',')[1], 'base64'))) await new Promise(r => ff.stdin.once('drain', r));
  }
  ff.stdin.end(); await new Promise(r => ff.on('close', r)); console.log(out, `at most ${calls} draws, ${Math.round(tris / 1000)}k triangles`);
}
await close(); if (errors.length) { console.error('ERRORS\n' + [...new Set(errors)].slice(0, 8).join('\n').slice(0, 3000)); process.exit(1); }
