import { describe, expect, it } from 'vitest';
import poem from '../content/poem/longfellow.json';
import { Bot, EXPERT, NOVICE } from '../src/bot/bot.ts';
import { LEVELS } from '../src/levels/index.ts';
import { FORM_LIST, MARKS, movesFor } from '../src/sim/rivals/forms.ts';
import { born, recall, type Cut, type Kind, type Rival } from '../src/sim/rivals/record.ts';
import { RIVAL, SLOT_IDS, type RivalEvent } from '../src/sim/rivals/rivals.ts';
import { NAMES, say } from '../src/sim/rivals/words.ts';
import { type Enemy, Sim } from '../src/sim/sim.ts';
import { hdist } from '../src/sim/math.ts';
import { NO_INPUT, type Input, type SimEvent } from '../src/sim/types.ts';
import { DONE } from '../src/ui/rivals.ts';

type Told = RivalEvent & { at: number };
const man = (cut: Cut, more: Partial<Rival> = {}): Rival => ({ ...born(0, 0, 7), cut, deaths: 1, met: 1, last: 'light1', deeds: [{ at: 'slaughter', what: 'slew', cut }], ...more });
/** One man, come back, on his feet and past his entrance, with nobody else about. */
const duel = (r: Rival, seed = 1) => {
  const s = new Sim({ ...LEVELS.slaughter, horde: undefined, rivals: { first: 0, back: 5, most: 4 } }, seed, {}, [r]), log: Told[] = []; while (s.cutscene) s.endCutscene(); s.enemies.forEach(e => { if (e.id === 'h0') { e.state = 'chase'; e.p = { x: 12, y: 0, z: 9 }; } });
  const tick = (i: Partial<Input> = {}) => { const out = s.step({ ...NO_INPUT, look: 0, ...i }); for (const e of out) if (e.t === 'rival') log.push({ ...e, at: s.time }); return out; }, run = (secs: number, i: Partial<Input> = {}, each?: () => void) => { const out: SimEvent[] = []; for (let n = 0; n < secs * 60; n++) { out.push(...tick(i)); each?.(); } return out; };
  for (let n = 0; n < 1200 && !(s.rivals.here && s.rivals.here.rival!.t > RIVAL.enter.walk + 0.4); n++) { s.player.hp = 100; const e = s.enemies.find(q => q.id === 'h0')!; if (s.rivals.here) e.state = 'dormant'; tick(); } const e = s.rivals.here!; return { s, e, log, tick, run };
};
/** Struck down by this one, between ticks. */
const struck = (d: ReturnType<typeof duel>, by: { id: string; p: { x: number; y: number; z: number } }) => { d.s.player.hp = 1; d.s.hurt(50, by.p, 'blow', by.id); for (const e of (d.s as unknown as { events: SimEvent[] }).events) if (e.t === 'rival') d.log.push({ ...e, at: d.s.time }); };
/** Stood before him, ready and unhurt. */
const face = (d: ReturnType<typeof duel>, dist = 1.6) => { const { s, e } = d, P = s.player; P.hp = 100; P.state = 'ground'; P.act = null; P.pain = null; P.p = { x: 0, y: 0, z: 4 }; P.yaw = 0; e.p = { x: 0, y: 0, z: 4 - dist }; e.yaw = Math.PI; e.state = 'chase'; e.act = null; e.t = 0; e.pain = null; e.push = { x: 0, z: 0 }; e.guard = 0; s.fight.token = 9; };
const wade = (seed: number, secs: number, who = EXPERT, kept: Rival[] = []) => { const s = new Sim(LEVELS.slaughter, seed, {}, kept), b = new Bot(s, who, seed), log: Told[] = []; while (s.time < secs && !s.done) { while (s.cutscene) s.endCutscene(); for (const e of s.step(b.think())) if (e.t === 'rival') log.push({ ...e, at: s.time }); } return { s, log }; };

