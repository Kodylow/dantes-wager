import { describe, expect, it } from 'vitest';
import { arena, bout, FIGHTS, summary, type Who } from '../tools/combat.ts';
import { Sim, type Enemy } from '../src/sim/sim.ts';
import { heroMove } from '../src/sim/combat/moves.ts';
import { ASHEN, at, Kit, level } from '../src/levels/kit.ts';
import { DT, angDiff, hdist, yawOf } from '../src/sim/math.ts';
import { T } from '../src/sim/tuning.ts';
import { NO_INPUT, type EnemyKind, type Input, type SimEvent } from '../src/sim/types.ts';

/** Seconds until anyone may begin a blow of their own accord. */
const turnIn = (s: Sim, secs: number) => { s.fight.token = secs; s.fight.phrase = 0; };
/** A fight with one foe placed `d` metres in front, facing the player, with nothing pending. */
const face = (kind: EnemyKind, d = 1.6, state: Enemy['state'] = 'chase', t = 0) => { const s = new Sim(arena([kind])); s.known.slay(kind); /* not the first of its sort, which has an end of its own: known.test.ts */ for (let i = 0; i < 40; i++) s.step(NO_INPUT); const e = s.enemies[0]; Object.assign(s.player, { yaw: 0, ire: 20 }); Object.assign(e, { p: { x: s.player.p.x, y: 0, z: s.player.p.z - d }, yaw: Math.PI, state, t, landed: false, guard: T.guard.hits, last: 99 }); turnIn(s, 5); return { s, e }; };
const run = (s: Sim, ticks: number, i: Partial<Input> = {}) => { const out: SimEvent[] = []; for (let n = 0; n < ticks; n++) out.push(...s.step({ ...NO_INPUT, ...i })); return out; };
const press = (s: Sim, b: 'attack' | 'parry' | 'dodge' | 'heavy', then = 0) => [...run(s, 1, { [b]: true }), ...run(s, then)];
/** Has a foe begin this blow, `t` seconds in. */
const begin = (s: Sim, e: Enemy, id: string, t: number) => { s.fight.start(e, id); e.act!.t = t; turnIn(s, 9); };
/** Runs until the foe's blow is `t` seconds away. */
const until = (s: Sim, e: Enemy, t: number) => { for (let n = 0; n < 400 && !(e.state === 'windup' && e.t <= t); n++) s.step(NO_INPUT); };
const hit = (ev: SimEvent[]) => ev.find(e => e.t === 'hit') as Extract<SimEvent, { t: 'hit' }> | undefined;

