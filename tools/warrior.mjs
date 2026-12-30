/** node tools/warrior.mjs [--want hurl,follow,hook,mill,star] [--port 53xx] [--out shots] [--w 960] [--film 1] [--bare 1] [--from 0,1] [--side 0.9] [--at 0.5,1] [--len 5]: Dante's three weapons in the running game. A row of men is stood before him, a hand presses the buttons at set times, and the game is photographed. With --bare the men can bear more, no streak grows and nothing is written on the picture: it is the blows that are looked at. With --film every frame is kept at 30 a second, for ffmpeg. */
import { mkdirSync, writeFileSync } from 'node:fs'; import { openGame, photograph } from './lab/page.mjs';
const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf('--' + k); return i < 0 ? d : a[i + 1]; }, out = opt('out', 'shots'); mkdirSync(out, { recursive: true });
const { page: p, errors, load, close } = await openGame({ port: +opt('port', 5381), width: +opt('w', 960) });
/** `men`: [ahead, aside] in metres. `keys`: [from, to, button]. `at`: seconds to photograph. `side`: how far round the lens stands. */
const LINE = [[4, 0], [5.6, 0.2], [7.4, -0.15], [9.5, 0.1], [7, 2.6], [8, -2.4]], RING = [0, 1, 2, 3, 4, 5, 6].map(i => { const t = i * 2 * Math.PI / 7; return [Math.cos(t) * 3, Math.sin(t) * 3]; });
const CROWD = [[3.2, 0], [3.8, 1.8], [3.6, -1.9], [5.4, 0.5], [1, 3.6], [0.6, -3.4], [-3, 0.6]];
/** So many of them, all round and row behind row, that he has somebody to kill from the first circle to the slam. */
const HORDE = Array.from({ length: 34 }, (_, i) => { const t = i * 2.4, r = 2.7 + i * 0.2; return [Math.cos(t) * r, Math.sin(t) * r]; });
const SHOTS = {
  horde: { arm: 'chain', frail: true, men: HORDE, combo: ['attack', 'attack', 'attack', 'heavy', 'heavy'], at: [0.6, 1, 1.6, 2.4, 3, 3.6, 4, 4.4], side: 0.7, len: 5.6 }, // --level slaughter
  hurl: { arm: 'spear', men: LINE, keys: [[0, 0.6, 'parry'], [0.2, 0.3, 'attack'], [1.5, 2.1, 'parry'], [1.7, 1.8, 'attack']], at: [0.3, 0.44, 0.52, 0.62, 0.8, 1.4, 1.95, 2.1], side: 0.9, len: 3 },
  aim: { arm: 'spear', men: LINE, keys: [[0, 0.6, 'parry'], [0.2, 0.8, 'attack']], at: [0.64, 0.7, 0.75, 0.85], side: 0.35, len: 1.8 },
  aura: { arm: 'blade', men: RING, streak: 25, keys: [[0.1, 0.16, 'attack'], [0.5, 0.56, 'attack'], [0.9, 0.96, 'heavy']], at: [0.3, 1, 1.6], side: 0.1, len: 2 },
  follow: { arm: 'spear', men: [[9, 0, 'big']], keys: [[0, 0.6, 'parry'], [0.2, 0.3, 'attack'], [0.9, 1.5, 'parry'], [1.1, 1.2, 'heavy']], at: [0.6, 1, 1.14, 1.2, 1.28, 1.36, 1.5, 1.7], side: 0.9, len: 2.6 },
  pierce: { arm: 'spear', men: LINE, keys: [[0.1, 0.16, 'attack'], [0.5, 0.56, 'attack'], [0.95, 1, 'heavy']], at: [0.2, 0.34, 0.5, 0.65, 0.8, 1.2, 1.4], side: 1.1, len: 2.4 },
  phalanx: { arm: 'spear', frail: true, men: HORDE, combo: ['attack', 'heavy', 'attack', 'attack', 'heavy', 'attack', 'attack', 'heavy', 'cast', 'cast', 'heavy', 'cast', 'chase', 'attack', 'heavy'], at: [0.6, 1.2, 1.8, 2.4, 3, 3.6, 4.2, 4.8, 5.4, 6], side: 0.7, len: 11 }, // --level slaughter
  chiron: { arm: 'spear', men: CROWD, combo: ['attack', 'heavy', 'attack', 'attack', 'heavy', 'attack', 'attack', 'heavy', 'cast', 'cast', 'cast', 'chase', 'attack', 'heavy'], at: Array.from({ length: 48 }, (_, i) => i / 10), side: 1.1, len: 10 },
  hook: { arm: 'chain', men: [[8, 0], [9, 1], [9, -1.1]], keys: [[0, 0.6, 'parry'], [0.2, 0.3, 'attack'], [1, 1.06, 'heavy']], at: [0.3, 0.44, 0.56, 0.7, 0.85, 1.1, 1.6], side: 1.1, len: 3 },
  mill: { arm: 'chain', men: RING, keys: [[0.1, 0.16, 'attack'], [0.55, 0.6, 'attack'], [1, 1.06, 'heavy']], at: [0.35, 0.55, 0.85, 1.4, 1.6, 1.75, 2, 2.15, 2.4], side: 0.6, len: 3.4 },
  gate: { arm: 'chain', men: CROWD, combo: ['attack', 'attack', 'attack', 'heavy', 'heavy'], at: [0.2, 0.35, 0.5, 0.65, 0.8, 0.95, 1.1, 1.3, 1.5, 1.7, 1.9, 2.1, 2.3, 2.5, 2.7, 2.9, 3.1, 3.3, 3.5, 3.7, 3.9, 4.1, 4.4, 4.8], side: 0.9, len: 5.6 },
  peel: { arm: 'chain', men: [[4.8, 0, 'big'], [3, 1.6], [4, -2]], combo: ['heavy'], at: [0.2, 0.3, 0.4, 0.5, 0.55, 0.6, 0.7, 0.9, 1.1, 1.4], side: 0.7, len: 2 },
  noose: { arm: 'chain', men: [[5, 0], [5.4, 1.4], [5.6, -1.6]], keys: [[0.1, 0.16, 'attack'], [0.5, 0.56, 'heavy']], at: [0.8, 0.9, 1, 1.15, 1.3], side: 0.9, len: 2 },
  star: { arm: 'blade', men: RING, lines: ['chain:strike', 'blade:strike', 'chain:strike', 'blade:strike', 'spear:far', 'blade:strike', 'spear:far', 'blade:strong', 'spear:far'], keys: [[0.2, 0.26, 'heavy']], at: [0.15, 0.5, 0.7, 0.8, 0.95, 1.2, 1.6], side: 0.5, len: 2 },
};
if (await load(opt('level', 'proving'))) {
  await p.waitForFunction(() => { const g = window.__g; g.paused = true; g.frame(1 / 60); g.paused = false; return !g.stage.loading; }, null, { timeout: 180000, polling: 300 });
  await p.evaluate(bare => { const g = window.__g; window.__draw = g.steady.during.bind(g.steady); g.ff(0); const st = document.createElement('style'); st.textContent = bare ? '#ui { display: none !important }' : '#ui > :is(.hint, .obj, .lesson) { display: none !important }'; document.head.append(st); }, !!opt('bare', ''));
  for (const want of opt('want', 'hurl,follow,pierce,hook,mill,noose,star').split(',')) {
    const O = opt('from', '0,1').split(',').map(Number), S = { ...SHOTS[want], ox: O[0], oz: O[1], ...(opt('side', '') ? { side: +opt('side') } : {}), ...(opt('len', '') ? { len: +opt('len') } : {}), ...(opt('at', '') ? { at: opt('at').split(',').map(Number) } : {}), fov: +opt('fov', opt('film', '') ? 50 : 0), bare: !!opt('bare', '') };
    await p.evaluate(async S => {
      window.__hero = (await import('/src/sim/combat/moves.ts')).heroMove; S.n = 0;
      const g = window.__g, s = g.sim, P = s.player; while (s.cutscene) s.endCutscene(); s.warrior.reset(); s.events.length = 0; P.act = null; P.move = null; P.state = 'ground'; P.t = 0; P.p = { x: S.ox, y: 0, z: S.oz }; P.vel = { x: 0, y: 0, z: 0 }; P.yaw = 0; P.weapon = S.arm; P.lock = null; P.hp = 100; s.gaze = 0;
      const pool = window.__pool ??= s.enemies.filter(e => e.spawn.kind === 'umbra'); for (const e of s.enemies) if (!pool.includes(e)) { e.state = 'dormant'; } pool.forEach((e, i) => { if (i >= S.men.length) { e.state = 'dormant'; e.act = null; e.p = { x: 40, y: -30, z: 40 }; } });
      S.men.length = Math.min(S.men.length, pool.length); S.men.forEach(([f, x, big], i) => { const e = pool[i]; Object.assign(e, { state: 'chase', t: 0, act: null, calm: 0, hp: S.frail ? 16 + i * 17 % 48 : S.bare ? 160 : big ? 100 : 34, yaw: Math.PI, pain: null, common: !big }); e.p = { x: S.ox + x, y: 0, z: S.oz - f }; });
      s.warrior.canto.clear(); if (S.lines) { s.warrior.canto.lines = [...S.lines]; s.warrior.canto.t = 3; }
      window.__s = S; window.__t0 = null; g.bot = { think: () => { const t = s.time - (window.__t0 ?? s.time), i = { mx: 0, mz: 0, sprint: false }; s.fight.token = 99; P.hp = 100; if (S.bare) { P.streak.n = 0; P.streak.tier = 0; } if (window.__t0 !== null) { for (const [a, b, k] of S.keys ?? []) if (t >= a && t < b) i[k] = true; const C = S.combo, A = P.act; /* the next press just before the blow lets him */ if (S.down && A !== S.was) { S.down = false; S.n++; S.idle = 0; } S.idle = A || P.state === 'air' ? 0 : (S.idle ?? 0) + 1; const w = C?.[S.n], far = { cast: 'attack', chase: 'heavy' }[w];
        if (w && t > 0.1) { if (far) { /* from behind the guard: thrown, called home, or gone after */ if (S.from ??= A && A.t < 0.3 ? 0 : t) { i.parry = true; const q = t - S.from; if (q > 0.24 && q < 0.32) i[far] = true; if (q > 0.36 || q > 0.3 && P.act !== A) { S.from = 0; S.n++; S.idle = 0; } } } else if (S.down || (S.n ? A && A.t > window.__hero(A.id)[w === 'heavy' ? 'heavy' : 'light'] - 0.08 || S.idle > 8 : !A)) { /* pressed until it is taken */ i[w] = s.tick % 6 < 3; if (!S.down) { S.down = true; S.was = A; } } } } return i; } };
      if (S.fov) g.rail.opts.fov = S.fov; g.steady.during = () => {}; for (let k = 0; k < 420; k++) { P.p = { x: S.ox, y: 0, z: S.oz }; if (S.streak) Object.assign(P.streak, { n: S.streak, t: 9, tier: 3 }); if (S.lines) s.warrior.canto.t = 3; S.men.forEach(([f, x], i) => { const e = window.__pool[i]; e.p = { x: S.ox + x, y: 0, z: S.oz - f }; e.yaw = Math.atan2(x, -f) + Math.PI; e.state = 'chase'; e.act = null; }); g.rail.yaw = S.side; g.frame(1 / 60); } window.__t0 = s.time;
    }, S);
    const times = opt('film', '') ? Array.from({ length: Math.round(S.len * +opt('fps', 30)) }, (_, i) => i / +opt('fps', 30)) : S.at;
    for (const [i, t] of times.entries()) {
      const info = await p.evaluate(async ([t, side]) => { const g = window.__g, s = g.sim; g.steady.during = () => {}; for (let n = 0; n < 900 && s.time < window.__t0 + t - 1e-6; n++) { g.rail.yaw = side; g.frame(1 / 60); } g.steady.during = window.__draw; g.frame(0.0001); await new Promise(requestAnimationFrame); return { t, act: s.player.act?.id ?? s.player.state, spear: s.warrior.spear.phase, chain: s.warrior.chain.phase, lines: s.warrior.canto.lines.length, men: window.__pool.slice(0, window.__s.men.length).map(e => e.state + ':' + Math.round(e.hp)).join(' ') }; }, [t, S.side]);
      const f = `${out}/${want}-${String(i).padStart(3, '0')}.jpg`; writeFileSync(f, opt('film', '') ? Buffer.from((await p.evaluate(() => { const g = window.__g; g.frame(0.0001); return g.r.domElement.toDataURL('image/jpeg', 0.94); })).split(',')[1], 'base64') : await photograph(p)); if (!opt('film', '')) console.log(f, JSON.stringify(info));
    }
  }
}
if (errors.length) console.log([...new Set(errors)].slice(0, 8).join('\n')); await close();
