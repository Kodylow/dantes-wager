/** node src/render/fight/film.mjs [clip,clip|all] [--mood grey|dark|snow] [--every 2] [--view game|near|side] [--far metres] [--port 5421] [--out shots/fx] [--w 480]
 *  Films exact moments of a fight through the real game, image pipeline included, one sim tick to a frame, as contact sheets. Prints draws and triangles at the busiest frame.
 *  Foes are set down and told which blow to begin; the hero is played by presses. This is how the effects are judged. */
import { mkdirSync, writeFileSync } from 'node:fs'; import { openGame } from '../../../tools/lab/page.mjs';
const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf('--' + k); return i < 0 ? d : a[i + 1]; }, out = opt('out', 'shots/fx'); mkdirSync(out, { recursive: true });
const { page, errors, load, close } = await openGame({ port: +opt('port', 5421), width: +opt('w', 480), webgpu: a.includes('--webgpu') });
const film = async ({ want, mood, every, view, cols, span, wrap }) => {
  const g = window.__g, { LEVELS } = await import('/src/levels/index.ts'), { Kit, level, at, ASHEN } = await import('/src/levels/kit.ts'), { NO_INPUT } = await import('/src/sim/types.ts');
  const MOODS = { grey: { sky: 0x6d7078, fog: 0x6d7078, fogDensity: 0.004, key: 0xfff0dc, keyDir: at(-0.5, 0.8, 0.3), ambient: 0x8088a0, accent: 0x302820, weather: 'none', sun: 4 }, dark: LEVELS.limbo.mood, snow: LEVELS.cocytus.mood, ashen: ASHEN };
  const U = 'umbra', tap = (n, at, len = 2) => n >= at && n < at + len, foe = (id, t = 0) => s => { s.enemies[0].act = null; s.fight.start(s.enemies[0], id); s.enemies[0].act.t = t; }, break_ = s => { const e = s.enemies[0]; e.poise = 0; s.fight.shatter(e); };
  const hold = (s, element, phase) => { s.player.hand = { element, size: 1, heat: 0, t: 0, phase, from: { x: 1.5, y: 0.1, z: -1.9 }, foe: null, carried: false, shot: null, warm: 0 }; };
  /** `skip`: ticks run before filming. `hold`: foes never choose for themselves. */
  const CLIPS = {
    light: { n: 60, foes: [[U, 2]], pre: s => { s.enemies[0].state = 'stagger'; s.enemies[0].t = 9; s.player.act = null; }, run: n => ({ attack: tap(n, 2) || tap(n, 20) || tap(n, 38) }) },
    heavy: { n: 48, skip: 16, foes: [[U, 2.2]], run: n => ({ heavy: tap(n, 0) }) },
    gathered: { n: 60, skip: 40, foes: [[U, 2.6]], run: n => ({ heavy: n < 56 }) },
    miss: { n: 44, skip: 14, foes: [[U, 14]], run: n => ({ heavy: tap(n, 0) }) },
    wheel: { n: 40, skip: 8, foes: [[U, 2], [U, 2, 1.6], [U, 1.6, -1.5]], pre: s => { s.player.act = null; s.fight.play('wheel', s.enemies[0]); }, run: () => ({}) },
    rise: { n: 50, skip: 18, foes: [[U, 2]], pre: s => { s.enemies[0].state = 'stagger'; s.enemies[0].t = 9; }, run: n => ({ attack: tap(n, 0), heavy: tap(n, 17) }) },
    block: { n: 26, foes: [[U, 2]], run: n => ({ attack: tap(n, 0) }) },
    parry: { n: 48, skip: 14, foes: [[U, 1.9]], pre: foe('cut'), run: n => ({ parry: tap(n, 31) }) },
    clash: { n: 40, skip: 24, foes: [[U, 1.9]], pre: foe('high', 0.3), run: n => ({ parry: n > 4 }) },
    red: { n: 60, skip: 14, foes: [[U, 2.1]], pre: foe('sweep'), run: () => ({}) },
    pair: { n: 72, skip: 8, foes: [[U, 2.1]], pre: foe('pair'), run: () => ({}) },
    far: { n: 36, skip: 24, foes: [[U, 13, -2], [U, 13, 2]], pre: s => { for (const [i, id] of [[0, 'sweep'], [1, 'high']]) { s.enemies[i].act = null; s.fight.start(s.enemies[i], id); s.enemies[i].act.t = i ? 0.3 : 0.1; } }, run: () => ({}) },
    wall: { n: 56, skip: 14, foes: [[U, 2]], wall: 4.6, pre: s => { s.player.act = null; s.fight.play('drive', s.enemies[0]); }, run: () => ({}) },
    hide: { n: 34, skip: 20, foes: [['brute', 2.4]], pre: s => { s.enemies[0].state = 'circle'; }, run: n => ({ heavy: tap(n, 0) }) },
    slam: { n: 64, skip: 34, foes: [['brute', 3]], pre: foe('slam'), run: () => ({}) },
    broken: { n: 90, foes: [[U, 2.6]], pre: break_, run: () => ({}) },
    finish: { n: 104, foes: [[U, 1.6]], pre: break_, run: n => ({ attack: tap(n, 2) }) },
    great: { n: 150, foes: [['brute', 2]], pre: break_, run: n => ({ attack: tap(n, 2) }) },
    die: { n: 60, foes: [[U, 2]], pre: s => { s.enemies[0].hp = 5; s.enemies[0].state = 'stagger'; s.enemies[0].t = 9; }, run: n => ({ attack: tap(n, 2) }) },
    dodge: { n: 36, foes: [[U, 2.1]], pre: foe('cut', 0.42), run: n => ({ mx: 1, dodge: tap(n, 3) }) },
    plunge: { n: 64, skip: 10, foes: [[U, 2.4]], run: n => ({ jump: tap(n, 2), attack: tap(n, 24), mz: n < 24 ? 0.6 : 0 }) },
    charge: { n: 120, skip: 30, foes: [['brute', 8]], pre: foe('charge'), run: () => ({}) },
    stamp: { n: 60, skip: 24, foes: [['brute', 1.8]], pre: foe('stamp'), run: () => ({}) },
    shot: { n: 120, skip: 60, foes: [['archer', 9]], pre: foe('shot'), run: () => ({}) },
    kick: { n: 48, skip: 6, foes: [['archer', 1.8]], pre: foe('kick'), run: () => ({}) },
    leap: { n: 66, skip: 6, foes: [['hound', 4.6]], pre: foe('leap'), run: () => ({}) },
    snap: { n: 40, skip: 4, foes: [['hound', 1.8]], pre: foe('snap'), run: () => ({}) },
    ledge: { n: 104, edge: 2.7, foes: [[U, 1.8]], pre: break_, run: n => ({ attack: tap(n, 2) }) },
    // What the hero holds, written into the sim's state as the sim writes it: drawn in, held until it is nearly too hot, laid on a heavy blow.
    ...Object.fromEntries(['fire', 'ice', 'wind', 'earth', 'water', 'light'].map(el => [el === 'light' ? 'lucia' : el, { n: 126, foes: [[U, 2.4]], pre: s => { s.enemies[0].state = 'stagger'; s.enemies[0].t = 9; hold(s, el, 'take'); }, run: (n, s) => { const h = s.player.hand; if (h && h.phase === 'hold' && !h.carried) { h.heat = Math.min(0.8, n / 62); h.size = n < 30 ? 1 : n < 45 ? 2 : 3; } return { heavy: tap(n, 70), hand: n < 90 }; } }])),
    throw: { n: 40, foes: [[U, 5]], pre: s => hold(s, 'fire', 'hold'), run: () => ({}) },
    burst: { n: 40, foes: [[U, 5]], pre: s => { hold(s, 'fire', 'hold'); s.player.hand.heat = 0.8; s.player.hand.size = 3; }, run: (n, s) => { if (n === 14 && s.player.hand) s.player.hand.heat = 1; return { hand: true }; } },
    spare: { n: 200, foes: [[U, 2]], pre: s => { break_(s); s.enemies[0].poise = 0; }, run: (n, s) => { const e = s.enemies[0]; if (n < 100) { e.state = 'kneel'; e.act = null; e.t = 9; e.mercy = Math.max(0, (n - 40) / 60); } if (n === 0) window.__g.fx.event({ t: 'kneel', target: e.id, p: { ...e.p } }); if (n === 100) { e.mercy = 1; e.spared = true; e.hp = 0; e.state = 'dead'; e.t = 0; window.__g.fx.event({ t: 'spare', target: e.id, p: { ...e.p } }); } return {}; } },
    judge: { n: 130, foes: [[U, 1.6]], pre: break_, run: (n, s) => { const e = s.enemies[0]; if (n < 20) e.state = 'kneel'; if (n === 20) { e.state = 'broken'; e.t = 3; } return { attack: tap(n, 21) }; } },
    // The shock off a strong blow at the third step, with the many round him.
    roar: { n: 56, skip: 16, foes: Array.from({ length: 12 }, (_, i) => [U, Math.cos(i * 2.4) * (1.9 + i * 0.14), Math.sin(i * 2.4) * (1.9 + i * 0.14)]), free: true, pre: s => { s.player.act = null; s.player.streak = { n: 26, t: 5, tier: 3, best: 26 }; for (const e of s.enemies) { e.common = true; e.hp = Math.min(e.hp, 30); } s.fight.play('heavy', s.enemies[0]); }, run: () => ({}) },
    guard: { n: 34, skip: 4, foes: [[U, 1.9]], pre: s => { foe('high', 0.8)(s); s.player.guard = 10; }, run: () => ({ parry: true }) },
  };
  g.r.setAnimationLoop?.(null); g.paused = true; const res = {}, W = innerWidth, H = innerHeight;
  for (const name of want === 'all' ? Object.keys(CLIPS) : want.split(',')) {
    const C = CLIPS[name]; if (!C) throw new Error(`no clip ${name}; there are ${Object.keys(CLIPS)}`); const k = new Kit(); k.slab(0, 0, C.edge ? 40 - C.edge : 0, 80, 80, 2); if (C.wall) k.slab(0, 5, -C.wall - 1, 14, 2, 6, { skin: 'masonry' }); C.foes.forEach(([kind, d, x = 0], i) => k.enemy(`e${i}`, kind, x, 0, -d, 'g')); k.go('fight', 0, 0, -3);
    LEVELS.arena = level(k, { id: 'arena', title: '', canto: '', mood: MOODS[mood], spawn: at(0, 0, 0), yaw: 0, killY: -20, ire: false }); await g.load('arena'); const s = g.sim; let now = 0; g.ctl.read = () => ({ ...NO_INPUT, look: 0, ...(now < 0 ? {} : C.run(now, s)) });
    const cam = g.rail.cam, follow = g.rail.follow.bind(g.rail); if (view !== 'game') g.rail.follow = (...x) => { follow(...x); const q = s.player.p, side = view === 'side'; cam.position.set(q.x + (side ? 4.6 : 1.7), q.y + (side ? 1.5 : 2.0), q.z + (side ? -0.9 : 2.6)); cam.lookAt(q.x, q.y + 1.05, q.z - 1.1); cam.updateMatrixWorld(); };
    const put = () => s.enemies.forEach((e, i) => { const [, d, x = 0] = C.foes[i]; Object.assign(e, { p: { x, y: 0, z: -d }, yaw: Math.PI, seen: 1, state: e.state === 'idle' ? 'chase' : e.state }); }), quiet = () => { s.fight.token = 9; };
    now = -1; g.paused = false; for (let i = 0; i < 30; i++) { quiet(); put(); g.frame(1 / 60); if (i % 6 === 0) await new Promise(requestAnimationFrame); } const said = s.events; C.pre?.(s); for (const e of s.events) if (s.events !== said || ['broken', 'windup', 'swing'].includes(e.t)) g.fx.event(e); now = 0;
    const from = C.skip ?? 0, total = Math.floor(C.n / every), cc = Math.min(cols, total), cw = wrap, ch = Math.round(wrap * H / W), sheet = document.createElement('canvas'); sheet.width = cc * cw; sheet.height = Math.ceil(total / cc) * ch; const x = sheet.getContext('2d'); let j = 0, calls = 0, tris = 0;
    for (; now < from + total * every; now++) {
      quiet(); s.enemies.forEach((e, i) => { if (!C.free && (e.state === 'chase' || e.state === 'circle')) { const [, d, x = 0] = C.foes[i]; Object.assign(e, { p: { x, y: 0, z: -d } }); } }); g.frame(1 / 60 + 1e-6); const shot = now >= from && (now - from) % every === 0; if (!shot) continue; await new Promise(requestAnimationFrame); g.r.info.reset(); g.post.render(s, 0); calls = Math.max(calls, g.r.info.render.drawCalls); tris = Math.max(tris, g.r.info.render.triangles);
      const px = (j % cc) * cw, py = Math.floor(j / cc) * ch; x.drawImage(g.r.domElement, W * (1 - span) / 2 * (g.r.domElement.width / W), H * (1 - span) / 2 * (g.r.domElement.width / W), g.r.domElement.width * span, g.r.domElement.height * span, px, py, cw, ch); x.fillStyle = '#fff'; x.font = '11px sans-serif'; const e = s.enemies[0]; x.fillText(`${now} ${s.player.act?.id ?? s.player.state} | ${e.act?.id ?? e.state} ${(e.act?.t ?? e.t).toFixed(2)}`, px + 4, py + 12); j++;
    }
    g.paused = true; res[name] = { jpg: sheet.toDataURL('image/jpeg', 0.9), calls, tris };
  }
  return res;
};
try {
  if (await load('gym')) for (const name of (a[0]?.startsWith('--') || !a[0] ? 'heavy,parry,wall,red,finish' : a[0]).split(',')) {
    const mood = opt('mood', 'grey'), view = opt('view', 'game'), r = await page.evaluate(film, { want: name, mood, view, every: +opt('every', 2), cols: +opt('cols', 5), span: +opt('span', 0.7), wrap: +opt('cell', 330) });
    for (const [n, d] of Object.entries(r)) { const f = `${out}/${n}-${mood}-${view}.jpg`; writeFileSync(f, Buffer.from(d.jpg.split(',')[1], 'base64')); console.log(f, `${d.calls} draws`, `${Math.round(d.tris / 1000)}k triangles`); }
  }
} catch (e) { errors.push(String(e)); }
await close(); if (errors.length) { console.error('ERRORS\n' + [...new Set(errors)].slice(0, 8).join('\n').slice(0, 5000)); process.exit(1); }
