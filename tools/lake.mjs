/** node tools/lake.mjs [--want crack,open,crowd,giant,his,under,knit] [--port 53xx] [--out shots/lake] [--w 960] [--time]: moments of the ice of Cocytus breaking, each staged by the game's own rules in ?level=lake
 *  and photographed from a lens of its own. With --time, or INFERNO_CARD set, it also says what each costs: the same moment drawn forty times. */
import { mkdirSync, writeFileSync } from 'node:fs'; import { openGame } from './lab/page.mjs';
const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf('--' + k); return i < 0 ? d : a[i + 1]; }, out = opt('out', 'shots/lake'); mkdirSync(out, { recursive: true });
const { page: p, errors, load, close } = await openGame({ port: +opt('port', 5391), width: +opt('w', 960) });
/** What is done to it, who stands there, where the lens is and looks (from the middle of the hole), and the seconds after at which it is taken. */
const ACTS = {
  crack: { do: 'ice.strike(C, 3, 0.6); ice.strike({ ...C, x: C.x + 2 }, 2, 0.4)', n: 0, eye: [2.6, 1.5, 3.4], to: [0, 0, -0.6], at: [0.2] },
  open: { do: 'ice.strike(C, 3.6, 1.9)', n: 0, eye: [3.6, 2.4, 4.6], to: [0, 0, 0], at: [0.12, 0.3, 0.6, 1.4, 4] },
  crowd: { do: 'ice.strike(C, 3.9, 1.9)', n: 16, eye: [4.6, 2.6, 5.6], to: [0, 0.4, 0], at: [0.15, 0.4, 0.8, 1.5, 3] },
  giant: { do: 'ice.strike(C, 2.6, 1.9)', n: 1, great: true, eye: [3.6, 1.9, 4.4], to: [0, 0.8, 0], at: [0.4, 0.8, 2] },
  his: { do: 'ice.open(P.p, 1.6)', n: 0, eye: [2.4, 1.6, 3.6], to: [0, 0.2, 0], at: [0.35, 0.8, 1.6], stands: true },
  under: { do: 'ice.strike(C, 3.6, 1.9)', n: 10, eye: [0.4, 3.6, 1.6], to: [0, -0.6, 0], at: [2.2, 4] },
  knit: { do: 'ice.strike(C, 3.6, 1.9)', n: 0, eye: [2.6, 1.9, 3.4], to: [0, 0, 0], at: [11.8, 12.8, 13.8, 15.5] },
};
if (await load('lake')) for (const want of opt('want', Object.keys(ACTS).join(',')).split(',')) {
  const A = ACTS[want]; await p.evaluate(async A => {
    const g = window.__g, s = g.sim, P = s.player, ice = s.ice, C = { x: -24, y: ice.spec.y, z: -94 }, { NO_INPUT } = await import('/src/sim/types.ts'); await g.legion?.coming; g.r.setAnimationLoop?.(null); g.hud.root.style.visibility = 'hidden'; while (s.cutscene) s.endCutscene(); ice.reset(); s.emit?.({ t: 'respawn', p: P.p }); s.horde.step = () => {};
    P.p = A.stands ? { ...C } : { x: C.x + 1.5, y: C.y, z: C.z + 4.4 }; P.yaw = 0; P.vel.x = P.vel.z = 0; P.state = 'ground'; P.act = null; P.hp = 100; g.bot = { think: () => NO_INPUT }; const all = s.enemies.filter(e => e.spawn.kind === (A.great ? 'brute' : 'umbra')); s.enemies.forEach(e => { e.state = 'dormant'; });
    all.slice(0, A.n).forEach((e, i) => { const t = i * 2.4, r = A.great ? 0 : 0.7 * Math.sqrt(i + 1); Object.assign(e, { state: 'chase', t: 0, act: null, hp: e.common ? 36 : 194, lost: [], vy: 0, hurled: 0, still: 0, pain: null }); e.push.x = e.push.z = 0; e.p = { x: C.x + Math.cos(t) * r, y: C.y, z: C.z + Math.sin(t) * r }; e.yaw = Math.atan2(-(P.p.x - e.p.x), -(P.p.z - e.p.z)); e.home = { ...e.p }; });
    window.__cam = () => { const c = g.rail.cam, [x, y, z] = A.eye, [u, v, w] = A.to; g.rail.follow = () => { c.position.set(C.x + x, C.y + y, C.z + z); c.lookAt(C.x + u, C.y + v, C.z + w); c.updateMatrixWorld(); }; }; window.__cam(); g.mark?.(); const draw = g.post.render; window.__draw = draw; g.post.render = () => {};
    for (let i = 0; i < 20; i++) { s.fight.token = 99; for (const e of s.enemies) if (e.home) { e.p.x = e.home.x; e.p.z = e.home.z; } g.frame(1 / 60); } new Function('s', 'ice', 'C', 'P', A.do)(s, ice, C, P); window.__t0 = s.time; g.post.render = draw;
  }, A);
  for (const t of A.at) {
    const q = await p.evaluate(async t => { const g = window.__g, s = g.sim, draw = g.post.render; g.post.render = () => {}; for (let k = 0; k < 2000 && s.time - window.__t0 < t; k++) { s.fight.token = 99; g.frame(1 / 60); if (k % 30 === 29) await new Promise(r => setTimeout(r)); } g.post.render = draw; g.r.info.reset?.(); g.frame(1 / 60); /* at once: a WebGPU canvas is empty again by the time a screenshot is taken */ const url = g.r.domElement.toDataURL('image/png'); await new Promise(requestAnimationFrame); const r = g.r.info.render; return { url, open: s.ice.openNow, draws: r.drawCalls ?? r.calls, tris: Math.round(r.triangles / 1e3) + 'k' }; }, t);
    writeFileSync(`${out}/${want}-${t}.png`, Buffer.from(q.url.split(',')[1], 'base64')); delete q.url; console.log(want, t, JSON.stringify(q));
    if ((process.env.INFERNO_CARD || a.includes('--time')) && t === A.at[Math.floor(A.at.length / 2)]) console.log(want, 'ms a frame, drawn and done:', await p.evaluate(async () => { const g = window.__g, q = g.r.backend.device?.queue, all = []; g.paused = true; for (let k = 0; k < 44; k++) { const t = performance.now(); g.frame(0); if (q) await q.onSubmittedWorkDone(); else await new Promise(requestAnimationFrame); if (k > 3) all.push(performance.now() - t); } g.paused = false; all.sort((a, b) => a - b); return `middle ${all[20].toFixed(1)}, slow ${all[36].toFixed(1)}`; }));
  }
}
await close(); if (errors.length) { console.error('ERRORS\n' + [...new Set(errors)].slice(0, 8).join('\n').slice(0, 3000)); process.exit(1); }
