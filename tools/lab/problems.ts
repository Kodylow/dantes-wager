/** Turns runs and pictures into a ranked list of problems. "broken" fails the checks; "look" is for the level's builder to judge. */
import { wiring } from './wiring.ts';
import type { Level, V3 } from '../../src/sim/types.ts';
import { hdist } from '../../src/sim/math.ts';
import { KINDS, type Kind } from './players.ts';
import type { Mark, Run } from './observe.ts';

export const BUDGET = { calls: 450, tris: 4_000_000 };
/** A level nobody has built yet: finishing it proves nothing. */
export const standIn = (l: Level) => l.route.length < 5;
export interface View { name: string; point?: number; yaw?: number; calls: number; tris: number; file?: string; mean?: number; spread?: number; reached: boolean }
export interface Pictures { level: string; views: View[]; errors: string[]; /** Cutscene shots there was no time to photograph. */ skipped?: string[]; sheet?: string }
export interface Problem { level: string; severity: 'broken' | 'look'; text: string; repro?: string }
export interface Spot { by: Record<string, number>; p: V3; n: number; runs: number; whys: string[]; kinds: string[]; first: { kind: string; seed: number } }

/** Groups marks within `r` metres. Greedy from the first, so the same input always gives the same spots. */
export function spots(runs: Run[], pick: (r: Run) => Mark[], r = 4): Spot[] {
  const out: (Spot & { ids: Set<string>; tally: Map<string, number> })[] = [];
  for (const run of runs) for (const m of pick(run)) {
    let s = out.find(o => hdist(o.p, m.p) < r && Math.abs(o.p.y - m.p.y) < 3);
    if (!s) out.push(s = { by: {}, p: m.p, n: 0, runs: 0, whys: [], kinds: [], first: { kind: run.kind, seed: run.seed }, ids: new Set(), tally: new Map() });
    s.n++; const who = `${run.kind}${run.seed}`; if (!s.ids.has(who)) { s.ids.add(who); s.by[run.kind] = (s.by[run.kind] ?? 0) + 1; } s.tally.set(m.why, (s.tally.get(m.why) ?? 0) + 1); if (!s.kinds.includes(run.kind)) s.kinds.push(run.kind);
  }
  return out.map(({ ids, tally, ...s }) => ({ ...s, runs: ids.size, whys: [...tally].sort((a, b) => b[1] - a[1]).map(([w, n]) => `${w} ×${n}`) })).sort((a, b) => b.runs - a.runs || b.n - a.n);
}
const xyz = (p: V3) => `(${p.x}, ${p.y}, ${p.z})`;
export const repro = (r: { level: string; kind: string; seed: number }) => `node tools/lab/run.ts ${r.level} --kind ${r.kind} --seed ${r.seed} --trace`;

/** Runs that prove a level, by kind of player. */
export const NEED: Record<Kind, number> = { expert: 20, novice: 10, sprinter: 10, wanderer: 10, masher: 10, leaper: 10 };

