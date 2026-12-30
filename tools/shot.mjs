/** node tools/shot.mjs <level> [--at 0,3,7] [--scene id:shot,...] [--w 960] [--port 5300] [--out shots] [--webgpu] [--settle FRAMES: light and air ease in over some seconds, so give 200 to see them as a player does]
 *  Bot-plays to each route index, in ascending order, and photographs it. Any console error, or a point the bot cannot reach, fails the run.
 *  Pick your own --port when working in parallel. For every route point in one sheet, use tools/lab/pictures.mjs. */
import { mkdirSync, writeFileSync } from 'node:fs'; import { openGame, photograph, playTo } from './lab/page.mjs';
const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf('--' + k); return i < 0 ? d : a[i + 1]; }, level = a[0] ?? 'gym', out = opt('out', 'shots'); mkdirSync(out, { recursive: true });
const { page: p, errors: errs, load, close } = await openGame({ port: +opt('port', 5300), width: +opt('w', 960), webgpu: a.includes('--webgpu') });
const snap = async (name, fn, arg) => { const t = Date.now(), i = await p.evaluate(fn, arg); /* A real card's picture is not in the page's own screenshot. */ if (process.env.INFERNO_CARD) writeFileSync(`${out}/${name}.png`, Buffer.from((await p.evaluate(() => { window.__g.frame(1 / 60); return window.__g.r.domElement.toDataURL('image/png'); })).split(',')[1], 'base64')); else writeFileSync(`${out}/${name}.png`, await photograph(p, 'png')); console.log(name, JSON.stringify(i), `${Date.now() - t}ms`); };
try {
  if (await load(level)) {
    // Game.load can return before deferred set dressing resolves. Game.frame
    // deliberately skips the director until then, leaving the spawn camera.
    await p.waitForFunction(() => !window.__g.stage.loading, null, { timeout: 120000 });
    const scenes = opt('scene', '');
    if (scenes) for (const s of scenes.split(',')) { const [id, i] = s.split(':'); await snap(`${id}-${i}`, async ([id, i, settle]) => {
      const g = window.__g; g.showShot(id, +i);
      // Keep the same point in the performance while the renderer settles.
      for (let k = 0; k < settle; k++) { g.frame(k < 4 ? 1 / 60 : 0); await new Promise(requestAnimationFrame); }
      return g.info();
    }, [id, i, +opt('settle', 8)]); }
    else for (const n of opt('at', '0').split(',').map(Number).sort((x, y) => x - y)) {
      if (!(await p.evaluate(playTo, [n, false])).ok) errs.push(`${level}: the bot could not reach route point ${n}; the picture shows where it stopped`);
      await snap(`${level}-${n}`, async n => { const g = window.__g; for (let k = 0; k < n; k++) { g.frame(1 / 60); await new Promise(requestAnimationFrame); } return g.info(); }, +opt('settle', 8));
    }
  }
} catch (e) { errs.push(String(e)); }
await close(); if (errs.length) { console.error('ERRORS\n' + [...new Set(errs)].slice(0, 12).join('\n')); process.exit(1); }
