/** node tools/lab/pace.ts <level,level|all> [--in shots/lab]
 *  How a level is paced, from the finished expert and novice runs that run.ts recorded: seconds in each beat, the longest stretch with
 *  nothing new, what there is to do, and where people die. It judges nothing; it is there so that a level can be lengthened without padding. */
import { existsSync, readFileSync } from 'node:fs'; import { pathToFileURL } from 'node:url';
import { LEVELS } from '../../src/levels/index.ts'; import type { Level, V3 } from '../../src/sim/types.ts';
import { sceneLength } from '../../src/render/cine/film.ts'; import { flag, levelsFrom } from './args.ts';
import type { Run } from './observe.ts'; import { spots, type Spot } from './problems.ts'; import { STORIES } from './wiring.ts';

export const PACED = ['expert', 'novice'] as const; type Who = Record<typeof PACED[number], number>;
export interface Quiet { secs: number; from: string; to: string; p: V3 }
export interface Pace { runs: Who; time: Who; scenes: { seen: number; secs: number }; beats: { name: string; secs: Who; deaths: Who }[]; quiet: Record<keyof Who, Quiet | null>; fights: number; groups: number; climbs: number; leaps: number; secrets: string[]; deaths: Spot[] }
const median = (a: number[]) => a.length ? [...a].sort((x, y) => x - y)[a.length >> 1] : 0;
/** The longest gap in one run, counting the start and the end as something. */
export function quiet(r: Run): Quiet {
  const at = [{ time: 0, what: 'the start', p: r.news[0]?.p ?? r.end }, ...r.news, { time: r.time, what: 'the end', p: r.end }]; let q: Quiet = { secs: 0, from: 'the start', to: 'the end', p: r.end };
  for (let i = 1; i < at.length; i++) if (at[i].time - at[i - 1].time > q.secs) q = { secs: at[i].time - at[i - 1].time, from: at[i - 1].what, to: at[i].what, p: at[i - 1].p };
  return q;
}
export function pace(l: Level, runs: Run[]): Pace {
  const of = (k: string) => runs.filter(r => r.kind === k && r.ok && r.beats), who = (f: (rs: Run[], k: string) => number): Who => ({ expert: f(of('expert'), 'expert'), novice: f(of('novice'), 'novice') });
  const best = of('expert'), any = [...best, ...of('novice')], names: string[] = [];
  // In the order they are met. A beat that only some runs see goes after the one it followed.
  for (const r of any) r.beats.forEach((b, i) => { if (!names.includes(b.name)) names.splice(i ? names.indexOf(r.beats[i - 1].name) + 1 : 0, 0, b.name); });
  const stories = Object.values(STORIES).flat(), seen = [...new Set(best.flatMap(r => r.scenes))], fired = new Set(any.flatMap(r => r.fired)), get = (r: Run, n: string) => r.beats.find(b => b.name === n);
  const mid = (rs: Run[]) => rs.length ? rs.map(quiet).sort((a, b) => a.secs - b.secs)[rs.length >> 1] : null;
  return {
    runs: who(rs => rs.length), time: who(rs => median(rs.map(r => r.time))),
    scenes: { seen: median(best.map(r => r.scenes.length)), secs: seen.reduce((n, id) => { const s = stories.find(x => x.id === id); return n + (s ? sceneLength(s) : 0); }, 0) },
    beats: names.map(name => ({ name, secs: who(rs => median(rs.map(r => get(r, name)?.secs ?? 0))), deaths: who(rs => rs.length ? rs.reduce((n, r) => n + (get(r, name)?.deaths ?? 0), 0) / rs.length : 0) })),
    quiet: { expert: mid(best), novice: mid(of('novice')) },
    fights: median(best.map(r => r.fights)), groups: new Set(l.enemies.map(e => e.group)).size, climbs: median(best.map(r => r.climbs)), leaps: median(best.map(r => r.leaps)),
    secrets: l.triggers.filter(t => t.zone && !t.lie && !t.chose && !fired.has(t.id) && t.actions.some(a => a.do === 'cutscene')).map(t => t.id),
    deaths: spots(runs.filter(r => r.kind === 'expert' || r.kind === 'novice'), r => r.deaths).slice(0, 6),
  };
}
export const clock = (s: number) => `${Math.floor(Math.round(s) / 60)}:${String(Math.round(s) % 60).padStart(2, '0')}`;
const xyz = (p: V3) => `(${p.x}, ${p.y}, ${p.z})`;
/** The facts in sentences, shared by the page and the terminal. */
export const facts = (p: Pace): string[] => [
  `Play lasts ${clock(p.time.expert)} for the expert and ${clock(p.time.novice)} for the novice, and the scenes on the way add ${clock(p.scenes.secs)}. The bots never stop to look, so a person takes longer.`,
  ...PACED.flatMap(k => { const q = p.quiet[k]; return q ? [`Longest stretch with nothing new for the ${k}: ${Math.round(q.secs)} s, after ${q.from} near ${xyz(q.p)}, until ${q.to}.`] : []; }),
  `The expert meets ${p.fights} of ${p.groups} groups of enemies, makes ${p.climbs} climbs and ${p.leaps} leaps, and sees ${p.scenes.seen} scenes. Scenes off the route: ${p.secrets.join(', ') || 'none'}.`,
  p.deaths.length ? `Expert and novice deaths: ${p.deaths.map(s => `${s.n} near ${xyz(s.p)} (${s.whys[0].replace(/ ×\d+$/, '')})`).join('; ')}.` : 'No expert or novice died.',
];
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) for (const id of levelsFrom(process.argv[2])) {
  const f = `${flag('in', 'shots/lab')}/runs-${id}.json`; if (!existsSync(f)) { console.error(`${f} is missing: play it first with node tools/lab/run.ts ${id} --kind expert,novice`); process.exitCode = 1; continue; }
  const p = pace(LEVELS[id], JSON.parse(readFileSync(f, 'utf8'))); console.log(`\n${LEVELS[id].title}`); for (const s of facts(p)) console.log(`- ${s}`);
  console.log(`\n  expert  novice  deaths a novice run`); for (const b of p.beats) console.log(`${clock(b.secs.expert).padStart(8)}${clock(b.secs.novice).padStart(8)}${b.deaths.novice.toFixed(1).padStart(8)}  ${b.name}`);
}