export function problems(level: Level, runs: Run[], pics?: Pictures, drill?: Run): Problem[] {
  const id = level.id, out: Problem[] = [], add = (severity: Problem['severity'], text: string, r?: Run | { kind: string; seed: number }) => out.push({ level: id, severity, text, repro: r && repro({ level: id, kind: r.kind, seed: r.seed }) });
  for (const w of wiring(level)) add('broken', w);
  const goal = level.route.at(-1), early = runs.find(r => r.kind === 'expert' && r.ok && goal && r.reached < r.total - 1 && hdist(r.end, goal.p) > 12);
  if (early) add('broken', `the level ends at ${xyz(early.end)}, on route point ${early.reached} of ${early.total}, long before the route does`, early);
  if (drill) {
    const cmd = `${repro(drill)} --drill`; for (const f of drill.faults) if (!runs.some(r => r.faults.some(x => x.why === f.why))) out.push({ level: id, severity: 'broken', text: `${f.why}, near ${xyz(f.p)}`, repro: cmd });
    if (!drill.ok && !drill.faults.length && runs.some(r => r.kind === 'expert' && r.ok)) out.push(drill.why.includes('could get back')
      // The checkpoint was sound, but arriving at another moment was enough to miss something the bot cannot retry.
      ? { level: id, severity: 'look', text: `the expert only gets past ${xyz(drill.end)} at some timings: arriving at another moment, it misses and has to go back`, repro: cmd }
      : { level: id, severity: 'broken', text: `the expert cannot finish after dying once at each checkpoint: ${drill.why} near ${xyz(drill.end)}`, repro: cmd });
  }
  const faults = new Map<string, Run[]>(); for (const r of runs) for (const f of r.faults) faults.set(f.why, [...faults.get(f.why) ?? [], r]);
  for (const [why, rs] of faults) add('broken', `${why}, in ${rs.length} run${rs.length > 1 ? 's' : ''}, first at ${xyz(rs[0].faults.find(f => f.why === why)!.p)}`, rs[0]);
  for (const kind of KINDS) {
    const mine = runs.filter(r => r.kind === kind), bad = mine.filter(r => !r.ok); if (!bad.length) continue;
    const strayed = kind === 'expert' ? [] : bad.filter(r => r.why.includes('could get back')), ends = (rs: Run[]) => spots(rs, r => [{ p: r.end, time: r.time, point: r.reached, why: r.why }]);
    if (kind === 'expert') for (const s of ends(bad)) add('broken', `expert fails ${s.n} of ${mine.length} runs near ${xyz(s.p)}: ${s.whys.join(', ')}`, s.first);
    else for (const s of ends(bad.filter(r => !strayed.includes(r))).slice(0, 4)) add('look', `${kind} never finishes ${s.n} of ${mine.length} runs, ending near ${xyz(s.p)}: ${s.whys.join(', ')}`, s.first);
    // The bot lost its way but the place has a way out, so the level is only at fault if many leave the route there.
    if (strayed.length) add('look', `${kind} left the route and the bot could not rejoin it in ${strayed.length} of ${mine.length} runs, though there is a way back: near ${ends(strayed).slice(0, 4).map(s => `${xyz(s.p)} ×${s.n}`).join(', ')}`, strayed[0]);
  }
  // One bad fall is a mistake; a fifth of all runs, or a third of one kind of player, dying in one place is the level.
  // Random buttons over a drop kill the masher everywhere, so it counts only among all players.
  const common = (s: Spot, of: Run[]) => s.runs >= Math.max(2, of.length * 0.2) || Object.entries(s.by).some(([k, n]) => k !== 'masher' && n >= Math.max(2, of.filter(r => r.kind === k).length * 0.3));
  const deadly = spots(runs, r => r.deaths).filter(s => common(s, runs)), shown = 8;
  if (deadly.length > shown) add('look', `${deadly.length - shown} more death spots are marked on the map`);
  for (const s of deadly.slice(0, shown)) add('look', `death spot near ${xyz(s.p)}: ${s.n} deaths in ${s.runs} of ${runs.length} runs, ${s.whys.slice(0, 3).join(', ')} (${s.kinds.join(', ')})`, s.first);
  const finished = runs.filter(r => r.ok);
  for (const s of spots(finished, r => r.stalls)) if (common(s, finished)) add('look', `slow spot near ${xyz(s.p)}: ${s.runs} of ${finished.length} finished runs lost over 5 s, ${s.whys[0]}`, s.first);
  if (finished.length) {
    const fired = new Set(finished.flatMap(r => r.fired)), never = level.triggers.filter(t => !t.lie && !fired.has(t.id)); if (never.length) add('look', `nobody set off, which is fine for secrets and other answers: ${never.map(t => t.id).join(', ')}`);
    const woken = new Set(finished.flatMap(r => r.woken)), asleep = level.enemies.filter(e => !woken.has(e.id)); if (asleep.length) add('look', `enemies nobody ever woke: ${asleep.map(e => e.id).join(', ')}`);
  }
  if (pics) {
    for (const e of pics.errors) add('broken', `the page reported: ${e.slice(0, 240)}`);
    const over = pics.views.filter(v => v.calls > BUDGET.calls).sort((a, b) => b.calls - a.calls), fat = pics.views.filter(v => v.tris > BUDGET.tris).sort((a, b) => b.tris - a.tris);
    if (over.length) add('look', `${over.length} of ${pics.views.length} views are over ${BUDGET.calls} draw calls; the worst is ${over[0].name} with ${over[0].calls}`);
    if (fat.length) add('look', `${fat.length} of ${pics.views.length} views are over ${BUDGET.tris / 1e6}M triangles; the worst is ${fat[0].name} with ${(fat[0].tris / 1e6).toFixed(2)}M`);
    const lost = pics.views.filter(v => !v.reached); if (lost.length) add('look', `no picture could be taken at: ${lost.map(v => v.name).join(', ')}`);
    if (pics.skipped?.length) add('look', `there was no time to photograph ${pics.skipped.length} cutscene shots: ${pics.skipped.slice(0, 6).join(', ')}${pics.skipped.length > 6 ? ' and more' : ''}`);
    const flat = pics.views.filter(v => v.reached && v.spread !== undefined && v.spread < 4); if (flat.length) add('look', `almost blank pictures: ${flat.map(v => v.name).join(', ')}`);
  }
  return out.sort((a, b) => +(b.severity === 'broken') - +(a.severity === 'broken'));
}
