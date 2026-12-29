// A cutscene as the player sees it: begun once, then stepped in small steps (a long one is cut short by the game), never restarted, so cloth, fire and falling stone are true.
// node src/render/cine/play.mjs <scene> [--from 2.0] [--secs 12] [--fps 24] [--w 1280] [--port 5394] [--out dir or film.mp4]     --from is a shot and how far through it: 1.8
import { mkdirSync, writeFileSync } from 'node:fs'; import { dirname } from 'node:path'; import { spawn } from 'node:child_process'; import { openGame, photograph } from '../../../tools/lab/page.mjs';
const a = process.argv.slice(2), id = a[0], o = (k, d) => { const i = a.indexOf(`--${k}`); return i < 0 ? d : a[i + 1]; }, from = +o('from', 0), secs = +o('secs', 12), fps = +o('fps', 24), out = o('out', `shots/play-${id}`);
if (!id) { console.error('Name a scene, such as heresy.farinata'); process.exit(1); } const mp4 = out.endsWith('.mp4'); mkdirSync(mp4 ? dirname(out) : out, { recursive: true });
const { page, load, close, errors } = await openGame({ port: +o('port', 5394), width: +o('w', 1280) }); if (!await load(id.split(/[.-]/)[0])) { console.error(errors); process.exit(1); }
await page.addStyleTag({ content: '.skip,.hud,.sub{visibility:hidden!important}' }); await page.evaluate(([id, i, u]) => window.__g.showShot(id, i, u), [id, Math.floor(from), from % 1]);
const ff = mp4 && spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(fps), '-c:v', 'png', '-i', '-', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '17', '-movflags', '+faststart', out], { stdio: ['pipe', 'inherit', 'inherit'] });
// The first picture after a jump still has the place the player stood in.
await photograph(page, 'png'); let was = ''; for (let f = 0; f < secs * fps; f++) {
  const at = await page.evaluate(async ([dt, id]) => { const g = window.__g; const n = Math.max(2, Math.ceil(dt * 48)), draw = g.post.render; g.post.render = () => {}; for (let k = 1; k < n; k++) g.frame(dt / n); g.post.render = draw; g.frame(dt / n); await new Promise(requestAnimationFrame); const s = g.director?.onScreen; return s?.id === id ? [s.shot, s.u.toFixed(2)] : null; }, [1 / fps, id]); if (!at) break;
  if (String(at[0]) !== was) { was = String(at[0]); console.log(`${(f / fps).toFixed(2)} s: shot ${was}`); } const png = await photograph(page, 'png'); if (!ff) writeFileSync(`${out}/${String(f).padStart(4, '0')}.png`, png); else if (!ff.stdin.write(png)) await new Promise(r => ff.stdin.once('drain', r));
}
if (ff) { ff.stdin.end(); await new Promise(r => ff.once('close', r)); }
console.log(errors.length ? errors : 'no errors'); await close();
