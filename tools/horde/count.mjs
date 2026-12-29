/** node tools/horde/count.mjs [seconds,...] [--seed 1] [--out shots] : what fills a view of the slaughter, in triangles, every pass counted: by mesh, at those moments of the slaughter. Photographs each. `--who Body,Weapon`: also whose each of those is, and for which camera it is drawn. */
import { writeFileSync, mkdirSync } from 'node:fs'; import { openGame, photograph } from '../lab/page.mjs';
const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf('--' + k); return i < 0 ? d : a[i + 1]; }, out = opt('out', 'shots'), times = (a[0]?.startsWith('--') ? '' : a[0] ?? '') || '10,20,35,50', who = opt('who', '').split(',').filter(Boolean); mkdirSync(out, { recursive: true });
const { page: p, load, close, errors } = await openGame({ port: +opt('port', 5421), width: 960 }); await load('slaughter');
await p.waitForFunction(() => { const g = window.__g; g.paused = true; g.frame(1 / 60); g.paused = false; return !g.stage.loading; }, null, { timeout: 180000, polling: 500 });
await p.evaluate(async () => { const g = window.__g, s = g.sim; await g.legion?.coming; while (s.cutscene) s.endCutscene(); g.ff(0); window.__draw = g.steady.during.bind(g.steady); });
for (const t of times.split(',')) {
  const r = await p.evaluate(async ([t, who]) => {
    const g = window.__g, s = g.sim, L = g.legion; g.steady.during = () => {}; for (let n = 0; n < 9000 && s.time < t; n++) { s.player.hp = 100; g.frame(1 / 60); } g.steady.during = window.__draw;
    const I = g.r.info, plain = I.update, T = new Map(); I.update = function (o, count, n) { let k = o.name; for (let q = o; !k && q; q = q.parent) k = q.name && `in ${q.name}`; k ||= 'nameless'; const r = T.get(k) ?? [0, 0, 0]; r[0] += o.isMesh ? count / 3 * n / 1000 : 0; r[1]++; r[2] = Math.max(r[2], n); T.set(k, r); return plain.call(this, o, count, n); };
    const B = g.r.backend, draw = B.draw, W = new Map(); B.draw = function (o, i) { if (who.includes(o.object.name)) { let q = o.object, k = ''; while (q) { if (q.name && q !== o.object) k += `<${q.name}`; q = q.parent; } const c = o.camera, id = `${o.object.name}${k.slice(0, 60)} #${o.object.id}`, r = W.get(id) ?? {}; const cam = `${c.type.slice(0, 5)}${c.id}`, n = Math.round((o.getDrawParameters?.()?.vertexCount ?? 0) / 3); (r[cam] ??= []).push(n); W.set(id, r); } return draw.call(this, o, i); };
    I.reset(); g.frame(0.0001); I.update = plain; B.draw = draw; const all = [I.render.triangles, I.render.drawCalls], rows = [...T].sort((x, y) => y[1][0] - x[1][0]).slice(0, 30); await new Promise(requestAnimationFrame);
    return { at: +s.time.toFixed(1), awake: s.enemies.filter(e => e.state !== 'dormant' && e.state !== 'dead').length, lying: L.laid.length, all: Math.round(all[0] / 1000), calls: all[1], rows, whose: [...W] };
  }, [+t, who]);
  writeFileSync(`${out}/count-${t}.jpg`, await photograph(p)); console.log(`${r.at} s: ${r.all}k triangles, ${r.calls} calls, ${r.awake} awake, ${r.lying} lying\n  ` + r.rows.map(([k, x]) => `${k}: ${Math.round(x[0])}k in ${x[1]} calls, ${x[2]} of it`).join('\n  ')); for (const [k, x] of r.whose) console.log('    ' + k, Object.entries(x).map(([c, n]) => `${c}: ${n.join('+')}`).join(', '));
}
if (errors.length) console.log(errors.slice(0, 5)); await close();
