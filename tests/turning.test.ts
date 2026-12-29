import { describe, expect, it } from 'vitest';
import { arena } from '../tools/combat.ts';
import { Sim, type Enemy } from '../src/sim/sim.ts';
import type { Spring } from '../src/sim/elements/matter.ts';
import { hdist, v } from '../src/sim/math.ts';
import { T } from '../src/sim/tuning.ts';
import { NO_INPUT, type EnemyKind, type Input, type SimEvent } from '../src/sim/types.ts';

/** The hand, the loose elements and the fight together: springs beside him, one foe ahead, nobody about to strike. */
const place = (kinds: EnemyKind[], d: number, springs: Spring[] = []) => {
  const L = arena(kinds); L.springs = springs; const s = new Sim(L); for (let i = 0; i < 40; i++) s.step(NO_INPUT);
  Object.assign(s.player, { yaw: 0, ire: 20 }); s.enemies.forEach((e, i) => Object.assign(e, { p: v(s.player.p.x + i * 1.2, 0, s.player.p.z - d), yaw: Math.PI, state: 'chase', t: 0, act: null, last: 99 })); s.fight.token = 99; return { s, e: s.enemies[0] };
};
const run = (s: Sim, n: number, i: Partial<Input> = {}, each?: () => void) => { const out: SimEvent[] = []; for (let k = 0; k < n; k++) { s.fight.token = 99; out.push(...s.step({ ...NO_INPUT, look: 0, ...i })); each?.(); } return out; };
const by = (kind: Spring['kind']): Spring => ({ id: 'spring', kind, p: v(0, 0.6, -1.4) });
const still = (e: Enemy, at = { ...e.p }) => () => { if (e.state === 'chase' || e.state === 'circle') { e.p = { ...at }; e.speed = 0; } };

