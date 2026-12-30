/** node tools/worth.mjs [--at slaughter:12,gate:20] [--turn 0.05] [--time] [--w 1280] [--port 5830] [--out shots/worth]: one frozen moment of play as it is, without every one of the parts in src/render/without.ts, and without each alone.
 *  A moment is a level and a point of its route, or for the slaughter a second of the fight. All pictures of it are drawn in the one page, so they show the same tick. `--turn`: two more, in which the camera swings that many radians a frame, to judge the motion blur.
 *  `--time`, on a graphics card (INFERNO_CARD=1), says what drawing that moment costs each way, in turns, four times over. Wear is built into the surfaces and cannot be timed so; that takes a second page without it, and the level's first point, where nothing has moved yet. */
import { mkdirSync, writeFileSync } from 'node:fs'; import { openGame, photograph, playTo } from './lab/page.mjs'; import { LEVELS } from '../src/levels/index.ts';
const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf('--' + k); return i < 0 ? d : a[i + 1]; }, out = opt('out', 'shots/worth'), time = a.includes('--time'), turn = +opt('turn', 0), said = []; mkdirSync(out, { recursive: true });
const PARTS = ['wear', 'contact', 'blur', 'depth', 'past'], ways = [['all', []], ['none', PARTS], ...PARTS.map(p => [`no-${p}`, [p]])], { page: p, load, close, errors } = await openGame({ port: +opt('port', 5830), width: +opt('w', 1280) }); p.setDefaultTimeout(900000); await p.addInitScript(() => localStorage.setItem('inferno.quality', 'high'));
const open = async (level, less = '') => { process.env.INFERNO_ADDRESS = less && `&without=${less}`; await load(level); await p.waitForFunction(() => { const g = window.__g; g.paused = true; g.frame(1 / 60); g.paused = false; return !g.stage.loading; }, null, { timeout: 300000, polling: 500 }); };
/** Milliseconds from handing the picture over to its being finished: the middle of `n`. */
const cost = n => p.evaluate(async n => { const g = window.__g, gpu = g.r.backend.device, all = []; for (let k = 0; k < n + 20; k++) { const t = performance.now(); g.post.render(g.sim, 0); if (gpu) await gpu.queue.onSubmittedWorkDone(); if (k > 19) all.push(performance.now() - t); if (k % 8 === 0) await new Promise(requestAnimationFrame); } return all.sort((x, y) => x - y)[all.length >> 1]; }, n);
const mid = l => [...l].sort((x, y) => x - y)[l.length >> 1], leave = parts => p.evaluate(async parts => { (await import('/src/render/without.ts')).leave(parts); window.__g.post.redo(); }, parts);
for (const [level, n] of opt('at', 'slaughter:12').split(',').map(q => q.split(':'))) {
  await open(level);
  if (level === 'slaughter') await p.evaluate(async t => { const g = window.__g, s = g.sim; await g.legion?.coming; while (s.cutscene) s.endCutscene(); g.ff(0); const draw = g.post.render; g.post.render = () => {}; for (let k = 0; k < 9000 && s.time < t; k++) { s.player.hp = 100; g.frame(1 / 60); } g.post.render = draw; }, +n);
  else { await p.evaluate(playTo, [+n, false]); const R = LEVELS[level].route, w = R[Math.min(+n + 1, R.length - 1)].p; await p.evaluate(w => { const g = window.__g, q = g.sim.player.p, dx = w.x - q.x, dz = w.z - q.z; g.rail.snap(q, Math.hypot(dx, dz) > .5 ? Math.atan2(-dx, -dz) : g.sim.player.yaw); }, w); }
  await p.evaluate(async () => { const g = window.__g; g.paused = false; for (let i = 0; i < 20; i++) { g.frame(1 / 60); await new Promise(requestAnimationFrame); } g.paused = true; });
  // Standing still, and once more turning, where only the blur differs.
  for (const [name, less, swing] of [...ways.filter(([w]) => w !== 'no-blur').map(w => [...w, 0]), ...(turn ? [['turning', [], turn], ['turning-no-blur', ['blur'], turn]] : [])]) {
    await leave(less);
    // A picture is gathered from up to thirty (post/past.ts); drawn in software, four must do. Nothing moves but the camera, which is turned by hand and back again, so that the last frame of each stands in the same place.
    await p.evaluate(async ([turn, looks]) => { const g = window.__g, c = g.rail.cam, was = c.quaternion.clone(); for (let i = looks; i >= 0; i--) { c.quaternion.copy(was); c.rotateY(turn * i); c.updateMatrixWorld(true); g.post.render(g.sim, 0); await new Promise(requestAnimationFrame); } }, [swing, process.env.INFERNO_CARD ? (swing ? 12 : 32) : 3]);
    writeFileSync(`${out}/${level}-${n}-${name}.png`, await photograph(p, 'png')); console.log(level, n, name, [...new Set(errors)].slice(0, 3).join('\n').slice(0, 1500)); errors.length = 0;
  }
  if (!time) continue;
  const ms = ways.map(() => []); for (let round = 0; round < 4; round++) for (const [i, [name, less]] of ways.entries()) if (name !== 'no-wear') { await leave(less); ms[i].push(await cost(50)); }
  for (const [i, [name]] of ways.entries()) if (ms[i].length) said.push(`| ${level} ${n} | ${name} | ${mid(ms[i]).toFixed(2)} | ${(mid(ms[0]) - mid(ms[i])).toFixed(2)} | ${ms[i].map(x => x.toFixed(1)).join(' ')} |`);
  const worn = [[], []]; for (let round = 0; round < 3; round++) for (const k of [0, 1]) { await open(level, k ? 'wear' : ''); await p.evaluate(async () => { const g = window.__g; await g.legion?.coming; while (g.sim.cutscene) g.sim.endCutscene(); g.ff(0); g.paused = true; for (let i = 0; i < 30; i++) { g.frame(0.0001); await new Promise(requestAnimationFrame); } }); worn[k].push(await cost(80)); }
  said.push(`| ${level}, its first point | all | ${mid(worn[0]).toFixed(2)} | | ${worn[0].map(x => x.toFixed(1)).join(' ')} |`, `| ${level}, its first point | no-wear | ${mid(worn[1]).toFixed(2)} | ${(mid(worn[0]) - mid(worn[1])).toFixed(2)} | ${worn[1].map(x => x.toFixed(1)).join(' ')} |`); console.log(said.join('\n'));
}
if (time) writeFileSync(`${out}/worth.md`, `# What each part of the picture costs\nMilliseconds to draw one picture ${opt('w', 1280)} across\n\n| Moment | Picture | Drawn in | Saved | Each round |\n| --- | --- | --- | --- | --- |\n${said.join('\n')}\n`);
await close();
