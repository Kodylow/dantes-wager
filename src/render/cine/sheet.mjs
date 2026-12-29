/** node src/render/cine/sheet.mjs <level,...|all> [--scene id,...] [--u 0.5 | 0.1,0.5,0.9] [--w 480] [--port 5400] [--out shots/cine]
 *  Contact sheets of every shot of every scene, each photographed with the player and the level as they are when the scene really happens. */
import { mkdirSync, writeFileSync } from 'node:fs'; import { openGame, playTo } from '../../../tools/lab/page.mjs';
const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf('--' + k); return i < 0 ? d : a[i + 1]; };
const ALL = ['wood', 'gate', 'limbo', 'lust', 'gluttony', 'avarice', 'styx', 'heresy', 'violence', 'malebolge', 'cocytus', 'dis'];
const levels = !a[0] || a[0] === 'all' ? ALL : a[0].split(','), only = opt('scene', '').split(',').filter(Boolean), us = opt('u', '0.5').split(',').map(Number), w = +opt('w', 480), out = opt('out', 'shots/cine'); mkdirSync(out, { recursive: true });
const { page: p, errors, load, close, browser } = await openGame({ port: +opt('port', 5400), width: 1280 }); // the page at its real size, so subtitles and bars take their real share; only the picture is drawn small
const board = await browser.newPage({ viewport: { width: 1600, height: 900 } });
const take = async ([id, i, u]) => { const g = window.__g; g.showShot(id, i, u); for (let k = 0; k < 5; k++) { g.frame(1 / 60); await new Promise(requestAnimationFrame); } const n = g.info(); return { calls: n.calls, tris: n.tris }; };
const film = async (level, id) => {
  const shots = await p.evaluate(async id => (await import('/src/story/index.ts')).SCENES[id]?.shots.map(s => ({ dur: s.dur, who: s.line?.who ?? '', text: s.line?.text ?? '' })) ?? [], id), cells = [];
  for (let i = 0; i < shots.length; i++) for (const u of us) { const r = await p.evaluate(take, [id, i, u]), png = await p.screenshot({ type: 'jpeg', quality: 88 }); cells.push(`<figure><img src="data:image/jpeg;base64,${png.toString('base64')}"><figcaption>${i}${us.length > 1 ? ` @${u}` : ''} · ${shots[i].dur}s · ${r.calls}c ${(r.tris / 1e6).toFixed(2)}M · ${shots[i].who} ${shots[i].text.slice(0, 60)}</figcaption></figure>`); }
  if (!cells.length) return; const cols = us.length > 1 ? us.length : 3;
  await board.setContent(`<style>body{margin:0;background:#222;color:#ddd;font:13px sans-serif;display:grid;grid-template-columns:repeat(${cols},1fr);gap:6px}figure{margin:0}img{width:100%;display:block}figcaption{padding:2px}</style>${cells.join('')}`);
  await board.screenshot({ path: `${out}/${id}.png`, fullPage: true }); console.log(level, id, shots.length);
};
for (const level of levels) try {
  if (!await load(level)) continue; await p.evaluate(k => window.__g.r.setPixelRatio(k), w / 1280); const todo = new Set(await p.evaluate(async l => (await import(`/src/story/${l}.ts`)).default.map(s => s.id), level)); if (only.length) for (const id of [...todo]) if (!only.includes(id)) todo.delete(id);
  for (let n = 0; todo.size && n < 80; n++) { const r = await p.evaluate(playTo, [999, true]); if (!r.scene) break; if (todo.delete(r.scene)) await film(level, r.scene); await p.evaluate(id => { const g = window.__g; g.sim.cutscene = id; g.sim.endCutscene(); }, r.scene); }
  for (const id of todo) { console.log(level, id, 'not on the bot\'s way: filmed from where it stopped'); await film(level, id); }
} catch (e) { errors.push(`${level}: ${e}`); }
await close(); if (errors.length) { console.error('ERRORS\n' + [...new Set(errors)].slice(0, 12).join('\n')); process.exit(1); }
