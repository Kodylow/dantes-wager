import { describe, expect, it } from 'vitest';
import { arena, bout, FIGHTS, summary, type Who } from '../tools/combat.ts';
import { Sim, type Enemy } from '../src/sim/sim.ts';
import { DT, angDiff, hdist, yawOf } from '../src/sim/math.ts';
import { T } from '../src/sim/tuning.ts';
import { NO_INPUT, type EnemyKind, type Input, type SimEvent } from '../src/sim/types.ts';

/** Seconds until anyone may begin a blow of their own accord. */
const turnIn = (s: Sim, secs: number) => { Reflect.set(s, 'token', secs); Reflect.set(s, 'phrase', 0); };
/** A fight with one foe placed `d` metres in front, facing the player, with nothing pending. */
const face = (kind: EnemyKind, d = 1.6, state: Enemy['state'] = 'chase', t = 0) => { const s = new Sim(arena([kind])); for (let i = 0; i < 40; i++) s.step(NO_INPUT); const e = s.enemies[0]; Object.assign(s.player, { yaw: 0, ire: 20 }); Object.assign(e, { p: { x: s.player.p.x, y: 0, z: s.player.p.z - d }, yaw: Math.PI, state, t, landed: false, guard: T.guard.hits, last: 99 }); turnIn(s, 5); return { s, e }; };
const run = (s: Sim, ticks: number, i: Partial<Input> = {}) => { const out: SimEvent[] = []; for (let n = 0; n < ticks; n++) out.push(...s.step({ ...NO_INPUT, ...i })); return out; };
const press = (s: Sim, b: 'attack' | 'parry' | 'dodge', then = 0) => [...run(s, 1, { [b]: true }), ...run(s, then)];
/** Runs until the foe's blow is `t` seconds away. */
const until = (s: Sim, e: Enemy, t: number) => { for (let n = 0; n < 400 && !(e.state === 'windup' && e.t <= t); n++) s.step(NO_INPUT); };
const hit = (ev: SimEvent[]) => ev.find(e => e.t === 'hit') as Extract<SimEvent, { t: 'hit' }> | undefined;

