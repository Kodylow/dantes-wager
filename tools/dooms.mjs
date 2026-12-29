/** node tools/dooms.mjs [--want wind,fire,water,earth,ice,whirl,bolt] [--level slaughter] [--n 24] [--port 53xx] [--out shots] [--w 960]: each wrath of God falling on a crowd in the running game, a strip of moments of each. `whirl` is the wind over fire, `bolt` the wind over the wet. With INFERNO_CARD set, or --time, it also says what a frame costs while each is at its height: the same moment drawn forty times, each waited for until the card has done with it. */
import { mkdirSync, writeFileSync } from 'node:fs'; import { openGame, photograph } from './lab/page.mjs';
const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf('--' + k); return i < 0 ? d : a[i + 1]; }, out = opt('out', 'shots'); mkdirSync(out, { recursive: true });
const { page: p, errors: errs, load, close } = await openGame({ port: +opt('port', 5381), width: +opt('w', 960) });
/** Seconds after the button, in the game's own time. */
const AT = { wind: [0.3, 0.44, 0.56, 0.8, 1.15], fire: [0.3, 0.5, 0.75, 1.1, 1.7], water: [0.3, 0.6, 0.95, 1.5, 2.1], earth: [0.3, 0.55, 1, 1.38, 1.6], ice: [0.3, 0.8, 1.1, 1.3, 1.7], whirl: [0.6, 1, 1.6, 2.4, 3.4, 4.6, 5.3], bolt: [0.45, 0.56, 0.62, 0.72, 0.85, 1.1, 1.5] };
if (await load(opt('level', 'slaughter'))) {
  await p.waitForFunction(() => { const g = window.__g; g.paused = true; g.frame(1 / 60); g.paused = false; return !g.stage.loading; }, null, { timeout: 120000, polling: 200 });
  for (const want of opt('want', 'wind,fire,water,earth,ice,whirl,bolt').split(',')) {
    await p.evaluate(([ask, N]) => {
      const want = ask === 'whirl' || ask === 'bolt' ? 'wind' : ask;
      const g = window.__g, s = g.sim, P = s.player; while (s.cutscene) s.endCutscene(); s.level.gifts = { ...s.level.gifts, wrath: want, grace: 100 }; s.arsenal.grace.have = 100; s.rites.dooms.kind = () => want; s.rites.dooms.reset(); for (const b of s.matter.bodies) b.m = 0; s.matter.gust = () => {};
      P.p = { x: 0.5, y: 0, z: 5 }; P.yaw = 0; P.vel.x = P.vel.z = 0; P.state = 'ground'; P.act = null; P.hp = 100; P.ire = 50; for (const w of s.matter.wells) w.m = 0; P.weapon = 'blade'; P.lock = null; g.bot = { think: () => ({ mx: 0, mz: 0, sprint: false, jump: false, attack: false, parry: false, dodge: false, interact: false, sense: false, look: 0, judge: window.__call }) }; window.__call = false;
      s.enemies.forEach((e, i) => { if (i >= N) { e.state = 'dormant'; return; } const row = Math.floor(i / 6), k = i % 6 - 2.5; Object.assign(e, { state: 'chase', t: 0, act: null, calm: 0, hp: e.common ? 36 : 194, poise: 150, lost: [], yaw: Math.PI, pain: null, still: 0, vy: 0, hurled: 0, lifted: 0, spared: false }); e.push.x = e.push.z = 0; e.p = { x: k * 1.6 + (row % 2) * 0.7, y: 0, z: 0.5 - row * 1.8 }; e.home = { ...e.p }; s.arsenal.ails.delete(e.id); }); g.mark(); g.rail.snap(P.p, 0);
      for (let i = 0; i < 40; i++) { s.fight.token = 99; for (const e of s.enemies) if (e.home && !e.act) { e.p.x = e.home.x; e.p.z = e.home.z; } g.rail.yaw = 0.25; g.frame(1 / 60); } if (ask === 'whirl') s.matter.spawn('fire', 2, { x: 0.5, y: 0.1, z: -4 }); if (ask === 'bolt') for (const e of s.enemies) if (e.state !== 'dormant') s.arsenal.cling(e.id, 'water', 1); window.__call = true; window.__t0 = s.time;
    }, [want, +opt('n', 24)]);
    for (const [i, t] of AT[want].entries()) {
      await p.evaluate(async t => { const g = window.__g, s = g.sim; for (let k = 0; k < 400 && s.time - window.__t0 < t; k++) { s.fight.token = 99; g.frame(1 / 60); if (s.player.state === 'ask') window.__call = false; } await new Promise(requestAnimationFrame); }, t);
      if ((process.env.INFERNO_CARD || a.includes('--time')) && i === Math.floor(AT[want].length / 2)) console.log(want, 'ms a frame, drawn and done:', await p.evaluate(async () => { const g = window.__g, q = g.r.backend.device?.queue, all = []; g.paused = true; for (let k = 0; k < 44; k++) { const t = performance.now(); g.frame(0); if (q) await q.onSubmittedWorkDone(); else await new Promise(requestAnimationFrame); if (k > 3) all.push(performance.now() - t); } g.paused = false; all.sort((a, b) => a - b); return `middle ${all[20].toFixed(1)}, slow ${all[36].toFixed(1)}`; }));
      writeFileSync(`${out}/doom-${want}-${i}.png`, await photograph(p, 'png'));
    }
    console.log(want, await p.evaluate(() => { const r = window.__g.r.info.render; return `${r.drawCalls ?? r.calls} draws ${Math.round(r.triangles / 1e3)}k`; }));
  }
}
await close(); if (errs.length) { console.error('ERRORS\n' + [...new Set(errs)].slice(0, 8).join('\n')); process.exit(1); }
