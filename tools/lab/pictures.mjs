/** node tools/lab/pictures.mjs <level,level|all> [--points 12] [--w 640] [--minutes 25] [--port 5400] [--out shots/lab]
 *  Bot-plays each level, counts draw calls looking four ways at up to --points route points, and photographs the way onward and every cutscene shot.
 *  Writes <out>/<level>/*.jpg, <out>/sheet-<level>.jpg and <out>/pictures-<level>.json. Problems go in the json; the report judges them. */
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { LEVELS } from '../../src/levels/index.ts'; import { SCENES } from '../../src/story/index.ts';
import { flag, levelsFrom, whole } from './args.ts'; import { openGame, photograph, playTo } from './page.mjs';
const ids = levelsFrom(process.argv[2]), out = flag('out', 'shots/lab'), most = whole('points', 12), minutes = whole('minutes', 25);
const game = await openGame({ port: whole('port', 5400), width: whole('w', 640) }), { page, errors } = game, ctx = await game.browser.newContext({ viewport: { width: 1320, height: 800 } }), desk = await ctx.newPage();
const esc = s => String(s).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
/** Mean and spread of brightness, 0 to 255: a spread near zero is a blank picture. */
const measure = async jpg => desk.evaluate(async b => { const i = new Image(); i.src = `data:image/jpeg;base64,${b}`; await i.decode(); const c = new OffscreenCanvas(160, 90), x = c.getContext('2d'); x.drawImage(i, 0, 0, 160, 90); const d = x.getImageData(0, 0, 160, 90).data, l = []; for (let k = 0; k < d.length; k += 4) l.push(d[k] * 0.3 + d[k + 1] * 0.59 + d[k + 2] * 0.11); const m = l.reduce((a, v) => a + v, 0) / l.length; return { mean: Math.round(m), spread: Math.round(Math.sqrt(l.reduce((a, v) => a + (v - m) ** 2, 0) / l.length) * 10) / 10 }; }, jpg.toString('base64'));
for (const id of ids) {
  const l = LEVELS[id], t0 = Date.now(), views = [], cells = [], skipped = [], late = () => Date.now() - t0 > minutes * 60000; errors.length = 0; rmSync(`${out}/${id}`, { recursive: true, force: true }); mkdirSync(`${out}/${id}`, { recursive: true });
  const keep = async (v, label) => {
    const jpg = await photograph(page), file = `${id}/${v.name}.jpg`; writeFileSync(`${out}/${file}`, jpg);
    Object.assign(v, { file }, await measure(jpg)); views.push(v); cells.push(`<figure><img src="data:image/jpeg;base64,${jpg.toString('base64')}"><figcaption class="${v.calls > 300 || v.tris > 1.2e6 ? 'over' : ''}">${esc(label)} · ${v.calls} calls · ${(v.tris / 1e6).toFixed(2)}M</figcaption></figure>`);
  };
  /** Plays on to a route point, photographing each cutscene where and when it starts. */
  const shown = new Set();
  const shoot = async (s, note = '') => {
    shown.add(s); const n = SCENES[s]?.shots.length ?? 0; if (!n) errors.push(`cutscene ${s} is missing or has no shots`);
    for (let k = 0; k < n; k++) if (late()) skipped.push(`${s} ${k}`); else await keep({ name: `${s}-${k}`.replace(/[^\w-]/g, '_'), reached: true, ...await page.evaluate(async ([s, k]) => { const g = window.__g; g.paused = false; g.showShot(s, k); g.r.setPixelRatio(1); g.frame(1 / 60); await new Promise(requestAnimationFrame); const { calls, tris } = g.info(); return { calls, tris }; }, [s, k]) }, `${s} ${k}${note}`);
  };
  const visit = async i => {
    for (;;) {
      const r = await page.evaluate(playTo, [i, true]); if (!r.scene) return r.ok; const s = r.scene;
      if (!shown.has(s)) await shoot(s);
      // End it as Game does, without the player's click on a choice.
      await page.evaluate(() => { const g = window.__g; g.director.stop(); g.hud.subtitle(null); g.sim.endCutscene(); });
    }
  };
  try {
    if (await game.load(id)) {
      const n = l.route.length, at = n <= most ? [...Array(n).keys()] : [...new Set(Array.from({ length: most }, (_, k) => Math.round(k * (n - 1) / (most - 1))))];
      for (const i of at) {
        if (!await visit(i)) { for (const j of at.filter(x => x >= i)) views.push({ name: `point-${j}`, point: j, calls: 0, tris: 0, reached: false }); break; }
        const w = l.route[i], look = (turn, size) => page.evaluate(async ([w, turn, size]) => {
          const g = window.__g, p = g.sim.player.p, dx = w.p.x - p.x, dz = w.p.z - p.z, on = Math.hypot(dx, dz) > 0.5 ? Math.atan2(-dx, -dz) : g.sim.player.yaw; g.paused = true; g.rail.snap(p, on + turn); g.r.setPixelRatio(size);
          for (let k = 0; k < 2; k++) { g.frame(0.1); await new Promise(requestAnimationFrame); } const { calls, tris } = g.info(); return { calls, tris };
        }, [w, turn, size]);
        // A frame takes seconds to draw in software, and three of the four are only counted, so those are drawn small.
        for (const [k, dir] of ['back', 'left', 'right'].entries()) views.push({ name: `point-${i}-${dir}`, point: i, reached: true, ...await look([Math.PI, Math.PI / 2, -Math.PI / 2][k], 0.25) });
        await keep({ name: `point-${i}`, point: i, reached: true, ...await look(0, 1) }, `${i} ${w.mode}`); await page.evaluate(() => { window.__g.paused = false; });
      }
      await visit(1e9); // scenes on the way out
      for (const s of new Set(l.triggers.flatMap(t => t.actions).filter(a => a.do === 'cutscene').map(a => a.id))) if (!shown.has(s)) await shoot(s, ' (off the route)');
    }
  } catch (e) { errors.push(String(e)); }
  const sheet = cells.length ? `sheet-${id}.jpg` : undefined;
  if (sheet) {
    await desk.setContent(`<style>body{margin:0;padding:16px;background:#111;color:#ddd;font:14px system-ui;width:1288px}h1{font-size:22px;margin:0 0 12px}main{display:grid;grid-template-columns:repeat(4,1fr);gap:10px}figure{margin:0}img{width:100%;display:block}figcaption{padding:4px 0}.over{color:#ff7a5c}</style><h1>${esc(l.title)}</h1><main>${cells.join('')}</main>`);
    await desk.screenshot({ path: `${out}/${sheet}`, type: 'jpeg', quality: 78, fullPage: true });
  }
  writeFileSync(`${out}/pictures-${id}.json`, JSON.stringify({ level: id, views, errors: [...new Set(errors)].slice(0, 12), skipped, sheet }));
  console.log(id.padEnd(11), `${views.length} views, worst ${Math.max(0, ...views.map(v => v.calls))} calls, ${new Set(errors).size} errors, ${skipped.length ? `${skipped.length} shots skipped for time, ` : ''}${((Date.now() - t0) / 1000).toFixed(0)}s`);
}
await game.close();