describe('umbra', () => {
  it('turns cuts aside, then answers the second', () => { const { s, e } = face('umbra'); const a = hit(press(s, 'attack', 14))!; expect(a.blocked).toBe(true); expect(a.dmg).toBeLessThan(3); run(s, 40); const ev = press(s, 'attack', 25); expect(hit(ev)!.blocked).toBe(true); expect(ev.some(x => x.t === 'windup')).toBe(true); expect(e.act).not.toBeNull(); });
  it('sees a heavy coming now and then, and steps out of it', () => { const { s, e } = face('umbra'); s.rand = () => 0; expect(hit(press(s, 'heavy', 45))).toBeUndefined(); expect(hdist(e.p, s.player.p)).toBeGreaterThan(2.6); });
  it('a heavy blow goes through its guard', () => { const { s, e } = face('umbra'); s.rand = () => 0.99; const h = hit(press(s, 'heavy', 45))!; expect(h.blocked).toBeFalsy(); expect(h.move).toBe('heavy'); expect(e.state).toBe('stagger'); expect(e.poise).toBeLessThan(T.enemy.umbra.poise); });
  it.each([[false, 'riposte'], [true, 'heavy']] as const)('opening with heavy=%s commits to %s', (heavy, move) => {
    const { s, e } = face('umbra', 1.3, 'stagger', 1);
    s.player.edge = T.edge;
    s.fight.begin(heavy, 0, 0, false);
    expect(s.player.act?.id).toBe(move);
    expect(s.player.edge).toBe(0);
    expect(e.hp).toBeGreaterThan(0);
  });
  it('answers the attacker in a crowd unless redirected, and respects cover at close range', () => {
    const { s, e } = face('umbra', 2);
    const near = { ...e, id: 'near', p: { ...e.p, z: s.player.p.z - 1 } };
    s.enemies.push(near);
    s.parried(e.p, 'thrust', e.id);
    expect(s.fight.target(0, 0)).toBe(e);
    expect(s.fight.target(0, -1)).toBe(near);
    s.player.lock = near.id;
    expect(s.fight.target(0, 0)).toBe(near);
    s.player.lock = null;
    s.player.edge = 0;
    expect(s.fight.target(0, 0)).toBe(near);
    s.world.ray = () => 0.5;
    expect(s.fight.target(0, 0)).toBeNull();
  });
  it('a parry opens it and the riposte bites', () => { const { s, e } = face('umbra', 1.8); begin(s, e, 'cut', 0.45); until(s, e, 0.1); expect(press(s, 'parry', 12).some(x => x.t === 'parry')).toBe(true); expect(e.state).toBe('stagger'); const h = hit(press(s, 'attack', 20))!; expect(h.move).toBe('riposte'); expect(h.dmg).toBeGreaterThanOrEqual(heroMove('riposte').hits[0].dmg); });
  it('each blow of a pair must be parried, and only the last opens it', () => { const { s, e } = face('umbra', 1.8); begin(s, e, 'pair', 0.4); until(s, e, 0.1); press(s, 'parry', 24); expect(e.act?.n).toBe(1); until(s, e, 0.1); press(s, 'parry', 12); expect(e.state).toBe('stagger'); expect(s.player.hp).toBe(100); });
  it('is open after a miss, but not after a blow that landed', () => { for (const landed of [false, true]) { const { s, e } = face('umbra', 1.6, 'recover', 0.9); e.landed = landed; expect(!!hit(press(s, 'attack', 14))!.blocked).toBe(landed); } });
  it('finishes a blow it has begun through light cuts, but a heavy stops it', () => { for (const b of ['attack', 'heavy'] as const) { const { s, e } = face('umbra', 1.6); begin(s, e, 'high', 0); press(s, b, 32); expect(!!e.act).toBe(b === 'attack'); } });
  it('cannot guard its back', () => { const { s, e } = face('umbra'); e.yaw = 0; expect(hit(press(s, 'attack', 14))!.blocked).toBeFalsy(); });
  it('is not cut for ever in one opening', () => { const { s, e } = face('umbra', 1.6, 'stagger', 9); e.hp = 9999; e.poise = 9999; let n = 0; for (let i = 0; i < 60 * 6 && (e.state === 'stagger' || e.state === 'recover' || i < 30); i++) n += s.step({ ...NO_INPUT, mz: -1, attack: i % 4 < 2 }).filter(x => x.t === 'hit').length; expect(n).toBeGreaterThan(4); expect(n).toBeLessThan(11); });
});
describe('brute', () => {
  it('its slam cannot be parried or blocked; a late dodge steadies ire', () => { const p = face('brute', 2); begin(p.s, p.e, 'slam', 0.5); until(p.s, p.e, 0.1); press(p.s, 'parry', 20); expect(p.s.player.hp).toBeLessThan(100); const q = face('brute', 2); begin(q.s, q.e, 'slam', 0.5); until(q.s, q.e, 0.1); const was = q.s.player.ire, ev = [...run(q.s, 1, { dodge: true, mx: 1 }), ...run(q.s, 14)]; expect(ev.some(x => x.t === 'evade')).toBe(true); expect(q.s.player.hp).toBe(100); expect(q.s.player.ire).toBeGreaterThan(was + 5); });
  it('hits its own side', () => { const s = new Sim(arena(['brute', 'umbra'])); run(s, 40); const [b, u] = s.enemies, P = s.player.p; Object.assign(b, { p: { x: P.x, y: 0, z: P.z - 2 }, yaw: Math.PI }); Object.assign(u, { p: { x: P.x + 0.6, y: 0, z: P.z - 0.6 }, state: 'recover', t: 1 }); begin(s, b, 'slam', 0.95); const hp = u.hp; run(s, 14); expect(u.hp).toBeLessThan(hp); expect(u.state).toBe('down'); });
  it('a charge that meets stone leaves it dazed', () => { const { s, e } = face('brute', 6); e.p.x = 18; e.p.z = 0; s.player.p.x = 12; e.yaw = yawOf(1, 0); begin(s, e, 'charge', 0.94); run(s, 60); expect(e.state === 'stagger' || e.state === 'broken').toBe(true); expect(e.poise).toBeLessThan(T.enemy.brute.poise); });
});
describe('hound and archer', () => {
  it('a hound slips cuts from in front', () => { const { s, e } = face('hound', 1.6); press(s, 'attack', 16); expect(e.hp).toBe(T.enemy.hound.hp); expect(hdist(e.p, s.player.p)).toBeGreaterThan(2); });
  it('an archer falls to blades at once', () => { const { s, e } = face('archer', 1.6); press(s, 'attack', 14); expect(e.state).toBe('recover'); expect(e.hp).toBeLessThan(T.enemy.archer.hp); });
});
describe('answers', () => {
  it('parry and dodge cut into a swing as soon as it has landed', () => { for (const b of ['parry', 'dodge'] as const) { const { s } = face('umbra', 9); s.enemies[0].state = 'dormant'; press(s, 'attack', 5); let n = 0; s.step({ ...NO_INPUT, [b]: true }); while (s.player.state === 'attack' && n++ < 30) s.step(NO_INPUT); expect(s.player.state).toBe(b); expect(n).toBeLessThan(8); } });
  it('a press made while the world holds still is not lost', () => { const { s } = face('umbra', 9); s.enemies[0].state = 'dormant'; press(s, 'attack', 12); s.hitstop = 30; s.step({ ...NO_INPUT, parry: true }); run(s, 31); expect(s.player.state).toBe('parry'); });
  it('a press made while this body holds still is not lost', () => { const { s } = face('umbra', 9); s.enemies[0].state = 'dormant'; press(s, 'attack', 12); s.player.still = 30; s.step({ ...NO_INPUT, parry: true }); run(s, 31); expect(s.player.state).toBe('parry'); });
  it('parrying again and again does not work', () => { const { s, e } = face('umbra', 1.8); begin(s, e, 'cut', 0); s.step({ ...NO_INPUT, parry: true }); run(s, 25); until(s, e, 0.15); const ev = press(s, 'parry', 12); expect(ev.some(x => x.t === 'parry')).toBe(false); expect(s.player.hp).toBeLessThan(100); });
  it('a dodge straight after a dodge protects less', () => { const { s } = face('umbra', 9); s.enemies[0].state = 'dormant'; run(s, 1, { dodge: true, mx: 1 }); expect(s.dodgeTo).toBe(T.iTo); run(s, 30); run(s, 1, { dodge: true, mx: 1 }); expect(s.dodgeTo).toBe(T.iStale); });
  it('a held parry blocks white blows, wears down, and does not stop red ones', () => {
    const guard = (id: string) => { const { s, e } = face('umbra', 1.6); s.player.guard = 60; run(s, 30, { parry: true }); expect(s.player.state).toBe('guard'); begin(s, e, id, 0.5); const ev = run(s, 45, { parry: true }); return { s, ev }; };
    const a = guard('cut'); expect(a.ev.some(x => x.t === 'clash')).toBe(true); expect(a.s.player.hp).toBeGreaterThan(95); expect(a.s.player.guard).toBeLessThan(60); expect(guard('sweep').s.player.hp).toBeLessThan(85);
  });
});
describe('chains', () => {
  const chain = (presses: string) => { const { s, e } = face('umbra', 1.6); Object.assign(e, { state: 'recover', t: 99, hp: 9999, poise: 9999, taken: -99 }); const out: string[] = []; let k = 0; for (let i = 0; i < 60 * 6 && k <= presses.length; i++) { const b = presses[k] === 'H' ? 'heavy' : 'attack', ready = k < presses.length && !s.hitstop && !s.player.still && (s.player.state === 'ground' || !!s.player.act && s.player.act.t > 0.2); const ev = s.step({ ...NO_INPUT, [b]: ready && i % 2 === 0 }); for (const x of ev) if (x.t === 'swing') { out.push((x as { move: string }).move); k++; } if (k === presses.length && s.player.state === 'ground') break; } return out; };
  it('a heavy ends a chain differently at each point', () => { expect(chain('LLLL').slice(1)).toEqual(['light2', 'light3', 'light4']); expect(chain('LH')[1]).toBe('rise'); expect(chain('LLH')[2]).toBe('wheel'); expect(chain('LLLH')[3]).toBe('drive'); });
  it('a held heavy gathers, and a dodge calls it off', () => { const { s } = face('umbra', 9); s.enemies[0].state = 'dormant'; const ev = [...run(s, 60, { heavy: true }), ...run(s, 5)]; expect(ev.filter(x => x.t === 'swing').map(x => (x as { move?: string }).move)).toEqual(['heavy', 'gathered']); const q = face('umbra', 9).s; q.enemies[0].state = 'dormant'; run(q, 30, { heavy: true }); run(q, 2, { heavy: true, dodge: true }); expect(q.player.state).toBe('dodge'); });
  it('a rise lifts a foe, which can be cut in the air and lands on its back', () => { const { s, e } = face('umbra', 1.6, 'stagger', 5); s.fight.play('rise', e); run(s, 34); expect(e.state).toBe('launch'); expect(e.p.y).toBeGreaterThan(0.3); for (let i = 0; i < 90 && e.state === 'launch'; i++) s.step(NO_INPUT); expect(e.state).toBe('down'); expect(e.p.y).toBe(0); });
  it('a plunge strikes everyone where it lands', () => { const { s, e } = face('umbra', 1.6); s.step({ ...NO_INPUT, jump: true }); run(s, 14); const ev = [...run(s, 1, { attack: true }), ...run(s, 40)]; expect(hit(ev)?.move).toBe('plunge'); expect(e.poise).toBeLessThan(T.enemy.umbra.poise); });
});
describe('the place', () => {
  it('driven into stone a foe is hurt and loses poise', () => { const { s, e } = face('umbra', 1.6, 'stagger', 5); s.player.p.z = -18; e.p.z = -20; const ev = (s.fight.play('drive', e), run(s, 60)); expect(ev.some(x => x.t === 'slam')).toBe(true); expect(e.poise).toBeLessThan(T.enemy.umbra.poise - T.slam.poise); });
  it('driven off an edge it falls to its death, but it never walks off', () => {
    const ledge = () => { const k = new Kit(); k.slab(0, 0, 0, 8, 8, 1); k.enemy('e', 'umbra', 0, 0, -3, 'g'); const s = new Sim(level(k, { id: 't', title: '', canto: '', mood: ASHEN, spawn: at(0, 0, 0), yaw: 0, killY: -20, triggers: [] })); run(s, 30); const e = s.enemies[0]; Object.assign(e, { state: 'stagger', t: 5, seen: 1 }); s.player.p.z = -1.2; return { s, e }; };
    const { s, e } = ledge(), ev = (s.fight.play('drive', e), run(s, 150)); expect(e.state).toBe('dead'); expect(ev.find(x => x.t === 'kill')).toMatchObject({ move: 'ledge' });
    const w = ledge(); w.e.state = 'chase'; for (let i = 0; i < 60 * 20; i++) { w.s.player.hp = 100; w.s.step({ ...NO_INPUT, mx: Math.sin(i / 30), mz: Math.cos(i / 47) * 0.3 }); expect(w.e.p.y).toBe(0); }
  });
});
describe('finishers', () => {
  it('a foe with no poise is broken, and any blow finishes it untouched by the others', () => {
    const s = new Sim(arena(['umbra', 'umbra'])); run(s, 40); const [e, o] = s.enemies; Object.assign(e, { p: { x: 0, y: 0, z: -1.8 }, state: 'chase' }); s.fight.shatter(e); s.player.yaw = 0; s.player.hp = 50; Object.assign(o, { p: { x: 1.6, y: 0, z: 0 }, yaw: Math.PI / 2, state: 'chase' }); begin(s, o, 'cut', 0.3);
    const ev = press(s, 'attack', 150); expect(ev.some(x => x.t === 'finish')).toBe(true); expect(ev.find(x => x.t === 'kill')).toMatchObject({ target: e.id, move: 'finish' }); expect(ev.findIndex(x => x.t === 'hurt')).toBe(-1); expect(s.player.hp).toBeGreaterThanOrEqual(50 + T.finish.heal);
  });
  it('gives him time to answer who was swinging meanwhile', () => {
    const s = new Sim(arena(['umbra', 'brute'])); s.known.slay('umbra'); s.known.slay('brute'); run(s, 40); const [e, b] = s.enemies, P = s.player, by = (o: Enemy, z: number, yaw: number) => Object.assign(o, { p: { x: P.p.x, y: 0, z: P.p.z + z }, yaw, state: 'chase', t: 0 });
    P.yaw = 0; by(e, -1.6, Math.PI); by(b, 2.4, 0); s.fight.shatter(e); press(s, 'attack', 20); expect(P.state).toBe('finish'); begin(s, b, 'slam', 0); let out = 0;
    for (let n = 0; n < 600 && P.state === 'finish'; n++) s.step(NO_INPUT); expect(b.act?.id, 'he still means it').toBe('slam'); expect(b.state).toBe('windup');
    const hp = P.hp; for (let n = 0; n < 200 && P.hp === hp; n++) { s.step(NO_INPUT); out += DT; } expect(out, 'but not at once').toBeGreaterThan(T.rhythm.answer - 0.02); expect(out, 'nor never').toBeLessThan(T.rhythm.answer + 0.3);
  });
  it('rides with a moving deck', () => { const { s, e } = face('umbra', 1.8); s.fight.shatter(e); press(s, 'attack', 20); expect(s.player.state).toBe('finish'); const x = s.player.fin!.to.x, q = s.player.p.x; for (let i = 0; i < 30; i++) { s.player.p.x += 0.05; s.step(NO_INPUT); } expect(s.player.fin!.to.x - x, 'the stage').toBeCloseTo(1.5, 5); expect(s.player.p.x - q, 'and he on it, but for his own walk').toBeCloseTo(1.5, 2); });
  it('left alone it recovers', () => { const { s, e } = face('umbra', 5); s.fight.shatter(e); run(s, Math.ceil(T.broken * 60) + 2); expect(e.state).not.toBe('broken'); expect(e.poise).toBeGreaterThan(20); });
});
describe('the lock', () => {
  it('holds a foe, faces it, swaps, and lets go when it dies', () => { const s = new Sim(arena(['umbra', 'umbra'])); run(s, 30); const look = { look: 0 }; run(s, 1, { ...look, lock: true }); const a = s.player.lock!; expect(a).toBeTruthy(); run(s, 20, { ...look, mx: 1 }); const e = s.enemies.find(o => o.id === a)!; expect(Math.abs(angDiff(s.player.yaw, yawOf(e.p.x - s.player.p.x, e.p.z - s.player.p.z)))).toBeLessThan(0.3); run(s, 1, { ...look, swap: 1 }); run(s, 1, { ...look, swap: -1 }); const b = s.player.lock; s.fight.slay(s.fight.foe(b)!, 'arrow', 1); expect(s.player.lock).not.toBe(b); expect(s.player.lock).toBeTruthy(); });
});
describe('a group', () => {
  it('spreads out, keeps a beat, and never strikes at once', () => {
    const s = new Sim(arena(['umbra', 'umbra', 'umbra']), 3), strikes: number[] = []; let spread = 0, n = 0; const was = new Map<string, string>();
    for (let i = 0; i < 60 * 40; i++) { s.player.hp = 100; s.player.wrath = 0; s.player.ire = 20; s.step(NO_INPUT); for (const e of s.enemies) { if (e.state === 'strike' && was.get(e.id) !== 'strike') strikes.push(s.time); was.set(e.id, e.state); } if (s.time > 6) { const a = s.enemies.map(e => yawOf(e.p.x - s.player.p.x, e.p.z - s.player.p.z)); spread += Math.min(...a.flatMap((x, k) => a.slice(k + 1).map(y => Math.abs(angDiff(x, y))))); n++; } }
    const gaps = strikes.slice(1).map((x, i) => x - strikes[i]); expect(spread / n).toBeGreaterThan(0.7); expect(Math.min(...gaps)).toBeGreaterThan(T.rhythm.apart - 2 * DT); expect(gaps.some(g => g < 0.8)).toBe(true); expect(gaps.some(g => g > 1.6)).toBe(true); expect(strikes.length).toBeGreaterThan(15);
  });
  it('waits for a foe behind the player to be seen', () => {
    const wait = (look?: number) => { const { s, e } = face('umbra', 2.5); s.player.yaw = Math.PI; turnIn(s, 0); let k = 0; while (!e.act && k++ < 600) s.step({ ...NO_INPUT, look }); return k / 60; };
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
