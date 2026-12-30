/** node tools/moments.mjs [--level proving] [--want holding,thrown,burning,frozen,steam,brand] [--port 53xx] [--out shots]: a player who fights with the hand, photographed at the moments that matter. */
import { mkdirSync, writeFileSync } from 'node:fs'; import { openGame, photograph } from './lab/page.mjs';
const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf('--' + k); return i < 0 ? d : a[i + 1]; }, out = opt('out', 'shots'), level = opt('level', 'proving'); mkdirSync(out, { recursive: true });
const { page: p, errors: errs, load, close } = await openGame({ port: +opt('port', 5360), width: +opt('w', 1200) });
if (await load(level)) {
  await p.waitForFunction(() => { const g = window.__g; g.paused = true; g.frame(1 / 60); g.paused = false; return !g.stage.loading; }, null, { timeout: 90000, polling: 200 });
  // The fight is the same every time it is fought, so the moments are looked for first in a copy that nobody draws.
  const wants = opt('want', 'holding,thrown,burning,brand,steam,frozen').split(','), seed = +opt('seed', 3), lead = +opt('lead', 36);
  const found = await p.evaluate(async ([wants, seed]) => {
    const { Bot, EXPERT } = await import('/src/bot/bot.ts'), { Turner } = await import('/src/bot/turner.ts'), { Sim } = await import('/src/sim/sim.ts'), g = window.__g, mk = (s = new Sim(g.sim.level, 1)) => { return { s, b: new Turner(s, new Bot(s, EXPERT, seed)) }; }, { s, b } = mk(), out = {}; let said = 0;
    window.__mk = mk; const loose = f => s.matter.bodies.some(x => x.at === 'loose' && f(x)), tests = {
      holding: () => s.player.hand?.phase === 'hold' && s.player.hand.size === 3 && s.player.state === 'ground', thrown: () => loose(x => x.by === 'hero' && x.t > 0.1 && x.m > 0.8 && x.kind === 'fire'), water: () => loose(x => x.by === 'hero' && x.t > 0.1 && x.kind === 'water'), stone: () => loose(x => x.by === 'hero' && x.t > 0.1 && x.kind === 'earth'), icy: () => loose(x => x.by === 'hero' && x.t > 0.1 && x.kind === 'ice'),
      burning: () => s.enemies.some(e => e.state !== 'dead' && (s.arsenal.ails.get(e.id)?.left.burning ?? 0) > 0 && s.arsenal.ails.get(e.id).left.burning < 3.5), brand: () => loose(x => x.by && x.by !== 'hero' && x.t > 0.15), steam: () => s.matter.bodies.some(x => x.kind === 'steam' && x.t > 0.3 && x.m > 0.4), frozen: () => s.enemies.some(e => e.state !== 'dead' && s.arsenal.held(e.id) && s.arsenal.ails.get(e.id).left.frozen < 1.9), answered: () => said && s.tick >= said + 25, split: () => s.matter.bodies.filter(x => x.at === 'loose' && x.by === 'hero' && x.t > 0.08).length >= 3, pitch: () => s.ground.patches[0]?.alight };
    for (let n = 1; n < 60 * 300 && !s.done && wants.some(w => !(w in out)); n++) { if (s.step(b.think()).some(e => e.t === 'answered' && e.left <= 0) && !said) said = n; for (const w of wants) if (!(w in out) && tests[w]()) out[w] = n; } return out;
  }, [wants, seed]);
  for (const w of wants) if (!(w in found)) console.log(w, 'never came');
  for (const [want, at] of Object.entries(found).sort((a, b) => a[1] - b[1])) {
    const i = await p.evaluate(async ([at, lead, seed]) => {
      const g = window.__g, s = g.sim; if (!window.__b) { window.__b = window.__mk(s).b; } g.bot = null;
      if (s.tick < at - lead) { while (s.tick < at - lead) s.step(window.__b.think()); g.mark(); } g.bot = window.__b; const foe = s.enemies.filter(e => e.state !== 'dead' && e.state !== 'dormant').sort((a, b) => Math.hypot(a.p.x - s.player.p.x, a.p.z - s.player.p.z) - Math.hypot(b.p.x - s.player.p.x, b.p.z - s.player.p.z))[0], P = s.player.p;
      g.rail.snap(P, foe ? Math.atan2(-(foe.p.x - P.x), -(foe.p.z - P.z)) : s.player.yaw); g.slow.stop(); for (let k = 0; s.tick < at && k < 400; k++) { g.frame(1 / 30); if (k % 3 === 0) await new Promise(requestAnimationFrame); } await new Promise(requestAnimationFrame); const glare = []; g.stage.scene.traverse(o => { if (o.isPointLight && o.intensity > 0) { const d = Math.hypot(o.position.x - P.x, o.position.y - P.y - 1.1, o.position.z - P.z); if (o.intensity / Math.max(0.05, d * d) > 40) glare.push([o.color.getHexString(), Math.round(o.intensity), +d.toFixed(2)]); } }); return { glare, ...g.info(), hand: s.player.hand?.element, size: s.player.hand?.size };
    }, [at, lead, seed]);
    writeFileSync(`${out}/moment-${want}.png`, await photograph(p, 'png')); console.log(want, at, JSON.stringify(i));
  }
}
await close(); if (errs.length) { console.error('ERRORS\n' + [...new Set(errs)].slice(0, 12).join('\n')); process.exit(1); }
