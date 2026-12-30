/** node tools/lab/run.ts <level,level|all> [--kind expert,masher] [--seeds 10] [--expert-seeds 20] [--seed 7] [--limit 1800] [--jobs 4] [--out shots/lab] [--trace [--drill]]
 *  Five kinds of player over many seeds, in parallel. Writes <out>/runs-<level>.json; `report.ts` reads them.
 *  Exits 1 only if the run itself is misused: the verdict belongs to the report. --trace plays one kind and seed in this process and prints a timeline; --drill also kills the player once after every checkpoint. */
import { mkdirSync, writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { Worker } from 'node:worker_threads';
import { LEVELS } from '../../src/levels/index.ts';
import { EXTRA, KINDS, type Kind } from './players.ts';
import { LIMITS, observe, type Run } from './observe.ts';
import { flag, has, levelsFrom, whole } from './args.ts';

const ids = levelsFrom(process.argv[2]), kinds = (flag('kind', KINDS.join(',')).split(',')) as Kind[], limit = whole('limit', LIMITS.seconds), out = flag('out', 'shots/lab');
for (const k of kinds) if (![...KINDS, ...EXTRA].includes(k)) { console.error(`unknown kind ${k}; choose from ${[...KINDS, ...EXTRA].join(', ')}`); process.exit(1); }
const one = has('seed') ? whole('seed', 1) : null;
if (has('trace')) { for (const id of ids) for (const k of kinds) { console.log(`${id} ${k} seed ${one ?? 1}`); observe(LEVELS[id], k, one ?? 1, limit, s => console.log(s), has('drill')); } process.exit(0); }

const seeds = whole('seeds', 10), expert = whole('expert-seeds', Math.max(20, seeds));
const jobs = ids.flatMap(level => kinds.flatMap(kind => (one !== null ? [one] : Array.from({ length: kind === 'expert' ? expert : seeds }, (_, i) => i + 1)).map(seed => ({ level, kind, seed, limit }))));
type Job = { level: string; kind: Kind; seed: number; limit: number; drill?: boolean };
const pool = async (queue: Job[]) => {
  const results: Run[] = []; let next = 0;
  await Promise.all(Array.from({ length: Math.min(queue.length, whole('jobs', availableParallelism())) }, () => new Promise<void>((done, fail) => {
    const w = new Worker(new URL('./worker.ts', import.meta.url)); let mine = -1;
    const give = () => { if (next < queue.length) w.postMessage(queue[mine = next++]); else { void w.terminate(); done(); } };
    w.on('message', (r: Run) => { results[mine] = r; give(); }); w.on('error', fail); give();
  })));
  return results;
};
const t0 = Date.now(), results = await pool(jobs);
// The drill, and a replay of each level's first expert run. The replay uses new workers, so that a level laid out by chance at load time is caught too.
const first = kinds.includes('expert') ? ids.map(level => ({ level, kind: 'expert' as Kind, seed: one ?? 1, limit })) : [], extra = await pool([...first, ...first.map(j => ({ ...j, drill: true }))]);
first.forEach((j, i) => { const a = results.find(r => r.level === j.level && r.kind === j.kind && r.seed === j.seed)!; if (a.hash !== extra[i].hash) a.faults.push({ p: a.end, time: a.time, point: a.reached, why: 'the same run played twice ended differently' }); });
mkdirSync(out, { recursive: true });
for (const id of ids) {
  const mine = results.filter(r => r.level === id), drill = extra.slice(first.length).find(r => r.level === id); if (drill) writeFileSync(`${out}/drill-${id}.json`, JSON.stringify(drill)); writeFileSync(`${out}/runs-${id}.json`, JSON.stringify(mine));
  console.log(id.padEnd(11), kinds.map(k => { const r = mine.filter(x => x.kind === k); return `${k} ${r.filter(x => x.ok).length}/${r.length}`; }).join('  '));
}
console.log(`${jobs.length} runs in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
