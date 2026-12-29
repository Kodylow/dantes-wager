import { describe, expect, it } from 'vitest';
import { arena } from '../tools/combat.ts';
import { Sim, type Enemy } from '../src/sim/sim.ts';
import { DT, hdist } from '../src/sim/math.ts';
import { T } from '../src/sim/tuning.ts';
import { FOES, POWERS } from '../src/sim/arsenal/index.ts';
import type { Gifts } from '../src/sim/arsenal/keeper.ts';
import { NO_INPUT, type EnemyKind, type Input, type SimEvent } from '../src/sim/types.ts';

/** The arsenal inside the real fight: one foe `d` metres ahead, nobody about to strike. */
const face = (kind: EnemyKind, d = 1.6, gifts?: Gifts) => {
  const L = arena([kind]); L.gifts = gifts; const s = new Sim(L); for (let i = 0; i < 40; i++) s.step(NO_INPUT); const e = s.enemies[0];
  Object.assign(s.player, { yaw: 0, ire: 20 }); Object.assign(e, { p: { x: s.player.p.x, y: 0, z: s.player.p.z - d }, yaw: Math.PI, state: 'chase', t: 0, landed: false, last: 99 }); s.fight.token = 9; s.fight.phrase = 0; return { s, e };
};
const run = (s: Sim, ticks: number, i: Partial<Input> = {}) => { const out: SimEvent[] = []; for (let n = 0; n < ticks; n++) { s.fight.token = Math.max(s.fight.token, 1); out.push(...s.step({ ...NO_INPUT, ...i })); } return out; };
const press = (s: Sim, i: Partial<Input>, then = 0) => [...run(s, 1, i), ...run(s, then)];
const begin = (s: Sim, e: Enemy, id: string) => s.fight.start(e, id);
const all = { powers: ['fire', 'lucia', 'bulwark', 'hand'], weapons: ['blade', 'spear', 'chain'], grace: 100 } as unknown as Gifts;

describe('asking, in the fight', () => {
  it('spends grace, and what was asked for comes', () => { const { s } = face('umbra', 5, all), ev = press(s, { ask: 2 }, 90); expect(ev.find(e => e.t === 'ask')).toMatchObject({ power: 'lucia', answer: 'given' }); expect(s.arsenal.grace.have).toBeLessThanOrEqual(100 - POWERS.lucia.cost); expect(s.player.state).toBe('ground'); });
  it('is refused in wrath, and he keeps his feet', () => { const { s } = face('umbra', 5, all); s.player.ire = 100; s.player.wrath = 5; const ev = press(s, { ask: 2 }, 3); expect(ev.find(e => e.t === 'ask')).toMatchObject({ answer: 'wrath' }); expect(s.player.state).toBe('ground'); expect(s.arsenal.grace.have).toBe(100); });
  it('does nothing in a level that lends him nothing', () => { const { s } = face('umbra', 5); expect(press(s, { ask: 1 }, 5).some(e => e.t === 'ask')).toBe(false); });
  it('changes weapon once for each press', () => { const { s } = face('umbra', 6, all); run(s, 10, { arm: true }); expect(s.player.weapon).toBe('spear'); run(s, 2); run(s, 2, { arm: true }); expect(s.player.weapon).toBe('chain'); });
});

describe('demons, in the fight', () => {
  it.each(Object.values(FOES).flatMap(f => Object.entries(f.moves).filter(([, m]) => (m as { casts?: unknown[] }).casts?.length).map(([id]) => [f.id, id] as const)))('%s: %s lets something go that hurts a man who stands still', (kind, id) => {
    const { s, e } = face(kind as EnemyKind, 4); s.player.yaw = 0; const hp = s.player.hp; begin(s, e, id); const ev = run(s, 260); expect(ev.some(x => x.t === 'let' || x.t === 'spot' || x.t === 'matter')).toBe(true); expect(s.player.hp < hp || !!s.arsenal.ails.get('hero')).toBe(true);
  });
  it('a thrown brand, parried, goes home', () => {
    const { s, e } = face('ember', 7), hp = e.hp; begin(s, e, 'brand'); let parried = false; const ev: SimEvent[] = [];
    for (let n = 0; n < 240; n++) { const o = s.matter.bodies.find(o => o.by === e.id && o.at === 'loose'), near = !!o && hdist(o.p, s.player.p) < 1.8; s.fight.token = 9; ev.push(...s.step({ ...NO_INPUT, parry: near && !parried })); if (near) parried = true; }
    expect(parried).toBe(true); expect(ev.some(x => x.t === 'parry')).toBe(true); expect(s.player.hp).toBe(T.hp); expect(e.hp).toBeLessThanOrEqual(hp);
  });
  it('the Cherub has an answer to the same blow twice', () => { const { s, e } = face('cherub', 1.8); press(s, { attack: true }, 60); const hp = e.hp; s.player.lastHit = 'light1'; e.act = null; Object.assign(e, { state: 'recover', t: 2, p: { x: s.player.p.x, y: 0, z: s.player.p.z - 1.8 } }); press(s, { attack: true }, 14); expect(hp - e.hp).toBeLessThan(4); });
});

describe('states, in the fight', () => {
  it('ice holds a foe, and a heavy blow shatters it', () => { const { s, e } = face('umbra'); s.rand = () => 0.99; s.arsenal.cling(e.id, 'ice', 2); run(s, 5); const at = { ...e.p }; run(s, 10); expect(hdist(at, e.p)).toBeLessThan(0.05); const ev = press(s, { heavy: true }, 45); expect(ev.some(x => x.t === 'shatter')).toBe(true); });
  it('ice holds him, and struggling frees him sooner', () => { const free = (fight: boolean) => { const { s } = face('umbra', 7); s.arsenal.cling('hero', 'ice', 2); let n = 0; while (s.arsenal.held('hero') && n < 600) { s.step({ ...NO_INPUT, attack: fight && n % 4 === 0 }); n++; } return n * DT; }; expect(free(true)).toBeLessThan(free(false)); });
  it('the same presses give the same fight', () => { const go = () => { const { s } = face('ember', 5, all); for (let i = 0; i < 600; i++) s.step({ ...NO_INPUT, attack: i % 31 === 0, ask: i === 50 ? 1 : 0, mz: i % 120 < 30 ? -1 : 0 }); return s.hash(); }; expect(go()).toEqual(go()); });
});