describe('men who come back', () => {
  it('quote the poem word for word', () => { for (const v of [DONE, ...FORM_LIST.map(f => f.verse), ...Object.values(MARKS).map(m => m.verse)]) expect(v.text).toBe((poem as unknown as Record<string, string[]>)[v.ref[0]]!.slice(v.ref[1] - 1, v.ref[2]).join('\n')); });
  it('begin with the one in the poem: beheaded in the first moments, back within half a minute with his head in his hand', () => {
    for (const seed of [1, 2, 3]) { const { log, s } = wade(seed, 30), first = log[0]!; expect(first.phase).toBe('marked'); expect(first.at).toBeLessThan(12); const r = s.rivals.list[0]!; expect(r.deeds[0]!.cut).toBe('head'); const back = log.find(e => e.phase === 'stand')!; expect(back.rival).toBe(r.id); expect(back.at).toBeLessThan(28); }
  });
  it('come again, and never quite the same', () => { for (const [who, seed] of [[EXPERT, 1], [NOVICE, 3]] as const) { const { s, log } = wade(seed, 125, who); expect(log.filter(e => ['fell', 'final', 'slew'].includes(e.phase)).length).toBeGreaterThanOrEqual(2); expect(log.filter(e => e.phase === 'enter').length).toBeGreaterThanOrEqual(2); for (const r of s.rivals.list) { const cuts = r.deeds.filter(d => d.what === 'slew').map(d => d.cut); for (let i = 1; i < cuts.length; i++) expect(cuts[i] + '').not.toBe(cuts[i - 1]); } } });
  it('do nothing in a level that has not asked for them', () => { const s = new Sim(LEVELS.arena, 1, {}, [man('head')]); expect(s.enemies.length).toBe(LEVELS.arena!.enemies.length); });
  it('wait while anyone the level has set apart is on his feet, and come once he is down', () => {
    const here = (alone: string[]) => { const at = (x: number) => ({ x, y: 0, z: 6 }), s = new Sim({ ...LEVELS.slaughter!, horde: undefined, triggers: [], enemies: [{ id: 'keeper', kind: 'umbra', p: at(9), yaw: 0, group: 'set-apart' }, { id: 'other', kind: 'umbra', p: at(-9), yaw: 0, group: 'rest' }], rivals: { first: 0, back: 5, most: 4, apart: 1, alone } }, 1, {}, [man('head')]); while (s.cutscene) s.endCutscene();
      const [e, o] = ['keeper', 'other'].map(id => s.enemies.find(q => q.id === id)!) as [Enemy, Enemy], up = (q: Enemy, x: number) => { q.state = 'chase'; q.hp = 84; q.p = at(x); }, wait = (secs: number) => { for (let t = 0; t < secs * 60; t++) { s.player.hp = 100; if (e.state !== 'dead') up(e, 9); up(o, -9); s.step(NO_INPUT); } return !!s.rivals.here; }; const first = wait(12); e.hp = 0; e.state = 'dead'; return [first, first || wait(12)]; };
    expect(here(['set-apart'])).toEqual([false, true]); expect(here([])[0]).toBe(true);
  });
  it('are the same each time', () => { const run = () => { const { s } = wade(3, 32); return JSON.stringify(s.rivals.list) + s.hash(); }; expect(run()).toBe(run()); });
});

describe('in the story', () => {
  it('come now and then: never two in a minute, and never on top of a player who is struggling or has a giant on his hands', () => { for (const id of ['avarice', 'violence', 'cocytus'] as const) for (const [who, seed] of [[EXPERT, 1], [NOVICE, 2]] as const) { const s = new Sim(LEVELS[id]!, seed, {}, [man('head')]), b = new Bot(s, who, seed); let gone = -99, came = 0; while (s.time < 300 && !s.done) { if (s.cutscene) { s.endCutscene(); continue; } const was = !!s.rivals.here; for (const e of s.step(b.think())) if (e.t === 'rival' && e.phase === 'enter') { came++; expect(s.time - gone).toBeGreaterThan(55); expect(s.ease).toBe(1); expect(s.enemies.filter(e => !e.rival && e.spawn.kind === 'brute' && !['idle', 'dormant', 'dead'].includes(e.state))).toEqual([]); } if (was && !s.rivals.here) gone = s.time; } expect(came).toBeGreaterThan(0); } });
});

