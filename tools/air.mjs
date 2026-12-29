/** node tools/air.mjs [--slow 2] [--view side,play] [--foes 5] [--near 2: so many beside the first, close enough to go up with him] [--play rise,light,light,heavy] [--w 640] [--port 5489] [--out shots/air]
 *  The fight in the air in the game itself: Dante throws one of the many up, goes after him and does what `--play` says, on a grey floor with others about. `play` is the game's own view. */
import { mkdirSync } from 'node:fs'; import { spawn, spawnSync } from 'node:child_process'; import { openGame } from './lab/page.mjs';
const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf('--' + k); return i < 0 ? d : a[i + 1]; }, out = opt('out', 'shots/air'); mkdirSync(out, { recursive: true });
const { page, errors, load, close } = await openGame({ port: +opt('port', 5489), width: +opt('w', 640) });
try {
  if (await load('gym')) for (const view of opt('view', 'side,play').split(',')) {
    await page.evaluate(async ({ view, foes, play, kind, near }) => {
      const g = window.__g, { LEVELS } = await import('/src/levels/index.ts'), { Kit, level, at } = await import('/src/levels/kit.ts'), { NO_INPUT } = await import('/src/sim/types.ts');
      g.r.setAnimationLoop?.(null); g.paused = true; const k = new Kit(); k.slab(0, 0, 0, 120, 120, 2); k.go('fight', 0, 0, -3); const c = foes > 1; k.enemy('e0', kind, 0, 0, -1.7, 'a', { yaw: Math.PI }); for (let i = 1; i < foes; i++) { const q = -0.5 + (i - 1) / Math.max(1, foes - 2) * 1; if (i <= near) k.enemy('e' + i, kind, i % 2 ? -0.85 : 0.85, 0, -1.75, 'a', { yaw: Math.PI }); else k.enemy('e' + i, kind, Math.sin(q * 2.6) * 3.2, 0, -1.7 - Math.cos(q * 2.6) * 2.2, 'a', { yaw: Math.PI }); }
      LEVELS.arena = level(k, { id: 'arena', title: '', canto: '', mood: { sky: 0x6d7078, fog: 0x6d7078, fogDensity: 0.004, key: 0xfff0dc, keyDir: at(0.5, 0.8, 0.3), ambient: 0x8088a0, accent: 0x302820, weather: 'none', sun: 4 }, spawn: at(0, 0, 0), yaw: 0, killY: -20, ire: false }); await g.load('arena');
      const s = g.sim, P = s.player; let n = -30, step = 0, down = 0, end = 0, inp = { ...NO_INPUT, look: 0 }; g.ctl.read = () => inp; for (const e of s.enemies) if (c) { e.common = true; e.hp = 36; }
      const cam = g.rail.cam, follow = window.__follow ??= g.rail.follow.bind(g.rail); g.rail.follow = (...x) => { follow(...x); if (view === 'play') return; const r = g.me.root.position; cam.fov = 46; const e = { side: [6.2, 1.9, -1], front: [2.2, 1.2, -7.5] }[view]; cam.position.set(r.x * 0.5 + e[0], e[1] + 0.35 * r.y, r.z * 0.5 + e[2]); cam.lookAt(r.x * 0.6, 0.95 + r.y * 0.6, r.z * 0.6 - 0.9); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); };
      const real = performance.now(); let clock = real; performance.now = () => clock; const draw = window.__post ??= g.post.render.bind(g.post); g.post.render = () => {}; window.__draw = () => draw(s, 0);
      window.__tick = () => {
        s.fight.token = 99; inp = { ...NO_INPUT, look: 0 }; if (n < 0) for (const e of s.enemies) { e.state = 'stagger'; e.t = 3; } if (n === 0) { P.yaw = 0; s.fight.play('rise', s.enemies[0]); }
        if (n > 0 && step === 0) { inp.heavy = true; if (P.state === 'air') step = 1; } else if (step > 0 && step < play.length) { const ok = P.sky ? !P.act && P.vel.y < 4 || P.act && P.act.t > 0.2 : true, w = play[step]; if (down > 0) down--; else if (ok) { const m = w.split('@'); if (m[1]) { inp.mx = +m[1]; } inp[m[0] === 'light' ? 'attack' : m[0]] = true; if (P.sky && !(P.act && P.act.t > 0.2 && m[0] === 'x')) { step++; down = 5; } } }
        P.hp = 100; clock += 1000 / 60; g.paused = false; g.frame(1 / 60 + 1e-6); g.paused = true; n++; if (n > 40 && P.state === 'ground') end++; return end;
      };
    }, { view, foes: +opt('foes', 5), play: opt('play', 'rise,light,light,heavy').split(','), kind: opt('kind', 'umbra'), near: +opt('near', 0) });
    const f = `${out}/${opt('name', 'air')}-${view}`, ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(60 / +opt('slow', 2)), '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '19', '-movflags', '+faststart', f + '.mp4'], { stdio: ['pipe', 'inherit', 'inherit'] }); let n = 0;
    await page.evaluate(() => { for (let i = 0; i < 26; i++) window.__tick(); });
    for (let e = 0; e < 70 && n < 300; n++) { const [k, u] = await page.evaluate(async () => { await new Promise(requestAnimationFrame); const e = window.__tick(); window.__draw(); return [e, window.__g.r.domElement.toDataURL('image/jpeg', 0.92)]; }); e = k; if (!ff.stdin.write(Buffer.from(u.split(',')[1], 'base64'))) await new Promise(r => ff.stdin.once('drain', r)); }
    ff.stdin.end(); await new Promise(r => ff.on('close', r)); spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', f + '.mp4', '-vf', `select='not(mod(n\\,4))',scale=400:-1,tile=6x${Math.ceil(n / 24)}`, '-vsync', '0', '-frames:v', '1', '-q:v', '4', f + '.jpg']); console.log(f + '.mp4', n, 'frames');
  }
} catch (e) { errors.push(String(e.stack ?? e)); }
await close(); if (errors.length) { console.error('ERRORS\n' + [...new Set(errors)].slice(0, 8).join('\n').slice(0, 4000)); process.exit(1); }
