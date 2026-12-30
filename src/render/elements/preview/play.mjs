/** node src/render/elements/preview/play.mjs <level> --out shots/el --port 53xx [--w 960] [--q high] name=point[+seconds][@ex,ey,ez>lx,ly,lz] ...
 *  Bot-plays to a route point, lets the elements live for some seconds while the bot goes on (or, with `!` after the seconds, stands still), and photographs it. *  `--js "code"` runs with `g` (the game), `s` (the sim), `E` (the elements) and `t` (seconds) before each tick: set E.show to draw made-up casts. */
import { mkdirSync, writeFileSync } from 'node:fs'; import { openGame, photograph, playTo } from '../../../../tools/lab/page.mjs';
const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf('--' + k); return i < 0 ? d : a.splice(i, 2)[1]; }, out = opt('out', 'shots/el'), q = opt('q', ''), js = opt('js', ''), T0 = Date.now(), level = a.shift(); mkdirSync(out, { recursive: true });
const { page: p, errors, load, close } = await openGame({ port: +opt('port', 5355), width: +opt('w', 800) }); p.on('console', m => { if (m.type() === 'warning' && /TSL|Node|shader/i.test(m.text())) console.log(m.text().slice(0, 300)); });
if (q) await p.addInitScript(v => localStorage.setItem('inferno.quality', v), q);
try {
  if (await load(level)) for (const x of a) {
    const [, name, n, , secs, still, cam] = x.match(/^(\w+)=(\d+)(\+([\d.]+)(!)?)?(?:@(.*))?$/); const go = await p.evaluate(playTo, [+n, false]);
    const info = await p.evaluate(async ([secs, still, cam, js]) => {
      const each = js ? new Function('g', 's', 'E', 't', js) : null;
      const g = window.__g, s = g.sim, f = g.fx, N = Math.round(secs * 60), H = { mx: 0, mz: 0, sprint: false, jump: false, attack: false, parry: false, dodge: false, interact: false, sense: false };
      g.H = H; f.update(s, 1 / 60); for (let i = 0; i < N; i++) { each?.(g, s, f.elements, i / 60); for (const e of s.step(still ? H : g.bot.think())) f.event(e); while (s.cutscene) s.endCutscene(); f.update(s, 1 / 60); if (i % 12 === 11) { const gl = g.r.getContext(); gl.readPixels?.(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); await new Promise(requestAnimationFrame); } }
      g.paused = true; g.mark(); g.rail.snap(s.player.p, s.player.yaw); const c = g.rail.cam; if (cam) { const [e, l] = cam.split('>').map(v => v.split(',').map(Number)), was = g.rail.follow; g.rail.follow = () => { c.position.set(...e); c.lookAt(...l); c.updateMatrixWorld(); }; for (let k = 0; k < 4; k++) { g.frame(1 / 60); await new Promise(requestAnimationFrame); } g.rail.follow = was; } else for (let k = 0; k < 4; k++) { g.frame(1 / 60); await new Promise(requestAnimationFrame); } g.paused = false; return g.info();
    }, [+(secs ?? 0), !!still, cam, js]); writeFileSync(`${out}/${name}.png`, await photograph(p, 'png')); console.log(name, go.ok, JSON.stringify(info), `${Date.now() - T0}ms`);
  }
} catch (e) { errors.push(String(e)); }
await close(); if (errors.length) { console.error('ERRORS\n' + [...new Set(errors)].slice(0, 6).join('\n').slice(0, 3000)); process.exit(1); }