describe('the rule: one man’s record is changed only by what he and Dante did', () => {
  it('leaves every other record as it was, whatever happens to one', () => {
    const watch = (seed: number) => { const s = new Sim(LEVELS.slaughter, seed), b = new Bot(s, seed % 2 ? NOVICE : EXPERT, seed); let changes = 0; while (s.time < 100 && !s.done) { while (s.cutscene) s.endCutscene(); const was = new Map(s.rivals.list.map(r => [r.id, JSON.stringify(r)])), then = s.rivals.here?.rival?.r.id, ev = s.step(b.think()).filter(e => e.t === 'rival').map(e => e.rival); for (const r of s.rivals.list) if (was.has(r.id) && was.get(r.id) !== JSON.stringify(r)) { changes++; const now = s.rivals.here?.rival?.r.id; expect(ev.includes(r.id) || now === r.id || then === r.id).toBe(true); } } return changes; };
    expect(watch(1) + watch(2) + watch(3)).toBeGreaterThan(10);
  });
  it('has no rank, station or tie to another in it', () => { expect(Object.keys(born(0, 0, 0)).sort()).toEqual(['brand', 'cut', 'deaths', 'deeds', 'id', 'kind', 'last', 'met', 'name', 'past', 'said', 'seed', 'state', 'wins']); });
});

describe('the wound becomes the weapon', () => {
  it('every wound has its own way of fighting, and every one of them uses it', () => {
    const own: Record<Exclude<Cut, 'whole'>, string> = { head: 'lantern', armL: 'club', armR: 'club', leg: 'stoop', half: 'sunder' }; for (const [cut, id] of Object.entries(own) as [Exclude<Cut, 'whole'>, string][]) { const d = duel(man(cut)); expect(d.e.rival!.cut).toBe(cut); const seen = new Set<string>(); d.run(28, {}, () => { d.s.player.hp = 100; if (d.e.act) seen.add(d.e.act.id); }); expect(seen).toContain(id); }
    expect(Object.keys(movesFor('whole', 'ice'))).toContain('frozen');
  });
  it('loses his head to a strong blow, gropes for it, and is open until he has it', () => {
    const d = duel(man('head', { past: {} })), { s, e, log } = d; /* He sees a great swing coming, and may step out of it. */ for (let i = 0; i < 8 && !s.rivals.blind(e); i++) { face(d); e.guard = 9; d.run(0.05, { heavy: true }); d.run(0.5); } expect(log.some(x => x.phase === 'blind')).toBe(true); expect(s.rivals.blind(e)).toBe(true); const head = e.rival!.head!; s.player.p = { x: 0, y: 0, z: 9 }; let acted = false; const far = () => hdist(e.p, head.p); d.run(1.7); const was = far(); d.run(0.8, {}, () => { acted ||= !!e.act; }); expect(acted).toBe(false); if (s.rivals.blind(e)) expect(far()).toBeLessThan(was); d.run(7); expect(s.rivals.blind(e)).toBe(false); expect(log.some(x => x.phase === 'found')).toBe(true);
  });
  it('cannot be cut across where he is already cut', () => {
    const d = duel(man('half', { past: {} })), { e } = d; face(d); const hp = e.hp; d.run(0.03, { attack: true }); d.run(0.25); expect(d.log.some(x => x.phase === 'through')).toBe(true); expect(e.hp).toBe(hp); for (let i = 0; i < 8 && e.hp === hp; i++) { d.run(1); face(d); d.run(0.05, { heavy: true }); d.run(0.6); } expect(e.hp).toBeLessThan(hp);
  });
  it('brings the fire that killed him, until water has it out', () => { const d = duel(man('whole', { brand: 'fire' })), { s, e } = d; d.run(0.5); expect(s.arsenal.of(e.id).has('burning')).toBe(true); expect(e.hp).toBe(194); expect(s.rites.nature(e.id, 'fire')).toBe(0); s.arsenal.cling(e.id, 'water', 0.6); d.run(0.2); expect(e.rival!.out).toBe(true); expect(['broken', 'kneel']).toContain(e.state); });
});

