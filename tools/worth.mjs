/** node tools/worth.mjs [--at slaughter:12,gate:20] [--parts wear,contact,blur,depth] [--turn 0.05] [--time] [--w 1280] [--port 5830] [--out shots/worth]: one moment of play as it is, without every one of the parts (src/render/without.ts), and without each alone.
 *  A moment is a level and a point of its route, or for the slaughter a second of the fight; every picture of it shows the same tick. `--turn` also takes one with the camera swinging that many radians a frame, to judge the motion blur.
 *  `--time`, on a graphics card (INFERNO_CARD=1), says what a frame of that moment costs each way, held still, in two rounds so that a machine that warms up favours none. */
import { mkdirSync, writeFileSync } from 'node:fs'; import { openGame, photograph, playTo } from './lab/page.mjs'; import { LEVELS } from '../src/levels/index.ts';
const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf('--' + k); return i < 0 ? d : a[i + 1]; }, out = opt('out', 'shots/worth'), parts = opt('parts', 'wear,contact,blur,depth').split(','), time = a.includes('--time'), turn = +opt('turn', 0), said = []; mkdirSync(out, { recursive: true });
const ways = [['all', ''], ['none', parts.join()], ...(time ? parts.map(p => [`no ${p}`, p]) : [])], { page: p, load, close, errors } = await openGame({ port: +opt('port', 5830), width: +opt('w', 1280) }); p.setDefaultTimeout(900000); await p.addInitScript(() => localStorage.setItem('inferno.quality', 'high'));
for (const [level, n] of opt('at', 'slaughter:12').split(',').map(q => q.split(':'))) {
  const ms = new Map(ways.map(([name]) => [name, []]));
  for (let round = 0; round < (time ? 2 : 1); round++) for (const [name, less] of ways) {
    process.env.INFERNO_ADDRESS = less && `&without=${less}`; await load(level); await p.waitForFunction(() => { const g = window.__g; g.paused = true; g.frame(1 / 60); g.paused = false; return !g.stage.loading; }, null, { timeout: 300000, polling: 500 });
    if (level === 'slaughter') await p.evaluate(async t => { const g = window.__g, s = g.sim; await g.legion?.coming; while (s.cutscene) s.endCutscene(); g.ff(0); const draw = g.post.render; g.post.render = () => {}; for (let k = 0; k < 9000 && s.time < t; k++) { s.player.hp = 100; g.frame(1 / 60); } g.post.render = draw; }, +n);
    else { await p.evaluate(playTo, [+n, false]); const R = LEVELS[level].route, w = R[Math.min(+n + 1, R.length - 1)].p; await p.evaluate(w => { const g = window.__g, q = g.sim.player.p, dx = w.x - q.x, dz = w.z - q.z; g.rail.snap(q, Math.hypot(dx, dz) > .5 ? Math.atan2(-dx, -dz) : g.sim.player.yaw); }, w); }
    const go = (n, turn) => p.evaluate(async ([n, turn]) => { const g = window.__g; g.paused = false; for (let i = 0; i < n; i++) { g.rail.yaw += turn; g.frame(1 / 60); await new Promise(requestAnimationFrame); } g.paused = true; }, [n, turn]);
    const shoot = async kind => { writeFileSync(`${out}/${level}-${n}-${name.replace(' ', '-')}${kind}.png`, await photograph(p, 'png')); console.log(level, n, name, kind, [...new Set(errors)].slice(0, 3).join('\n').slice(0, 1500)); errors.length = 0; };
    await go(4, 0); if (!round) await shoot('');
    if (time) ms.get(name).push(...await p.evaluate(async () => { const g = window.__g, gpu = g.r.backend.device, all = []; g.pace && (g.pace.frame = () => false); for (let k = 0; k < 160; k++) { const t = performance.now(); g.frame(0.0001); if (gpu) await gpu.queue.onSubmittedWorkDone(); if (k > 39) all.push(performance.now() - t); if (k % 8 === 0) await new Promise(requestAnimationFrame); } return all; }));
    if (turn && !round && name.length < 5) { await go(3, turn); await shoot('-turning'); }
  }
  if (time) { const mid = l => l.sort((x, y) => x - y)[l.length >> 1], whole = mid(ms.get('all')); said.push(...ways.map(([name]) => `| ${level} ${n} | ${name} | ${mid(ms.get(name)).toFixed(2)} | ${(whole - mid(ms.get(name))).toFixed(2)} |`)); console.log(said.slice(-ways.length).join('\n')); }
}
if (time) writeFileSync(`${out}/worth.md`, `# What each part of the picture costs\nMilliseconds a frame, held still, ${opt('w', 1280)} across\n\n| Moment | Picture | Frame | Saved |\n| --- | --- | --- | --- |\n${said.join('\n')}\n`);
await close();
