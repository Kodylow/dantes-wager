import { describe, expect, it } from 'vitest';
import { Canto, fits, want, type Voice } from '../src/sim/warrior/canto.ts';
import { heroMove, type HeroMoveId } from '../src/sim/combat/moves.ts';
import { ARTS, type ArtId } from '../src/sim/warrior/arts.ts';
import { Sim } from '../src/sim/sim.ts';
import { at, ASHEN, Kit, level } from '../src/levels/kit.ts';
import { NO_INPUT, type Input, type SimEvent } from '../src/sim/types.ts';
import type { Gifts } from '../src/sim/arsenal/keeper.ts';
import { hdist } from '../src/sim/math.ts';

const A: Voice = 'blade:strike', B: Voice = 'blade:strong', C: Voice = 'spear:far', D: Voice = 'chain:strike';
describe('the measure', () => {
  it('is aba bcb cdc d: ten lines, four sounds', () => { const c = new Canto(), out = [A, B, A, B, C, B, C, D, C, D].map(v => c.say(v, 3)[0]!); expect(out.map(v => v.kind)).toEqual(['line', 'line', 'tercet', 'line', 'line', 'tercet', 'line', 'line', 'tercet', 'canto']); expect(out[9]).toMatchObject({ n: 10, voices: 4 }); expect(c.lines).toEqual([]); });
  it('can be made with two sounds, turn and turn about', () => { const c = new Canto(); let last; for (let i = 0; i < 10; i++) last = c.say(i % 2 ? B : A, 3)[0]; expect(last).toMatchObject({ kind: 'canto', voices: 2 }); });
  it('never rhymes for one button', () => { const c = new Canto(); for (let i = 0; i < 40; i++) expect(['line', 'broken']).toContain(c.say(A, 3)[0]!.kind); expect(c.lines.length).toBe(1); });
  it('keeps as much of the end as still rhymes', () => { const c = new Canto(); c.say(A, 3); c.say(B, 3); expect(c.say(C, 3)[0]).toMatchObject({ kind: 'broken', was: 2, n: 2 }); expect(c.lines).toEqual([B, C]); });
  it('a wound costs the verse he was in, not those he has finished', () => { const c = new Canto(); for (const v of [A, B, A, B, C]) c.say(v, 3); c.wound(); expect(c.lines).toEqual([A, B, A]); expect(fits(want(c.lines), B)).toBe(true); expect(fits(want(c.lines), C)).toBe(false); });
});

