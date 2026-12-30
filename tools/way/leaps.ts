/** node tools/way/leaps.ts [level|all]
 *  Every leap of faith, tried from every place inside its zone where a man can stand. Says for each: from how many places it works, whether the way down goes through stone, whether the landing can be seen from the brink, whether the brink itself lies in the zone (outside it key and leap are gone at the very edge), and how far back from the brink a press already takes him. */
import { LEVELS } from '../../src/levels/index.ts'; import { Sim } from '../../src/sim/sim.ts'; import { NO_INPUT } from '../../src/sim/types.ts'; import { brink, outward } from '../../src/sim/offer.ts';
const want = process.argv[2] ?? 'all'; let bad = 0;
for (const [id, level] of Object.entries(LEVELS)) {
  if (want !== 'all' && want !== id || !level!.leaps.length) continue; const bare = () => new Sim({ ...level!, enemies: [], triggers: [], strikes: [], winds: [], hazards: [] }, 1);
  level!.leaps.forEach((l, n) => {
    const w = bare().world, b = brink((x, z, y) => w.ground(x, z, y), l), { c, h } = l.zone; let tried = 0, works = 0, back = 0; const why = new Map<string, number>(), say = (t: string) => why.set(t, (why.get(t) ?? 0) + 1); let s = bare(); const hit = new Set<string>();
    for (let x = c.x - h.x + 0.3; x < c.x + h.x; x += Math.max(0.8, h.x / 5)) for (let z = c.z - h.z + 0.3; z < c.z + h.z; z += Math.max(0.8, h.z / 5)) {
      const g = w.ground(x, z, c.y + h.y); if (!g || g.y < c.y - h.y || w.blocked(x, g.y, z, 0.3, 1.6)) continue; tried++; s = bare();
      Object.assign(s.player, { p: { x, y: g.y + 0.02, z }, state: 'ground' }); s.step(NO_INPUT); s.step(NO_INPUT); const o = outward(l), d = Math.hypot(o.x - x, o.z - z) || 1; let dived = false, stone = 0;
      for (let k = 0; k < 480; k++) { for (const e of s.step({ ...NO_INPUT, mx: k < 2 ? (o.x - x) / d : 0, mz: k < 2 ? (o.z - z) / d : 0, jump: k === 0 })) if (e.t === 'dive') dived = true; const P = s.player; if (P.state === 'dive' && P.move && P.t > 0.12 && P.t < P.move.dur - 0.1 && w.blocked(P.p.x, P.p.y + 0.3, P.p.z, 0.2, 1.2)) { stone++; for (const q of level!.solids) { const c = Math.cos(q.yaw), n = Math.sin(q.yaw), a = P.p.x - q.c.x, b = P.p.z - q.c.z; if (!q.off && Math.abs(a * c - b * n) < q.h.x + 0.2 && Math.abs(a * n + b * c) < q.h.z + 0.2 && Math.abs(P.p.y + 0.9 - q.c.y) < q.h.y + 0.6) hit.add(`${q.id}/${q.skin ?? ''} top ${(q.c.y + q.h.y).toFixed(1)}`); } } if (dived && P.state !== 'dive' && k > 60 && P.t > 1) break; }
      const P = s.player; if (!dived) say('no leap'); else if (P.state === 'dead' || s.deaths) say('killed him'); else if (!level!.leaps.some(l => Math.hypot(P.p.x - l.to.x, P.p.z - l.to.z) < 4 && Math.abs(P.p.y - l.to.y) < 1.5)) say(`came down at ${[P.p.x, P.p.y, P.p.z].map(v => v.toFixed(1))}`); else if (stone > 3) say('through stone'); else works++;
      if (b) back = Math.max(back, (b.p.x - x) * b.dir.x + (b.p.z - z) * b.dir.z);
    }
    const eye = b && { x: b.p.x + b.dir.x * 0.5, y: b.p.y + 1.6, z: b.p.z + b.dir.z * 0.5 }, seen = !!eye && w.ray(eye, { x: l.to.x, y: l.to.y + 0.6, z: l.to.z }) >= 0.97, carried = !b && level!.movers.some(m => m.id), past = b ? Math.max(0, Math.abs(b.p.x - c.x) - h.x, Math.abs(b.p.z - c.z) - h.z) : 0, fault = !carried && (!b || !tried || works < tried || past > 0.01); if (fault) bad++;
    console.log(`${id.padEnd(10)} ${String(n).padStart(2)} ${fault ? 'FAULT' : carried ? 'moved' : seen ? 'good ' : 'UNSEEN'} works ${works}/${tried}  drop ${b ? (b.p.y - l.to.y).toFixed(0) : '?'} m, ${b ? Math.hypot(l.to.x - b.p.x, l.to.z - b.p.z).toFixed(0) : '?'} m out, up to ${back.toFixed(1)} m back  brink ${b ? [b.p.x, b.p.y, b.p.z].map(v => v.toFixed(1)) : 'none'}${past > 0.01 ? `  BRINK ${past.toFixed(2)} m outside its zone` : ''}  ${[...why].map(([k, v]) => `${k} x${v}`).join('; ')}${hit.size ? `  [${[...hit].slice(0, 5)}]` : ''}`);
  });
}
console.log(bad ? `${bad} leaps to look at` : 'every leap works from wherever it can be asked for'); process.exit(bad ? 1 : 0);
