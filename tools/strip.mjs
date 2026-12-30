/** node tools/strip.mjs <level> --out shots/x [--port 53xx] [--w 1280] [--secs 8] [--every 6] [--film] [--from "<condition>"] [--at "name:<condition>"]...
 *  Looks at a fight closely. The bot plays unseen until the condition holds (E: the guardian, R: the ride he is on, s: the sim), then through the real game, frame by frame at 30 a second.
 *  --from takes a strip: every nth frame, and with --film an mp4 of all of them. --at (as often as wanted) takes one still 12 frames after its condition, in the order given.
 *  On a rented graphics card: sh tools/card/run.sh node tools/strip.mjs ... */
import { mkdirSync, writeFileSync } from 'node:fs'; import { spawn, spawnSync } from 'node:child_process'; import { openGame } from './lab/page.mjs';
const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf('--' + k); return i < 0 ? d : a[i + 1]; }, all = k => a.flatMap((x, i) => x === '--' + k ? [a[i + 1]] : []), level = a[0], out = opt('out', 'shots/strip'), every = +opt('every', 6), n = Math.round(+opt('secs', 8) * 30), film = a.includes('--film'); mkdirSync(out, { recursive: true });
const { page, errors, load, close } = await openGame({ port: +opt('port', 5380), width: +opt('w', 1280) });
if (await load(level)) {
  await page.evaluate(async seed => { const g = window.__g, s = g.sim, { Bot, EXPERT } = await import('/src/bot/bot.ts'), bot = new Bot(s, EXPERT, seed); g.paused = true; await g.legion?.coming; const step = s.step.bind(s); s.step = () => step(bot.think());
    window.__until = cond => { const f = new Function('E', 'R', 's', `return ${cond}`); let k = 0; while (k++ < 30000 && !s.done) { const E = s.guardians.all[0]; if (f(E, E?.ride ?? { id: '', step: -1, t: 0 }, s)) return true; if (s.cutscene) s.endCutscene(); else s.step(); } return false; };
    window.__draw = keep => { if (s.cutscene) s.endCutscene(); g.paused = false; g.frame(1 / 30); g.paused = true; const E = s.guardians.all[0]; return [keep ? g.r.domElement.toDataURL('image/jpeg', 0.9) : '', `${s.time.toFixed(2)} ${E?.phase ?? ''} ${E?.ride ? E.ride.id + E.ride.step : ''}`]; }; }, +opt('seed', 1));
  const save = (name, url) => writeFileSync(`${out}/${name}.jpg`, Buffer.from(url.split(',')[1], 'base64'));
  for (const q of all('at')) { const i = q.indexOf(':'), name = q.slice(0, i); if (!await page.evaluate(c => window.__until(c), q.slice(i + 1))) { console.log(`${name}: never came`); continue; } let r; for (let k = 0; k < 12; k++) r = await page.evaluate(k => window.__draw(k), false); r = await page.evaluate(() => window.__draw(true)); writeFileSync(`${out}/${name}.jpg`, await page.screenshot({ type: 'jpeg', quality: 90 })); console.log(name, r[1]); }
  if (opt('from')) {
    if (!await page.evaluate(c => window.__until(c), opt('from'))) console.log('the strip never began'); const t0 = Date.now(), ff = film && spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', '30', '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '20', '-movflags', '+faststart', `${out}/film.mp4`], { stdio: ['pipe', 'inherit', 'inherit'] }); let k = 0;
    for (let i = 0; i < n; i++) { const keep = i % every === 0, [url, say] = await page.evaluate(k => window.__draw(k), keep || film); if (keep) { save(String(k).padStart(3, '0'), url); console.log(k++, say); } if (ff && !ff.stdin.write(Buffer.from(url.split(',')[1], 'base64'))) await new Promise(r => ff.stdin.once('drain', r)); }
    if (ff) { ff.stdin.end(); await new Promise(r => ff.on('close', r)); } console.log(`${n} frames, ${((Date.now() - t0) / n).toFixed(0)} ms each`); spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', `${out}/%03d.jpg`, '-vf', `scale=480:-1,tile=4x${Math.ceil(k / 4)}`, '-frames:v', '1', `${out}/sheet.jpg`]);
  }
}
await close(); if (errors.length) console.log('ERRORS\n' + [...new Set(errors)].slice(0, 8).join('\n').slice(0, 3000)); process.exit(0);
