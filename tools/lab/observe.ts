/** Plays one run and writes down everything that went wrong, where, and why. */
import { through } from '../../src/bot/through.ts';
import { Sim } from '../../src/sim/sim.ts';
import { SCENES } from '../../src/story/index.ts';
import { DT, hdist } from '../../src/sim/math.ts';
import { T } from '../../src/sim/tuning.ts';
import { Bot } from '../../src/bot/bot.ts';
import type { Input, Level, SimEvent, V3 } from '../../src/sim/types.ts';
import { PLAYERS, type Kind } from './players.ts';

export interface Mark { p: V3; time: number; point: number; why: string }
/** The stretch under one line of objective, as the player reads it. Time spent there again after a death counts. */
export interface Beat { name: string; secs: number; deaths: number }
/** Something the player has not met before: a scene, an objective, a hint, a fight, a guardian's own beat, a power given or taken, a siege or a chase. */
export interface News { time: number; what: string; p: V3 }
export interface Run {
  level: string; kind: Kind; seed: number; ok: boolean; why: string; time: number; reached: number; total: number; end: V3; hash: string;
  deaths: Mark[]; stalls: Mark[]; faults: Mark[]; hurts: number; kills: number; parries: number; wrath: number; fired: string[]; scenes: string[]; woken: string[]; beats: Beat[]; news: News[]; fights: number; climbs: number; leaps: number;
}
export const LIMITS = { seconds: 1800, stall: 5, stuck: 14, deaths: 25, lost: 300 };
const rd = (x: number) => Math.round(x * 100) / 100, pos = (p: V3): V3 => ({ x: rd(p.x), y: rd(p.y), z: rd(p.z) });

/** `at` is where the player last stood, which is where a level can be fixed; a fall ends somewhere useless. */
function deathCause(sim: Sim, events: SimEvent[]): string {
  // The sim is about to name causes itself; until it does, work it out from what happened this tick.
  for (const e of events) if (e.t === 'death' && 'cause' in e && e.cause) return `killed by ${String(e.cause)}`;
  const P = sim.player.p; if (P.y < sim.level.killY) return 'fell out of the world';
  for (const e of events) { if (e.t === 'land' && e.speed > T.hurtFall) return 'landed too hard'; if (e.t === 'strike' && hdist(e.p, P) < e.r) return 'ground strike'; }
  const foe = sim.enemies.filter(e => e.state === 'strike').sort((a, b) => hdist(a.p, P) - hdist(b.p, P))[0];
  return foe && hdist(foe.p, P) < 8 ? `killed by ${foe.spawn.kind}` : 'other hazard';
}
/** The drill's one push: from here the sim kills the player by its own rules. */
const fell = (s: Sim) => { s.player.p.y = s.level.killY - 5; };
/** Ends a cutscene. The expert ignores choices, as the shared test does; the others each pick one by seed. */
function passScene(sim: Sim, kind: Kind, seed: number) {
  const c = SCENES[sim.cutscene!]?.choice; if (c && kind !== 'expert') sim.player.ire = c.options[seed % c.options.length].ire;
  sim.endCutscene();
}
/** A bot off the route is not proof that a person would be trapped. From the same moment, try walking to each nearby point already passed.
 *  Returns the first that can be reached, or null when none can: then the place itself is a trap. */
function wayBack(level: Level, kind: Kind, seed: number, log: (Input | 'fell')[], reached: number): number | null {
  const at = () => { const s = new Sim(level, seed); for (const i of log) { while (s.cutscene) passScene(s, kind, seed); if (i === 'fell') fell(s); else s.step(i); if (s.done) through(s); } return s; }, here = at().player.p;
  const near = level.route.map((w, k) => ({ k, d: Math.hypot(w.p.x - here.x, w.p.y - here.y, w.p.z - here.z) })).filter(o => o.k <= reached).sort((a, b) => a.d - b.d).slice(0, 12);
  for (const { k } of near) {
    const s = at(), b = new Bot(s, undefined, seed), deaths = s.deaths; b.i = k;
    for (let t = 0; t < 30 / DT && b.i === k && s.deaths === deaths && !s.done; t++) { while (s.cutscene) passScene(s, kind, seed); s.step(b.think()); }
    // Dying is a way back too, though a poor one: the checkpoint takes over.
    if (b.i > k || s.done || s.deaths > deaths) return k;
  }
  return null;
}
/** A platform can move in the guardian tick after the checkpoint was made
 *  but before step() returns. If it has, require a real save/restore at
 *  those same coordinates, with the usual floor and headroom checks. */
