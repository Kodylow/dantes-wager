/** node tools/card/look.mjs <out> [level ...]: every level on a real graphics card, as a player sees it: three fights a level, a picture just before and just after the first blood, and two scenes. One sheet a level, and whatever the card refused.
 *  What passes the software renderer can still be refused by a card, and is then simply not drawn: run this before a build goes to anyone.
 *  With `scenes` before the levels, every scene of each instead: three moments a scene, and a complaint about any that is black.
 *  LIMIT=20m bash tools/card/run.sh look node tools/card/look.mjs shots/look */
import { mkdirSync, writeFileSync } from 'node:fs'; import { spawnSync } from 'node:child_process'; import { openGame } from '../lab/page.mjs';
const args = process.argv.slice(2), scenes = args.includes('scenes'), [out = 'shots/look', ...asked] = args.filter(a => a !== 'scenes'), levels = asked.length ? asked : ['wood', 'gate', 'limbo', 'lust', 'gluttony', 'avarice', 'styx', 'heresy', 'violence', 'malebolge', 'cocytus', 'dis']; mkdirSync(out, { recursive: true });
const { page, errors, load, close } = await openGame({ port: 5391, width: 1280 }); page.setDefaultTimeout(400000); let bad = 0;
for (const level of levels) {
  if (!await load(level)) { bad++; console.log(level, 'did not start', errors.splice(0).join('\n')); continue; }
  await page.waitForFunction(() => { const g = window.__g; g.paused = true; g.frame(1 / 60); return !g.stage.loading; }, null, { polling: 300 });
  if (scenes) {
    const names = await page.evaluate(async level => { const { SCENES } = await import('/src/story/index.ts'); return Object.keys(SCENES).filter(k => k.startsWith(level + '.') || k.startsWith(level + '-')).map(k => [k, SCENES[k].shots.length]); }, level), dark = []; let k = 0;
    for (const [id, n] of names) for (const i of [...new Set([0, n >> 1, n - 1])]) {
      const [url, light] = await page.evaluate(async ([id, i]) => { const g = window.__g; for (let k = 0; k < 24; k++) { g.showShot(id, i, 0.6); g.paused = false; g.frame(1 / 30); g.paused = true; } const url = g.r.domElement.toDataURL('image/jpeg', 0.85), m = new Image(); m.src = url; await m.decode(); const c = document.createElement('canvas'); c.width = 64; c.height = 36; const x = c.getContext('2d'); x.drawImage(m, 0, 0, 64, 36); const d = x.getImageData(0, 0, 64, 36).data; let most = 0; for (let j = 0; j < d.length; j += 4) most = Math.max(most, d[j] + d[j + 1] + d[j + 2]); return [url, most / 3]; }, [id, i]);
      writeFileSync(`${out}/${level}-${String(k++).padStart(3, '0')}.jpg`, Buffer.from(url.split(',')[1], 'base64')); if (light < 12) dark.push(`${id}:${i} (${light.toFixed(0)})`); }
    spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', `${out}/${level}-%03d.jpg`, '-vf', `scale=320:-1,tile=6x${Math.ceil(k / 6)}`, '-frames:v', '1', `${out}/sheet-${level}.jpg`]);
    const e = [...new Set(errors.splice(0))]; if (e.length) bad++; console.log(`${level}: ${names.length} scenes, ${k} moments; dark: ${dark.join(', ') || 'none'}${e.length ? `\nREFUSED ${e.length}\n${e.slice(0, 4).join('\n').slice(0, 1500)}` : ', nothing refused'}`); continue;
  }
  await page.evaluate(async () => { const g = window.__g, s = g.sim, { Bot, EXPERT } = await import('/src/bot/bot.ts'), bot = new Bot(s, EXPERT, 1), step = s.step.bind(s), n = s.level.route.length; await g.legion?.coming; s.step = () => step(bot.think());
    const live = k => { for (; k > 0; k--) { g.paused = false; g.frame(1 / 30); g.paused = true; } };
    const shot = () => g.r.domElement.toDataURL('image/jpeg', 0.88);
    const near = () => s.enemies.some(e => !['idle', 'dormant', 'dead'].includes(e.state) && Math.hypot(e.p.x - s.player.p.x, e.p.y - s.player.p.y, e.p.z - s.player.p.z) < 3.2), dead = () => s.enemies.filter(e => e.state === 'dead').length;
    /** On to the share of the route, then to the next man within reach (or the next scene); draws from there and gives pictures. */
    window.__look = (share, scene) => { let k = 0; const past = () => bot.i >= share * n;
      while (!s.done && k++ < 60 * 1500) { if (s.cutscene) { if (scene && past()) { const id = s.cutscene; live(75); if (s.cutscene) return [[`scene ${id}`, shot()]]; continue; } s.endCutscene(); continue; } if (!scene && past() && (near() || bot.i >= (share + 0.15) * n)) break; s.step(); }
      if (s.done || scene) return []; const was = dead(), got = []; live(20); if (s.cutscene) s.endCutscene(); got.push([`fight at ${bot.i}`, (live(1), shot())]);
      for (let i = 0; i < 240 && dead() === was; i++) { if (s.cutscene) s.endCutscene(); live(1); } live(8); if (s.cutscene) { s.endCutscene(); live(2); } got.push([`${dead() - was} dead`, shot()]); return got; }; });
  let k = 0; const said = [];
  for (const [share, scene] of [[0, true], [0.02, false], [0.35, false], [0.5, true], [0.7, false]]) { let got = []; try { got = await page.evaluate(([a, b]) => window.__look(a, b), [share, scene]); } catch (e) { errors.push(String(e)); } for (const [name, url] of got) { writeFileSync(`${out}/${level}-${k++}.jpg`, Buffer.from(url.split(',')[1], 'base64')); said.push(name); } }
  spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', `${out}/${level}-%d.jpg`, '-vf', 'scale=640:-1,tile=2x4', '-frames:v', '1', `${out}/sheet-${level}.jpg`]);
  const e = [...new Set(errors.splice(0))]; if (e.length) bad++; console.log(`${level}: ${said.join(', ')}${e.length ? `\nREFUSED ${e.length}\n${e.slice(0, 4).join('\n').slice(0, 1500)}` : ', nothing refused'}`);
}
await close(); console.log(bad ? `${bad} levels with something wrong` : 'every level is whole'); process.exit(bad ? 1 : 0);
