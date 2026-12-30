import { TAUGHT } from '../src/sim/book/gifts.ts';
import { ARTS } from '../src/sim/warrior/arts.ts';
import { describe, expect, it } from 'vitest';
import poem from '../content/poem/longfellow.json';
import { LEVELS, ORDER } from '../src/levels/index.ts';
import { SCENES } from '../src/story/index.ts';
import { canto } from '../src/teach/cantos.ts';
import { Book } from '../src/sim/book/book.ts';
import { Boons } from '../src/sim/book/boons.ts';
import { BREATH, Count, type Look } from '../src/sim/book/count.ts';
import { CANTOS, DEEDS, HANDS, LINES, lineAt, pool, WHOLE } from '../src/sim/book/deeds.ts';
import { BOONS, cost, LADIES, paid, WORN, type BoonId } from '../src/sim/book/gifts.ts';
import { Sim } from '../src/sim/sim.ts';
import { NO_INPUT, type SimEvent } from '../src/sim/types.ts';
import { T } from '../src/sim/tuning.ts';
import { G } from '../src/sim/arsenal/grace.ts';

const P = { x: 0, y: 0, z: 0 }, look: Look = { time: 0, common: id => id[0] === 'c', back: () => false };
const kill = (target: string, streak: number, move = 'light1') => ({ t: 'kill', p: P, target, streak, move }) as unknown as SimEvent;
/** Everything there is to do in every canto. */
const all = (b: Book) => { for (const level of ORDER) { b.open(level); for (const d of DEEDS[level]!) { if (d.by === 'heard') for (const i of d.ids!) b.heard(i); else if (d.by === 'learn') for (const i of d.ids!) b.learn(+i); else if (d.by === 'scene') for (const id of d.ids!) b.read({ t: 'cutscene', p: P, id }, look); } b.read({ t: 'next', p: P, level: 'x' }, look);
  for (let i = 1; i <= 700; i++) b.read(kill('c', i, i % 2 ? 'cast' : ['finish', ...Array.from({ length: 20 }, (_, k) => `m${k}`)][i % 21]), look); for (let i = 1; i <= 40; i++) { b.read(kill('g', i, 'finish'), { ...look, back: () => true }); for (const t of ['parry', 'evade', 'dive', 'checkpoint'] as const) b.read({ t, p: P }, look); b.read({ t: 'spare', p: P, target: 'g' }, look); b.read({ t: 'doom', p: P, id: 1, kind: 'fire', phase: 'let', yaw: 0 }, look); } } };