describe('he sees what is far and not what is near', () => {
  it('turns the blow that has hurt him most, and answers it, but only so often', () => {
    const d = duel(man('whole', { past: { light1: 9 } })), { s, e, log } = d, turned = () => log.filter(x => x.phase === 'turned').length; expect(e.rival!.reads).toEqual([{ move: 'light1', left: RIVAL.read.times }]); const swing = () => { face(d); e.poise = 150; const hp = e.hp; d.run(0.03, { attack: true }); d.run(0.2, {}, () => { s.player.hp = 100; }); return hp - e.hp; };
    expect(swing()).toBeLessThan(4); expect(turned()).toBe(1); expect(e.act?.id).toBe('therefore'); for (let i = 1; i < RIVAL.read.times; i++) { d.run(1.5); swing(); } expect(turned()).toBe(RIVAL.read.times); d.run(1.5); swing(); expect(turned()).toBe(RIVAL.read.times);
  });
  it('is undone by a blow he has never had, once he has shown his hand', () => { const d = duel(man('whole', { past: { light1: 9 } })), { s, e, log } = d; face(d); d.run(0.03, { attack: true }); d.run(0.2); const was = e.poise; s.rivals.bitten(e, 'wheel'); expect(e.poise).toBe(was - RIVAL.read.shaken); d.tick(); s.rivals.bitten(e, 'light1'); expect(log.filter(x => x.phase === 'turned').length).toBe(1); expect(e.poise).toBeGreaterThanOrEqual(was - RIVAL.read.shaken); });
  it('breaks the finisher that killed him last time, once', () => { const d = duel(man('whole', { last: 'finish' })), { s, e, log } = d; const press = () => { face(d); e.hp = 30; e.state = 'broken'; e.t = 3; e.poise = 0; d.run(0.03, { attack: true }); d.run(0.1); }; press(); expect(log.some(x => x.phase === 'deny')).toBe(true); expect(s.player.state).toBe('hurt'); expect(s.player.hp).toBe(100); d.run(1); press(); expect(s.player.state).toBe('finish'); });
});

