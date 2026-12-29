import { describe, expect, it } from 'vitest';
import { arena } from '../tools/combat.ts';
import { Sim, type Enemy } from '../src/sim/sim.ts';
import type { Lifted, Source } from '../src/sim/combat/grasp.ts';
import { T } from '../src/sim/tuning.ts';
import { NO_INPUT, type EnemyKind, type Input, type SimEvent } from '../src/sim/types.ts';

const turnIn = (s: Sim, secs: number) => { s.fight.token = secs; s.fight.phrase = 0; };
const face = (kind: EnemyKind, d = 1.6, state: Enemy['state'] = 'chase', t = 0) => { const s = new Sim(arena([kind])); for (let i = 0; i < 40; i++) s.step(NO_INPUT); const e = s.enemies[0]; Object.assign(s.player, { yaw: 0, ire: 20 }); Object.assign(e, { p: { x: s.player.p.x, y: 0, z: s.player.p.z - d }, yaw: Math.PI, state, t, landed: false, guard: T.guard.hits, last: 99 }); turnIn(s, 5); return { s, e }; };
const run = (s: Sim, ticks: number, i: Partial<Input> = {}) => { const out: SimEvent[] = []; for (let n = 0; n < ticks; n++) out.push(...s.step({ ...NO_INPUT, look: 0, ...i })); return out; };
/** A brazier of fire that never runs out, and a list of what was done with it. */
const brazier = (s: Sim) => { const out: { held: Lifted; how: string; yaw: number }[] = []; const m: Source = { reach: () => ({ element: 'fire', p: { x: 2, y: 1, z: 0 }, mass: 3, from: 'b', flying: false }), take: () => ({ element: 'fire', mass: 1, heat: 1 }), give: (held, how, _by, _p, yaw) => out.push({ held, how, yaw }), fan: () => {} }; s.source = m; return out; };
const quiet = (s: Sim) => { s.fight.token = 99; };

