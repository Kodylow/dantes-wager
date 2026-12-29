/** node tools/combat.ts [seeds] [fight]: how fights go for several kinds of player. Exit code 1 if a target is missed. */
import { pathToFileURL } from 'node:url';
import { availableParallelism } from 'node:os';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';
import { Bot, EXPERT, NOVICE } from '../src/bot/bot.ts';
import { ASHEN, at, Kit, level } from '../src/levels/kit.ts';
import { DT, hdist } from '../src/sim/math.ts';
import { Sim } from '../src/sim/sim.ts';
import { NO_INPUT, type EnemyKind, type Input, type IreBand, type Level } from '../src/sim/types.ts';

/** The standard fights. The player starts at the centre, whole, with everyone awake. */
export const FIGHTS: Record<string, EnemyKind[]> = {
  'umbra': ['umbra'], '2 umbrae': ['umbra', 'umbra'], '3 umbrae': ['umbra', 'umbra', 'umbra'],
  'brute': ['brute'], 'brute, 2 umbrae': ['brute', 'umbra', 'umbra'],
  '2 hounds': ['hound', 'hound'], '3 hounds': ['hound', 'hound', 'hound'],
  'archer, 2 umbrae': ['archer', 'umbra', 'umbra'], 'archer, umbra, 2 hounds': ['archer', 'umbra', 'hound', 'hound'],
};
/** The demons of the arsenal, fought with the blade alone. Reported beside the standard fights and held to the first target; the other targets are about the standard ones. */
export const DEMONS: Record<string, EnemyKind[]> = { 'ember': ['ember'], '2 embers': ['ember', 'ember'], 'ember, umbra': ['ember', 'umbra'], 'scourger': ['scourger'], 'scourger, umbra': ['scourger', 'umbra'], 'cherub': ['cherub'] };
const ALL = { ...FIGHTS, ...DEMONS };
/** Adept: reads three blows in four. After passive come three that look for exploits. */
export const PLAYERS = ['expert', 'adept', 'novice', 'masher', 'passive', 'parry spam', 'roll spam', 'circler'] as const;
export type Who = (typeof PLAYERS)[number];

