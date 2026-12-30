/** node tools/card/shots.mjs <out> <level or scene id> ...: every shot of the scenes named, near its start and near its end, in one sheet a scene, with the shot's number and where the words will lie.
 *  Two minutes for a level on a rented card, against half an hour in software: LIMIT=20m bash tools/card/run.sh NAME node tools/card/shots.mjs shots/x gluttony */
import { mkdirSync, writeFileSync } from 'node:fs'; import { spawnSync } from 'node:child_process'; import { openGame } from '../lab/page.mjs';
const [out, ...asked] = process.argv.slice(2); mkdirSync(out, { recursive: true }); const { page, errors, load, close } = await openGame({ port: 5392, width: 1280 }); page.setDefaultTimeout(400000); let bad = 0;
const levels = [...new Set(asked.map(a => a.split(/[.-]/)[0]))];
for (const level of levels) {
  if (!await load(level)) { bad++; console.log(level, 'did not start', errors.splice(0).join('\n')); continue; }
  await page.waitForFunction(() => { const g = window.__g; g.paused = true; g.frame(1 / 60); return !g.stage.loading; }, null, { polling: 300 });
  const list = await page.evaluate(async ([level, asked]) => { const { SCENES } = await import('/src/story/index.ts'); return Object.values(SCENES).filter(s => !s.talk && s.id.split(/[.-]/)[0] === level && asked.some(a => a === level || a === s.id)).map(s => [s.id, s.shots.length]); }, [level, asked]);
  for (const [id, n] of list) {
    const pics = await page.evaluate(async ([id, n]) => { const g = window.__g, all = []; for (let i = 0; i < n; i++) for (const u of [0.15, 0.85]) { g.showShot(id, i, u); /* Cloth and faces need a while to settle into a picture that begins in the middle. */ for (let k = 0; k < 20; k++) { g.paused = false; g.frame(1 / 60); g.paused = true; g.showShot(id, i, u); } g.paused = false; g.frame(1 / 60); g.paused = true;
      const m = new Image(); m.src = g.r.domElement.toDataURL('image/jpeg', 0.92); await m.decode(); const c = document.createElement('canvas'); c.width = 640; c.height = 360; const x = c.getContext('2d'); x.drawImage(m, 0, 0, 640, 360); x.font = '20px sans-serif'; x.fillStyle = '#ff0'; x.fillText(`${i} at ${u}`, 8, 22); x.fillRect(200, 292, 240, 1); all.push(c.toDataURL('image/jpeg', 0.88)); } return all; }, [id, n]);
    pics.forEach((p, k) => writeFileSync(`${out}/${id}-${String(k).padStart(3, '0')}.jpg`, Buffer.from(p.split(',')[1], 'base64')));
    spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', `${out}/${id}-%03d.jpg`, '-vf', `scale=480:-1,tile=4x${Math.ceil(pics.length / 4)}`, '-frames:v', '1', '-q:v', '3', `${out}/sheet-${id}.jpg`]);
  }
  const e = [...new Set(errors.splice(0))]; if (e.length) bad++; console.log(`${level}: ${list.length} scenes${e.length ? `\nREFUSED ${e.length}\n${e.slice(0, 4).join('\n').slice(0, 1500)}` : ', nothing refused'}`);
}
await close(); process.exit(bad ? 1 : 0);
