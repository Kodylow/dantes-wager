/** Turns runs and pictures into a ranked list of problems. "broken" fails the checks; "look" is for the level's builder to judge. */
import type { Level, V3 } from '../../src/sim/types.ts';
import { hdist } from '../../src/sim/math.ts';
import { KINDS } from './players.ts';
import type { Mark, Run } from './observe.ts';

export const BUDGET = { calls: 300, tris: 1_200_000 };
export interface View { name: string; point?: number; yaw?: number; calls: number; tris: number; file?: string; mean?: number; spread?: number; reached: boolean }
export interface Pictures { level: string; views: View[]; errors: string[]; sheet?: string }
export interface Problem { level: string; severity: 'broken' | 'look'; text: string; repro?: string }
export interface Spot { p: V3; n: number; runs: number; whys: string[]; kinds: string[]; first: { kind: string; seed: number } }

/** Groups marks within `r` metres. Greedy from the first, so the same input always gives the same spots. */
export function spots(runs: Run[], pick: (r: Run) => Mark[], r = 4): Spot[] {
  const out: (Spot & { ids: Set<string>; tally: Map<string, number> })[] = [];
  for (const run of runs) for (const m of pick(run)) {
    let s = out.find(o => hdist(o.p, m.p) < r && Math.abs(o.p.y - m.p.y) < 3);
    if (!s) out.push(s = { p: m.p, n: 0, runs: 0, whys: [], kinds: [], first: { kind: run.kind, seed: run.seed }, ids: new Set(), tally: new Map() });
    s.n++; s.ids.add(`${run.kind}${run.seed}`); s.tally.set(m.why, (s.tally.get(m.why) ?? 0) + 1); if (!s.kinds.includes(run.kind)) s.kinds.push(run.kind);
  }
  return out.map(({ ids, tally, ...s }) => ({ ...s, runs: ids.size, whys: [...tally].sort((a, b) => b[1] - a[1]).map(([w, n]) => `${w} ×${n}`) })).sort((a, b) => b.runs - a.runs || b.n - a.n);
}
const xyz = (p: V3) => `(${p.x}, ${p.y}, ${p.z})`;
export const repro = (r: { level: string; kind: string; seed: number }) => `node tools/lab/run.ts ${r.level} --kind ${r.kind} --seed ${r.seed} --trace`;

export function problems(level: Level, runs: Run[], pics?: Pictures): Problem[] {
  const id = level.id, out: Problem[] = [], add = (severity: Problem['severity'], text: string, r?: Run | { kind: string; seed: number }) => out.push({ level: id, severity, text, repro: r && repro({ level: id, kind: r.kind, seed: r.seed }) });
  const faults = new Map<string, Run[]>(); for (const r of runs) for (const f of r.faults) faults.set(f.why, [...faults.get(f.why) ?? [], r]);
  for (const [why, rs] of faults) add('broken', `${why}, in ${rs.length} run${rs.length > 1 ? 's' : ''}, first at ${xyz(rs[0].faults.find(f => f.why === why)!.p)}`, rs[0]);
  if (level.route.length < 5) add('look', `still a stand-in: only ${level.route.length} route points, so nothing below says much yet`);
  for (const kind of KINDS) {
    const mine = runs.filter(r => r.kind === kind), bad = mine.filter(r => !r.ok); if (!bad.length) continue;
    const by = spots(bad, r => [{ p: r.end, time: r.time, point: r.reached, why: r.why }]);
    if (kind === 'expert') for (const s of by) add('broken', `expert fails ${s.n} of ${mine.length} runs near ${xyz(s.p)}: ${s.whys.join(', ')}`, s.first);
    else for (const s of by.slice(0, 3)) add('look', `${kind} never finishes ${s.n} of ${mine.length} runs, ending near ${xyz(s.p)}: ${s.whys.join(', ')}`, s.first);
  }
  // One bad fall is a mistake; a fifth of all runs dying in one place is the level.
  for (const s of spots(runs, r => r.deaths)) if (s.runs >= Math.max(2, runs.length * 0.2)) add('look', `death spot near ${xyz(s.p)}: ${s.n} deaths in ${s.runs} of ${runs.length} runs, ${s.whys.slice(0, 3).join(', ')} (${s.kinds.join(', ')})`, s.first);
  const finished = runs.filter(r => r.ok);
  for (const s of spots(finished, r => r.stalls)) if (s.runs >= Math.max(2, finished.length * 0.2)) add('look', `slow spot near ${xyz(s.p)}: ${s.runs} of ${finished.length} finished runs lost over 5 s, ${s.whys[0]}`, s.first);
  if (finished.length) {
    const fired = new Set(finished.flatMap(r => r.fired)), never = level.triggers.filter(t => !fired.has(t.id)); if (never.length) add('look', `no player ever set off: ${never.map(t => t.id).join(', ')}`);
    const woken = new Set(finished.flatMap(r => r.woken)), asleep = level.enemies.filter(e => !woken.has(e.id)); if (asleep.length) add('look', `enemies nobody ever woke: ${asleep.map(e => e.id).join(', ')}`);
  }
  if (pics) {
    for (const e of pics.errors) add('broken', `the page reported: ${e.slice(0, 240)}`);
    const over = pics.views.filter(v => v.calls > BUDGET.calls).sort((a, b) => b.calls - a.calls), fat = pics.views.filter(v => v.tris > BUDGET.tris).sort((a, b) => b.tris - a.tris);
    if (over.length) add('look', `${over.length} of ${pics.views.length} views are over ${BUDGET.calls} draw calls; the worst is ${over[0].name} with ${over[0].calls}`);
    if (fat.length) add('look', `${fat.length} of ${pics.views.length} views are over ${BUDGET.tris / 1e6}M triangles; the worst is ${fat[0].name} with ${(fat[0].tris / 1e6).toFixed(2)}M`);
    const lost = pics.views.filter(v => !v.reached); if (lost.length) add('look', `no picture could be taken at: ${lost.map(v => v.name).join(', ')}`);
    const flat = pics.views.filter(v => v.reached && v.spread !== undefined && v.spread < 4); if (flat.length) add('look', `almost blank pictures: ${flat.map(v => v.name).join(', ')}`);
  }
  return out.sort((a, b) => +(b.severity === 'broken') - +(a.severity === 'broken'));
}