describe('those who are not men', () => {
  /** As `duel`, in a court where every kind of them has been. */
  const meet = (kind: Kind, cut: Cut, more: Partial<Rival> = {}) => {
    const l = LEVELS.slaughter!, near = (LEVELS.avarice!.enemies.filter(e => e.kind === 'hound' || e.kind === 'archer')).map(e => ({ ...e, id: `x${e.id}`, dormant: true })), s = new Sim({ ...l, enemies: [...l.enemies, ...near], horde: undefined, sent: undefined, rivals: { first: 0, back: 500, most: 4 } }, 1, {}, [{ ...man(cut, { past: {} }), kind, ...more }]), log: Told[] = []; while (s.cutscene) s.endCutscene();
    const tick = (i: Partial<Input> = {}) => { const out = s.step({ ...NO_INPUT, look: 0, ...i }); for (const e of out) if (e.t === 'rival') log.push({ ...e, at: s.time }); return out; }, h = s.enemies.find(e => e.id === 'h0')!; for (let n = 0; n < 1500 && !s.rivals.here?.rival; n++) { s.player.hp = 100; h.state = 'chase'; h.p = { x: 12, y: 0, z: 9 }; tick(); } h.state = 'dormant'; const e = s.rivals.here!; expect(e.spawn.kind).toBe(kind); return { s, e, log, tick, run: (secs: number, i: Partial<Input> = {}) => { const out: SimEvent[] = []; for (let n = 0; n < secs * 60; n++) { s.player.hp = Math.max(s.player.hp, 60); out.push(...tick(i)); } return out; } };
  };
  it('each begins with what only he does', () => { for (const [kind, cut, own] of [['brute', 'head', 'bowl'], ['brute', 'armL', 'thrash'], ['brute', 'whole', 'quake'], ['hound', 'head', 'fetch'], ['hound', 'leg', 'leap'], ['hound', 'whole', 'bay'], ['archer', 'armL', 'fan'], ['archer', 'whole', 'volley']] as const) { const d = meet(kind, cut), first = d.run(9).find(e => e.t === 'windup'); expect(first && 'move' in first && first.move, `${kind} ${cut}`).toBe(own); } });
  it('a giant’s head strikes whoever stands in its way, misses whoever leaves it, and leaves him blind', () => {
    for (const stay of [true, false]) { const { s, e, log, tick } = meet('brute', 'head'); let struck = false; for (let n = 0; n < 700 && !log.some(x => x.phase === 'found'); n++) { const H = e.rival!.head, out = tick({ mx: !stay && H && n % 2 ? 1 : 0, dodge: !stay && !!H && n % 2 === 0 }); struck ||= out.some(x => x.t === 'hurt' && x.move === 'bowl'); if (e.rival!.head) expect(s.rivals.blind(e)).toBe(true); } expect(log.some(x => x.phase === 'sent')).toBe(true); expect(struck).toBe(stay); expect(log.some(x => x.phase === 'found')).toBe(true); }
  });
  it('an archer looses three', () => { for (const cut of ['armL', 'whole'] as const) { const { run } = meet('archer', cut); let n = 0, best = 0; for (let k = 0; k < 9 * 60; k++) { for (const e of run(1 / 60, { mx: k % 2 ? 1 : 0, dodge: k % 40 === 0 })) { if (e.t === 'windup') n = 0; if (e.t === 'shoot') best = Math.max(best, ++n); } } expect(best).toBe(3); } });
  it('once an arrow of three has struck him, the rest are not loosed', () => { const { s, run } = meet('archer', 'whole'); s.player.state = 'ground'; let hit = 0, after = 0; for (let n = 0; n < 1200 && !hit; n++) for (const e of run(1 / 60)) if (e.t === 'hurt') hit = s.time; expect(hit).toBeGreaterThan(0); for (const e of run(1.2)) if (e.t === 'shoot') after++; expect(after).toBe(0); });
  it('an archer who died of his own arrow has it out of the air, once', () => { const { s, e, log, tick } = meet('archer', 'whole', { last: 'arrow' }), back = () => { s.arrows = [{ id: 999, p: { x: e.p.x, y: e.p.y + 1.1, z: e.p.z + 0.5 }, vel: { x: 0, y: 0, z: -20 }, from: { ...s.player.p }, shooter: e.id, dmg: 1, t: 0, returned: true }]; }; while (e.state === 'vault') tick(); const hp = e.hp; back(); tick(); expect(log.some(x => x.phase === 'caught')).toBe(true); expect(e.hp).toBe(hp); expect(s.arrows[0]!.returned).toBe(false); back(); tick(); expect(e.hp).toBeLessThan(hp); });
  it('a giant who falls to him is remembered, and comes back with that wound; and only one giant at a time', () => {
    const s = new Sim(LEVELS.slaughter, 1); while (s.cutscene) s.endCutscene(); const [a, b] = ['big1', 'big2'].map(id => s.enemies.find(e => e.id === id)!); for (const e of [a!, b!]) { e.state = 'chase'; s.fight.slay(e, 'heavy', 1); } const r = s.rivals.list; expect(r.map(q => q.kind)).toEqual(['brute']); expect(a!.lost).toEqual([r[0]!.cut]); });
  it('come only where their kind lives, and a dog says nothing', () => { const kinds = (id: string) => new Set(new Sim(LEVELS[id]!, 1).rivals.spawns().map(p => p.kind)); expect([...kinds('slaughter')]).toEqual(['umbra', 'brute']); expect([...kinds('violence')]).toEqual(['umbra', 'brute', 'hound', 'archer']); expect(say({ ...man('head'), kind: 'hound' }, 'head')).toBe(''); });
  it('in a story, no archer comes while another is shooting at him', () => {
    for (const other of [true, false]) { const l = LEVELS.violence!, s = new Sim({ ...l, rivals: { first: 0, back: 0, most: 2, apart: 1 } }, 1, {}, [{ ...man('whole', { past: {} }), kind: 'archer' }]); while (s.cutscene) s.endCutscene(); const [a, m] = ['archer', 'umbra'].map(k => s.enemies.find(e => e.spawn.kind === k && e.spawn.group !== 'rivals')!), near = (e: typeof a) => { e!.state = 'chase'; e!.hp = 50; e!.p = { ...s.player.p, x: s.player.p.x + 6 }; };
      for (let n = 0; n < 900 && !s.rivals.here; n++) { s.player.hp = 100; near(m); if (other) near(a); s.step({ ...NO_INPUT }); } expect(!!s.rivals.here).toBe(!other); }
  });
  it('one kept from before there were others is a fiend', () => { const { kind: _, ...old } = man('head'); expect(recall([old], NAMES.length)[0]!.kind).toBe('umbra'); });
});

