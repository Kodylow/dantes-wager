import { Sim } from '../sim/sim.ts';
import { flail, plucked } from './sfx/execution.ts';
import { Bot } from '../bot/bot.ts';
import { Turner } from '../bot/turner.ts';
import { LEVELS } from '../levels/index.ts';
import { ARENAS } from '../sim/guardians/arenas.ts';
import { SCENES } from '../story/index.ts';
import type { Scene } from '../story/types.ts';
import { Audio } from './audio.ts';
import { Bank } from './sfx/bank.ts';
import { FINISH, type FinishId } from '../sim/combat/moves.ts';
import { air, contact, crash, cry, finisher, guardbreak, opened, parried, quake, roar, severed, spring, step, stir, told, twofold, type Contact, type Layer, type Who } from './sfx/blows.ts';
import { answered, beset, doom, meet, shatter, touch } from './sfx/hand.ts';
import { ASTERION, asterion } from './sfx/asterion.ts';
import { circle, CIRCLES } from './sfx/circles.ts';
import { HARPY } from './sfx/harpy.ts';
import { NIMROD, nimrod } from './sfx/nimrod.ts';
import { CACUS, cacus } from './sfx/cacus.ts';
import { Mixer, type PlayOpt } from './sfx/mixer.ts';
import { RIVALS } from './sfx/rivals.ts';
import { seeded } from './sfx/dsp.ts';
import type { Rival } from '../sim/rivals/record.ts';
import { EXECUTIONS, pace, type ExecutionId } from '../sim/combat/executions.ts';
import { Judge } from '../story/verdicts.ts';
import { measure, wav } from './score/check.dev.ts';

