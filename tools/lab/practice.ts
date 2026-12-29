/** node tools/lab/practice.ts <level,level|all> [--seeds 3] [--all]
 *  Two habits of good levels, measured from the expert bot's play. TRY AGAIN: how long the walk is from each checkpoint to the trial that is likely to kill, how many
 *  trials share one checkpoint, and whether anything can hurt whoever has just risen there. TEACH, TEST, TWIST: what is new in each level, and what else was trying to
 *  kill him while he met it for the first time. By default only what is worth a look is printed; --all prints every stretch. It judges nothing: a walk with a view is worth its seconds, and a crowd may be the lesson. */
import { pathToFileURL } from 'node:url';
import { LEVELS, ORDER } from '../../src/levels/index.ts';
import { Bot, EXPERT } from '../../src/bot/bot.ts';
import { Sim } from '../../src/sim/sim.ts';
import { NO_INPUT, type Level, type V3, type Zone } from '../../src/sim/types.ts';
import { has, levelsFrom, whole } from './args.ts';

export interface Trial { what: string; time: number; p: V3 }
export interface Stretch { from: string; p: V3; time: number; /** Until the next checkpoint. */ secs: number; trials: Trial[]; /** Seconds from rising to the first trial and to the last one. */ first: number; last: number }
export interface Meeting { what: string; time: number; p: V3; /** What else was about him in the first seconds. */ among: string[]; /** Of those, what was new as well. */ fresh: string[] }
const near = (p: V3, z: Zone, by: number) => Math.abs(p.x - z.c.x) < z.h.x + by && Math.abs(p.y - z.c.y) < z.h.y + 1 && Math.abs(p.z - z.c.z) < z.h.z + by;
const ASIDE = 14, WINDOW = 6;
/** What is trying to harm him, or to change how he moves, at this moment. */
function about(s: Sim): Set<string> {
  const P = s.player.p, L = s.level, o = new Set<string>();
  for (const e of s.enemies) if (e.state !== 'dormant' && e.state !== 'idle' && e.state !== 'dead' && e.state !== 'kneel' && Math.hypot(e.p.x - P.x, e.p.z - P.z) < ASIDE && Math.abs(e.p.y - P.y) < 6) o.add(e.common ? `a crowd of ${e.spawn.kind}s` : e.spawn.kind);
  for (const h of L.hazards) if (s.isOn(h.id) && near(P, h.zone, 2)) o.add({ jet: 'jets of fire', sand: 'burning sand', gaze: 'eyes that burn' }[h.kind]);
  for (const f of L.surfaces) if (s.isOn(f.id) && near(P, f.zone, 0)) o.add(f.kind);
  for (const w of L.winds) if (near(P, w.zone, 0)) o.add('wind');
  for (const c of L.colds) if (s.isOn(c.id) && near(P, c.zone, 0)) o.add('cold');
  for (const { chase: x, on } of s.chases) if (on) o.add(`a ${x.kind === 'wall' ? 'wall' : 'beast'} that follows`);
  for (const m of L.movers) if (m.hit && s.isOn(m.id)) { const c = s.movers.find(q => q.id === m.id)?.c; if (c && Math.hypot(c.x - P.x, c.z - P.z) < 9 && Math.abs(c.y - P.y) < 4) o.add('things that roll or swing'); }
  if (s.strikes.length) o.add('blows from above'); if (s.guardians.active) o.add('its great foe');
  return o;
}
export function watch(l: Level, seed: number) {
  const s = new Sim(l, seed), bot = new Bot(s, EXPERT, seed), stretches: Stretch[] = [], met = new Map<string, Meeting>(); let cp = { from: 'the start', p: { ...l.spawn }, time: 0 }, trials: Trial[] = [], lately = new Map<string, number>(), hurt = 0;
  const close = () => { if (s.time - cp.time > 1) stretches.push({ ...cp, secs: s.time - cp.time, trials, first: trials.length ? trials[0].time - cp.time : 0, last: trials.length ? trials.at(-1)!.time - cp.time : 0 }); trials = []; };
  while (!s.done && s.time < 1800) {
    if (s.cutscene) s.endCutscene(); const was = bot.i;
    for (const e of s.step(bot.think())) { if (e.t === 'checkpoint' && s.time > 1) { close(); cp = { from: `route point ${was}`, p: { ...s.player.p }, time: s.time }; } if (e.t === 'hurt') hurt++; }
    if (s.tick % 6) continue; const now = about(s);
    for (const k of now) {
      // A trial is something that was not there a while ago: a fight that pauses for breath is one fight.
      if (s.time - (lately.get(k) ?? -99) > 8) { const last = trials.at(-1); if (last && s.time - last.time < 3) { if (!last.what.includes(k)) last.what += ` and ${k}`; } else trials.push({ what: k, time: s.time, p: { ...s.player.p } }); } lately.set(k, s.time);
      if (!met.has(k)) met.set(k, { what: k, time: s.time, p: { ...s.player.p }, among: [], fresh: [] });
    }
    for (const m of met.values()) if (s.time - m.time < WINDOW) for (const k of now) if (k !== m.what && !m.among.includes(k)) m.among.push(k);
  }
  close(); return { ok: s.done && s.time < 1800, deaths: s.deaths, time: s.time, stretches, met: [...met.values()], hurt };
}
/** Dies once after each checkpoint, rises, and stands there for four seconds without touching anything, as someone does who has just put down a cup: what that costs, where it costs anything. */
export function idle(l: Level, seed: number) {
  const s = new Sim(l, seed), bot = new Bot(s, EXPERT, seed), out: { p: V3; lost: number; dead: boolean; by: string }[] = []; let due = false;
  const up = () => { for (let i = 0; i < 400 && (s.player.state as string) === 'dead' && !s.done; i++) { if (s.cutscene) s.endCutscene(); bot.think(); s.step(NO_INPUT); } };
  while (!s.done && s.time < 1800 && s.deaths < 200) {
    if (s.cutscene) s.endCutscene(); for (const e of s.step(bot.think())) if (e.t === 'checkpoint' && s.time > 1) due = true;
    if (!due || s.player.state !== 'ground' || s.guardians.active) continue; due = false; s.kill('blow'); up();
    const p = { ...s.player.p }, full = s.player.hp, n = s.deaths; let low = full, by = ''; for (let i = 0; i < 240 && s.deaths === n && !s.cutscene; i++) { for (const e of s.step(NO_INPUT)) if (e.t === 'hurt' || e.t === 'burn') by ||= e.t === 'hurt' && e.by ? s.enemies.find(o => o.id === e.by)?.spawn.kind ?? 'a foe' : e.t === 'burn' ? 'fire' : 'the place'; low = Math.min(low, s.player.hp); }
    const dead = s.deaths > n; if (dead || low < full - 1) out.push({ p, lost: Math.round(full - low), dead, by: by || s.cause }); up(); due = false;
  }
  return out;
}
const xyz = (p: V3) => `(${p.x.toFixed(0)}, ${p.y.toFixed(0)}, ${p.z.toFixed(0)})`;
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const want = levelsFrom(process.argv[2]), seeds = whole('seeds', 1), known = new Set<string>();
  for (const id of ORDER) { // in play order, whatever was asked for: what is known depends on what came before
    if (!want.includes(id) && !want.some(w => ORDER.indexOf(w) > ORDER.indexOf(id))) continue;
    const runs = Array.from({ length: seeds }, (_, i) => watch(LEVELS[id], i + 1)), r = runs.sort((a, b) => a.deaths - b.deaths)[0], fresh = r.met.filter(m => !known.has(m.what)); for (const m of r.met) m.fresh = m.among.filter(k => !known.has(k));
    if (want.includes(id)) {
      console.log(`\n## ${LEVELS[id].title} (${id}): ${Math.round(r.time)} s, ${r.stretches.length} stretches, ${r.deaths} deaths${r.ok ? '' : ', NOT FINISHED'}`);
      const odd = r.stretches.filter(x => has('all') || x.last > 12 || x.secs > 30 || x.trials.length && x.first < 0.7); console.log(`  median stretch ${r.stretches.map(x => x.secs).sort((a, b) => a - b)[r.stretches.length >> 1].toFixed(0)} s, longest ${Math.max(...r.stretches.map(x => x.secs)).toFixed(0)} s; ${odd.length} ${has('all') ? 'stretches' : 'to look at'}:`);
      for (const x of odd) console.log(`  ${xyz(x.p).padEnd(17)} ${x.secs.toFixed(0).padStart(4)} s to the next  first trial after ${x.first.toFixed(0).padStart(3)} s, last after ${x.last.toFixed(0).padStart(3)} s  ${x.trials.length} trials: ${x.trials.map(t => `${t.what} @${(t.time - x.time).toFixed(0)}`).join('; ')}`);
      const cost = idle(LEVELS[id], 1); console.log(cost.length ? '  rising and standing still for four seconds costs:' : '  rising and standing still for four seconds costs nothing at any checkpoint'); for (const c of cost) console.log(`    ${xyz(c.p)} ${c.dead ? 'his life' : `${c.lost} health`}, from ${c.by}`);
      console.log('  new here:'); for (const m of fresh) console.log(`    ${m.what} at ${m.time.toFixed(0)} s ${xyz(m.p)}${m.among.length ? `, met together with ${m.among.map(k => m.fresh.includes(k) ? `${k} (also new)` : k).join(', ')}` : ', alone'}`);
    }
    for (const m of r.met) known.add(m.what);
  }
}