export function checkpointHasGround(sim: Sim, seed: number): boolean {
  const c = sim.checkpoint, floor = sim.world.ground(c.x, c.z, c.y + 0.5);
  if (floor && floor.y >= c.y - 3) return true;
  const saved = sim.keep();
  if (!saved) return false;
  const copy = new Sim(sim.level, seed);
  if (!copy.resume(JSON.parse(JSON.stringify(saved)))) return false;
  const p = copy.player.p;
  // Reject a relocation to a different part of the level. Allow only the
  // millimetre rounding and floor clearance in a serialized position.
  return Math.hypot(p.x - c.x, p.y - c.y, p.z - c.z) < 0.003;
}

/** With `drill`, the player is killed once after every checkpoint, to prove that each one can be played on from. */
export function observe(level: Level, kind: Kind, seed: number, limit = LIMITS.seconds, trace?: (s: string) => void, drill = false): Run {
  const run: Run = { level: level.id, kind, seed, ok: false, why: 'time limit', time: 0, reached: 0, total: level.route.length, end: pos(level.spawn), hash: '', deaths: [], stalls: [], faults: [], hurts: 0, kills: 0, parries: 0, wrath: 0, fired: [], scenes: [], woken: [], beats: [], news: [], fights: 0, climbs: 0, leaps: 0 };
  let sim: Sim, pl: InstanceType<(typeof PLAYERS)[Kind]>;
  // A level can break before its first tick, while it is being set up.
  try { sim = new Sim(level, seed); pl = new PLAYERS[kind](sim, seed); } catch (e) { run.faults.push({ p: pos(level.spawn), time: 0, point: 0, why: `crash: ${e instanceof Error ? e.message : e}` }); run.why = 'crash'; return run; }
  const log: (Input | 'fell')[] = [], woken = new Set<string>(), faulty = new Set<string>(); let stood = pos(level.spawn), stalled = false, buried = 0, airborne = 0, last = -1, cuts = 0, since = 0, further = 0, armed = false, forced = 0, felled = false, reborn = -99, again = 0;
  const mark = (why: string, p = pos(sim.player.p)): Mark => ({ p, time: rd(sim.time), point: pl.bot.i, why });
  const say = (m: Mark, what: string) => trace?.(`${m.time.toFixed(1).padStart(7)}s  point ${m.point}  ${what}: ${m.why}  at ${m.p.x}, ${m.p.y}, ${m.p.z}`);
  const fault = (why: string) => { if (faulty.has(why)) return; faulty.add(why); const m = mark(why); run.faults.push(m); say(m, 'FAULT'); };
  const met = new Set<string>(), groups = new Set<string>(); let foot: number | null = null;
  const news = (what: string) => { if (met.has(what)) return false; met.add(what); run.news.push({ time: rd(sim.time), what, p: pos(sim.player.p) }); return true; };
  const beat = () => { const name = sim.objective || 'before any objective'; let b = run.beats.find(x => x.name === name); if (!b) run.beats.push(b = { name, secs: 0, deaths: 0 }); return b; };
  try {
    while (sim.tick < limit / DT) {
      if (sim.cutscene) {
        run.scenes.push(sim.cutscene); news(`scene ${sim.cutscene}`); if (++cuts > 200) { fault('cutscenes never end'); run.why = 'fault'; break; }
        passScene(sim, kind, seed); continue;
      }
      if (sim.done) { const i = through(sim); if (i !== null) { pl.bot.at(i); since = further = sim.time; continue; } run.why = 'finished'; run.ok = true; break; }
      if (pl.bot.stuck > LIMITS.stuck) { run.why = 'stuck'; break; }
      // Waiting where nothing will ever come: say so rather than run out the clock.
      const here = level.route[pl.bot.i], idle = sim.inCombat ? 0 : sim.time - since;
      if (!here && idle > 20) { run.why = 'the route ends before the exit'; break; }
      if (here?.mode === 'gust' && idle > 30 + 3 * Math.max(0, ...level.winds.map(w => w.period))) { run.why = 'waited for wind that never came'; break; }
      if (sim.inCombat) further += DT; if (sim.time - further > LIMITS.lost) { run.why = 'lost: five minutes without getting further'; break; }
      if (sim.deaths - forced > LIMITS.deaths) { run.why = 'too many deaths'; break; }
      if (armed && sim.player.state === 'ground' && sim.player.t > 0.5) { armed = false; felled = true; forced++; fell(sim); log.push('fell'); }
      const inp = pl.think(), stage = beat(); log.push(inp); const events = sim.step(inp), P = sim.player; stage.secs += DT;
      // What a guardian yields, a bar broken or a throat fed, is getting further though no route point is reached.
      for (const g of sim.guardians.all) for (const f of sim.fired) if (f.startsWith(`${g.spec.id}.`) && news(f)) further = sim.time;
      if (P.state === 'climb') foot ??= P.p.y; else if (foot !== null && P.state !== 'move') { if (P.p.y - foot > 1.5 && P.state === 'ground') run.climbs++; foot = null; }
      if (pl.bot.i !== last) { last = pl.bot.i; since = sim.time; if (last > run.reached) { run.reached = last; further = sim.time; } say(mark(level.route[last]?.mode ?? 'end of route'), 'next'); }
      for (const e of events) {
        if (e.t === 'checkpoint') { armed = drill; again = 0; if (!checkpointHasGround(sim, seed)) fault('a checkpoint was saved over a drop'); }
        if (e.t === 'respawn') { reborn = since = sim.time; }
        if (e.t === 'death' && felled) felled = false;
        else if (e.t === 'death') { if (drill && sim.time - reborn < 3 && ++again > 1) fault('dying again and again on return to a checkpoint'); const m = mark(deathCause(sim, events), stood); run.deaths.push(m); stage.deaths++; say(m, 'DEATH'); }
        else if (e.t === 'hurt') run.hurts++; else if (e.t === 'kill') run.kills++; else if (e.t === 'parry') run.parries++; else if (e.t === 'wrath') run.wrath++;
        else if (e.t === 'leap' || e.t === 'dive') run.leaps++; else if (e.t === 'objective' || e.t === 'hint') news(`${e.t} "${e.text}"`); else if (e.t === 'verb') news(`${e.verb} ${e.on ? 'given back' : 'taken away'}`);
        else if ((e.t === 'siege' || e.t === 'chase') && e.phase === 'start') news(`${e.t} ${e.id}`);
      }
      for (const e of sim.enemies) if (e.state !== 'dormant' && e.state !== 'idle') { woken.add(e.id); if (!groups.has(e.spawn.group)) { groups.add(e.spawn.group); news(`fight ${e.spawn.group}`); } }
      if (P.state === 'ground') stood = pos(P.p);
      if (pl.bot.stuck > LIMITS.stall && here?.mode !== 'gust') { if (!stalled) { stalled = true; const m = mark(`no progress to ${level.route[pl.bot.i]?.mode ?? 'the exit'}`); run.stalls.push(m); say(m, 'STALL'); } } else stalled = false;
      if (![P.p.x, P.p.y, P.p.z, P.vel.x, P.vel.y, P.vel.z, P.hp, P.ire, P.yaw].every(Number.isFinite)) { fault('player state is not a number'); run.why = 'fault'; break; }
      if (sim.enemies.some(e => !Number.isFinite(e.p.x + e.p.y + e.p.z + e.hp))) { fault('enemy state is not a number'); run.why = 'fault'; break; }
      if (P.hp > T.hp + 1e-6) fault('health above the maximum');
      buried = P.state === 'ground' && sim.world.blocked(P.p.x, P.p.y + T.step + 0.1, P.p.z, 0.1, 1) ? buried + DT : 0; if (buried > 1) fault('player is inside a solid');
      /* A flight that a guardian steers has its own end, and may last twice as long. */ airborne = P.state === 'air' ? airborne + (sim.guardians.flying ? DT / 2 : DT) : 0; if (airborne > 10) fault('in the air for ten seconds');
    }
  } catch (e) { fault(`crash: ${e instanceof Error ? e.message : e}`); run.why = 'crash'; }
  if ((drill || kind !== 'expert') && /^(stuck|waited|lost)/.test(run.why)) {
    const k = wayBack(level, kind, seed, log, run.reached); run.why = k === null ? `trapped, no way back found (${run.why})` : `${run.why}, but could get back to point ${k}`;
  }
  run.time = rd(sim.tick * DT); run.end = ['air', 'dead'].includes(sim.player.state) ? stood : pos(sim.player.p); run.hash = sim.hash(); run.fired = [...sim.fired]; run.woken = [...woken]; run.scenes = [...new Set(run.scenes)]; run.fights = groups.size; for (const b of run.beats) b.secs = rd(b.secs);
  trace?.(`${run.why} after ${run.time}s, ${run.deaths.length} deaths, point ${run.reached}/${run.total}`); return run;
}