describe('the book', () => {
  it('is the whole Inferno, each canto once', () => {
    expect(LINES.map((_, i) => (poem as Record<string, string[]>)[i + 1]!.length)).toEqual([...LINES]); expect(WHOLE).toBe(4720);
    expect(Object.keys(CANTOS)).toEqual(ORDER); expect(ORDER.flatMap(l => [...CANTOS[l]!])).toEqual(LINES.map((_, i) => i + 1));
    expect(lineAt('styx', 0)).toEqual({ canto: 8, line: 1 }); expect(lineAt('styx', 130)).toEqual({ canto: 9, line: 1 }); expect(lineAt('styx', pool('styx'))).toBeNull();
  });
  it('meeting a walking speaker counts once, independently of finishing the speech', () => {
    const b = new Book(); let checked = 0;
    for (const level of ORDER) {
      b.open(level);
      for (const a of LEVELS[level]!.triggers.flatMap(t => t.actions)) if (a.do === 'talk') {
        const d = DEEDS[level]!.find(x => x.by === 'scene' && x.ids?.includes(a.id));
        if (!d || b.met(a.id)) continue;
        const n = b.done(level,d);
        for (let i=0;i<2;i++) b.read({ t:'talk', id:a.id, p:P },look);
        expect(b.done(level,d)).toBe(n+1);
        const heard = DEEDS[level]!.find(x => x.by === 'heard' && x.ids?.includes(a.id));
        if (heard) {
          expect(b.done(level,heard)).toBe(0);
          const old = new Book(JSON.stringify({v:2,got:{[level]:{[heard.id]:[a.id]}}}));
          expect(old.done(level,d)).toBe(1); expect(new Book(old.text()).done(level,d)).toBe(1);
        }
        checked++;
      }
    }
    expect(checked).toBeGreaterThan(0);
  });
  it('asks nine things in every canto, three for each hand, of scenes that are there', () => {
    for (const level of ORDER) { const D = DEEDS[level]!; expect(D.map(d => d.hand)).toEqual(HANDS.flatMap(h => [h, h, h])); expect(new Set(D.map(d => d.id)).size).toBe(9);
      const there = new Set(LEVELS[level]!.triggers.flatMap(t => t.actions.flatMap(a => a.do === 'cutscene' || a.do === 'talk' ? [a.id] : []))); for (const d of D) { expect(d.of, `${level} ${d.id}`).toBeGreaterThan(0); for (const id of d.ids ?? []) { if (d.by === 'learn') { expect(canto(+id)?.level).toBe(level); continue; } expect(there.has(id), `${level}: ${id}`).toBe(true); expect(id in SCENES, id).toBe(true); } } }
  });
  it('comes to every line when everything is done, and no more however long he goes on', () => { const b = new Book(); all(b); for (const l of ORDER) expect(b.lines(l), l).toBe(pool(l)); expect(b.written).toBe(4720); all(b); expect(b.written).toBe(4720); });
  it('pays for part of a deed, and pays it once', () => {
    const b = new Book(); b.open('wood'); let got = 0; for (let i = 1; i <= 6; i++) got += b.read(kill('g', 1), look).filter(w => w.deed.id === 'w1').reduce((n, w) => n + w.lines, 0); expect(got).toBe(15); // half of a ninth of 278
    const c = new Book(b.text()); c.open('wood'); expect(c.written).toBe(b.written); b.heard('wood.waking'); const n = b.written; b.heard('wood.waking'); expect(b.written).toBe(n);
  });
  it('pays for an answer once, whichever canto he is in', () => { const b = new Book(); b.open('wood'); expect(b.asks('malebolge').length).toBe(13); const n = b.learn(18).reduce((x, w) => x + w.lines, 0); expect(n).toBeGreaterThan(0); expect(b.learn(18)).toEqual([]); expect(b.asks('malebolge')).not.toContain(18); expect(b.lines('malebolge')).toBe(n); expect(b.learn(35)).toEqual([]); });
  it('keeps the armour he has won, whatever a save says', () => { const b = new Book(); expect(b.sets).toEqual(['hawk', 'strider', 'ember', 'florentine']); expect(b.dress).toBe('hawk'); expect(b.don('hound')).toBe(false); expect(b.win('hound')).toBe(true); expect(b.win('hound')).toBe(false); expect(b.don('hound')).toBe(true); const c = new Book(b.text()); expect(c.dress).toBe('hound'); expect(c.sets).toContain('hound'); const d = new Book('{"sets":["nothing"],"dress":"stars"}'); expect(d.sets.length).toBe(4); expect(d.dress).toBe('hawk'); /* Books from before the armour could be seen all said strider, chosen or not. */ expect(new Book('{"v":1,"dress":"strider"}').dress).toBe('hawk'); expect(new Book('{"v":2,"dress":"strider"}').dress).toBe('strider'); });
  it('teaches only what his weapons can, in order, for the same lines', () => {
    const b = new Book(); b.open('malebolge'); for (const d of DEEDS.malebolge!) if (d.by === 'learn') for (const i of d.ids!) b.learn(+i); expect(b.free).toBeGreaterThan(81);
    expect(b.lessons).toEqual(['style']); expect(b.buy('boon')).toBe(false); expect(b.buy('answer')).toBe(false); expect(b.buy('style')).toBe(true); expect(b.worn).toEqual([]); expect(b.price).toBe(54);
    b.hold(['blade', 'spear']); expect(b.lessons).toEqual(['upright', 'boon']); expect(b.buy('boon')).toBe(true); const c = new Book(b.text()); expect(c.learned).toEqual(['style', 'boon']); expect(c.arms).toEqual(['blade', 'spear']); expect(c.free).toBe(b.free);
    expect(Object.values(TAUGHT).flat().sort()).toEqual(ARTS.map(a => a.id).sort());
  });
  it('is saved each time something is won, and reads back the same', () => { let kept = ''; const b: Book = new Book(null, () => { kept = b.text(); }); all(b); while (b.ready) b.buy(b.offers[0]!.id); const c = new Book(kept); expect(JSON.parse(c.text())).toEqual(JSON.parse(b.text())); expect(c.free).toBe(b.free); });
  it('makes no trouble of a save that is broken, forged or old', () => {
    for (const t of ['', 'null', '[]', '{', '{"got":7}', '{"got":{"wood":{"w1":-4,"w2":"x","p2":["nobody",3]},"moon":{"w1":9}},"bought":["moved","moved","none"],"worn":"all"}']) { const b = new Book(t); expect(b.written).toBe(0); expect(b.bought).toEqual([]); expect(b.free).toBe(0); }
    expect(new Book('{"got":{"wood":{"w1":1e9}}}').lines('wood')).toBeLessThan(40);
  });
});
describe('what the lines buy', () => {
  it('quotes the poem as it stands', () => { for (const x of [...BOONS, ...Object.values(LADIES)]) expect((poem as Record<string, string[]>)[x.ref[0]]![x.ref[1] - 1]).toContain(x.line); });
  it('costs 27 lines more each time, and eighteen things fit inside the poem', () => { expect([0, 1, 2].map(cost)).toEqual([27, 54, 81]); expect(paid(3)).toBe(162); expect(paid(18)).toBe(4617); expect(paid(18)).toBeLessThanOrEqual(WHOLE); expect(paid(19)).toBeGreaterThan(WHOLE); });
  it('offers one from each Lady, in her order, and never more than he can pay', () => {
    const b = new Book(); expect(b.offers.map(x => x.from)).toEqual(['gentle', 'lucia', 'beatrice']); expect(b.buy('before')).toBe(false); all(b); expect(b.buy('mercy')).toBe(false); expect(b.buy('before')).toBe(true); expect(b.offers[0]!.id).toBe('mercy');
    while (b.ready) b.buy(b.offers[0]!.id); expect(b.bought.length).toBe(9); expect(b.free).toBe(4720 - paid(9)); expect(b.worn.length).toBe(WORN); const out = BOONS.find(x => !b.worn.includes(x.id))!.id; expect(b.wear(out)).toBe(false); b.wear(b.worn[0]!); expect(b.wear(out)).toBe(true); expect(b.written).toBe(4720);
  });
});
it('counts a breath, and starts again when he falls', () => { const c = new Count(), n = (time: number) => c.read(kill('c', 1), { ...look, time }).find(t => t.by === 'breath'); n(0); expect(n(1)).toMatchObject({ n: 2 }); expect(n(1 + BREATH)).toMatchObject({ n: 1 }); c.read({ t: 'checkpoint', p: P }, look); c.read({ t: 'death', p: P }, look); expect(c.read({ t: 'checkpoint', p: P }, look)).toEqual([{ by: 'unfallen', n: 1 }]); });

