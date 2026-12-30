/** node tools/places/limbo_look.mjs <out> <width> <view...>: stands Dante at named places of Limbo, or at x,y,z,yaw, lets the world run a while, and photographs it. `s:id:shot` photographs a scene's shot.
 *  On a real card: bash tools/card/run.sh NAME node tools/places/limbo_look.mjs shots/NAME 1600 gate7 fire */
import { mkdirSync, writeFileSync } from 'node:fs'; import { openGame, photograph } from '../lab/page.mjs';
const card = !!process.env.INFERNO_CARD, [out, w, ...names] = process.argv.slice(2); mkdirSync(out, { recursive: true });
const V = { gate7: [-21, 70.1, -2.6, 263], fire: [-3, 70.1, 13, 340], stands: [-12, 70.1, -3, 200], wide: [-16, 70.1, 14, 300], stair: [15, 70.1, 19, 45], balcony: [0, 84.5, 29, 0], back: [6, 70.1, 14, 180], stream: [2, 0.05, 186, 0], forest: [0, 0.05, 222, 0], verge: [0, 12.1, 290, 0], court1: [10, 8.1, 140, 40], court3: [20, 26.1, 95, 0], court6: [30, 57.1, 28, 0] };
const { page: p, load, close, errors } = await openGame({ port: 5300 + Math.floor(Math.random() * 90), width: +w, webgpu: card }); console.log('loaded', await load(process.env.LEVEL ?? 'limbo'));
await p.waitForFunction(() => !window.__g.stage.loading, null, { timeout: 90000 });
for (const n of names) {
  const t = Date.now(), shot = n.startsWith('s:') ? n.split(':').slice(1) : null, v = shot ?? V[n] ?? n.split(',').map(Number);
  const i = await p.evaluate(async ([v, scene, frames]) => {
    const g = window.__g, s = g.sim; if (scene) { g.showShot(v[0], +v[1]); for (let k = 0; k < frames; k++) { g.frame(1 / 60); await new Promise(requestAnimationFrame); } return g.info(); }
    for (const q of s.level.triggers) s.fired.add(q.id); while (s.cutscene) s.endCutscene(); s.fired.delete('lofty'); const P = s.player; Object.assign(P.p, { x: v[0], y: v[1], z: v[2] }); P.yaw = v[3] * Math.PI / 180; g.prev.copy(P.p); g.rail.snap(P.p, P.yaw);
    for (let k = 0; k < frames; k++) { g.frame(1 / 60); while (s.cutscene) s.endCutscene(); await new Promise(requestAnimationFrame); }
    if (frames < 100 && P.p.y > 60) { for (let k = 0; k < 90; k++) g.fx.elements.update(s, 1 / 40); g.frame(1 / 60); } return g.info();
  }, [v, !!shot, card ? 240 : 30]);
  // A screenshot of the page leaves a card's picture black: there the canvas is asked instead, straight after it is drawn.
  const jpg = card && await p.evaluate(() => { const g = window.__g; g.paused = true; g.frame(1 / 60); const u = g.r.domElement.toDataURL('image/jpeg', 0.93); g.paused = false; return u; });
  writeFileSync(`${out}/${n.replaceAll(':', '-')}.${card ? 'jpg' : 'png'}`, card ? Buffer.from(jpg.split(',')[1], 'base64') : await photograph(p, 'png')); console.log(n, i.calls, i.tris, JSON.stringify(i.p), i.state, Date.now() - t);
}
if (errors.length) console.log([...new Set(errors)].slice(0, 8).join('\n').slice(0, 3000)); await close(); process.exit(0);