describe('what is owed', () => {
  it('ends with the fourth death', () => { const d = duel(man('whole', { deaths: RIVAL.ends - 1 })), { s, e } = d; s.fight.slay(e, 'heavy', 1); d.tick(); expect(s.rivals.list[0]!.state).toBe('ended'); d.run(12); expect(s.rivals.here).toBeNull(); });
  it('a man he let go stands between him and his death, once', () => {
    const d = duel(man('whole')), { s, e, log } = d; e.state = 'kneel'; e.t = 5; e.hp = 10; s.player.p = { x: e.p.x, y: 0, z: e.p.z + 1.4 }; d.run(1.4, { interact: true }); expect(s.rivals.list[0]!.state).toBe('spared'); const o = s.enemies.find(q => q.id === 'h0')!; o.state = 'chase'; d.run(0.5); struck(d, o); expect(s.player.state).not.toBe('dead'); expect(s.player.hp).toBe(RIVAL.saves.hp); d.run(5); expect(log.some(x => x.phase === 'saves')).toBe(true); expect(s.rivals.list[0]!.state).toBe('quit'); expect(s.enemies.find(q => q.id === SLOT_IDS[1])!.state).toBe('dormant'); d.run(2.5, {}, () => { s.player.hp = 100; }); struck(d, o); expect(s.player.state).toBe('dead');
  });
  it('whoever kills him is remembered for it, and remembers', () => { const d = duel(man('whole')), { s, e, log } = d; struck(d, e); expect(s.rivals.list[0]!.wins).toBe(1); expect(log.some(x => x.phase === 'slew')).toBe(true); d.run(3); expect(s.rivals.list[0]!.state).toBe('abroad'); });
  it('is kept from one visit to the next, and rubbish is not', () => { const kept = wade(1, 60).s.rivals.list; expect(recall(JSON.parse(JSON.stringify(kept)), NAMES.length)).toEqual(kept); for (const bad of [null, 7, 'x', [null, { id: 3 }, { id: 'a', cut: 'tail', state: 'abroad' }]]) expect(recall(bad, NAMES.length)).toEqual([]); const { log } = wade(5, 25, EXPERT, structuredClone(kept)); expect(log.find(e => e.phase === 'enter')!.rival).toBe(kept[0]!.id); });
  it('does not repeat himself while he has something else to say', () => { const r = man('head'); expect(new Set([say(r, 'head'), say(r, 'head'), say(r, 'head')]).size).toBe(3); });
});
