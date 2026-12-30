/** node tools/cloth/see.mjs [--level wood] [--at 20,140,150] [--eye 1.2,1.5,-1.6] [--to 0,1.4,0] [--fov 40] [--w 900] [--port 54xx] [--out shots/cloth] [--suit hawk]
 *  Dante's clothes in the one fight of the Dark Wood, played without being drawn and photographed at the pictures (sixty a second) that are asked for. `--eye` and `--to` are in his own frame, metres, he faces -z; several eyes are parted by a slash. */
import { mkdirSync, writeFileSync } from 'node:fs'; import { openGame, photograph } from '../lab/page.mjs';
const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf('--' + k); return i < 0 ? d : a[i + 1]; }, out = opt('out', 'shots/cloth'), eyes = opt('eye', '1.2,1.5,-1.6/0,1.5,3').split('/').map(e => e.split(',').map(Number)), to = opt('to', '0,1.2,0').split(',').map(Number); mkdirSync(out, { recursive: true });
const { page: p, errors, load, close } = await openGame({ port: +opt('port', 5490), width: +opt('w', 900) });
try { if (await load('gym')) {
  await p.evaluate(async from => {
    const g = window.__g, { LEVELS } = await import('/src/levels/index.ts'), T = await import('/tools/duel/hand.ts'), L = LEVELS[from]; g.r.setAnimationLoop?.(null); g.paused = true; LEVELS.duel = { ...T.staged(L), id: from }; await g.load('duel'); const s = g.sim; while (s.cutscene) s.endCutscene(); const hand = new T.Hand(s); g.ctl.read = () => hand.think(g.rail.yaw);
    document.querySelectorAll('body > :not(#view):not(script)').forEach(e => { if (!e.querySelector?.('#view')) e.style.visibility = 'hidden'; }); let clock = performance.now(); performance.now = () => clock; const draw = g.post.render.bind(g.post); g.post.render = () => {};
    window.__run = n => { for (let i = 0; i < n; i++) { clock += 1000 / 60; g.paused = false; s.player.hp = Math.max(s.player.hp, 60); g.frame(1 / 60 + 1e-7); g.paused = true; } return s.player.act?.id ?? s.player.state; };
    window.__see = (eye, to, fov) => { const P = s.player, c = g.rail?.cam ?? g.cam ?? g.camera, sn = Math.sin(P.yaw), cs = Math.cos(P.yaw), at = q => new c.position.constructor(P.p.x + q[0] * cs + q[2] * sn, P.p.y + q[1], P.p.z - q[0] * sn + q[2] * cs); c.position.copy(at(eye)); c.up.set(0, 1, 0); c.lookAt(at(to)); c.fov = fov; c.updateProjectionMatrix(); c.updateMatrixWorld(true); draw(s, 0); return Object.keys(g).filter(k => /cam|rail/i.test(k)).join(); };
  }, opt('level', 'wood'));
  let n = 0; for (const t of opt('at', '30').split(',').map(Number)) { const act = await p.evaluate(k => window.__run(k), t - n); n = t; for (const [i, e] of eyes.entries()) { const k = await p.evaluate(([e, to, f]) => window.__see(e, to, f), [e, to, +opt('fov', 40)]); const f = `${out}/${t}-${i}.png`; writeFileSync(f, await photograph(p, 'png')); console.log(f, act, k); } }
} } catch (e) { errors.push(String(e.stack ?? e)); }
await close(); if (errors.length) { console.error('ERRORS\n' + [...new Set(errors)].slice(0, 8).join('\n').slice(0, 3000)); process.exit(1); }
