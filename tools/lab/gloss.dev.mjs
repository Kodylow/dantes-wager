/** node tools/lab/gloss.dev.mjs <out folder>: photographs what the guide says in play, and one question answered rightly and one wrongly. */
import { mkdirSync, writeFileSync } from 'node:fs'; import { openGame, photograph, playTo } from './page.mjs';
const out = process.argv[2] ?? 'shots/teach'; mkdirSync(out, { recursive: true }); const { page: p, errors, load, close } = await openGame({ port: 5391, width: 1280 });
const snap = async n => writeFileSync(`${out}/${n}.png`, await photograph(p, 'png'));
try {
  if (await load('styx')) {
    await p.evaluate(playTo, [3, false]);
    const say = w => p.evaluate(async w => { const g = window.__g, G = g.hud.guide; g.hud.cards = true; g.frame(1 / 60); g.hud.wantCard = false; g.hud.t.card = g.hud.t.hint = 0; g.sim.enemies.length = 0; const { canto } = await import('/src/teach/cantos.ts'), { SCENES } = await import('/src/story/index.ts'); G.now = w.n ? { kind: 'canto', canto: canto(w.n) } : { kind: 'reading', id: w.id, text: SCENES[w.id].teach.point, ascend: true }; G.left = 9; for (let k = 0; k < 6; k++) { g.frame(1 / 60); await new Promise(requestAnimationFrame); } await new Promise(r => setTimeout(r, 900)); }, w);
    await say({ n: 8 }); await snap('canto'); await say({ id: 'styx.argenti' }); await snap('reading');
    for (const [n, k] of [[8, 2], [26, 0]]) { await p.evaluate(async ([n, k]) => { document.querySelector('.menu')?.remove(); const { canto } = await import('/src/teach/cantos.ts'), { question } = await import('/src/ui/teach.ts'), m = document.createElement('div'), s = document.createElement('section'); m.className = 'menu pause'; s.className = 'sheet'; s.append(question(canto(n), () => {}, () => {}, false)); m.append(s); document.getElementById('ui').append(m); s.querySelectorAll('.answers button')[k].click(); await new Promise(r => setTimeout(r, 500)); }, [n, k]); await snap(`question-${n}`); }
  }
} catch (e) { errors.push(String(e)); } await close(); if (errors.length) { console.error(errors.join('\n')); process.exit(1); }
