/** node tools/proving.ts [seeds]: the proving ground, fought by the same players with and without the hand. Does turning the elements win, and is all of it used? */
import { Bot, EXPERT, NOVICE } from '../src/bot/bot.ts'; import { Turner } from '../src/bot/turner.ts'; import { Sim } from '../src/sim/sim.ts'; import L from '../src/levels/proving.ts';
const N = +(process.argv[2] ?? 12), med = (a: number[]) => [...a].sort((x, y) => x - y)[a.length >> 1] ?? 0;
for (const [who, pr] of [['expert', EXPERT], ['novice', NOVICE]] as const) for (const hand of [false, true]) {
  const r = { won: 0, t: [] as number[], hurt: [] as number[], used: {} as Record<string, number>, ev: {} as Record<string, number>, kills: {} as Record<string, number> };
  for (let seed = 1; seed <= N; seed++) {
    const s = new Sim(L, seed), b = new Bot(s, pr, seed), t = new Turner(s, b); let hurt = 0, last = 100; while (!s.done && s.time < 400 && s.deaths === 0) { for (const e of s.step(hand ? t.think() : b.think())) { const k = e.t === 'status' && e.on && e.target !== 'hero' ? e.kind : e.t === 'matter' ? e.m.t === 'react' ? `${e.m.a}+${e.m.b}` : null : ['shatter', 'answered', 'kneel', 'broken'].includes(e.t) ? e.t : null; if (k) r.ev[k] = (r.ev[k] ?? 0) + 1; if (e.t === 'kill') r.kills[e.move ?? '?'] = (r.kills[e.move ?? '?'] ?? 0) + 1; } hurt += Math.max(0, last - s.player.hp); last = s.player.hp; }
    if (s.done) { r.won++; r.t.push(s.time); r.hurt.push(hurt); } for (const [k, n] of Object.entries(t.used)) r.used[k] = (r.used[k] ?? 0) + n!;
  }
  const per = (o: Record<string, number>) => Object.entries(o).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k} ${(n / N).toFixed(1)}`).join(', ');
  console.log(`${who} ${hand ? 'with the hand' : 'blade alone '}: unbeaten ${r.won}/${N}, median ${med(r.t).toFixed(0)} s, wounds ${med(r.hurt).toFixed(0)}\n   taken up: ${per(r.used)}\n   and so: ${per(r.ev)}\n   ended by: ${per(r.kills)}`);
}