describe('the hand', () => {
  it('takes fire while the button is down and throws it when let go', () => { const { s } = face('umbra', 5); quiet(s); const out = brazier(s); run(s, 14, { hand: true }); expect(s.player.hand?.phase).toBe('hold'); expect(out).toEqual([]); run(s, 3); expect(out.map(o => o.how)).toEqual(['throw']); run(s, 30); expect(s.player.hand).toBeNull(); });
  it('gathers more the longer it draws, up to three', () => { const { s } = face('umbra', 9); quiet(s); brazier(s); run(s, 110, { hand: true }); expect(s.player.hand!.size).toBe(3); });
  it('goes out on the next cut, and in three from a strong blow', () => { for (const [b, n] of [['attack', 1], ['heavy', 3]] as const) { const { s } = face('umbra', 1.6); quiet(s); const out = brazier(s); run(s, 14, { hand: true }); run(s, 2, { hand: true, [b]: true }); run(s, 40, { hand: true }); expect(out.filter(o => o.how === 'sweep')).toHaveLength(n); expect(out.filter(o => o.how === 'throw')).toHaveLength(0); } });
  it('follows a cut as soon as another cut could', () => { const { s, e } = face('umbra', 1.6, 'stagger', 9); quiet(s); e.hp = 999; brazier(s); run(s, 1, { attack: true }); let t = 0; while (!s.player.hand && t++ < 90) run(s, 1, { hand: t % 4 < 2 }); expect(s.player.hand).toBeTruthy(); expect(t).toBeLessThan(45); });
  it('a parry with full hands is still a parry, and sets the thing down', () => { const { s, e } = face('umbra', 1.8); quiet(s); const out = brazier(s); run(s, 14, { hand: true }); s.fight.start(e, 'cut'); e.act!.t = 0.45; for (let i = 0; i < 60 && !(e.state === 'windup' && e.t <= 0.1); i++) run(s, 1, { hand: true }); const ev = run(s, 12, { parry: true, hand: true }); expect(ev.some(x => x.t === 'parry')).toBe(true); expect(out.map(o => o.how)).toEqual(['set']); });
  it('turns on whoever holds it too long', () => { const { s } = face('umbra', 12); quiet(s); brazier(s); s.enemies[0].state = 'dormant'; const ev = run(s, 60 * 12, { hand: true }); expect(ev.some(x => x.t === 'cast' && x.how === 'burst')).toBe(true); expect(s.player.hp).toBeLessThan(100); });
  it('catches an arrow and sends it back to whoever is in view', () => { const { s, e } = face('archer', 9); quiet(s); s.arrows.push({ id: 1, p: { x: s.player.p.x, y: 1.2, z: s.player.p.z - 4 }, vel: { x: 0, y: 0, z: T.arrow.speed }, from: { ...e.p }, shooter: e.id, dmg: 16, t: 0, returned: false }); run(s, 20, { hand: true }); expect(s.arrows).toHaveLength(0); expect(s.player.hand?.element).toBe('arrow'); expect(s.player.hp).toBe(100); run(s, 60); expect(e.hp).toBeLessThan(T.enemy.archer.hp); });
  it('takes a foe out of the air and hurls it into another', () => { const s = new Sim(arena(['umbra', 'umbra'])); for (let i = 0; i < 40; i++) s.step(NO_INPUT); quiet(s); const [a, b] = s.enemies, P = s.player; Object.assign(P, { yaw: 0 }); Object.assign(P.p, { x: 0, z: 0 }); Object.assign(a, { p: { x: 0, y: 1, z: -2 }, state: 'launch', vy: 2, t: 9, act: null }); Object.assign(b, { p: { x: 0, y: 0, z: -6 }, state: 'chase', act: null }); run(s, 14, { hand: true }); expect(P.hand?.foe).toBe(a.id); const ev = run(s, 60); expect(ev.some(x => x.t === 'slam')).toBe(true); expect(a.state).not.toBe('held'); expect(b.hp).toBeLessThan(T.enemy.umbra.hp); });
  it('lets go of nobody: a foe in the hand is never left hanging', () => { const { s, e } = face('umbra', 2); quiet(s); Object.assign(e, { state: 'launch', vy: 2, t: 9 }); e.p.y = 1; run(s, 14, { hand: true }); s.hurt(10, { x: 0, y: 0, z: 5 }, 'blow', undefined, { react: 'stagger', way: 'left', push: 1, stop: 2 }); run(s, 120); expect(e.state).not.toBe('held'); expect(e.p.y).toBeLessThan(0.1); });
});
describe('judgment', () => {
  const beaten = () => { const q = face('umbra', 1.5); quiet(q.s); q.e.hp = 40; q.e.poise = 1; q.s.fight.shatter(q.e); return q; };
  it('a foe broken when nearly spent kneels; one still strong does not', () => { expect(beaten().e.state).toBe('kneel'); const { s, e } = face('umbra'); s.fight.shatter(e); expect(e.state).toBe('broken'); });
  it('is struck down with one blow', () => { const { s, e } = beaten(), ev = run(s, 2, { attack: true }); expect(ev.some(x => x.t === 'finish')).toBe(true); run(s, 200); expect(e.state).toBe('dead'); expect(e.spared).toBe(false); });
  it('or its sin is named, which takes a breath and counts as beaten', () => { const { s, e } = beaten(), hp = s.player.hp; run(s, 40, { interact: true }); expect(e.state).toBe('kneel'); expect(e.mercy).toBeGreaterThan(0.5); const ev = run(s, 30, { interact: true }); expect(ev.some(x => x.t === 'spare')).toBe(true); expect(e.spared).toBe(true); expect(s.groupCleared('g')).toBe(true); expect(s.player.hp).toBe(hp); });
  it('left alone it gets up again', () => { const { s, e } = beaten(); run(s, 60 * (T.kneel.secs + 1)); expect(e.state).not.toBe('kneel'); expect(e.state).not.toBe('dead'); });
});
describe('the group', () => {
  it('shows who strikes next, and it is that one who strikes', () => {
    const s = new Sim(arena(['umbra', 'umbra', 'umbra'])); let omen: string | null = null, right = 0, all = 0;
    for (let i = 0; i < 60 * 30; i++) { s.player.hp = 100; const ev = s.step(NO_INPUT); for (const e of ev) if (e.t === 'windup' && e.by) { all++; if (e.by === omen) right++; } omen = s.fight.omen?.id ?? null; if (s.fight.omen) expect(s.fight.omen.in).toBeLessThanOrEqual(T.rhythm.omen); }
    expect(all).toBeGreaterThan(8); expect(right / all).toBeGreaterThan(0.7);
  });
  it('shrinks from what it fears in his hand', () => {
    const dist = (hold: boolean) => { const { s, e } = face('umbra', 3); quiet(s); brazier(s); s.rites.minds = () => (hold ? 'fears' : null); let sum = 0; for (let i = 0; i < 240; i++) { quiet(s); s.step({ ...NO_INPUT, look: 0, hand: true }); if (i > 120) sum += Math.hypot(e.p.x - s.player.p.x, e.p.z - s.player.p.z); } return sum / 119; };
    expect(dist(true)).toBeGreaterThan(dist(false) + 0.8);
  });
});
