import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { GuardianKind } from '../sim/guardians/types.ts';
import { LEVELS } from '../levels/index.ts';
import { SCENES } from '../story/index.ts';
import type { Note } from './score/craft.ts';
import { ends, heard, scoresOf } from './score/director.ts';
import { CUES, phrased, score } from './score/scenes.ts';
import { SCORES } from './score/scores.ts';
import { beatOf } from './sfx/beasts.ts';
import { CUTS, RECIPES } from './sfx/bank.ts';
import { Bot } from '../bot/bot.ts';
import { FINISH, HERO, type FinishId } from '../sim/combat/moves.ts';
import { Sim } from '../sim/sim.ts';
import { air, contact, crash, cry, finisher, guardbreak, opened, parried, quake, type Layer, type React, type Who } from './sfx/blows.ts';
import { Fight } from './sfx/fight.ts';
import { answered, beset, doom, meet, shatter, touch, type Deed, type Stuff } from './sfx/hand.ts';
import { nimrod } from './sfx/nimrod.ts';
import { RIDES } from '../sim/guardians/nimrod.ts';
import { RIDES as ON_HIM } from '../sim/guardians/asterion.ts';
import { RIDES as UNDER_JUDGMENT } from '../sim/guardians/minos.ts';
import { SENTENCES } from '../sim/guardians/minos/plan.ts';
import { RIDES as EATEN } from '../sim/guardians/worm.ts';
import { worm } from './sfx/worm.ts';
import { RIDES as ABOARD } from '../sim/guardians/charon.ts';
import { charon } from './sfx/charon.ts';
import { minos } from './sfx/minos.ts';
import { asterion, Stalker, type Prey } from './sfx/asterion.ts';
import { geryonFall } from './sfx/geryon-fall.ts';
import { RIDES as IN_AIR } from '../sim/guardians/fall/plan.ts';
import { bull, thief } from './score/director.ts';
import { cacus } from './sfx/cacus.ts';
import { RIDES as WITH_HIM } from '../sim/guardians/cacus.ts';
import { Turner } from '../bot/turner.ts';
import { roar, severed, spring, step, stir, thin, twofold } from './sfx/blows.ts';
import { AWAY, laugh, OWN, RIVALS, RivalVoices } from './sfx/rivals.ts';
import { formOf, SHOTS, THROWN } from '../sim/rivals/forms.ts';
import type { Enemy } from '../sim/sim.ts';
import type { Mixer, PlayOpt } from './sfx/mixer.ts';