/** The whole mix, as a player hears it: the bot plays the level, unseen, and everything the game would sound is rendered offline. Driven by check.mjs. */
const SR = 48000;
export interface Heard { t: number; what: string }
export async function play(id: string, from: number, sec: number, o: { solo?: string; scenes?: Record<string, Scene> } = {}) {
  Object.assign(SCENES, o.scenes ?? {}); const arenas = ARENAS as unknown as Record<string, (typeof LEVELS)[string]>, level = LEVELS[id] ?? arenas[id]; if (!level) throw new Error('no level ' + id);
  const sim = new Sim(level, 1), bot = new Bot(sim), turner = id === 'proving' ? new Turner(sim, bot) : bot, log: Heard[] = [];
  // Run ahead in silence to the part worth hearing: `from` is a route point.
  let n = 0; while (bot.i < from && n++ < 60 * 1500 && !sim.done) { if (sim.cutscene) { if (bot.i >= from - 1) break; sim.endCutscene(); } sim.step(bot.think()); }
  const c = new OfflineAudioContext(2, sec * SR, SR), a = new Audio(); a.level(level.id); a.start(c as unknown as AudioContext); const inside = a as unknown as { k: { music: { ready: Promise<void>; level(id: string): void }; mix: { bus: Record<string, GainNode>; wetBus: Record<string, GainNode>; play(n: string, o?: unknown): number } } }, k = inside.k;
  if (o.solo) for (const b of Object.keys(k.mix.bus)) if (b !== o.solo) { k.mix.bus[b].disconnect(); k.mix.wetBus[b].disconnect(); }
  a.update(sim, 1 / 60); await k.music.ready; await (a as unknown as { bank: { record(c: BaseAudioContext): Promise<void> } }).bank.record(c); await new Promise(r => setTimeout(r, 4000)); const was = k.mix.play.bind(k.mix); let now = 0; k.mix.play = (name, x) => { log.push({ t: +now.toFixed(2), what: name }); return was(name, x); };
  let shot = -1, t = 0; const frame = 1 / 30;
  for (let u = 0; u < sec - 0.05; u += frame) void c.suspend(u).then(() => {
    now = u; if (sim.cutscene) { const s = SCENES[sim.cutscene]; if (!s) sim.endCutscene(); else { if (shot < 0) { shot = 0; t = 0; log.push({ t: now, what: 'SCENE ' + s.id }); if (s.shots[0].line) a.line(s.shots[0].line.who, s.shots[0].line.text); } t += frame; if (t >= s.shots[shot].dur) { t = 0; shot++; if (shot >= s.shots.length) { shot = -1; sim.endCutscene(); log.push({ t: now, what: 'SCENE ENDS' }); } else { const l = s.shots[shot].line; if (l) a.line(l.who, l.text); } } } }
    else for (let i = 0; i < 2 && !sim.cutscene; i++) { for (const e of sim.step(turner.think())) { if (e.t === 'kill') log.push({ t: now, what: `KILL ${e.move} ${(e.lost ?? []).join('+')}` }); a.event(e); } for (const e of sim.guardians.events) a.guardian(e); }
    a.listen(sim.player.yaw); a.update(sim, frame);
  }).catch(e => console.error(String(e?.stack ?? e))).then(() => c.resume());
  const b = await c.startRendering(); return { b, log };
}
/** Blows alone, one after another, in a cave: `names` are the kinds below. `drawn` gives the older synthesised ones, for comparison. */
export const REEL: Record<string, { lead: number; air: [Who, number]; hits: Contact[] }> = {
  'light cut': { lead: 0.18, air: ['hero', 13], hits: [{ by: 'hero', on: 'umbra', react: 'flinch', dmg: 13 }] }, 'heavy': { lead: 0.44, air: ['hero', 34], hits: [{ by: 'hero', on: 'umbra', react: 'stagger', dmg: 34, stop: 0.15 }] }, 'gathered': { lead: 0.44, air: ['hero', 62], hits: [{ by: 'hero', on: 'umbra', react: 'down', dmg: 62, stop: 0.22 }] },
  'turned': { lead: 0.18, air: ['hero', 13], hits: [{ by: 'hero', on: 'umbra', react: 'turned', dmg: 13 }] }, 'kill': { lead: 0.3, air: ['hero', 34], hits: [{ by: 'hero', on: 'umbra', react: 'down', dmg: 34, kill: true, stop: 0.2 }] }, 'broken': { lead: 0.4, air: ['hero', 34], hits: [{ by: 'hero', on: 'brute', react: 'broken', dmg: 34, stop: 0.18 }] },
  'on a brute': { lead: 0.3, air: ['hero', 30], hits: [{ by: 'hero', on: 'brute', react: 'flinch', dmg: 30 }] }, 'on a hound': { lead: 0.2, air: ['hero', 14], hits: [{ by: 'hero', on: 'hound', react: 'flinch', dmg: 14 }] }, 'you are cut': { lead: 0.3, air: ['umbra', 14], hits: [{ by: 'umbra', on: 'hero', react: 'flinch', dmg: 14 }] }, 'you are crushed': { lead: 0.5, air: ['brute', 28], hits: [{ by: 'brute', on: 'hero', react: 'down', dmg: 28, stop: 0.15 }] },
};
export async function reel(names: string[], each: number, drawn = false) {
  const sec = names.length * each + 1, c = new OfflineAudioContext(2, sec * SR, SR), bank = new Bank(false), mix = new Mixer(c, bank); mix.room({ t60: 1.6, pre: 0.02, damp: 0.4, wet: 0.25, early: 0.5 }, 3); if (!drawn) await bank.record(c); mix.update(0.01);
  names.forEach((n, i) => { const { lead, air: [who, dmg], hits } = REEL[n], t = 0.2 + i * each;
    if (!drawn) { mix.blow(air(who, dmg, lead, Math.random), { at: t }); for (const h of hits) mix.blow(contact(h, Math.random), { at: t + lead }); return; }
    const h = hits[0], q = { at: t + lead }; mix.play(dmg > 25 ? 'swing_2' : 'swing_0', { at: t }); if (h.on === 'hero') mix.play('hurt', q); else if (h.kill) mix.play('kill', q); else mix.play(dmg > 20 ? 'hit_heavy' : 'hit', q); if (h.on === 'brute' && h.react !== 'broken') mix.play('clang', { ...q, db: -2 }); });
  return { b: await c.startRendering() };
}
/** Whole finishers and the rarer sounds of a fight, one after another, stops and all. Names: a finisher's id, or a key of ODD. */
const R = Math.random;
export const ODD: Record<string, () => Layer[]> = {
  ...Object.fromEntries((['fire', 'water', 'ice', 'earth', 'wind'] as const).flatMap(k => (['take', 'keep', 'throw', 'land', 'burst'] as const).map(d => [`${k} ${d}`, () => touch(k, d, d === 'burst' ? 3 : 1.5, R)]))),
  'water on fire': () => meet('water', 'fire', 2, R), 'water on ice': () => meet('water', 'ice', 2, R), 'fire on ice': () => meet('fire', 'ice', 2, R), frozen: () => beset('frozen', true, R), shatter: () => shatter(R), answered: () => answered(0, R), 'whip crack': () => air('hero', 12, 0.2, R, 'cord'), leap: () => spring('umbra', true, R), stir: () => stir('umbra', R),
  ...Object.fromEntries((['wind', 'fire', 'water', 'earth', 'ice'] as const).map(k => [`doom ${k}`, () => [...doom(k, 'let', R)!, ...(k === 'wind' || k === 'fire' ? [] : doom(k, k === 'earth' ? 'fall' : 'burst', R)!.map(l => ({ ...l, at: (l.at ?? 0) + 1.6 })))]])),
  ...Object.fromEntries(['rise', 'roar', 'slam', 'sweep', 'cut', 'crack', 'inhale', 'horn', 'flay-tear', 'severed', 'loose', 'shaft', 'pierced', 'spout', 'phase-babel', 'stone-falls', 'punch', 'strap-part', 'ruin-turn', 'ruin-breath', 'ruin-burst', 'ruin-fall'].map(w => [`N ${w}`, () => nimrod(w, 0, R)!.ls])), ...Object.fromEntries(Object.keys({ ...NIMROD, ...ASTERION, ...CACUS }).map(n => [n, () => [{ n, db: 0 }]])),
  ...Object.fromEntries(['creak', 'burst', 'charge-tell', 'hoof', 'wall', 'gored', 'pier', 'horn-cut', 'horn-breaks', 'fist', 'fury', 'bite', 'tear', 'slain', 'neck-home', 'bout-jaw', 'bout-mortal', 'phase-slide', 'taken-lip', 'taken-gone'].map(w => [`A ${w}`, () => asterion(w, 1, R)!.ls])),
  ...Object.fromEntries(['scream', 'hoof', 'charge-tell', 'gout', 'hamstring', 'pillar', 'hill', 'home', 'crash', 'mace', 'unfelt', 'transfixed', 'after-burns', 'after-again'].map(w => [`C ${w}`, () => cacus(w, 1, R)!.ls])),
  ...Object.fromEntries(Object.keys(HARPY).map(k => [`harpy ${k}`, () => HARPY[k](R)])),
  ...Object.fromEntries(CIRCLES.map(k => [k, () => circle(...k.split(':') as [string, string], R)!])),
  'wing beats': () => flail(2.2, R), 'wing torn': () => plucked(R), half: () => severed(['half'], R), head: () => severed(['head'], R), roar: () => roar(R), twofold: () => twofold(R), 'step 1': () => step(1, R), 'step 3': () => step(3, R),
  'scourger cry': () => cry('scourger', 'strike', 1, R), 'cherub cry': () => cry('cherub', 'strike', 1, R),
  parry: () => parried(false, R), 'parry brute': () => parried(true, R), opened: () => opened('umbra', R), 'opened brute': () => opened('brute', R), guardbreak: () => guardbreak(R), quake: () => quake(0.85, R), 'into a wall': () => crash('umbra', 'wall', 8, R), floor: () => crash('umbra', 'ground', 7, R), 'floor brute': () => crash('brute', 'ground', 9, R), ...Object.fromEntries((['hero', 'umbra', 'brute', 'hound'] as Who[]).flatMap(w => (['strike', 'pain', 'die', 'fall'] as const).map(x => [`${w} ${x}`, () => cry(w, x, 1, R)]))) };
