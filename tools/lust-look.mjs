/** node tools/lust-look.mjs out item...  item: r12 | r12.4 (seconds more) | c:name:x,y,z:lx,ly,lz:fov:route */
import { mkdirSync, writeFileSync } from 'node:fs'; import { openGame } from './lab/page.mjs';
const [out, ...items] = process.argv.slice(2); mkdirSync(out, { recursive: true });
const { page, errors, load, close } = await openGame({ port: 5377, width: 1280 }); page.setDefaultTimeout(400000);
if (await load('lust')) {
  await page.waitForFunction(() => { const g = window.__g; g.paused = true; g.frame(1 / 60); return !g.stage.loading; }, null, { polling: 300 });
  await page.evaluate(async () => { const g = window.__g, { Bot, EXPERT } = await import('/src/bot/bot.ts'); window.__bot = new Bot(g.sim, EXPERT, 1); g.bot = null; });
  for (const it of items) { const [url, i] = await page.evaluate(async it => { const g = window.__g, s = g.sim, bot = window.__bot, q = it.split(':'), cam = q[0] === 'c';
    const go = +(cam ? q[5] ?? 0 : q[0].slice(1).split('.')[0]), more = cam ? 0 : +(q[0].split('.')[1] ?? 0); let n = 0;
    while (bot.i < go && n++ < 60 * 900) { if (s.cutscene) s.endCutscene(); s.step(bot.think()); } for (let k = 0; k < more * 60; k++) { if (s.cutscene) s.endCutscene(); s.step(bot.think()); } if (s.cutscene) s.endCutscene();
    g.prev.copy(s.player.p); const w = s.level.route[bot.i]?.p, P = s.player.p, yaw = w ? Math.atan2(-(w.x - P.x), -(w.z - P.z)) : s.player.yaw, follow = g.rail.follow; g.rail.snap(P, yaw);
    if (cam) { const F = q[2].split(',').map(Number), L = q[3].split(',').map(Number); g.rail.follow = () => { const c = g.rail.cam; c.position.set(...F); c.fov = +(q[4] || 60); c.updateProjectionMatrix(); c.lookAt(...L); }; }
    const step = s.step; s.step = cam ? () => [] : step; for (let k = 0; k < 24; k++) { g.paused = false; g.frame(1 / 60); g.paused = true; if (k < 8) await new Promise(requestAnimationFrame); } g.paused = false; g.frame(1 / 60); g.paused = true; const url = g.r.domElement.toDataURL('image/jpeg', 0.92); s.step = step; g.rail.follow = follow; return [url, g.info()]; }, it);
    const name = it.startsWith('c:') ? it.split(':')[1] : it; writeFileSync(`${out}/${name}.jpg`, Buffer.from(url.split(',')[1], 'base64')); console.log(name, i.calls, i.tris, i.p && [i.p.x, i.p.y, i.p.z].map(v => v.toFixed(1)).join(',')); }
}
const e = [...new Set(errors)]; console.log(e.length ? `REFUSED ${e.length}\n${e.slice(0, 5).join('\n').slice(0, 2500)}` : 'nothing refused'); await close(); process.exit(0);
