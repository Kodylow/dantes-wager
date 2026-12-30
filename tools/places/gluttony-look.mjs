/** node tools/places/gluttony-look.mjs --out shots/x ITEM...: photographs Gluttony, or with `--level arena-worm` the field of Cerberus, best on a rented card (tools/card/run.sh NAME node ...).
 *  An item is a route point (`12`), or a free camera `name:x,y,z:lookx,y,z`. Give the points first, in ascending order: a free camera sets him down behind it, and the bot is lost after that. */
import { mkdirSync, writeFileSync } from 'node:fs'; import { openGame, playTo } from '../lab/page.mjs';
const a = process.argv.slice(2), i = a.indexOf('--out'), out = i < 0 ? 'shots/gluttony' : a.splice(i, 2)[1], l = a.indexOf('--level'), level = l < 0 ? 'gluttony' : a.splice(l, 2)[1]; mkdirSync(out, { recursive: true });
const { page, errors, load, close } = await openGame({ port: 5391, width: 1600 });
if (await load(level)) {
  await page.waitForFunction(() => !window.__g.opening, null, { timeout: 60000 }).catch(() => {});
  for (const it of a) { const [name, eye, at] = it.split(':'); if (!eye && !(await page.evaluate(playTo, [+name, false])).ok) errors.push(`the bot could not reach ${name}`);
    const [url, info] = await page.evaluate(async ([eye, at]) => { const g = window.__g, s = g.sim; g.scene = null; s.cutscene = null; let was; if (eye) { const P = eye.split(',').map(Number), L = at.split(',').map(Number); s.player.p = { x: P[0] - (L[0] - P[0]) * 0.4, y: P[1], z: P[2] - (L[2] - P[2]) * 0.4 }; was = g.rail.follow; g.rail.follow = function () { this.cam.position.set(...P); this.cam.fov = 60; this.cam.updateProjectionMatrix(); this.cam.lookAt(...L); }; }
      g.paused = !!eye; for (let k = 0; k < 24; k++) { g.frame(1 / 60); await new Promise(requestAnimationFrame); } g.frame(1 / 60); const url = document.getElementById('view').toDataURL('image/jpeg', 0.92); if (was) g.rail.follow = was; g.paused = false; return [url, g.info()]; }, [eye, at]);
    writeFileSync(`${out}/${name.padStart(3, '0')}.jpg`, Buffer.from(url.split(',')[1], 'base64')); console.log(name, info.calls, info.tris, JSON.stringify(info.p)); }
}
await close(); if (errors.length) console.log('ERRORS\n' + [...new Set(errors)].slice(0, 8).join('\n').slice(0, 2500)); process.exit(0);