describe('taking up and throwing', () => {
  it.each(['fire', 'water', 'ice', 'earth'] as const)('%s: held in the hand, then it flies, and does to the foe what it is', kind => {
    const { s, e } = place(['umbra'], 7, [by(kind)]), hold = still(e); run(s, 70, { hand: true }, hold); expect(s.player.hand?.element).toBe(kind); expect(s.player.hand!.size).toBeGreaterThan(1); expect(s.matter.held('hero')?.m).toBe(s.player.hand!.size);
    const ev = run(s, 50, {}, hold); expect(ev.some(x => x.t === 'matter' && x.m.t === 'hit' && x.m.target === e.id)).toBe(true); expect(e.hp).toBeLessThan(T.enemy.umbra.hp); if (kind !== 'earth') expect(s.arsenal.ails.get(e.id)).toBeTruthy(); else expect(e.poise).toBeLessThan(T.enemy.umbra.poise - 50);
  });
  it('a strong blow sends it off the blade in three', () => { const { s, e } = place(['umbra'], 3, [by('fire')]); run(s, 40, { hand: true }, still(e)); s.matter.drain(); let most = 0; run(s, 2, { hand: true, heavy: true }); run(s, 50, { hand: true }, () => { most = Math.max(most, s.matter.bodies.filter(b => b.kind === 'fire' && b.by === 'hero').length); }); expect(most).toBeGreaterThanOrEqual(2); });
  it('with nothing to take, the hand moves the air', () => { const { s, e } = place(['umbra'], 9); const ev = run(s, 1, { hand: true }, still(e)); run(s, 3); expect([...ev, ...run(s, 2)].length).toBeGreaterThan(0); expect(s.player.hand).toBeNull(); });
  it('a hard wound knocks it out of his hand, and it lands and lies there', () => { const { s, e } = place(['umbra'], 9, [by('fire')]); run(s, 40, { hand: true }, still(e)); s.hurt(5, v(0, 0, -3), 'blow', e.id, { react: 'stagger', way: 'left', push: 1, stop: 0 }); run(s, 40, {}, still(e)); expect(s.player.hand).toBeNull(); expect(s.matter.held('hero')).toBeNull(); expect(s.matter.bodies.some(b => b.kind === 'fire' && b.at === 'lying')).toBe(true); });
});
describe('what a foe makes of the hand', () => {
  it('a shade shies from fire; stone means nothing to it; an empty hand means nothing to anyone', () => { const { s, e } = place(['umbra'], 7, [by('fire')]); expect(s.rites.minds(e)).toBeNull(); run(s, 40, { hand: true }, still(e)); expect(s.rites.minds(e)).toBe('fears'); const t = place(['umbra'], 7, [by('earth')]); run(t.s, 40, { hand: true }, still(t.e)); expect(t.s.rites.minds(t.e)).toBeNull(); });
});
describe('one element answers another, and the fight feels it', () => {
  it.each([[3, true], [1, false]] as const)('%i measures of water thrown into two foes: the second is soaked too: %s', (m, both) => {
    const { s, e } = place(['umbra', 'umbra'], 6), o = s.enemies[1], hold = () => { still(e, v(0, 0, s.player.p.z - 6))(); still(o, v(1.3, 0, s.player.p.z - 6))(); }, a = v(0, 1.2, s.player.p.z - 1); s.matter.spawn('water', m, a, s.matter.aim('water', a, v(e.p.x, 1, e.p.z), 16), 'hero'); run(s, 30, {}, hold); expect((s.arsenal.ails.get(o.id)?.amount('soaked') ?? 0) > 0.5).toBe(both);
  });
  it('soaked, then struck with ice, a foe stands frozen; stone breaks it', () => {
    const { s, e } = place(['umbra'], 6), hold = still(e), send = (k: 'water' | 'ice' | 'earth', m: number) => { const a = v(0, 1.2, s.player.p.z - 1); s.matter.spawn(k, m, a, s.matter.aim(k, a, v(e.p.x, 1, e.p.z), 16), 'hero'); return run(s, 40, {}, hold); };
    send('water', 2); expect(s.arsenal.of(e.id).amount('soaked')).toBeGreaterThan(0.5); send('water', 2); send('ice', 1.5); expect(s.arsenal.held(e.id)).toBe(true); expect(send('earth', 1).some(x => x.t === 'shatter')).toBe(true); expect(s.arsenal.held(e.id)).toBe(false);
  });
  it('a foe that runs over thin ice loses its feet', () => { const { s, e } = place(['umbra'], 9); const b = s.matter.spawn('ice', 2, v(0, 0.2, s.player.p.z - 5)); Object.assign(b, { at: 'lying', flat: true, p: v(0, 0, s.player.p.z - 5) }); let fell = false; run(s, 240, {}, () => { fell ||= e.state === 'down'; }); expect(fell).toBe(true); });
  it('steam hides him: nobody across it takes a turn', () => { const { s, e } = place(['umbra'], 6); s.matter.spawn('steam', 3, v(s.player.p.x, 0.5, s.player.p.z)); s.step(NO_INPUT); expect(s.rites.able(e)).toBe(false); });
  it("an Ember's brand is a loose fire like any other: the hand can catch it", () => {
    const { s, e } = place(['ember'], 8); s.fight.start(e, 'brand'); let caught = false; for (let n = 0; n < 200 && !caught; n++) { const b = s.matter.bodies.find(b => b.by === e.id && b.at === 'loose'), near = !!b && hdist(b.p, s.player.p) < 2.2; run(s, 1, { hand: near }); caught = s.player.hand?.element === 'fire'; } expect(caught).toBe(true); expect(s.player.hp).toBe(T.hp);
  });
  it('a frozen body bursts, and its splinters cut whoever stands near', () => {
    const { s, e } = place(['umbra', 'umbra'], 6), o = s.enemies[1], hold = () => { still(e, v(0, 0, s.player.p.z - 6))(); still(o, v(1.8, 0, s.player.p.z - 6))(); }; s.arsenal.cling(e.id, 'ice', 1); expect(s.arsenal.held(e.id)).toBe(true); o.hp = T.enemy.umbra.hp;
    const a = v(0, 1.2, s.player.p.z - 1); s.matter.spawn('earth', 1, a, s.matter.aim('earth', a, v(e.p.x, 1, e.p.z), 16), 'hero'); const ev = run(s, 50, {}, hold); expect(ev.some(x => x.t === 'shatter')).toBe(true); expect(ev.some(x => x.t === 'matter' && x.m.t === 'hit' && x.m.kind === 'ice' && x.m.target === o.id)).toBe(true); expect(o.hp).toBeLessThan(T.enemy.umbra.hp);
  });
  it.each(['earth', 'ice', 'fire'] as const)('%s in the hand and a blow coming: stone and ice take it, fire does not', kind => {
    const { s, e } = place(['umbra'], 6, [by(kind)]); run(s, 60, { hand: true }, still(e)); const was = s.player.hand!.size; expect(s.player.hand!.element).toBe(kind);
    e.p = v(s.player.p.x, 0, s.player.p.z - 1.6); e.yaw = Math.PI; s.fight.start(e, 'high'); const ev = run(s, 85, { hand: true }), wards = kind !== 'fire'; expect(ev.some(x => x.t === 'clash')).toBe(wards); expect(ev.some(x => x.t === 'hurt')).toBe(!wards);
    if (kind === 'earth') expect(was).toBeGreaterThan(1); if (kind === 'ice') expect(ev.some(x => x.t === 'matter' && x.m.t === 'hit' && x.m.target === e.id)).toBe(true);
  });
});
