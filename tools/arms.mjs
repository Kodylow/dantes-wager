/** node tools/arms.mjs [--want cord,spear,scourger,ember] [--port 53xx] [--out shots]: strips of the weapons and the demons in the running game. The sim is set up by hand: one foe ahead, one blow, six frames through it. */
import { mkdirSync, writeFileSync } from 'node:fs'; import { openGame, photograph } from './lab/page.mjs';
const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf('--' + k); return i < 0 ? d : a[i + 1]; }, out = opt('out', 'shots'); mkdirSync(out, { recursive: true });
const { page: p, errors: errs, load, close } = await openGame({ port: +opt('port', 5380), width: +opt('w', 640) });
/** Who acts, with what, which move, how far off the foe stands, and the moments of the move to photograph. */
const SHOTS = {
  cord: { arm: 'cord', move: 'haul', d: 5.5, at: [0.12, 0.3, 0.4, 0.55, 0.75, 1] }, lash: { arm: 'cord', move: 'lash1', d: 3.6, at: [0.08, 0.2, 0.28, 0.36, 0.5, 0.7] }, spear: { arm: 'spear', move: 'pelian', d: 3.2, at: [0.1, 0.3, 0.46, 0.52, 0.7, 1] }, thrust: { arm: 'spear', move: 'pierce1', d: 2.6, at: [0.05, 0.15, 0.22, 0.27, 0.4, 0.6] },
  scourger: { foe: 'd1', move: 'crack', d: 4.2, at: [0.1, 0.5, 0.76, 0.88, 1.1, 1.6] }, ember: { foe: 'd2', move: 'brand', d: 5, at: [0.05, 0.3, 0.6, 0.78, 0.95, 1.4] },
};
if (await load('proving')) {
  await p.waitForFunction(() => { const g = window.__g; g.paused = true; g.frame(1 / 60); g.paused = false; return !g.stage.loading; }, null, { timeout: 90000, polling: 200 });
  for (const want of opt('want', 'cord,spear,scourger,ember').split(',')) {
    const S = SHOTS[want]; await p.evaluate(S => {
      const g = window.__g, s = g.sim, P = s.player; for (const e of s.enemies) { e.state = 'dormant'; e.act = null; } while (s.cutscene) s.endCutscene(); P.p = { x: 0, y: 0, z: 3 }; P.yaw = 0; P.vel.x = P.vel.z = 0; P.state = 'ground'; P.act = null; P.weapon = S.arm ?? 'blade';
      const e = s.enemies.find(x => x.id === (S.foe ?? 'a1')); Object.assign(e, { state: 'chase', t: 0, act: null, calm: 0, hp: e.hp || 100, yaw: Math.PI, pain: null }); e.p = { x: 0, y: 0, z: 3 - S.d }; window.__e = e; s.fight.token = 99; g.bot = { think: () => ({ mx: 0, mz: 0, sprint: false, jump: false, attack: false, parry: false, dodge: false, interact: false, sense: false }) }; g.mark(); g.rail.snap(P.p, S.foe ? 0.9 : 1.1);
      for (let i = 0; i < 40; i++) { P.hp = 100; s.fight.token = 99; g.rail.yaw = S.foe ? 0.9 : 1.1; g.frame(1 / 60); if (!e.act) e.p = { x: 0, y: 0, z: 3 - S.d }; }
      if (S.foe) { e.yaw = Math.PI; s.fight.start(e, S.move); } else s.fight.begin(S.move, 0, 0);
    }, S);
    for (const [i, t] of S.at.entries()) {
      await p.evaluate(async ([t, foe]) => { const g = window.__g, P = g.sim.player, who = () => foe ? window.__e.act : P.act; for (let k = 0; k < 200 && who() && who().t < t; k++) { g.sim.fight.token = 99; g.rail.yaw = foe ? 0.9 : 1.1; g.frame(1 / 60); } await new Promise(requestAnimationFrame); }, [t, !!S.foe]);
      writeFileSync(`${out}/arm-${want}-${i}.png`, await photograph(p, 'png'));
    }
    console.log(want, 'done');
  }
}
await close(); if (errs.length) { console.error('ERRORS\n' + [...new Set(errs)].slice(0, 8).join('\n')); process.exit(1); }