describe('the gifts in the fight', () => {
  /** The training ground, with two of the great at his sides. */
  const ring = (...ids: BoonId[]) => { const s = new Sim(LEVELS.arena!, 1); s.boons.wear(ids); while (s.player.state !== 'ground') s.step(NO_INPUT); if (s.cutscene) s.endCutscene(); const foes = s.enemies.filter(e => e.spawn.kind === 'umbra').slice(0, 2), Q = s.player.p; foes.forEach((e, i) => { e.p = { x: Q.x + (i ? 1.8 : -1.8), y: Q.y, z: Q.z }; e.state = 'chase'; e.seen = 1; }); for (const e of s.enemies) if (!foes.includes(e)) e.state = 'dormant'; return { s, foes }; };
  /** Hand the gifts an event as if the tick had made it. */
  const after = (s: Sim, e: Record<string, unknown>) => { s.events = [{ p: { ...s.player.p }, ...e } as unknown as SimEvent]; s.boons.tick(); };
  it('leave the game alone when none is worn', () => { const { s, foes } = ring(); const h = s.hash(); for (const e of [{ t: 'parry' }, { t: 'evade' }, { t: 'last' }, { t: 'kill', target: foes[0]!.id, move: 'finish', streak: 27 }]) after(s, e); expect(s.hash()).toBe(h); expect(s.boons).toBeInstanceOf(Boons); });
  it('grace takes a quarter of a wound while there is enough', () => { const { s } = ring('before'); s.arsenal.grace.have = 50; s.player.hp = 100; const plain = ring().s; plain.player.hp = 100; for (const q of [s, plain]) q.hurt(20, { x: 1, y: 0, z: 0 }, 'blow', q.enemies[0]!.id); expect(100 - s.player.hp).toBeCloseTo((100 - plain.player.hp) * 3 / 4); expect(s.arsenal.grace.have).toBeCloseTo(50 - (100 - s.player.hp)); s.arsenal.grace.have = 40; expect(s.boons.soften(20)).toBe(20); });
  it('sparing makes him whole and is quick', () => { const { s } = ring('mercy'); s.player.hp = 10; expect(s.boons.haste).toBe(3); after(s, { t: 'spare', target: 'x' }); expect(s.player.hp).toBe(T.hp); });
  it('the last chance throws them back and fills his grace', () => { const { s, foes } = ring('broken'); after(s, { t: 'last' }); expect(s.arsenal.grace.have).toBe(G.max); for (const e of foes) expect(e.push.x * (e.p.x - s.player.p.x)).toBeGreaterThan(0); });
  it('a last-moment dodge blinds those near', () => { const { s, foes } = ring('eyes'); after(s, { t: 'evade' }); for (const e of foes) expect(s.arsenal.of(e.id).has('dazzled')).toBe(true); });
  it('a parry opens the others who are striking', () => { const { s, foes } = ring('cruel'); foes[1]!.state = 'windup'; after(s, { t: 'parry', by: foes[0]!.id }); expect(foes[1]!.state).toBe('stagger'); });
  it('the third parry without a wound brings her light', () => { const { s } = ring('third'); for (let i = 0; i < 2; i++) after(s, { t: 'parry' }); expect(s.arsenal.live.length).toBe(0); after(s, { t: 'hurt', by: 'x' }); for (let i = 0; i < 2; i++) after(s, { t: 'parry' }); expect(s.arsenal.live.length).toBe(0); after(s, { t: 'parry' }); expect(s.arsenal.live.length).toBe(1); });
  it('a dodge goes through whom it passes, once each', () => { const { s, foes } = ring('moved'); foes[0]!.p.x = s.player.p.x - 1; after(s, { t: 'dodge' }); s.set('dodge'); const hp = foes[0]!.hp; after(s, { t: 'step' }); const now = foes[0]!.hp; expect(now).toBeLessThan(hp); after(s, { t: 'step' }); expect(foes[0]!.hp).toBe(now); expect(foes[1]!.hp).toBe(hp); });
  it('a finisher throws the rest down, and rests', () => { const { s, foes } = ring('ardour'); after(s, { t: 'kill', target: foes[0]!.id, move: 'finish', streak: 1 }); const hp = foes[1]!.hp; expect(hp).toBeLessThan(T.enemy.umbra.hp); after(s, { t: 'kill', target: foes[0]!.id, move: 'finish', streak: 2 }); expect(foes[1]!.hp).toBe(hp); });
  it('every twenty-seventh death fills his grace', () => { const { s } = ring('swift'); s.arsenal.grace.have = 0; after(s, { t: 'kill', target: 'x', move: 'light1', streak: 26 }); expect(s.arsenal.grace.have).toBe(0); after(s, { t: 'kill', target: 'x', move: 'light1', streak: 27 }); expect(s.arsenal.grace.have).toBe(G.max); });
});