describe('umbra', () => {
  it('turns cuts aside, then answers the second', () => { const { s, e } = face('umbra'); const a = hit(press(s, 'attack', 25))!; expect(a.blocked).toBe(true); expect(a.dmg).toBeLessThan(3); run(s, 10); const ev = press(s, 'attack', 25); expect(hit(ev)!.blocked).toBe(true); expect(ev.some(x => x.t === 'windup')).toBe(true); expect(e.state).toBe('windup'); });
  it('a parry opens it and the riposte bites', () => { const { s, e } = face('umbra', 1.8, 'windup', T.enemy.umbra.windup); until(s, e, 0.1); expect(press(s, 'parry', 12).some(x => x.t === 'parry')).toBe(true); expect(e.state).toBe('stagger'); const h = hit(press(s, 'attack', 14))!; expect(h.move).toBe('riposte'); expect(h.dmg).toBeGreaterThanOrEqual(T.riposte.umbra); });
  it('is open after a miss, but not after a blow that landed', () => { for (const landed of [false, true]) { const { s, e } = face('umbra', 1.6, 'recover', 0.6); e.landed = landed; expect(!!hit(press(s, 'attack', 12))!.blocked).toBe(landed); } });
  it('finishes a blow it has begun, unless a righteous finisher breaks it', () => { for (const ire of [20, 60]) { const { s, e } = face('umbra', 1.6, 'windup', 0.6); s.player.ire = ire; s.player.state = 'attack'; s.player.combo = 1; s.player.t = 0.24; s.player.attackHit = true; press(s, 'attack', 24); expect(e.state === 'recover').toBe(ire === 60); } });
  it('cannot guard its back', () => { const { s, e } = face('umbra'); e.yaw = 0; expect(hit(press(s, 'attack', 12))!.blocked).toBe(false); });
});
describe('brute', () => {
  it('cannot be parried; a late dodge steadies ire', () => { const p = face('brute', 2, 'windup', 0.9); until(p.s, p.e, 0.1); press(p.s, 'parry', 20); expect(p.s.player.hp).toBeLessThan(100); const q = face('brute', 2, 'windup', 0.9); until(q.s, q.e, 0.1); const was = q.s.player.ire, ev = [...run(q.s, 1, { dodge: true, mx: 1 }), ...run(q.s, 14)]; expect(ev.some(x => x.t === 'evade')).toBe(true); expect(q.s.player.hp).toBe(100); expect(q.s.player.ire).toBeGreaterThan(was + 5); });
  it('swings twice once hurt', () => { for (const hp of [T.enemy.brute.hp, T.brute.rage - 1]) { const { s, e } = face('brute', 2, 'windup', 0.9); e.hp = hp; until(s, e, 0.1); run(s, 1, { dodge: true, mx: 1 }); const ev = run(s, 50); expect(ev.some(x => x.t === 'windup')).toBe(hp < T.brute.rage); } });
  it('hits its own side', () => { const s = new Sim(arena(['brute', 'umbra'])); run(s, 40); const [b, u] = s.enemies, P = s.player.p; Object.assign(b, { p: { x: P.x, y: 0, z: P.z - 2 }, yaw: Math.PI, state: 'windup', t: 0.05 }); Object.assign(u, { p: { x: P.x + 0.6, y: 0, z: P.z - 0.6 }, state: 'recover', t: 1 }); const hp = u.hp; run(s, 8); expect(u.hp).toBeLessThan(hp); expect(u.state).toBe('stagger'); });
});
describe('hound and archer', () => {
  it('a hound slips cuts from in front', () => { const { s, e } = face('hound', 1.6); press(s, 'attack', 14); expect(e.hp).toBe(T.enemy.hound.hp); expect(hdist(e.p, s.player.p)).toBeGreaterThan(2); });
  it('an archer falls to blades at once', () => { const { s, e } = face('archer', 1.6); press(s, 'attack', 14); expect(e.state).toBe('recover'); expect(e.hp).toBeLessThan(T.enemy.archer.hp); });
});
describe('answers', () => {
  it('parry and dodge cut into a swing as soon as it has landed', () => { for (const b of ['parry', 'dodge'] as const) { const { s } = face('umbra', 9); s.enemies[0].state = 'dormant'; press(s, 'attack', 4); let n = 0; s.step({ ...NO_INPUT, [b]: true }); while (s.player.state === 'attack' && n++ < 30) s.step(NO_INPUT); expect(s.player.state).toBe(b); expect(n).toBeLessThan(8); } });
  it('a press made while the world holds still is not lost', () => { const { s } = face('umbra', 9); s.enemies[0].state = 'dormant'; press(s, 'attack', 9); s.hitstop = 30; s.step({ ...NO_INPUT, parry: true }); run(s, 31); expect(s.player.state).toBe('parry'); });
  it('parrying again and again does not work', () => { const { s, e } = face('umbra', 1.8, 'windup', T.enemy.umbra.windup); s.step({ ...NO_INPUT, parry: true }); run(s, 25); while (e.t > 0.15) s.step(NO_INPUT); const ev = press(s, 'parry', 12); expect(ev.some(x => x.t === 'parry')).toBe(false); expect(s.player.hp).toBeLessThan(100); });
});
describe('a group', () => {
  it('spreads out, keeps a beat, and never strikes at once', () => {
    const s = new Sim(arena(['umbra', 'umbra', 'umbra']), 3), strikes: number[] = []; let spread = 0, n = 0; const was = new Map<string, string>();
    for (let i = 0; i < 60 * 40; i++) { s.player.hp = 100; s.player.wrath = 0; s.player.ire = 20; s.step(NO_INPUT); for (const e of s.enemies) { if (e.state === 'strike' && was.get(e.id) !== 'strike') strikes.push(s.time); was.set(e.id, e.state); } if (s.time > 6) { const a = s.enemies.map(e => yawOf(e.p.x - s.player.p.x, e.p.z - s.player.p.z)); spread += Math.min(...a.flatMap((x, k) => a.slice(k + 1).map(y => Math.abs(angDiff(x, y))))); n++; } }
    const gaps = strikes.slice(1).map((x, i) => x - strikes[i]); expect(spread / n).toBeGreaterThan(0.7); expect(Math.min(...gaps)).toBeGreaterThan(T.rhythm.beat - 2 * DT); expect(gaps.some(g => g < 0.8)).toBe(true); expect(gaps.some(g => g > 1.6)).toBe(true); expect(strikes.length).toBeGreaterThan(15);
  });
  it('waits for a foe behind the player to be seen', () => {
    const wait = (look?: number) => { const { s, e } = face('umbra', 2.5); s.player.yaw = Math.PI; turnIn(s, 0); let k = 0; while (e.state !== 'windup' && k++ < 600) s.step({ ...NO_INPUT, look }); return k / 60; };
    expect(wait()).toBeGreaterThan(T.rhythm.behind - 0.1); expect(wait()).toBeLessThan(T.rhythm.behind + 0.5); expect(wait(0)).toBeLessThan(0.1);
  });
});
/** Small samples with margin; `node tools/combat.ts` measures properly. */
describe('who wins', () => {
  const all = (who: Who, seeds: number) => summary(Object.values(FIGHTS).flatMap(k => Array.from({ length: seeds }, (_, i) => bout(k, who, i + 1))));
  it('expert, novice, masher, passive', () => {
    const x = all('expert', 6), n = all('novice', 12), m = all('masher', 6), p = all('passive', 2);
    expect(x.win).toBeGreaterThan(0.95); expect(n.win).toBeGreaterThan(0.5); expect(n.win).toBeLessThan(0.85); expect(m.win).toBeLessThan(0.4); expect(p.win).toBe(0);
    expect(Math.max(...Object.values(x.dealt))).toBeLessThan(0.5); expect(x.band.righteous).toBeGreaterThan(m.band.righteous + 0.2); expect(m.wraths).toBeGreaterThan(x.wraths);
  }, 60000);
});
