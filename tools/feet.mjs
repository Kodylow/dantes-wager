/** node tools/feet.mjs shots/duel/duel.trace.json [--all]  What his feet do in a fight traced by `tools/duel.mjs --trace`: where he glides, how fast the ground goes by, how low he goes, and how long he is in what. */
import { readFileSync } from 'node:fs';
const d = JSON.parse(readFileSync(process.argv[2])), all = process.argv.includes('--all'), by = new Map(), v = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]) * 60; let run = null, top = 0, slid = 0; const runs = [];
for (let i = 1; i < d.length; i++) {
  const a = d[i], b = d[i - 1], L = a.LeftToeBase, R = a.RightToeBase, l = v(L, b.LeftToeBase), r = v(R, b.RightToeBase), low = Math.min(L[1], R[1]) - a.p[1], w = Math.min(l, r), down = low < 0.09, flies = !down && a.v > 5.5; /* a run has both feet off the ground now and then */
  const k = a.act === 'ground' && a.clip ? a.v > 1 ? 'goes' : 'stands' : a.act, S = by.get(k) ?? { n: 0, hips: [], slide: 0 }; by.set(k, S); S.n++; S.hips.push(a.Hips[1] - a.p[1]); top = Math.max(top, a.v);
  const bad = w > 1 && !flies; if (bad) { S.slide++; slid++; } if (bad) run = run ?? { from: a.t, act: a.act, worst: 0, m: 0 }; if (bad) { run.to = a.t; run.worst = Math.max(run.worst, w); run.m += w / 60; } else if (run) { runs.push(run); run = null; }
}
const q = (a, u) => [...a].sort((x, y) => x - y)[Math.floor((a.length - 1) * u)];
console.log(`top speed ${top.toFixed(1)} m/s; no foot planted in ${slid} of ${d.length} ticks`); console.log('what'.padEnd(12), 'ticks', 'glides', 'hips low / middle / high');
for (const [k, S] of [...by].sort((a, b) => b[1].n - a[1].n)) console.log(k.padEnd(12), String(S.n).padStart(5), String(S.slide).padStart(6), ' ', [0.05, 0.5, 0.95].map(u => q(S.hips, u).toFixed(2)).join(' / '));
for (const r of runs.sort((a, b) => b.m - a.m).slice(0, all ? 99 : 10)) console.log(`${r.from.toFixed(2)} to ${r.to.toFixed(2)} ${r.act}: glides ${(r.m * 100).toFixed(0)} cm, ${r.worst.toFixed(1)} m/s at worst`);