export function arena(kinds: EnemyKind[]): Level {
  const k = new Kit(); k.slab(0, 0, 0, 44, 44, 2); for (const [x, z, w, d] of [[0, 22.5, 46, 1], [0, -22.5, 46, 1], [22.5, 0, 1, 46], [-22.5, 0, 1, 46]]) k.slab(x, 6, z, w, d, 8);
  kinds.forEach((kind, i) => { const a = (i - (kinds.length - 1) / 2) * 0.6, r = kind === 'archer' ? 14 : 9; k.enemy(`e${i}`, kind, Math.sin(a) * r, 0, -Math.cos(a) * r, 'g', { dormant: true }); }); k.go('fight', 0, 0, -3);
  return level(k, { id: 'arena', title: '', canto: '', mood: ASHEN, gifts: { wrath: false } /* this measures the blade alone */, spawn: at(0, 0, 0), yaw: 0, killY: -20, triggers: [{ id: 'go', actions: [{ do: 'spawn', group: 'g' }] }, { id: 'won', cleared: 'g', actions: [{ do: 'next', level: 'end' }] }] });
}
/** Players that never read the enemy. They push the stick at the nearest foe and press on a fixed beat (7.5 a second). */
function reflex(sim: Sim, who: Who): Input {
  const P = sim.player.p, inp = { ...NO_INPUT }, n = sim.tick, tap = (every: number, off = 0) => (n + off) % every < 2; if (who === 'passive') return inp;
  const e = sim.enemies.filter(o => o.state !== 'dead').sort((a, b) => hdist(a.p, P) - hdist(b.p, P))[0]; if (!e) return inp; const d = hdist(e.p, P) || 1, x = (e.p.x - P.x) / d, z = (e.p.z - P.z) / d;
  inp.mx = x; inp.mz = z; inp.sprint = d > 6; inp.attack = d < 4 && tap(8);
  if (who === 'parry spam' && d < 5) { inp.parry = tap(8, 4); inp.attack = d < 4 && n % 90 < 2; }
  if (who === 'roll spam' && d < 5) { inp.dodge = tap(8, 4); inp.attack = d < 4 && n % 45 < 2; }
  if (who === 'circler' && d < 5) { inp.mx = -z * 0.9 + x * 0.3; inp.mz = x * 0.9 + z * 0.3; }
  return inp;
}
export interface Bout { won: boolean; time: number; hp: number; parries: number; evades: number; wraths: number; swings: number; blocked: number; blows: number; unseen: number; /** Blows that bit, and umbrae felled. Blows per umbra is how spongy it feels. */ bites: number; felled: number; dealt: Record<string, number>; taken: Record<string, number>; band: Record<IreBand, number> }
export function bout(kinds: EnemyKind[], who: Who, seed: number, limit = 180): Bout {
  const sim = new Sim(arena(kinds), seed), bot = who === 'expert' ? new Bot(sim, EXPERT, seed) : who === 'adept' ? new Bot(sim, { skill: 0.75, aggression: 0.8 }, seed) : who === 'novice' ? new Bot(sim, NOVICE, seed) : null, behind = new Map<string, boolean>();
  const o: Bout = { won: false, time: 0, hp: 0, parries: 0, evades: 0, wraths: 0, swings: 0, blocked: 0, blows: 0, unseen: 0, bites: 0, felled: 0, dealt: {}, taken: {}, band: { sullen: 0, calm: 0, righteous: 0, wrath: 0 } };
  while (!sim.done && !sim.deaths && sim.time < limit) {
    for (const e of sim.step(bot ? bot.think() : reflex(sim, who))) {
      if (e.t === 'parry') o.parries++; else if (e.t === 'evade') o.evades++; else if (e.t === 'wrath') o.wraths++; else if (e.t === 'swing') o.swings++;
      else if (e.t === 'windup') { const f = sim.enemies.find(q => q.state === 'windup' && hdist(q.p, e.p) < 0.01); if (f) { const P = sim.player, x = f.p.x - P.p.x, z = f.p.z - P.p.z; behind.set(f.id, (x * -Math.sin(P.yaw) + z * -Math.cos(P.yaw)) / (Math.hypot(x, z) || 1) < -0.3); } }
      else if (e.t === 'hurt' && e.by) { const kind = sim.enemies.find(q => q.id === e.by)!.spawn.kind; o.taken[kind] = (o.taken[kind] ?? 0) + (e.dmg ?? 0); o.blows++; if (behind.get(e.by)) o.unseen++; }
      if (e.t === 'hit' || e.t === 'kill') { o.dealt[e.move!] = (o.dealt[e.move!] ?? 0) + (e.dmg ?? 0); if (e.t === 'hit' && e.blocked) o.blocked++; else if (!(e.t === 'hit' && e.move === 'finish') /* the beats of one finisher are not blows */ && sim.enemies.find(q => q.id === e.target)?.spawn.kind === 'umbra') { o.bites++; if (e.t === 'kill') o.felled++; } }
    }
    if (sim.inCombat) o.band[sim.band] += DT;
  }
  o.won = sim.done; o.time = sim.time; o.hp = sim.player.hp; return o;
}
export interface Row { win: number; time: number; hp: number; parries: number; evades: number; wraths: number; blocked: number; unseen: number; /** Blows that bit for each umbra felled. */ bites: number; dealt: Record<string, number>; taken: Record<string, number>; band: Record<string, number> }
const share = (rows: Record<string, number>[]) => { const t: Record<string, number> = {}; let n = 0; for (const r of rows) for (const k in r) { t[k] = (t[k] ?? 0) + r[k]; n += r[k]; } for (const k in t) t[k] /= n || 1; return t; };
const mean = (a: number[]) => a.reduce((x, y) => x + y, 0) / (a.length || 1), median = (a: number[]) => [...a].sort((x, y) => x - y)[a.length >> 1] ?? NaN;
export function summary(b: Bout[]): Row {
  const won = b.filter(x => x.won); return { win: won.length / b.length, time: median((won.length ? won : b).map(x => x.time)), hp: mean(won.map(x => x.hp)), parries: mean(b.map(x => x.parries)), evades: mean(b.map(x => x.evades)), wraths: mean(b.map(x => x.wraths)), blocked: b.reduce((n, x) => n + x.blocked, 0) / (b.reduce((n, x) => n + x.swings, 0) || 1), unseen: b.reduce((n, x) => n + x.unseen, 0) / (b.reduce((n, x) => n + x.blows, 0) || 1), bites: won.reduce((n, x) => n + x.bites, 0) / (won.reduce((n, x) => n + x.felled, 0) || 1), dealt: share(b.map(x => x.dealt)), taken: share(b.map(x => x.taken)), band: share(b.map(x => x.band)) };
}
if (!isMainThread && workerData?.job === 'bouts') parentPort!.on('message', ([name, who, from, to]: [string, Who, number, number]) => { const b: Bout[] = []; for (let s = from; s <= to; s++) b.push(bout(ALL[name], who, s)); parentPort!.postMessage(b); });
/** Every pairing over seeds 1 to `seeds`, spread over the processor's cores. The result does not depend on how many there are. */
async function fightAll(names: string[], seeds: number) {
  const jobs = names.flatMap(n => PLAYERS.flatMap(w => { const o: [string, Who, number, number][] = []; for (let s = 1; s <= seeds; s += 25) o.push([n, w, s, Math.min(seeds, s + 24)]); return o; })), out: Bout[][] = []; let next = 0;
  await Promise.all(Array.from({ length: Math.min(jobs.length, availableParallelism()) }, () => new Promise<void>((done, fail) => {
    const w = new Worker(new URL(import.meta.url), { workerData: { job: 'bouts' } }); let i = -1; const give = () => { if (next >= jobs.length) { void w.terminate(); done(); return; } i = next++; w.postMessage(jobs[i]); };
    w.on('message', (b: Bout[]) => { out[i] = b; give(); }); w.on('error', fail); give();
  })));
  const by = new Map<string, Bout[]>(); jobs.forEach(([n, w], i) => { const k = `${n}/${w}`; by.set(k, [...(by.get(k) ?? []), ...out[i]]); }); return by;
}
if (isMainThread && process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const seeds = +(process.argv[2] ?? 100), only = process.argv[3], pc = (x: number) => `${Math.round(x * 100)}%`, list = (r: Record<string, number>) => Object.entries(r).filter(e => e[1] > 0.005).sort((a, b) => b[1] - a[1]).map(([k, x]) => `${k} ${pc(x)}`).join(', ') || '-';
  const names = Object.keys(ALL).filter(n => !only || only === n), fought = await fightAll(names, seeds), all = new Map<Who, Bout[]>(PLAYERS.map(w => [w, []])), cell = new Map<string, Row>();
  for (const name of names) {
    console.log(`\n${name}\n  player      win  median s  hp left  parries  evades  wraths  blocked  from behind  blows/umbra`);
    for (const w of PLAYERS) { const b = fought.get(`${name}/${w}`)!; if (name in FIGHTS) all.get(w)!.push(...b); const r = summary(b); cell.set(`${name}/${w}`, r); console.log(`  ${w.padEnd(10)}${pc(r.win).padStart(5)}${r.time.toFixed(1).padStart(10)}${r.hp.toFixed(0).padStart(9)}${r.parries.toFixed(1).padStart(9)}${r.evades.toFixed(1).padStart(8)}${r.wraths.toFixed(1).padStart(8)}${pc(r.blocked).padStart(9)}${pc(r.unseen).padStart(13)}${(r.bites ? r.bites.toFixed(1) : '-').padStart(13)}`); }
  }
  console.log('\nAll fights together');
  const sum = new Map(PLAYERS.map(w => [w, summary(all.get(w)!)])); for (const [w, r] of sum) console.log(`  ${w}: wins ${pc(r.win)}\n    deals ${list(r.dealt)}\n    takes ${list(r.taken)}\n    ire   ${list(r.band)}`);
  const S = (w: Who) => sum.get(w)!, three = cell.get('3 umbrae/expert'), threeN = cell.get('3 umbrae/novice'), lowest = Math.min(...[...cell].filter(([k]) => k.endsWith('/expert')).map(([, r]) => r.win)), most = (w: Who) => Math.max(...Object.values(S(w).dealt));
  const gates: [string, boolean, string][] = [
    ['expert wins over 95% of every fight', lowest > 0.95, pc(lowest)], ['novice wins 50-80% overall', S('novice').win >= 0.5 && S('novice').win <= 0.8, pc(S('novice').win)],
    ['masher wins under 40% overall', S('masher').win < 0.4, pc(S('masher').win)], ['passive wins none', S('passive').win < 0.02, pc(S('passive').win)],
    ['no exploit player wins over 40%', Math.max(S('parry spam').win, S('roll spam').win, S('circler').win) < 0.4, `parry ${pc(S('parry spam').win)}, roll ${pc(S('roll spam').win)}, circle ${pc(S('circler').win)}`],
    ...(three && threeN ? [['3 umbrae, expert, median 15-35 s', three.time >= 15 && three.time <= 35, three.time.toFixed(1)], ['3 umbrae, novice, median 15-35 s', threeN.time >= 15 && threeN.time <= 35, threeN.time.toFixed(1)]] as [string, boolean, string][] : []),
    ...(three && threeN ? [['an umbra falls to 3-6 blows that bite (expert, novice)', Math.min(three.bites, threeN.bites) >= 3 && Math.max(three.bites, threeN.bites) <= 6, `${three.bites.toFixed(1)}, ${threeN.bites.toFixed(1)}`]] as [string, boolean, string][] : []),
    ['no move over half the damage (expert, novice)', Math.max(most('expert'), most('novice')) <= 0.5, `${pc(most('expert'))}, ${pc(most('novice'))}`],
    ['expert is righteous more than the masher', S('expert').band.righteous > S('masher').band.righteous, `${pc(S('expert').band.righteous)} against ${pc(S('masher').band.righteous)}`],
    ['blows begun behind the player under 10% (expert, novice)', Math.max(S('expert').unseen, S('novice').unseen) < 0.1, `${pc(S('expert').unseen)}, ${pc(S('novice').unseen)}`],
  ];
  console.log('\nTargets'); for (const [n, ok, x] of gates) console.log(`  ${ok ? 'met   ' : 'MISSED'} ${n}: ${x}`); process.exitCode = gates.every(g => g[1]) ? 0 : 1;
}
