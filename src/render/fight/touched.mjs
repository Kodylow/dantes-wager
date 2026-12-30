/** node src/render/fight/touched.mjs [--level slaughter] [--at 4,9] [--out shots/touch] [--port 5521] [--w 1280] [--eye x,y,z>x,y,z] [--js "code"] [--strip 1] [--every 0.1]
 *  Photographs what a fight has done to the floor and the walls. The bot fights through the real frame, undrawn, so that every contact is really made; `js` runs before each frame with `g`, `s` and `t`. The words on screen are hidden. */
import { mkdirSync, writeFileSync } from 'node:fs'; import { openGame, photograph } from '../../../tools/lab/page.mjs';
const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf('--' + k); return i < 0 ? d : a[i + 1]; }, out = opt('out', 'shots/touch'), name = opt('name', 'touch'); mkdirSync(out, { recursive: true });
const { page, errors, load, close } = await openGame({ port: +opt('port', 5521), width: +opt('w', 1280) });
if (await load(opt('level', 'slaughter'))) for (const at of opt('at', '6').split(',')) for (let k = 0; k < +opt('strip', 1); k++) {
  const q = await page.evaluate(async ([until, eye, js, still]) => {
    const g = window.__g, s = g.sim, { Bot, EXPERT } = await import('/src/bot/bot.ts'), { NO_INPUT } = await import('/src/sim/types.ts'), each = js ? new Function('g', 's', 't', js) : null; g.r.setAnimationLoop?.(null); g.hud.root.style.visibility = 'hidden';
    await g.legion?.coming; if (!window.__b && g.stage.place) { const { field } = await import('/src/render/elements/field.ts'); g.paused = true; g.frame(1 / 60); for (let i = 0; !field.lie && i < 600; i++) { await new Promise(r => setTimeout(r, 100)); g.frame(0); } } g.paused = false; window.__b ??= still ? { think: () => window.__press ?? NO_INPUT } : new Bot(s, EXPERT, 1); g.bot = window.__b; const draw = g.post.render; g.post.render = () => {};
    for (let i = 0; s.time < until && i < 9000; i++) { if (s.cutscene) s.endCutscene(); each?.(g, s, s.time); g.frame(1 / 60); if (i % 30 === 0) await new Promise(r => setTimeout(r)); } g.post.render = draw;
    if (eye) { const [e, l] = eye.split('>').map(v => v.split(',').map(Number)), P = s.player.p, c = g.rail.cam, f = g.rail.follow; g.rail.follow = () => { c.position.set(e[0] + P.x, e[1] + P.y, e[2] + P.z); c.lookAt(l[0] + P.x, l[1] + P.y, l[2] + P.z); c.updateMatrixWorld(); }; g.r.info.reset(); g.frame(1 / 60); g.rail.follow = f; } else { g.r.info.reset(); g.frame(1 / 60); }
    g.paused = true; return { t: +s.time.toFixed(2), p: s.player.p, calls: g.r.info.render.drawCalls, tris: g.r.info.render.triangles, dead: s.enemies.filter(e => e.state === 'dead').length };
  }, [+at + k * +opt('every', 0.1), opt('eye', ''), opt('js', ''), a.includes('--still')]);
  const f = `${out}/${name}-${at}-${k}.png`; writeFileSync(f, await photograph(page, 'png')); console.log(f, JSON.stringify(q));
}
await close(); if (errors.length) { console.error('ERRORS\n' + [...new Set(errors)].slice(0, 8).join('\n').slice(0, 3000)); process.exit(1); }
