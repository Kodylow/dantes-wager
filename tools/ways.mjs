/** node tools/ways.mjs storm [--fps 30] [--w 960] [--dry] [--from S] [--port 5495] [--out shots/ways]
 *  Films a new way to move where it is won: the real level, the game's own camera, and hands that know what they want. Each scene says where he stands, and then every tick what is pressed. Not a test: tests/air.test.ts and tests/soar.test.ts are.
 *  `--dry` draws nothing and prints where he is, to get the timing right in seconds instead of minutes. */
import { mkdirSync, writeFileSync } from 'node:fs'; import { spawn, spawnSync } from 'node:child_process'; import { openGame } from './lab/page.mjs';
const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf('--' + k); return i < 0 ? d : a[i + 1]; }, dry = a.includes('--dry'), fps = +opt('fps', 30), out = opt('out', 'shots/ways'), want = a[0] && !a[0].startsWith('--') ? a[0].split(',') : ['storm'];
const { page, errors, load, close } = await openGame({ port: +opt('port', 5495), width: +opt('w', 960), webgpu: !!process.env.INFERNO_CARD }); mkdirSync(out, { recursive: true });
const LEVEL = { storm: 'lust', walls: 'lust', leap: 'wood', dash: 'wood', verge: 'wood', chain: 'styx', rout: 'styx', hail: 'styx', heads: 'styx', wheel: 'malebolge', flame: 'heresy', slide: 'malebolge', glass: 'cocytus' };
for (const id of want) {
  if (!await load(LEVEL[id])) break;
  if (opt('tune')) await page.evaluate(t => { window.__tune = t; }, JSON.parse(opt('tune')));
  await page.evaluate(async id => {
    const g = window.__g, s = g.sim, P = s.player, { NO_INPUT } = await import('/src/sim/types.ts'), { Bot, EXPERT } = await import('/src/bot/bot.ts'), G = await import('/src/levels/lust/gale.ts'); g.paused = true; await g.legion?.coming;
    for (let i = 0; i < 90; i++) { if (s.cutscene) s.endCutscene(); s.step(NO_INPUT); }
    const put = (p, yaw) => { Object.assign(P.p, p); P.p.y += 0.05; P.yaw = yaw; P.vel.x = P.vel.y = P.vel.z = 0; s.set('air'); for (let i = 0; i < 40; i++) s.step(NO_INPUT); }, rad = Math.PI / 180, F = s.flight, NO = { ...NO_INPUT };
    // Leaning, said from where he lies: right and up.
    const lean = (r, u = 0) => { const f = F.air.frame(F.s, P.yaw), h = Math.hypot(f.t.x, f.t.z) || 1; return { mx: f.r.x * r + f.t.x / h * u, mz: f.r.z * r + f.t.z / h * u }; };
    s.ways.add('leap'); s.ways.add('walls'); s.ways.add('storm'); let flew = -1, fell = -1, bot = null; const wind = s.level.streams.map(q => q.id); s.off?.delete?.('ascent'); s.off?.delete?.('heart');
    if (id === 'storm') {
      put(G.on(G.ISLES.dido, 6.5), G.ISLES.dido.deg * rad); const e = s.enemies.find(q => q.id === 'keep-c3'), d = G.ISLES.dido.deg * rad; for (const q of s.enemies) if (q.spawn.group === 'dido') { q.state = 'dead'; q.hp = 0; q.p.y -= 90; }
      window.__hands = () => {
        const t = s.time - window.__t0; if (P.state === 'fly' && flew < 0) flew = t; if (P.state === 'air' && P.air.stoop && fell < 0) fell = t; const f = flew < 0 ? -1 : t - flew;
        if (fell >= 0 && P.state !== 'air') { bot ??= new Bot(s, EXPERT, 3); const o = bot.think(); return o; }
        if (P.state === 'ground' && flew < 0) { const l = Math.hypot(Math.sin(d), Math.cos(d)); return { ...NO, mx: t < 0.5 ? 0 : -Math.sin(d) / l, mz: t < 0.5 ? 0 : -Math.cos(d) / l, sprint: t > 0.5, jump: t > 1.15 && Math.round(t * 60) % 6 < 2 }; }
        if (P.state === 'fly') {
          const near = Math.hypot(e.p.x - P.p.x, e.p.z - P.p.z); if (near < 15) return { ...NO, ...lean(0), attack: Math.round(t * 60) % 6 < 2 };
          if (f < 1) return { ...NO, ...lean(0) }; if (f < 1.7) return { ...NO, ...lean(0.9, 0.5) }; if (f < 2.35) return { ...NO, ...lean(-1) }; if (f < 2.42) return { ...NO, ...lean(-1), dodge: true }; if (f < 3.1) return { ...NO, ...lean(0) };
          return { ...NO, ...lean(0.3, 0.2), sprint: true };
        }
        return { ...NO };
      };
    }
    if (id === 'walls') { // Up from among the crown's foes: a run up the pulpit, a kick off it, a second leap to the stone that floats across; then down on them.
      const T0 = s.level.triggers.find(q => q.id === 'cp-crown'), w = s.level.route[99].p; put({ x: 8, y: w.y, z: w.z }, 0); for (const q of T0.actions) if (q.do === 'switch' || q.do === 'spawn') s.act(q);
      let d = 4.8996, wt = 0, air = 0, was = false, off = -1, up = 0, last = 0, was2 = '', kicked = false; const T = window.__tune ?? {}, go = (o = {}) => ({ ...NO, mx: Math.sin(d), mz: Math.cos(d), sprint: true, ...o });
      window.__hands = () => {
        const t = s.time - window.__t0, W = P.air.wall; if (P.air.soar === 'kick' && last !== 'kick') d = Math.atan2(P.vel.x, P.vel.z); last = P.air.soar; if (W && !was) wt = s.tick; if (P.state !== 'air' || W) air = s.tick; else if (P.air.soar === 'kick' && was2 !== 'kick') { air = s.tick; kicked = true; } was2 = P.air.soar; was = !!W;
        if (bot) return bot.think(); if (P.plunge) up = 3; if (up === 3 && P.state !== 'air') { bot = new Bot(s, EXPERT, 3); return bot.think(); }
        if (up) { // a breath at the edge, then over it, with the sword
          const foes = s.enemies.filter(q => q.state !== 'dead' && q.p.y < 8), e = foes.sort((a, b) => Math.hypot(a.p.x - P.p.x, a.p.z - P.p.z) - Math.hypot(b.p.x - P.p.x, b.p.z - P.p.z))[0]; if (!e) return { ...NO }; const x = e.p.x - P.p.x, z = e.p.z - P.p.z, l = Math.hypot(x, z) || 1;
          if (P.state === 'ground' && t - off < (T.wait ?? 0.35)) return { ...NO }; const o = { ...NO, mx: x / l, mz: z / l, sprint: l > 3, jump: false }; if (P.state === 'air' && P.vel.y < -4 && l < (T.near ?? 4)) o.attack = Math.round(t * 60) % 6 < 2; return o;
        }
        if (P.state === 'ground' && P.p.y > 12) { up = 1; off = t; return { ...NO }; }
        if (t < 0.5) return { ...NO }; if (W) { d = Math.atan2(-W.nx, -W.nz); return go({ jump: s.tick - wt >= (T.kick ?? 27) && s.tick - wt < (T.kick ?? 27) + 4 }); }
        if (P.state === 'ground') return go({ jump: t > (T.go ?? 1.52) && t < (T.go ?? 1.52) + 0.09 }); const a = s.tick - air, l = kicked ? T.l2 ?? 16 : T.l1 ?? 18; if (P.state === 'air') return go({ jump: a >= l && a < l + 6 || a >= l + 12 && (a - l) % 8 < 4 }); return go();
      };
    }
    if (id === 'leap' || id === 'dash' || id === 'verge') { // Up to the lip, a look down, and over; `dash`: at a run, and still running at the bottom; `verge`: a drop with nothing under it.
      const T = window.__tune ?? {}, { brink } = await import('/src/sim/offer.ts'), l = s.level.leaps[T.n ?? 0], b = brink((x, z, y) => s.world.ground(x, z, y), l), back = T.back ?? (id === 'verge' ? 0 : 3.6), d = b.dir, q = id === 'verge' ? { x: -d.z, z: d.x } : d; for (const e of s.enemies) { e.state = 'dead'; e.hp = 0; e.p.y -= 90; }
      for (const t of s.level.triggers) s.fired.add(t.id); put({ x: b.p.x - q.x * back - (id === 'verge' ? d.x * 2.6 : 0), y: b.p.y, z: b.p.z - q.z * back - (id === 'verge' ? d.z * 2.6 : 0) }, Math.atan2(-q.x, -q.z)); g.rail.snap(P.p, P.yaw); let at = -1;
      window.__hands = () => {
        const t = s.time - window.__t0, go = { ...NO, mx: q.x, mz: q.z }; if (id === 'verge') return t > 0.4 && t < 3 && !s.verge && P.state === 'ground' && s.world.ground(P.p.x + q.x * 0.6, P.p.z + q.z * 0.6, P.p.y + 0.4) ? { ...go, mx: q.x * 0.4, mz: q.z * 0.4 } : { ...NO };
        if (id === 'dash') return t < 0.5 ? { ...NO } : { ...go, sprint: true, jump: P.state === 'ground' && !!s.brink?.ready && !P.tumble && Math.round(t * 60) % 6 < 2 };
        if (P.state === 'ground' && at < 0 && t > 0.4 && t < 1.9) { const x = b.p.x - d.x * 0.35 - P.p.x, z = b.p.z - d.z * 0.35 - P.p.z, l = Math.hypot(x, z); return l > 0.25 ? { ...NO, mx: x / l * 0.5, mz: z / l * 0.5 } : { ...NO }; }
        if (P.state === 'dive') at = t; if (P.nest > (T.lie ?? 1)) return go; if (t > 3.6 && at < 0) return { ...NO, jump: Math.round(t * 60) % 6 < 2 }; return at > 0 && P.state !== 'dive' && t - at < 1.6 ? { ...go, mx: d.x * 0.5, mz: d.z * 0.5 } : { ...NO };
      };
    }
    if (id === 'chain' || id === 'rout' || id === 'hail') { // Round the four rings over the court, and down from the last into the middle of it. `rout`: with the thousand in it. `hail`: into them like a stone, and up again.
      const R = s.level.rings, C = R.reduce((q, r) => ({ x: q.x + r.p.x / 4, z: q.z + r.p.z / 4 }), { x: 0, z: 0 }), hail = id === 'hail', rout = id === 'rout' || hail; s.ways.add('chain'); if (hail) s.ways.add('hail'); let hit = -1; for (const t of s.level.triggers) s.fired.add(t.id); if (rout) { s.seenScenes.add('styx.refused'); s.fired.delete('furies'); } for (const e of s.enemies) if (!rout || !e.common) { e.state = 'dead'; e.hp = 0; e.p.y -= 90; }
      put({ x: C.x - 7, y: 3, z: C.z + 15 }, 0); g.rail.snap(P.p, P.yaw); let n = 0, on = false, off = 0, d = { x: 0, z: -1 }, bot = null; const order = hail ? [3, 0] : rout ? [3, 0, 1, 2, 3, 0, 1] : [3, 0, 1, 2], T0 = window.__tune?.t0 ?? 1.2;
      window.__hands = () => {
        const t = s.time - window.__t0, W = P.air.swing, to = n < order.length ? R[order[n]] : null, a = to ? to.p : C, x = a.x - P.p.x, z = a.z - P.p.z, l = Math.hypot(x, z) || 1, go = { ...NO, mx: x / l, mz: z / l };
        if (t < (rout ? T0 : 0.4)) return { ...NO }; if (hail && n >= order.length && !W && P.state !== 'air' && hit < 0) hit = t; if (hail && hit >= 0 && t - hit < 0.12) return { ...NO, mx: 0.8, mz: -0.6 }; if (hail && hit >= 0 && t - hit < 0.2) return { ...NO, mx: 0.8, mz: -0.6, jump: true }; if (n >= order.length && P.state !== 'air') { if (!rout) return { ...NO }; bot ??= new Bot(s, EXPERT, 3); return bot.think(); }
        if (W) { // He holds the way he came in on, and leans round to the next as he rises.
          if (!on) { on = true; n++; const h = Math.hypot(P.vel.x, P.vel.z) || 1; d = { x: P.vel.x / h, z: P.vel.z / h }; } const on1 = P.vel.x * d.x + P.vel.z * d.z > 2; if (W.t > 0.35 && P.vel.y > 5 && on1) off = 5; return { ...NO, mx: d.x, mz: d.z, hand: off-- <= 0 };
        }
        on = false; if (P.state === 'ground') return { ...go, sprint: true, jump: l < 9 }; if (n >= order.length) return hail && hit < 0 ? { ...go, attack: P.vel.y < 0 && Math.round(t * 60) % 6 < 2 } : { ...go, attack: P.vel.y < 0 && Math.round(t * 60) % 6 < 2 }; return { ...go, sprint: true, jump: P.t < 0.25, hand: P.t > 0.3 && s.swing.at === to };
      };
    }
    if (id === 'glass') { // Over the lake in two long curves, a stop on the sword, on again, through the ice, and up under four of them.
      const T = window.__tune ?? {}; s.ways.add('glass'); s.arsenal.grace.have = 0; for (const t of s.level.triggers) s.fired.add(t.id); for (const e of s.enemies) { e.state = 'dead'; e.hp = 0; e.p.y -= 90; } const a = (T.a ?? 270) * rad, f = { x: -Math.sin(a), z: -Math.cos(a) }, O = { x: T.x ?? -45, z: T.z ?? 90 }, spot = (m, w) => ({ x: O.x + f.x * m - f.z * w, y: -34, z: O.z + f.z * m + f.x * w }); let bot = null, gone = false, been = false;
      s.enemies.filter(e => e.spawn.kind === 'umbra' && !e.common).slice(0, 5).forEach((e, i) => { e.state = 'idle'; e.hp = 60; e.p = spot(T.far ?? 56, 0); const [m, w] = [[0, 0], [1.3, 0.8], [0.7, -1.3], [5.5, 2.5], [6, -2]][i]; e.p = spot((T.far ?? 56) + m, w); e.yaw = a; e.spawn = { ...e.spawn, group: 'lake', p: { ...e.p }, dormant: false }; });
      put(spot(0, 0), a); g.rail.snap(P.p, P.yaw);
      window.__hands = () => {
        const t = s.time - window.__t0; if (t < 0.6) return { ...NO }; if (bot) return bot.think(); const m = (P.p.x - O.x) * f.x + (P.p.z - O.z) * f.z, w = -(P.p.x - O.x) * f.z + (P.p.z - O.z) * f.x, to = (T.far ?? 56) - m, sway = t < 4.2 ? Math.sin((t - 0.6) * 1.9) * 0.9 : -w * 0.35, l = Math.hypot(1, sway), go = { ...NO, mx: (f.x - f.z * sway) / l, mz: (f.z + f.x * sway) / l, sprint: true };
        if (P.air.under) { been = true; return { ...go, jump: to < 0.4 }; } if (been && P.state === 'ground') { bot = new Bot(s, EXPERT, 3); return bot.think(); } if (been) return { ...NO, attack: P.vel.y < -2 && s.tick % 6 < 2 };
        return { ...go, dodge: P.skate && to < 14.2 && s.tick % 6 < 2 };
      };
    }
    if (id === 'slide') { // Down the ruin that sidelong slopes (23.137), through those who come up it, and off it by a leap.
      s.ways.add('slide'); s.arsenal.grace.have = 0; for (const t of s.level.triggers) s.fired.add(t.id); for (const e of s.enemies) { e.state = 'dead'; e.hp = 0; e.p.y -= 90; } for (const m of s.movers) if (/^ruin/.test(m.id ?? m.m?.id ?? '')) { s.off.add(m.id ?? m.m.id); s.world.enable(m.solid ?? m.m.solid, false); m.on = false; m.c.y = m.prev.y = -900; }
      const R = window.__ruin = s.level.solids.filter(q => Math.abs(q.c.z + 241.5) < 0.1 && Math.abs(q.h.x - 0.6) < 1e-6).sort((a, b) => a.c.x - b.c.x), top = R[0], foot = R.at(-1), y = q => q.c.y + q.h.y; let bot = null;
      s.enemies.filter(e => e.spawn.kind === 'umbra' && !e.common && !e.id.startsWith('fawn')).slice(0, 5).forEach((e, i) => { const q = R[Math.min(R.length - 1, 7 + i * 3)]; e.state = 'idle'; e.hp = 60; e.p = { x: q.c.x, y: y(q), z: -241.5 + [-0.4, 0.7, -0.9, 0.3, 0][i] }; e.yaw = -90 * rad; e.spawn = { ...e.spawn, group: 'ruin', p: { ...e.p }, dormant: false }; });
      put({ x: top.c.x - 5, y: y(top) + 0.2, z: -241.8 }, -90 * rad); g.rail.snap(P.p, P.yaw); let went = false;
      window.__hands = () => { const t = s.time - window.__t0; if (t < 0.8) return { ...NO }; if (bot) return bot.think(); const go = { ...NO, mx: 1, mz: 0.12 * Math.sin(t * 2.2) }; if (P.air.slide) { went = true; const e = s.enemies.filter(q => q.state !== 'dead' && q.state !== 'down' && !P.air.slide.cut.includes(q.id) && q.p.x > P.p.x + 0.8 && q.p.x < P.p.x + 9 && Math.abs(q.p.z - P.p.z) < 3.5).sort((a, b) => a.p.x - b.p.x)[0]; if (e) { const x = e.p.x - P.p.x, z = e.p.z - P.p.z, l = Math.hypot(x, z); go.mx = x / l; go.mz = z / l; } return { ...go, jump: P.p.x > foot.c.x - 2.5 }; } if (went && P.state === 'ground') { bot = new Bot(s, EXPERT, 3); return bot.think(); } return { ...go, sprint: true, dodge: P.state === 'ground' && P.p.x > top.c.x - 1.6 && s.tick % 6 < 2 }; };
    }
    if (id === 'flame') { // Down the row of lids that burn by turns, and never when they are dark; then to whoever keeps the end of it.
      const T = window.__tune ?? {}, { at } = await import('/src/levels/kit.ts'); for (const w of ['flame']) s.ways.add(w); for (const t of s.level.triggers) s.fired.add(t.id); for (const e of s.enemies) { e.state = 'dead'; e.hp = 0; e.p.y -= 90; }
      const L = [[36.6, 18.3, -206], [29.6, 18.1, -214], [22.6, 17.9, -206], [15.8, 17.7, -213.5], [8, 17.8, -217], [-9, 17, -217]], burns = l => s.hazards.find(h => Math.abs(h.hazard.zone.c.x - l[0]) < 1.5 && Math.abs(h.hazard.zone.c.z - l[2]) < 1.5); let n = 0, bot = null, held = 0, go3 = false; s.arsenal.grace.have = 0;
      put({ x: 65, y: 19.5, z: -206 }, 90 * rad); for (let i = 0; i < 600 && !(burns(L[0]).phase === 'warn' && burns(L[0]).left > 0.75); i++) s.step(NO_INPUT); put({ x: 44.6, y: 18.5, z: -215.2 }, 41 * rad); P.hp = 100; g.rail.snap(P.p, P.yaw); // The fire he means to go through goes up as the picture does.
s.enemies.filter(e => e.spawn.kind === 'umbra').slice(0, 5).forEach((e, i) => { e.state = 'idle'; e.hp = 60; e.p = { x: -9 - i % 3 * 2.4, y: 17, z: -213.5 - i * 1.8 }; e.yaw = -90 * rad; e.spawn = { ...e.spawn, group: 'lids', p: { ...e.p }, dormant: false }; });
      window.__hands = () => {
        const t = s.time - window.__t0; if (t < (T.t0 ?? 0.6)) return { ...NO }; if (bot) return bot.think(); if (s.flame.proof > held + 0.3 && n < L.length - 1 && P.state === 'air') n++; held = s.flame.proof; const l = L[n], x = l[0] - P.p.x, z = l[2] - P.p.z, d = Math.hypot(x, z), h = burns(l), go = { ...NO, mx: x / d, mz: z / d, sprint: true };
        if (d < 1.3 && P.state === 'ground') { if (++n >= L.length) { bot = new Bot(s, EXPERT, 3); return bot.think(); } return go; }
        if (P.state === 'ground') { const open = m => { const q = s.world.ground(P.p.x + x / d * m, P.p.z + z / d * m, P.p.y + 0.4); return !q || q.y < P.p.y - 2; }; if (n === 3 && !(go3 ||= h.phase === 'on' && h.left > 0.7 || h.phase === 'warn' && h.left < 0.3) && open(1.7)) return { ...NO }; return open(n < 5 ? 0.5 : 1) ? { ...go, jump: true } : go; }
        if (P.state === 'air') return { ...go, jump: P.vel.y > 0 || !P.air.dash && P.vel.y < 0 && P.t > 0.1 && P.p.y < l[1] + 2.4 && d > 5 && s.tick % 8 < 4, dodge: P.air.ready && !(P.air.dash > 0) && !!h && h.phase === 'on' && Math.hypot(Math.max(0, Math.abs(x) - 1.8), Math.max(0, Math.abs(z) - 2.7)) < (T.d ?? 1.5) && P.p.y < l[1] + 3.2 }; return go;
      };
    }
    if (id === 'heads') { // Over the thousand on their own heads, and never down till he likes.
      const R = s.level.rings, C = R.reduce((q, r) => ({ x: q.x + r.p.x / 4, z: q.z + r.p.z / 4 }), { x: 0, z: 0 }), T = window.__tune ?? {}; for (const w of ['force', 'hail']) s.ways.add(w); for (const t of s.level.triggers) s.fired.add(t.id); s.seenScenes.add('styx.refused'); s.fired.delete('furies'); for (const e of s.enemies) if (!e.common) { e.state = 'dead'; e.hp = 0; e.p.y -= 90; }
      put({ x: C.x - 7, y: 3, z: C.z + 15 }, 0); g.rail.snap(P.p, P.yaw); let n = 0, was = 9, bot = null; const most = T.n ?? 5;
      window.__hands = () => {
        const t = s.time - window.__t0; if (t < (T.t0 ?? 1.6)) return { ...NO }; if (bot) return bot.think(); if (s.force.since < was) n++; was = s.force.since;
        // To the nearest man ahead who is a fair leap off; the way round the court bends as he goes.
        const a = P.yaw + (P.p.z < C.z - 8 || P.p.z > C.z + 17 || Math.abs(P.p.x - C.x) > 12 ? 0.6 : 0), f = { x: -Math.sin(a), z: -Math.cos(a) }; let e = null, bs = 1e9; for (const q of s.enemies) { if (q.state === 'dead' || q.state === 'down' || q.id === s.force.last) continue; const x = q.p.x - P.p.x, z = q.p.z - P.p.z, l = Math.hypot(x, z), c = (x * f.x + z * f.z) / (l || 1); if (c < 0.2 || l > 12) continue; const k = Math.abs(l - (P.state === 'air' && P.vel.y < 0 ? 0.5 : 6)) - c * 3; if (k < bs) { bs = k; e = q; } }
        const x = e ? e.p.x - P.p.x : f.x, z = e ? e.p.z - P.p.z : f.z, l = Math.hypot(x, z) || 1, go = { ...NO, mx: x / l, mz: z / l };
        if (P.state === 'ground') { if (n >= most) { bot = new Bot(s, EXPERT, 3); return bot.think(); } return { ...go, sprint: true, jump: l < 3.6 }; }
        if (P.state === 'air' && n < most) { // With his feet on one, he leans at the next.
          const u = P.t > 0.12 && P.vel.y < 2 && s.force.under(go.mx, go.mz); if (u) { let o = null, b2 = 1e9; for (const q of s.enemies) { if (q === u || q.state === 'dead' || q.state === 'down' || q.state === 'launch') continue; const X = q.p.x - P.p.x, Z = q.p.z - P.p.z, L = Math.hypot(X, Z), c = (X * f.x + Z * f.z) / (L || 1); if (L < 3.5 || L > 9) continue; const k = Math.abs(L - 6.5) - c * 2.5; if (k < b2) { b2 = k; o = { mx: X / L, mz: Z / L }; } } return { ...NO, ...(o ?? go), sprint: true, jump: Math.round(t * 60) % 4 < 2 }; }
        }
        if (P.state === 'air') return n >= most ? { ...go, attack: P.vel.y < -3 && Math.round(t * 60) % 6 < 2 } : { ...go, mx: l < 0.4 ? 0 : go.mx, mz: l < 0.4 ? 0 : go.mz, sprint: true, jump: P.t > 0.12 && P.vel.y < 2 && !!s.force.under(go.mx, go.mz) && Math.round(t * 60) % 4 < 2 }; return { ...go, sprint: true };
      };
    }
    if (id === 'wheel') { // Off the bridge's height, over the burning oil and up on its heat, once round, and down on the men at the font.
      const T = window.__tune ?? {}; s.ways.add('wheel'); for (const t of s.level.triggers) s.fired.add(t.id); for (const n of ['simony', 'simony2']) s.act({ do: 'spawn', group: n }); put({ x: 6, y: 19.4, z: -63.4 }, 0); g.rail.snap(P.p, P.yaw); let leg = 0, round = 0, last = 0, bot = null;
      window.__hands = () => {
        const t = s.time - window.__t0, O = P.air.wheel, to = leg < 2 ? { x: 46, z: -108 } : s.enemies.find(q => q.id === 'simony1')?.p ?? { x: 6, z: -115 }, x = to.x - P.p.x, z = to.z - P.p.z, l = Math.hypot(x, z) || 1, go = { ...NO, mx: x / l, mz: z / l, jump: true };
        if (t < 0.5) return { ...NO }; if (bot || leg === 2 && P.state !== 'air') { bot ??= new Bot(s, EXPERT, 3); return bot.think(); }
        if (P.state === 'ground') return { ...NO, mz: -1, sprint: true }; if (!O && leg === 0) return { ...NO, mz: -1, sprint: true, jump: P.vel.y < -3 };
        if (leg === 0 && l < (T.in ?? 5)) { leg = 1; round = 0; last = P.yaw; }
        if (leg === 1) { const d = Math.atan2(Math.sin(P.yaw - last), Math.cos(P.yaw - last)); round += Math.abs(d); last = P.yaw; const y = P.yaw + (T.bank ?? 0.75), f = { x: -Math.sin(P.yaw), z: -Math.cos(P.yaw) }, e = s.enemies.find(q => q.id === 'simony1')?.p ?? to, ex = e.x - P.p.x, ez = e.z - P.p.z, el = Math.hypot(ex, ez); if (round > (T.round ?? 6) && (f.x * ex + f.z * ez) / el > 0.9) leg = 2; return { ...NO, mx: -Math.sin(y), mz: -Math.cos(y), jump: true }; }
        if (leg === 2) return { ...go, sprint: l > (T.steep ?? 12), attack: l < (T.strike ?? 9) && Math.round(t * 60) % 6 < 2 }; return go;
      };
    }
    window.__t0 = s.time; const read = g.ctl.read.bind(g.ctl); g.ctl.read = () => window.__hands(); void read; void wind;
    window.__tell = () => `${(s.time - window.__t0).toFixed(2)} ${P.state}${s.hail.from ? `+hail${s.hail.from.toFixed(1)}` : ''}${P.air.fling > 0 ? '+fling' : ''}${P.air.stoop ? '+stoop' : ''} ${P.stream ?? ''} at ${P.p.x.toFixed(1)},${P.p.y.toFixed(1)},${P.p.z.toFixed(1)} v ${Math.hypot(P.vel.x, P.vel.y, P.vel.z).toFixed(1)} cam ${g.rail.cam.position.distanceTo({ x: P.p.x, y: P.p.y + 1, z: P.p.z }).toFixed(1)} fov ${g.rail.cam.fov.toFixed(0)} ${s.flame.proof > 0 ? 'ablaze ' : ''}${s.arsenal.edge ? 'lit ' : ''}hp ${P.hp.toFixed(0)} foes ${s.enemies.filter(e => e.state === "launch").length} up, ${s.enemies.filter(e => e.state !== "dead" && e.state !== "dormant" && Math.hypot(e.p.x - P.p.x, e.p.z - P.p.z) < 20).map(e => e.id + ':' + e.state + ':' + e.hp.toFixed(0)).join(' ')}`;
    if (!window.__calm) { window.__calm = true; g.r.setAnimationLoop?.(null); }
  }, id);
  const f = `${out}/${id}.mp4`, n = Math.round(+opt('secs', 13) * fps), ticks = []; const ff = dry ? null : spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(fps), '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '18', '-movflags', '+faststart', f], { stdio: ['pipe', 'inherit', 'inherit'] });
  if (dry) await page.evaluate(() => { window.__g.post.render = () => {}; });
  const start = await page.evaluate(() => window.__g.sim.tick);
  // `--from 3.4`: everything before that runs without being drawn.
  const skip = Math.round(+opt('from', 0) * fps); await page.evaluate(async ([n, dt]) => { const g = window.__g, was = g.post.render; g.post.render = () => {}; /* Nothing moves while the place is still being put up. */ for (let i = 0; i < 600 && g.stage.loading; i++) { g.frame(dt); await new Promise(r => setTimeout(r, 50)); } for (let i = 0; i < n; i++) { if (g.sim.cutscene) g.sim.endCutscene(); g.paused = false; g.frame(dt); g.paused = true; } g.post.render = was; }, [skip, 1 / fps]);
  for (let i = 0; i < n; i++) {
    const [tick, tell, img] = await page.evaluate(([dt, dry]) => { const g = window.__g, s = g.sim; if (s.cutscene) s.endCutscene(); g.paused = false; g.frame(dt); g.paused = true; return [s.tick, window.__tell(), dry ? '' : g.r.domElement.toDataURL('image/jpeg', 0.93)]; }, [1 / fps, dry]);
    ticks.push(tick); if (dry && i % 6 === 0) console.log(tell); if (ff && !ff.stdin.write(Buffer.from(img.split(',')[1], 'base64'))) await new Promise(r => ff.stdin.once('drain', r)); if (ff && i % 60 === 59) console.log(`${i + 1}/${n}`);
  }
  if (ff) { writeFileSync(f.replace('.mp4', '.json'), JSON.stringify({ level: LEVEL[id], from: 0, who: 'hands', seed: 1, fps, start, ticks })); ff.stdin.end(); await new Promise(r => ff.on('close', r)); spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', f, '-vf', 'fps=4,scale=400:-1,tile=5x11', '-frames:v', '1', f.replace('.mp4', '.jpg')]); console.log(f); }
}
await close(); if (errors.length) { console.error('ERRORS\n' + [...new Set(errors)].slice(0, 8).join('\n').slice(0, 3000)); process.exit(1); }
