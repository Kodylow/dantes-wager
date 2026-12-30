/** node tools/way/leaps.mjs <level> [--leap 0,1] [--views back,brink,fall,after,above] [--w 960] [--port 5397] [--out shots/leaps]
 *  How a leap of faith looks: from eight metres back, from the brink with the leap ready, half way down, just after he has landed, and the landing from close by. Foes and triggers are taken away. */
import { mkdirSync, writeFileSync } from 'node:fs'; import { openGame, photograph } from '../lab/page.mjs';
const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf('--' + k); return i < 0 ? d : a[i + 1]; }, level = a[0] ?? 'wood', out = opt('out', 'shots/leaps'), views = opt('views', 'back,brink,fall,after').split(','); mkdirSync(out, { recursive: true });
const { page: p, errors, load, close } = await openGame({ port: +opt('port', 5397), width: +opt('w', 960) });
if (await load(level)) {
  await p.evaluate(async () => { const g = window.__g; for (let k = 0; k < 4; k++) { g.frame(1 / 60); await new Promise(requestAnimationFrame); } const { hud } = window.__ui; hud.cards = true; hud.cover(false); hud.subtitle(null); });
  const count = await p.evaluate(() => window.__g.sim.level.leaps.length), which = opt('leap', '') ? opt('leap', '').split(',').map(Number) : [...Array(count).keys()];
  for (const n of which) for (const view of views) {
    const said = await p.evaluate(async ([n, view]) => {
      const g = window.__g, s = g.sim, l = s.level.leaps[n], { brink } = await import('/src/sim/offer.ts'), { yawOf } = await import('/src/sim/math.ts'), b = brink((x, z, y) => s.world.ground(x, z, y), l); if (!b) return 'no brink';
      if (s.cutscene) s.endCutscene(); for (const e of s.enemies) e.state = 'dead'; s.level.triggers.length = 0; const P = s.player, yaw = yawOf(b.dir.x, b.dir.z), none = { mx: 0, mz: 0 }; P.hp = 100;
      const back = view === 'back' ? 8 : 0.35; let d = back; const at = q => ({ x: b.p.x - b.dir.x * q, z: b.p.z - b.dir.z * q }); while (d > 1) { const q = at(d), y = s.world.ground(q.x, q.z, b.p.y + 1.5); if (y && Math.abs(y.y - b.p.y) < 1.2 && !s.world.blocked(q.x, y.y + 0.05, q.z, 0.35, 1.7)) break; d -= 0.5; }
      const q = at(d), y = s.world.ground(q.x, q.z, b.p.y + 1.5)?.y ?? b.p.y; Object.assign(P, { state: 'ground', t: 1, move: null, dive: null, yaw, vel: { x: 0, y: 0, z: 0 } }); P.p = { x: q.x, y, z: q.z };
      const still = { ...(await import('/src/sim/types.ts')).NO_INPUT }, draw = async (k, dt = 1 / 15) => { for (let i = 0; i < k; i++) { g.frame(dt); await new Promise(requestAnimationFrame); } };
      g.paused = false; let inp = still; g.bot = { think: () => { if (s.cutscene) s.endCutscene(); return inp; } }; g.rail.snap(P.p, yaw); await draw(3);
      if (view === 'fall' || view === 'after') { inp = { ...still, mx: b.dir.x, mz: b.dir.z, jump: true }; await draw(2); inp = still; let k = 0; while (P.state !== 'dive' && k++ < 120) await draw(1); const m = P.move; while (P.state === 'dive' && !(view === 'fall' && P.t > m.dur * 0.6)) await draw(1); if (view === 'after') await draw(4); return `${P.state} ${[P.p.x, P.p.y, P.p.z].map(v => v.toFixed(1))}`; }
      await draw(view === 'brink' ? 24 : 5); return `${d.toFixed(1)} m back, ${P.state} ${JSON.stringify(g.info()).slice(0, 160)}`;
    }, [n, view]);
    writeFileSync(`${out}/${level}-${n}-${view}.png`, await photograph(p, 'png')); console.log(level, n, view, said);
  }
}
await close(); if (errors.length) { console.error([...new Set(errors)].slice(0, 8).join('\n')); process.exit(1); }