export async function tell(names: string[], each: number) {
  const sec = names.length * each + 1, c = new OfflineAudioContext(2, sec * SR, SR), bank = new Bank(false), mix = new Mixer(c, bank); mix.room({ t60: 1.6, pre: 0.02, damp: 0.4, wet: 0.25, early: 0.5 }, 3); await bank.record(c); mix.update(0.01);
  names.forEach((n, i) => { const t0 = 0.2 + i * each, F = FINISH[n as FinishId]; if (!F) { mix.blow(ODD[n](), { at: t0 + 0.3 }); return; } const f = finisher(n as FinishId, n === 'great' ? 'brute' : 'umbra', R);
    const slow = (t: number) => { const u = told(n as FinishId, t); return t > F.kill ? told(n as FinishId, F.kill) + F.stops.at(-1)!.ticks / 60 + (t - F.kill) * 1.5 : u; }; for (const q of f.cues) mix.blow(q.ls, { at: t0 + slow(q.t) }); f.stops.forEach((ls, k) => mix.blow(ls, { at: t0 + told(n as FinishId, F.stops[k].at) })); });
  return { b: await c.startRendering() };
}
/** One long finisher in the arena court as the game sounds it, Dante's words and all, slowed and held as it is seen. `pre`: seconds before it begins, as in tools/execution.mjs. `say` puts another line in the place of its own. */
export async function execute(id: ExecutionId, sec: number, pre = 0.4, say = '') {
  const X = EXECUTIONS[id] as import('../sim/combat/executions.ts').Execution, sim = new Sim((ARENAS as unknown as typeof LEVELS).arena ?? LEVELS.arena, 1), P = sim.player, F = sim.fight, log: Heard[] = []; (FINISH as Record<string, unknown>)[id] ??= { dur: X.dur, kill: X.kill, gap: X.gap, stops: X.stops }; const own = X.verdict; if (say) X.verdict = { ...(own ?? { blow: X.stops.findIndex(q => q.at === X.kill) }), says: [say] };
  while (sim.cutscene) sim.endCutscene(); const foe = sim.enemies.find(e => e.spawn.kind === X.on[0]) ?? sim.enemies[0]; /* The arena keeps no hounds: another stands in, and is heard as one. */ foe.spawn = { ...foe.spawn, kind: X.on[0] }; for (const e of sim.enemies) if (e !== foe) { e.state = 'dormant'; e.p.y = -40; } Object.assign(foe, { state: 'broken', t: 9, act: null, guard: 0, hp: 5, common: false, yaw: Math.PI }); Object.assign(foe.p, { x: 0, y: 0, z: -0.6 }); Object.assign(P.p, { x: 0, y: 0, z: 1.6 }); P.yaw = 0;
  const c = new OfflineAudioContext(2, sec * SR, SR), a = new Audio(), j = new Judge(); a.level(sim.level.id); a.start(c as unknown as AudioContext); const k = a as unknown as { k: { music: { ready: Promise<void> }; dante: { fetch(): Promise<void> } }; bank: { record(c: BaseAudioContext): Promise<void> } }; a.update(sim, 1 / 60); await k.k.music.ready; await k.bank.record(c); await k.k.dante.fetch(); await new Promise(r => setTimeout(r, 4000));
  let acc = 0, begun = false; const DT = 1 / 60; for (let i = 0; i * DT < sec - 0.05; i++) void c.suspend(i * DT).then(() => {
    const now = i * DT; if (!begun && now >= pre) { begun = true; (F as unknown as { finish(e: unknown, id: string): void }).finish(foe, id); for (const e of sim.events) a.event(e); /* Begun by hand, between two steps: the next step would throw its event away unheard. */ } acc += DT * (P.fin && sim.hitstop <= 0 ? pace(X, P.t) : 1); while (acc >= DT - 1e-9) { acc -= DT; P.hp = 100; for (const e of sim.step({ look: 0, mx: 0, mz: 0 } as Parameters<Sim['step']>[0])) { if (e.t === 'hit' || e.t === 'kill') log.push({ t: +now.toFixed(3), what: `${e.t} ${e.t === 'hit' ? e.move : ''}` }); a.event(e); } }
    const l = j.update(sim, DT); if (l) { log.push({ t: +now.toFixed(3), what: 'SAYS ' + l }); a.verdict(l); } a.listen(P.yaw); a.update(sim, DT);
  }).catch(e => console.error(String(e?.stack ?? e))).then(() => c.resume()); const b = await c.startRendering(); X.verdict = own; return { b, log };
}
/** A fight of the bot's in the slaughter with one who has come back, at the seconds he does what only he does. `part` gives his own voice alone, or everything but, so that the one can be weighed against the other. A hound and an archer are lent to the place, which has none. */
export async function back(kind: Rival['kind'], cut: Rival['cut'], sec: number, o: { part?: 'his' | 'rest'; skip?: number } = {}) {
  const chance = Math.random, rnd = seeded(5); Math.random = rnd; try {
    const r: Rival = { id: 'rival0', kind, name: 0, seed: 7, state: 'abroad', cut, brand: null, deaths: 1, wins: 0, met: 1, past: {}, last: 'light1', deeds: [{ at: 'slaughter', what: 'slew', cut, brand: null }], said: [] } as unknown as Rival, there = LEVELS.slaughter, sim = new Sim({ ...there, enemies: [...there.enemies, ...(['hound', 'archer'] as const).map(k => ({ ...there.enemies[0], id: 'lent-' + k, kind: k, dormant: true }))] }, 1, {}, [r]), bot = new Bot(sim), log: Heard[] = [];
    let n = 0; while ((sim.cutscene || !sim.enemies.some(e => e.rival?.r === sim.rivals.list[0])) && n++ < 60 * 90) if (sim.cutscene) sim.endCutscene(); else sim.step(bot.think()); for (let i = 0; i < 60 * (o.skip ?? 0); i++) sim.step(bot.think());
    const c = new OfflineAudioContext(2, sec * SR, SR), a = new Audio(); a.level(sim.level.id); a.start(c as unknown as AudioContext); const k = a as unknown as { k: { music: { ready: Promise<void> }; mix: { play(n: string, o?: PlayOpt): number; bus: Record<string, GainNode>; wetBus: Record<string, GainNode> } }; bank: { record(c: BaseAudioContext): Promise<void> } }; a.update(sim, 1 / 60); await k.k.music.ready; await k.bank.record(c); await new Promise(q => setTimeout(q, 4000));
    const was = k.k.mix.play.bind(k.k.mix), mix = k.k.mix; let now = 0; mix.play = (name, x) => { if (name in RIVALS) log.push({ t: +(now + Math.max(0, (x?.at ?? c.currentTime) - c.currentTime)).toFixed(2), what: name }); return was(name, o.part && name in RIVALS === (o.part === 'rest') ? { ...x, db: -200 } : x); };
    if (o.part === 'his') for (const b of ['music', 'amb', 'foley', 'voice']) { mix.bus[b].disconnect(); mix.wetBus[b].disconnect(); }
    let acts = ''; for (let u = 0; u < sec - 0.05; u += 1 / 30) void c.suspend(u).then(() => { now = u; for (let i = 0; i < 2; i++) { sim.player.hp = Math.max(sim.player.hp, 60); for (const e of sim.step(bot.think())) { if (e.t === 'rival') log.push({ t: +now.toFixed(2), what: 'HE ' + e.phase }); a.event(e); } const e = sim.enemies.find(x => x.rival), w = e?.act?.id ?? ''; if (w !== acts) { acts = w; if (w) log.push({ t: +now.toFixed(2), what: 'DOES ' + w }); } } a.listen(sim.player.yaw); a.update(sim, 1 / 30); }).catch(e => console.error(String(e?.stack ?? e))).then(() => c.resume());
    return { b: await c.startRendering(), log };
  } finally { Math.random = chance; }
}
Object.assign(window, { P: { back, execute, REEL, reel, ODD, tell, play, measure, wav } });