const all: Gifts = { weapons: ['blade', 'spear', 'chain'], forms: { blade: 3, spear: 3, chain: 3 } };
type Foe = [string, 'umbra' | 'brute' | 'archer', number, number, ('common' | 'elite')?];
/** A bare floor, him at the middle of it looking north, and whoever is wanted. */
function field(foes: Foe[], gifts: Gifts = all, more?: (k: Kit) => void) {
  const k = new Kit(); k.slab(0, 0, 0, 80, 80, 1, {}); more?.(k); for (const [id, kind, x, z, rank] of foes) k.enemy(id, kind, x, 0, z, 'g', { rank: rank ?? 'common' }); k.go('fight', 0, 0, 0);
  const s = new Sim(level(k, { id: 'field', title: '', canto: '', spawn: at(0, 0, 0), yaw: 0, gifts, mood: ASHEN })); for (const e of s.enemies) { e.state = 'chase'; e.seen = 1; } const heard: SimEvent[] = [];
  const run = (n: number, i: Partial<Input> = {}, still = true) => { for (let q = 0; q < n; q++) { s.fight.token = 99; if (still) for (const e of s.enemies) { const f = foes.find(x => x[0] === e.id)!; if (e.state === 'chase' || e.state === 'circle') { e.p.x = f[2]; e.p.z = f[3]; } } heard.push(...s.step({ ...NO_INPUT, look: 0, ...i })); } return s; };
  run(5); return { s, run, heard, foe: (id: string) => s.enemies.find(e => e.id === id)!, take: (w: 'spear' | 'chain') => { s.player.weapon = w; } };
}
const guard = (f: ReturnType<typeof field>) => { f.run(30, { parry: true }); f.run(1, { parry: true, attack: true }); };
describe('the spear', () => {
  it('goes through everyone on one line, and home again to his hand', () => {
    const f = field([['a', 'umbra', 0, -5], ['b', 'umbra', 0.2, -8], ['c', 'umbra', 0, -12], ['d', 'umbra', 5, -8]]); f.take('spear'); guard(f); f.run(60, { parry: true });
    expect(['a', 'b', 'c'].map(i => f.foe(i).state)).toEqual(['dead', 'dead', 'dead']); expect(f.foe('d').state).not.toBe('dead'); expect(f.s.warrior.spear.phase).toBe('stuck'); expect(f.s.warrior.armed).toBe('blade');
    f.run(2); f.run(30, { parry: true }); f.run(1, { parry: true, attack: true }); f.run(80); expect(f.s.warrior.spear.phase).toBe('hand'); expect(f.s.warrior.armed).toBe('spear');
  });
  it('wounds a great one going out, and heals him coming back', () => {
    const f = field([['a', 'umbra', 0, -7, 'elite']], { weapons: ['spear'], forms: { spear: 2 } }); f.take('spear'); guard(f); f.run(30, { parry: true }); expect(f.s.warrior.spear.in).toBe('a'); expect(f.foe('a').hp).toBeLessThan(194); f.s.player.hp = 40; f.run(2);
    f.run(30, { parry: true }); f.run(1, { parry: true, attack: true }); f.run(40, { parry: true }); expect(f.heard.some(e => e.t === 'healed')).toBe(true); expect(f.s.player.hp).toBeGreaterThanOrEqual(68);
  });
  it('can be followed, and he lands striking', () => {
    const f = field([['a', 'umbra', 0, -9, 'elite'], ['b', 'umbra', 1.6, -9]], { weapons: ['spear'], forms: { spear: 2 } }); f.take('spear'); guard(f); f.run(40, { parry: true }); f.run(1, { parry: true, heavy: true }); expect(f.s.player.state).toBe('move'); f.run(40);
    expect(hdist(f.s.player.p, f.foe('a').p)).toBeLessThan(6); expect(f.s.player.p.z).toBeLessThan(-5); expect(f.s.warrior.spear.phase).toBe('hand'); expect(f.foe('b').state).toBe('dead');
  });
  it('carries nobody over a gap', () => {
    const f = field([], { weapons: ['spear'], forms: { spear: 2 } }); const s = f.s; f.take('spear'); s.warrior.spear.phase = 'stuck'; s.warrior.spear.p = { x: 0, y: 1, z: -60 }; f.run(30, { parry: true }); s.warrior.spear.p = { x: 0, y: 1, z: 45 }; s.warrior.spear.phase = 'stuck'; s.player.p.z = 35; f.run(1, { parry: true, heavy: true }); expect(s.player.state).not.toBe('move');
  });
  it('is never thrown when a riposte was meant, or in the first moment of a guard', () => { const f = field([['a', 'umbra', 0, -2, 'elite']]); f.take('spear'); f.run(30, { parry: true }); f.foe('a').state = 'stagger'; f.foe('a').t = 2; f.run(1, { parry: true, attack: true }); f.run(20, { parry: true }); expect(f.s.warrior.spear.phase).toBe('hand'); expect(f.heard.some(e => e.t === 'hit')).toBe(true); });
});
describe('the chain', () => {
  it('brings one of them to him from eleven metres, standing and open', () => { const f = field([['a', 'umbra', 0, -10]]); f.take('chain'); guard(f); f.run(70, {}, false); expect(hdist(f.foe('a').p, f.s.player.p)).toBeLessThan(2.6); expect(f.foe('a').state).not.toBe('dead'); });
  it('takes him to a giant instead', () => { const f = field([['a', 'brute', 0, -9]]); f.take('chain'); guard(f); f.run(110); expect(f.s.player.p.z).toBeLessThan(-4); expect(f.heard.some(e => e.t === 'hooked' && e.draws)).toBe(true); expect(f.s.warrior.chain.phase).toBe('rest'); });
  it('goes round in three widening circles', () => { const r = heroMove('mill' as HeroMoveId).hits.map(h => h.reach); expect(r).toHaveLength(3); expect(r[0]).toBeLessThan(r[1]!); expect(r[1]).toBeLessThan(r[2]!); });
});
describe('a throw held back', () => {
  const men: Foe[] = [['a', 'umbra', 0, -5], ['b', 'umbra', 0.2, -8, 'elite'], ['c', 'umbra', 0, -12], ['d', 'umbra', 6, -6]];
  it('waits, and says whom it will meet, until the button is let go', () => {
    const f = field(men); f.take('spear'); f.run(30, { parry: true }); f.run(25, { parry: true, attack: true }); expect(f.s.warrior.aiming).toBe(true); expect(f.s.warrior.marks).toEqual(['a', 'b']); expect(f.s.warrior.spear.phase).toBe('hand');
    f.run(12, { parry: true }); expect(f.s.warrior.aiming).toBe(false); expect(f.s.warrior.spear.phase).not.toBe('hand');
  });
  it('goes where he looks', () => { const f = field(men); f.take('spear'); f.run(30, { parry: true }); f.run(20, { parry: true, attack: true }); f.run(12, { parry: true, attack: true, look: -Math.PI / 4 }); expect(f.s.warrior.marks).toEqual(['d']); f.run(40, { parry: true }); expect(f.foe('d').state).toBe('dead'); expect(f.foe('a').state).not.toBe('dead'); });
  it('does not wait for ever, and wounds more than a quick one', () => { const go = (n: number) => { const f = field([['b', 'umbra', 0, -8, 'elite']]), hp = f.foe('b').hp; f.take('spear'); f.run(30, { parry: true }); f.run(n, { parry: true, attack: true }); f.run(100 - n, { parry: true }); return hp - f.foe('b').hp; }; expect(go(2)).toBeGreaterThan(0); expect(go(99)).toBeGreaterThan(go(2) * 1.3); });
  it('works for the hook', () => { const f = field([['a', 'umbra', 0, -9]]); f.take('chain'); f.run(30, { parry: true }); f.run(25, { parry: true, attack: true }); expect(f.s.warrior.marks).toEqual(['a']); f.run(20, { parry: true }); expect(f.heard.some(e => e.t === 'hooked')).toBe(true); });
});
describe('winning them', () => {
  it('begins with the sword alone, and each is his from the moment it is won', () => { const f = field([], {}); expect(f.s.warrior.arms).toEqual(['blade']); f.run(3, { arm: true }); expect(f.s.player.weapon).toBe('blade'); f.s.warrior.win('spear', 1); expect(f.s.warrior.arms).toEqual(['blade', 'spear']); expect(f.s.player.weapon).toBe('spear'); });
  it('drawing another in a fight is a blow with it', () => { const f = field([['a', 'umbra', 0, -2, 'elite']]); f.run(1, { arm: true }); expect(f.s.player.weapon).toBe('spear'); expect(f.s.player.act?.id).toBe('haft'); f.run(40); expect(f.heard.some(e => e.t === 'hit' && e.move === 'haft')).toBe(true); });
  it('goes back as well as forward', () => { const f = field([]); f.run(1, { armBack: true }); expect(f.s.player.weapon).toBe('chain'); });
  it('a triangle closes on the third line and strikes all round him', () => {
    const f = field([['a', 'umbra', 0, -2, 'elite'], ['b', 'umbra', 2, -0.4]], { forms: { blade: 2 } }), press = (i: Partial<Input>) => { f.run(1, i); f.run(44); }; f.foe('a').hp = 190; for (const i of [{ attack: true }, { heavy: true }, { attack: true }]) press(i);
    const v = f.heard.filter(e => e.t === 'verse'); expect(v.map(e => (e as { kind: string }).kind)).toContain('tercet'); expect(f.foe('b').hp).toBeLessThan(36);
  });
});
describe('the nine techniques', () => {
  const learn = (f: ReturnType<typeof field>, ...a: ArtId[]) => a.forEach(x => f.s.warrior.arts.add(x));
  it('are three to a weapon', () => { expect(ARTS.map(a => a.weapon)).toEqual([...Array(3).fill('blade'), ...Array(3).fill('spear'), ...Array(3).fill('chain')]); expect(new Set(ARTS.map(a => a.id)).size).toBe(9); });
  it('let a line wait longer', () => { const go = (a: ArtId[]) => { const f = field([['a', 'umbra', 0, -2, 'elite']]); learn(f, ...a); f.run(1, { attack: true }); f.run(300); return f.s.warrior.canto.lines.length; }; expect(go([])).toBe(0); expect(go(['style'])).toBe(1); });
  it('let the long hook reach half as far again', () => { const go = (a: ArtId[]) => { const f = field([['a', 'umbra', 0, -16.5]]); learn(f, ...a); f.take('chain'); guard(f); f.run(60, {}, false); return f.heard.some(e => e.t === 'hooked'); }; expect(go([])).toBe(false); expect(go(['reach'])).toBe(true); });
  it('burn whoever the hook takes, and throw him down', () => { const f = field([['a', 'umbra', 0, -9, 'elite']]); learn(f, 'unquiet', 'serpent'); f.take('chain'); guard(f); const seen = new Set<string>(); let lit = false; for (let i = 0; i < 80; i++) { f.run(1, {}, false); seen.add(f.foe('a').state); lit ||= f.heard.some(e => e.t === 'status' && e.kind === 'burning'); } expect([...seen]).toContain('down'); expect(lit).toBe(true); });
  it('nail a great one to the floor', () => { const go = (a: ArtId[]) => { const f = field([['a', 'umbra', 0, -7, 'elite']]); learn(f, ...a); f.take('spear'); guard(f); const seen = new Set<string>(); for (let i = 0; i < 40; i++) { f.run(1, { parry: true }); seen.add(f.foe('a').state); } return seen.has('down'); }; expect(go([])).toBe(false); expect(go(['nailed'])).toBe(true); });
  it('bring the spear home harder, and heal twice as much', () => { const go = (a: ArtId[]) => { const f = field([['a', 'umbra', 0, -7, 'elite']]); learn(f, ...a); f.take('spear'); guard(f); f.run(30, { parry: true }); f.s.player.hp = 40; const hp = f.foe('a').hp; f.run(2); f.run(30, { parry: true }); f.run(1, { parry: true, attack: true }); f.run(40, { parry: true }); return { hurt: hp - f.foe('a').hp, up: f.s.player.hp }; }, n = go([]), y = go(['boon', 'homeward']); expect(y.hurt).toBeGreaterThan(n.hurt); expect(y.up).toBeGreaterThan(n.up); });
  it('keep the verse whole through a wound, and let a parry speak', () => {
    const go = (a: ArtId[], t: 'hurt' | 'parry') => { const f = field([]); learn(f, ...a); f.s.warrior.canto.lines = ['blade:strike', 'blade:strong']; f.s.warrior.canto.t = 3; f.s.events.length = 0; f.s.events.push(t === 'hurt' ? { t, p: f.s.player.p, by: 'a', dmg: 1 } : { t, p: f.s.player.p }); (f.s.warrior as unknown as { listen(): void }).listen(); return f.s.warrior.canto.lines.length; };
    expect(go([], 'hurt')).toBe(0); expect(go(['upright'], 'hurt')).toBe(2); expect(go([], 'parry')).toBe(2); expect(go(['answer'], 'parry')).toBe(3);
  });
});