const fine = (n: Note[], dur: number, id: string) => { for (const x of n) { expect(Number.isFinite(x.t + x.d + x.m + x.v), id).toBe(true); expect(x.m, id).toBeGreaterThanOrEqual(26); expect(x.m, id).toBeLessThanOrEqual(88); expect(x.t, id).toBeGreaterThanOrEqual(0); expect(x.t, id).toBeLessThan(dur + 0.1); } };
describe('cues', () => {
  it('has playable music for every shot of every scene, the same each time', () => { for (const s of Object.values(SCENES)) for (let i = 0; i <= s.shots.length; i++) { const n = score(s, i, 45); fine(n, s.shots[i]?.dur ?? 60, `${s.id}:${i}`); expect(n).toEqual(score(s, i, 45)); } });
  it('plays one phrase over a line cut into several shots, and as long as they last', () => { for (const s of Object.values(SCENES)) { const p = phrased(s), sum = (x: typeof s) => x.shots.reduce((a, b) => a + b.dur, 0); expect(sum(p.s), s.id).toBeCloseTo(sum(s), 5); expect(p.at.length).toBe(p.s.shots.length); s.shots.forEach((x, i) => { if (x.on) expect(p.at, `${s.id}:${i}`).not.toContain(i); if (x.line && !x.on) expect(p.at, `${s.id}:${i}`).toContain(i); }); p.s.shots.forEach((x, i) => fine(score(p.s, i, 45), x.dur, `${s.id}:${i}`)); } });
  it('only turns to scores that exist', () => { for (const id of Object.keys(LEVELS)) for (const x of scoresOf(id, ['cerberus', 'minotaur', 'malebranche', 'geryon'])) expect(SCORES[x], x).toBeDefined(); });
  it('voices every beat that docs/GUARDIANS.md lists', () => {
    const quiet = new Set(['awake', 'won', 'still', 'break-', 'hit-', 'rock', 'water', 'fire', 'hold']); // `still` is Lucifer's silence, which is the point
    const doc = readFileSync('docs/GUARDIANS.md', 'utf8'), heads: [string, GuardianKind][] = [['Cerberus', 'cerberus'], ['The Minotaur', 'minotaur'], ['The Malebranche', 'malebranche'], ['Geryon', 'geryon'], ['Lucifer', 'lucifer']];
    for (const [h, kind] of heads) { const part = doc.split(`\n### ${h}\n`)[1].split('\n## ')[0].split('\n### ')[0], list = /Cues: (.*?)\.( |$)/m.exec(part)![1], words = [...list.matchAll(/`([a-z0-9-]+)`/g)].map(m => m[1]); expect(words.length, h).toBeGreaterThan(5); if (kind === 'geryon') words.push(...['rock', 'water', 'fire'].flatMap(x => ['break-' + x, 'hit-' + x]));
      for (const what of words) if (!quiet.has(what)) for (let b = beatOf({ kind, what }), first = true; first || b; b = b!.also, first = false) { expect(b, `${kind} ${what}`).toBeDefined(); expect(RECIPES[b!.n], b!.n).toBeDefined(); } }
  });
  /** Music that starts and can never stop is a fault you would hear for the rest of the circle, so this one does fail. */
  it('never starts a passage that cannot end', () => {
    for (const [id, l] of Object.entries(LEVELS)) { if (l.triggers.length < 4) continue; const have = new Set([...l.triggers.map(t => t.id), ...Object.keys(SCENES)]); for (const [from, until] of ends(id)) if (have.has(from)) expect(have.has(until), `${id}: ${from} waits for ${until}`).toBe(true); }
  });
  /** A renamed id only loses its music, so this reports and does not fail: levels are written elsewhere, at the same time. */
  it('listens for ids the levels have', () => {
    const lost: string[] = []; for (const [id, l] of Object.entries(LEVELS)) { if (l.triggers.length < 4) continue; const have = new Set([...l.triggers.map(t => t.id), ...l.triggers.flatMap(t => t.actions.flatMap(a => a.do === 'cutscene' ? [a.id] : [])), ...Object.keys(SCENES)]); for (const x of heard(id)) if (!have.has(x)) lost.push(`${id}: ${x}`); }
    for (const x of Object.keys(CUES)) if (Object.keys(SCENES).some(s => s.split(/[.-]/)[0] === x.split(/[.-]/)[0]) && !SCENES[x]) lost.push(`scene ${x}`);
    for (const s of Object.keys(SCENES)) if (!CUES[s]) lost.push(`unscored ${s}`); if (lost.length) console.warn('music has lost track of', lost.join(', ')); expect(CUES['dis-stars']).toBeDefined();
  });
});
describe('blows', () => {
  const kinds: Who[] = ['hero', 'umbra', 'brute', 'hound', 'archer', 'ember', 'scourger', 'cherub'], reacts: React[] = ['turned', 'flinch', 'stagger', 'launch', 'down', 'broken'], half = () => 0.5;
  const sum = (l: Layer[]) => 10 * Math.log10(l.reduce((a, x) => a + 10 ** (x.db / 10), 0));
  it('is built only from sounds that exist', () => { for (const by of kinds) for (const on of kinds) for (const react of reacts) for (const dmg of [5, 20, 80]) for (const kill of [false, true]) for (const l of [...contact({ by, on, react, dmg, kill }, half), ...air(by, dmg, 0.2, half), ...crash(on, 'wall', 6, half)]) expect(RECIPES[l.n] ?? CUTS[l.n], l.n).toBeDefined(); });
  it('sounds stronger the more it does, and strongest when it kills', () => { for (const on of kinds) { let was = -99; for (const dmg of [8, 14, 22, 34, 50]) { const v = sum(contact({ by: 'hero', on, react: 'stagger', dmg }, half)); expect(v, `${on} ${dmg}`).toBeGreaterThan(was); was = v; } expect(sum(contact({ by: 'hero', on, react: 'stagger', dmg: 50, kill: true }, half))).toBeGreaterThan(was); } });
  it('has no flesh in a blow that was stopped', () => { for (const on of kinds) expect(contact({ by: 'umbra', on, react: 'turned', dmg: 30 }, half).some(l => /flesh|meat|bone|wet/.test(l.n))).toBe(false); });
  it('moves its air before it lands', () => { for (const by of kinds) for (const lead of [0.13, 0.3, 0.9]) for (const l of air(by, 20, lead, half)) expect(l.at ?? 0).toBeLessThan(lead); });
  it('starts every struck take at once', () => { for (const [n, cuts] of Object.entries(CUTS)) { expect(cuts.length, n).toBeGreaterThan(3); for (const [, d] of cuts) expect(d, n).toBeGreaterThan(0.04); } });
  const ids = Object.keys(FINISH) as FinishId[], known = (l: Layer[]) => { for (const x of l) expect(RECIPES[x.n] ?? CUTS[x.n], x.n).toBeDefined(); };
  it('has a voice for everyone, and every rarer sound exists', () => { for (const k of kinds) for (const w of ['strike', 'pain', 'die', 'fall'] as const) { const c = cry(k, w, 1, half); expect(c.length).toBeGreaterThan(0); known(c); } known([...opened('umbra', half), ...opened('brute', half), ...guardbreak(half), ...quake(1, half), ...parried(true, half)]); });
  it('tells each finisher in at least three beats, a sound for every stop, and the last blow is the heaviest in the game', () => {
    const most = Math.max(...Object.values(HERO).flatMap(m => m.hits.map(h => sum(contact({ by: 'hero', on: 'umbra', react: h.react, dmg: h.dmg, kill: true }, half)))));
    for (const id of ids) for (const on of kinds.slice(1)) { const F = finisher(id, on, half); expect(F.stops.length, id).toBe(FINISH[id].stops.length); known([...F.stops.flat(), ...F.cues.flatMap(c => c.ls)]); expect(F.cues.filter(c => c.ls.length && c.t < FINISH[id].kill).length + F.stops.length, id).toBeGreaterThan(2);
      const last = sum(F.stops.at(-1)!); expect(last, id).toBeGreaterThan(most); for (const o of F.stops.slice(0, -1)) expect(last, id).toBeGreaterThan(sum(o) + 1.5); expect(F.cues.some(c => c.hush && c.t < FINISH[id].kill), id).toBe(true); for (const c of F.cues) expect(c.t, id).toBeGreaterThanOrEqual(0); }
  });
  it('gives each element its own voice for each thing done with it, louder the more of it there is', () => {
    const all: Stuff[] = ['fire', 'water', 'ice', 'earth', 'wind', 'light', 'dark', 'steam', 'arrow', 'foe'], deeds: Deed[] = ['take', 'keep', 'throw', 'land', 'burst', 'hit'];
    for (const k of all) for (const d of deeds) { const a = touch(k, d, 0.3, half), b = touch(k, d, 3, half); known([...a, ...b]); expect(a.length, k + d).toBeGreaterThan(0); expect(sum(b), k + d).toBeGreaterThan(sum(a) + 3); }
    // What he holds must stay under what he does with it.
    for (const k of ['fire', 'water', 'ice', 'earth'] as const) for (const d of ['take', 'throw', 'burst'] as const) expect(sum(touch(k, 'keep', 3, half)) + 7, k + d).toBeLessThan(sum(touch(k, d, 3, half)) + 3);
    for (const [a, b] of [['water', 'fire'], ['fire', 'ice'], ['ice', 'water'], ['earth', 'fire'], ['wind', 'fire']]) { known(meet(a, b, 1, half)); expect(meet(a, b, 1, half).map(l => l.n)).toEqual(meet(b, a, 1, half).map(l => l.n)); expect(meet(a, b, 1, half).length).toBeGreaterThan(0); }
    for (const k of ['burning', 'chilled', 'frozen', 'soaked', 'bound', 'dazzled', 'dread', 'wound'] as const) known([...beset(k, true, half), ...beset(k, false, half)]); for (const k of ['wind', 'fire', 'water', 'earth', 'ice'] as const) { const l = doom(k, 'let', half)!; known(l); expect(sum(l), k).toBeGreaterThan(sum(touch(k, 'throw', 3, half))); for (const p of ['fall', 'burst'] as const) known(doom(k, p, half)!); expect(doom(k, 'end', half)).toBeNull(); } known([...shatter(half), ...answered(0, half), ...answered(1, half)]); for (const k of kinds) known([...spring(k, true, half), ...spring(k, false, half), ...stir(k, half), ...air(k, 20, 0.2, half, 'cord')]);
  });
  it('hears the proving ground through: the hand, what it throws, and no steel in it', () => {
    const got: Record<string, number> = {}, heard = new Set<string>(); let steel = 0;
    for (let seed = 1; seed <= 4; seed++) { const s = new Sim(LEVELS.proving, seed), bot = new Bot(s), t = new Turner(s, bot); let now = 0; const log: string[] = [];
      const mix = { ctx: { get currentTime() { return now; } }, ear: s.player.p, drop: (g: unknown[]) => { g.length = 0; }, clear: () => {}, play: (n: string) => { expect(RECIPES[n] ?? CUTS[n], n).toBeDefined(); log.push(n); return 0; }, blow: (l: Layer[]) => { for (const x of l) { expect(RECIPES[x.n] ?? CUTS[x.n], x.n).toBeDefined(); expect(Number.isFinite((x.at ?? 0) + x.db + (x.rate ?? 1)), x.n).toBe(true); log.push(x.n); } } } as unknown as Mixer, f = new Fight(mix);
      for (let i = 0; i < 60 * 240 && !s.done; i++) { now = i / 60; for (const e of s.step(t.think())) { log.length = 0; f.event(e, s); if (log.length) got[e.t] = (got[e.t] ?? 0) + 1; if (e.t === 'hit' && e.move === 'cast' && log.some(n => /steel|iron_/.test(n))) steel++; } log.length = 0; f.update(s); for (const n of log) heard.add(n); }
    }
    for (const t of ['grasp', 'cast', 'matter', 'status', 'hit', 'kill']) expect(got[t], t).toBeGreaterThan(0); expect(steel).toBe(0); expect(heard.size).toBeGreaterThan(8);
  });
  it('takes a body apart by what came off it, and in a crowd says it in fewer layers', () => {
    known([...roar(half), ...twofold(half), ...step(1, half), ...step(3, half), ...severed([], half), ...severed(['head'], half), ...severed(['half'], half)]); expect(sum(severed(['half'], half))).toBeGreaterThan(sum(severed(['head'], half))); expect(sum(severed(['head'], half))).toBeGreaterThan(sum(severed([], half))); expect(sum(step(3, half))).toBeGreaterThan(sum(step(1, half)) + 3);
    const all = contact({ by: 'hero', on: 'umbra', react: 'stagger', dmg: 34 }, half), few = thin(all, 5); expect(few.length).toBe(5); expect(sum(few)).toBeGreaterThan(sum(all) - 2);
  });
  it('gives Geryon in the air a sound for everything he does, and no blow louder than the thrust that ends him', () => {
    const src = readFileSync('src/sim/guardians/geryon-fall.ts', 'utf8'), said = new Set([...src.matchAll(/(?:cue\(|bite\([^;']*|hurt\([^;']*)'([a-z-]+)'/g)].map(m => m[1])); for (const [id, l] of Object.entries(IN_AIR)) for (const b of l) said.add(`${id}-${b.cue}`); for (const p of ['hang', 'fall', 'blind', 'walls', 'neck']) said.add(`phase-${p}`); for (const x of ['rake-tell', 'gale-tell', 'spur-tell', 'through', 'coil', 'cord', 'wound', 'struck']) said.add(x);
    expect(said.size).toBeGreaterThan(55); const loud = (w: string) => sum(geryonFall(w, 1, half)!.ls);
    for (const w of said) { const x = geryonFall(w, 1, half); expect(x, w).toBeDefined(); known(x!.ls); expect(x!.ls.length, w).toBeGreaterThan(0); if (!/^(end|phase|skin|locusts)/.test(w)) expect(loud(w), w).toBeLessThan(loud('end-throat') + 1); }
  });
  it('gives Nimrod a sound for everything he does, and nothing louder than his horn and his end', () => {
    const src = readFileSync('src/sim/guardians/nimrod.ts', 'utf8'), said = new Set([...src.matchAll(/cue\('([a-z-]+)'/g)].map(m => m[1])); for (const [id, beats] of Object.entries(RIDES)) { said.add(`${id}-mount`); for (const b of beats) said.add(`${id}-${b.cue}`); } for (const x of ['slam-tell', 'sweep-tell', 'grab-tell', 'phase-babel']) said.add(x);
    said.delete('shade'); /* A shadow has no sound. */ expect(said.size).toBeGreaterThan(40); const loud = (w: string) => sum(nimrod(w, 1, half)!.ls);
    for (const w of said) { const x = nimrod(w, 1, half); expect(x, w).toBeDefined(); known(x!.ls); expect(x!.ls.length, w).toBeGreaterThan(0); if (!/ruin|phase|spout$/.test(w)) expect(loud(w), w).toBeLessThan(loud('ruin-burst')); } expect(nimrod('horn', 0, half)!.hush![0]).toBeGreaterThan(nimrod('slam', 4, half)!.hush![0]);
  });
  it('gives the Minotaur a sound for everything he does, and nothing louder than his death blow', () => {
    const src = readFileSync('src/sim/guardians/asterion.ts', 'utf8'), said = new Set([...src.matchAll(/cue\('([a-zA-Z0-9-]+)'/g)].map(m => m[1])), blows = src.slice(src.indexOf('const BLOWS = {'), src.indexOf('} as const;', src.indexOf('const BLOWS = {'))); for (const m of blows.matchAll(/([a-zA-Z]+): \{ rate/g)) said.add(`${m[1]}-tell`); for (const [id, beats] of Object.entries(ON_HIM)) for (const b of beats) said.add(`${id}-${b.cue}`); for (const x of ['fist', 'cut', 'stagger1', 'stagger2', 'stagger3', 'phase-horns', 'phase-slide']) said.add(x);
    expect(said.size).toBeGreaterThan(60); const loud = (w: string) => sum(asterion(w, 1, half)!.ls); for (const w of said) { const x = asterion(w, 1, half); expect(x, w).toBeDefined(); known(x!.ls); expect(x!.ls.length, w).toBeGreaterThan(0); expect(x!.ls.length, w).toBeLessThan(22); if (!/^(bout-mortal|phase-slide|taken-gone)$/.test(w)) expect(loud(w), w).toBeLessThan(loud('bout-mortal')); }
  });
  it('gives Cacus a sound for everything he does, and nothing louder than the sword going home', () => {
    const src = readFileSync('src/sim/guardians/cacus.ts', 'utf8'), said = new Set([...src.matchAll(/cue\(([^,]*)/g)].flatMap(m => [...m[1].matchAll(/'([a-zA-Z0-9-]+)'/g)].map(x => x[1])).filter(w => !['swat', 'cave'].includes(w))); for (const [id, beats] of Object.entries(WITH_HIM)) for (const b of beats) said.add(`${id}-${b.cue}`); for (const x of ['swat-tell', 'gout-tell', 'cutR-tell', 'cutL-tell', 'cleave-tell', 'phase-road', 'phase-blade', 'phase-cave', 'phase-roof']) said.add(x);
    expect(said.size).toBeGreaterThan(80); const loud = (w: string, k = 1) => sum(cacus(w, k, half)!.ls); for (const w of said) { const x = cacus(w, 1, half); expect(x, w).toBeDefined(); known(x!.ls); expect(x!.ls.length, w).toBeGreaterThan(0); expect(x!.ls.length, w).toBeLessThan(24); if (!/^(home|hill|doom|crash|tip-breaks|phase-.*)$/.test(w)) expect(loud(w), w).toBeLessThan(loud('home')); }
    for (let k = 1; k < 10; k++) expect(loud('mace', k + 1), `${k}`).toBeGreaterThan(loud('mace', k) - 1); expect(loud('unfelt')).toBeLessThan(loud('mace', 10));
    for (const phase of ['road', 'blade', 'cave', 'roof', 'won']) { const [n] = thief({ phase, tip: 0, ride: null, act: null }); if (n !== 'level') expect(SCORES[n], n).toBeDefined(); }
  });
  it('gives Minos a sound for everything he does, and nothing louder than the bite', () => {
    const src = readFileSync('src/sim/guardians/minos.ts', 'utf8'), said = new Set([...src.matchAll(/cue\('([a-z-]+)'/g)].map(m => m[1])); for (const [id, beats] of Object.entries(UNDER_JUDGMENT)) for (const b of beats) { said.add(`${id}-${b.cue}`); if (b.ask && (b.n ?? 1) > 1) said.add(`${id}-heave`); if (b.fuse) said.add(`${b.cue}-tell`); } for (const s of SENTENCES) said.add(`sin-${s.sin}`); for (const x of ['noose', 'lash', 'gavel', 'topple', 'sting', 'clap', 'roar']) said.add(`${x}-tell`); for (const x of ['court', 'judge', 'coils', 'duel']) said.add(`phase-${x}`); said.add('sting'); said.add('turned');
    expect(said.size).toBeGreaterThan(70); const loud = (w: string) => sum(minos(w, 1, half)!.ls); for (const w of said) { const x = minos(w, 1, half); expect(x, w).toBeDefined(); known(x!.ls); expect(x!.ls.length, w).toBeGreaterThan(0); if (!/^(gorge-(ninth|pit)|seam-roof)$/.test(w)) expect(loud(w), w).toBeLessThanOrEqual(loud('gorge-bite')); }
  });
  it('gives Charon a sound for everything he does, and nothing louder than his ship breaking', () => {
    const src = readFileSync('src/sim/guardians/charon.ts', 'utf8'), said = new Set([...src.matchAll(/cue\('([a-z-]+)'/g)].map(m => m[1])); for (const [id, beats] of Object.entries(ABOARD)) for (const b of beats) { said.add(`${id}-${b.cue}`); if (b.ask && (b.n ?? 1) > 1) said.add(`${id}-heave`); if (b.fuse) said.add(`${b.cue}-tell`); } for (const m of src.matchAll(/this\.begin\(h, '([a-z]+)'/g)) said.add(`${m[1]}-tell`); for (const x of ['wake', 'deck', 'rise', 'hull', 'halves', 'keel', 'won']) said.add(`phase-${x}`); said.add('fist'); said.add('turned');
    expect(said.size).toBeGreaterThan(50); const loud = (w: string) => sum(charon(w, 1, half)!.ls); for (const w of said) { const x = charon(w, 1, half); expect(x, w).toBeDefined(); known(x!.ls); expect(x!.ls.length, w).toBeGreaterThan(0); if (w !== 'vex-quake') expect(loud(w), w).toBeLessThanOrEqual(loud('halves')); }
  });
  it('gives Cerberus a sound for everything he does, and nothing louder than the field going up', () => {
    const src = readFileSync('src/sim/guardians/worm.ts', 'utf8'), said = new Set([...src.matchAll(/cue\('([a-z-]+)'/g)].map(m => m[1])); for (const [id, beats] of Object.entries(EATEN)) for (const b of beats) { said.add(`${id}-${b.cue}`); if (b.ask && (b.n ?? 1) > 1) said.add(`${id}-heave`); if (b.fuse) said.add(`${b.cue}-tell`); } for (const x of ['bite', 'sweep', 'dive', 'swallow', 'fangs', 'snap', 'yank', 'shake']) said.add(`${x}-tell`); for (const x of ['wake', 'field', 'throat', 'stand', 'chain', 'back', 'won']) said.add(`phase-${x}`);
    expect(said.size).toBeGreaterThan(48); const loud = (w: string) => sum(worm(w, 1, half)!.ls); for (const w of said) { const x = worm(w, 1, half); expect(x, w).toBeDefined(); known(x!.ls); expect(x!.ls.length, w).toBeGreaterThan(0); expect(loud(w), w).toBeLessThanOrEqual(loud('burst-stands')); }
  });
  it('gives each giant, hound and archer who comes back his own voice, on the blow and where his mouth is', () => {
    const used = new Set<string>(), note = (l: Layer[]) => { known(l); for (const x of l) used.add(x.n); return l; };
    for (const kind of ['brute', 'hound', 'archer'] as const) for (const cut of ['head', 'armL', 'leg', 'half', 'whole'] as const) { const F = formOf({ kind, cut }), M = F.moves[F.own], l = OWN[kind][F.own]; if (THROWN[F.own]) expect(AWAY[kind], F.own).toBeDefined(); if (!l) { expect(F.own).toBe('fetch'); continue; }
      const beats = SHOTS[F.own] ? [...new Set(SHOTS[F.own].map(x => x.at))] : M.hits.map(h => h.from); expect(l.map(m => m.to), F.own).toEqual(beats); for (const m of l) { note(m.ls(half)); expect(m.at, F.own).toBeGreaterThanOrEqual(0); expect(m.at, F.own).toBeLessThan(m.to); } }
    note(laugh(half)); for (const a of Object.values(AWAY)) { note(a.turn(half)); note(a.blind(half)); if (a.body) note(a.body(half)); } expect(Object.keys(RIVALS).filter(n => !used.has(n))).toEqual([]);
    // A head bowled past him is heard going past him, and once it lies still he hears it lie there.
    const got: { x: number; n: string }[] = [], v = new RivalVoices((ls, o) => { for (const l of ls) got.push({ x: o.p!.x, n: l.n }); }, half), e = { id: 'a', p: { x: -9, y: 0, z: 0 }, act: null, state: 'chase', rival: { cut: 'head', r: { kind: 'brute' }, head: { p: { x: -8, y: 0, z: 0 } }, sent: {} } } as unknown as Enemy, H = e.rival!.head!;
    for (let i = 0; i < 60; i++) { H.p.x += 13 / 60; v.update(e, i / 60, []); } const roll = got.filter(g => g.n === 'r_growl').map(g => g.x); expect(roll.length).toBeGreaterThan(3); expect(roll[0]).toBeLessThan(-6); expect(roll.at(-1)).toBeGreaterThan(2);
    e.rival!.sent = null; for (let i = 60; i < 240; i++) v.update(e, i / 60, []); expect(got.filter(g => g.n === 'r_grope').every(g => g.x === H.p.x)).toBe(true); expect(got.some(g => g.n === 'r_grope')).toBe(true); e.rival!.head = null; const n = got.length; for (let i = 240; i < 300; i++) v.update(e, i / 60, []); expect(got.length).toBe(n);
  });
  it('lets the Minotaur be heard before he is seen', () => {
    const ear = { x: 0, y: 1.5, z: 0 }, go = (at: number, o: Partial<Prey['heard']> = {}, kind = 'roam') => { const st = new Stalker(), g: Prey = { phase: 'maze', heard: { p: { x: at, y: 3, z: 0 }, loud: Math.min(1, Math.max(0.1, 0.6 - at / 45)), what: 'breath', hidden: true, ...o }, act: { kind }, souls: [], ride: null }, out: { t: number; db: number }[] = []; for (let i = 0; i < 60 * 20; i++) for (const x of st.update(g, ear, 1 / 60, half)) { expect(x.p).toEqual(g.heard.p); known(x.ls); out.push({ t: i / 60, db: x.ls[0].db }); } return out; }, longest = (l: { t: number }[]) => Math.max(...l.map((x, i) => x.t - (l[i - 1]?.t ?? 0)));
    const far = go(24), by = go(6); expect(longest(far)).toBeLessThan(2.2); expect(by.length).toBeGreaterThan(far.length); expect(Math.max(...by.map(x => x.db))).toBeGreaterThan(Math.max(...far.map(x => x.db))); expect(go(12, {}, 'open').length).toBeGreaterThan(go(12).length * 1.3);
    expect(go(12)[0].db).toBeGreaterThan(go(12, { hidden: false })[0].db); expect(go(12, { what: 'none' })).toEqual([]); expect(go(12, { what: 'hooves' }, 'charge')).toEqual([]);
    const g = (o: object) => bull({ phase: 'maze', risen: 1, cow: { burst: 1 }, ride: null, heard: { what: 'breath', hidden: true }, ...o } as Parameters<typeof bull>[0]); expect(g({})[1]).toBeLessThan(0.1); expect(g({ heard: { what: 'hooves', hidden: true } })[1]).toBeGreaterThan(0.9);
  });
  /** What the ear can follow: every death heard, and never so many layers in one instant that they are only noise. */
  it('keeps a slaughter clear', () => {
    let kills = 0, silent = 0, most = 0, steps = 0; for (let seed = 1; seed <= 3; seed++) { const s = new Sim(LEVELS.slaughter, seed), bot = new Bot(s); let now = 0; const at: number[] = [];
      const mix = { ctx: { get currentTime() { return now; } }, ear: s.player.p, drop: (g: unknown[]) => { g.length = 0; }, clear: () => {}, play: () => 0, blow: (l: Layer[]) => { for (const x of l) { expect(RECIPES[x.n] ?? CUTS[x.n], x.n).toBeDefined(); if (x.db > -12) at.push(now + (x.at ?? 0)); } } } as unknown as Mixer, f = new Fight(mix);
      for (let i = 0; i < 60 * 120 && !s.done; i++) { now = i / 60; for (const e of s.step(bot.think())) { const n = at.length; f.event(e, s); if (e.t === 'kill') { kills++; if (at.length === n && e.move !== 'finish' && e.move !== 'takedown' && !(e.move === 'ledge' && e.p.y < s.player.p.y - 8) /* far down the pit: its cry went ahead of it */) silent++; } if (e.t === 'streak' && e.n > e.was) steps++; } f.update(s); }
      at.sort((a, b) => a - b); for (let i = 0, j = 0; i < at.length; i++) { while (at[i] - at[j] > 0.1) j++; most = Math.max(most, i - j + 1); }
    }
    expect(kills).toBeGreaterThan(30); expect(steps).toBeGreaterThan(0); expect(silent).toBe(0); expect(most, 'loud layers in a tenth of a second').toBeLessThan(40);
  });
  /** The whole of a fight, heard by a mixer that only writes things down. */
  it('follows a real fight: air before steel, a full score for each finisher, and nothing it has no sound for', () => {
    const seen = new Set<string>(); let finishers = 0, whole = 0, early = 0, swings = 0;
    for (let seed = 1; seed <= 3; seed++) {
      const s = new Sim(LEVELS.gym, seed), bot = new Bot(s); let now = 0, air0 = -9; const ends: number[] = [], heard: { t: number; n: string; o: PlayOpt }[] = [];
      const mix = { ctx: { get currentTime() { return now; } }, ear: s.player.p, drop: (g: unknown[]) => { g.length = 0; }, clear: () => {}, play: (n: string, o: PlayOpt = {}) => { heard.push({ t: now, n, o }); return 0; }, blow: (l: Layer[], o: PlayOpt = {}) => { for (const x of l) { expect(RECIPES[x.n] ?? CUTS[x.n], x.n).toBeDefined(); expect(Number.isFinite(x.db + (x.at ?? 0) + (x.rate ?? 1)), x.n).toBe(true); heard.push({ t: now + (x.at ?? 0), n: x.n, o }); } if (l.some(x => x.n === 't_swish') && o.grip && !o.p) air0 = now; } }, f = new Fight(mix as unknown as Mixer);
      for (let i = 0; i < 60 * 200 && !s.done; i++) { if (s.cutscene) s.endCutscene(); now = i / 60; for (const e of s.step(bot.think())) { seen.add(e.t); if (e.t === 'finish') finishers++; const act = s.player.act; f.event(e, s); if (e.t === 'kill' && e.move === 'finish') ends.push(now); if (e.t === 'hit' && act && e.move === act.id && act.id !== 'plunge') { swings++; if (now - air0 < 0.6) early++; } } f.update(s); }
      for (const t of ends) if (heard.some(h => h.n === 'b_vast' && Math.abs(h.t - t) < 0.02) && heard.some(h => /t_fall|v_die|v_trolldie|v_yelp/.test(h.n) && h.t > t && h.t < t + 3)) whole++;
    }
    expect(finishers).toBeGreaterThan(0); expect(whole).toBe(finishers); expect(early).toBe(swings); expect(swings).toBeGreaterThan(5); for (const t of ['swing', 'windup', 'hit', 'kill']) expect(seen.has(t), t).toBe(true);
  });
});
