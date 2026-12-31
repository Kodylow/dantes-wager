import { describe, expect, it } from 'vitest';
import lust from '../src/levels/lust.ts';
import { RISES } from '../src/levels/lust/crown.ts';
import { AXIS } from '../src/levels/lust/plan.ts';
import { BREED, BREED_MOVES } from '../src/sim/breeds/moves.ts';
import { flying } from '../src/sim/breeds/breeds.ts';
import { T } from '../src/sim/tuning.ts';
import { Sim } from '../src/sim/sim.ts';
import { NO_INPUT, type EnemySpawn, type Input, type SimEvent } from '../src/sim/types.ts';

/** The crown, with only these on it, and he in the middle of the floor. */
const crown = (enemies: EnemySpawn[], x = 2, z = -1) => { const s = new Sim({ ...lust, spawn: { x: AXIS.x + x, y: 4, z: AXIS.z + z }, enemies, strikes: [], triggers: [], hazards: [] }, 3); for (const e of enemies) s.summon(e.group); return s; };
const foe = (id: string, o: Partial<EnemySpawn>): EnemySpawn => ({ id, kind: 'umbra', p: { x: AXIS.x - 2, y: 4, z: AXIS.z + 4 }, yaw: 0, group: 'g', dormant: true, ...o }), carried = (n: number) => Array.from({ length: n }, (_, i) => foe(`c${i}`, { breed: 'carried', rank: 'common' }));
const run = (s: Sim, secs: number, act: (s: Sim, i: number) => Partial<Input> = () => ({}), each?: (s: Sim, ev: SimEvent[]) => void) => { const log: SimEvent[] = []; for (let i = 0; i < secs * 60; i++) { const ev = s.step({ ...NO_INPUT, look: 0, ...act(s, i) }); log.push(...ev); each?.(s, ev); } return log; };
const due = (s: Sim, id: string) => { const e = s.enemies.find(q => q.act?.id === id && flying(q)); return e ? (id === 'whirl' ? BREED_MOVES.clasped : BREED_MOVES.carried)[id]!.hits[0]!.from - e.act!.t : 9; };

it('checks special movement only for a breed or a wing', () => {
  const s = crown([foe('ordinary', {}), foe('grounded', { breed: 'sullen' }), ...carried(1)]);
  const calls: string[] = [], tick = s.breeds.tick.bind(s.breeds);
  s.breeds.tick = e => { calls.push(e.id); return tick(e); };
  s.step({ ...NO_INPUT });
  expect(calls.sort()).toEqual(['c0', 'grounded']);
});

describe('the Carried', () => {
  it('come out of the storm, ride over his head out of reach, and never stand still', () => {
    const s = crown(carried(4)); let high = 0, slow = 0, n = 0; run(s, 9, () => ({}), q => { q.player.hp = 100; if (q.time > 4) for (const e of q.enemies) if (flying(e) && !e.act) { n++; if (e.p.y > q.player.p.y + 2.2) high++; if (Math.hypot(e.wing!.v.x, e.wing!.v.y, e.wing!.v.z) < 1) slow++; } });
    expect(n).toBeGreaterThan(300); expect(high / n).toBeGreaterThan(0.85); expect(slow / n).toBeLessThan(0.05);
  });
  it('dive one at a time, warned, and hurt whoever stands there', () => {
    const s = crown(carried(5)); let two = 0; const log = run(s, 14, () => ({}), q => { q.player.hp = 100; if (q.enemies.filter(e => e.act?.id === 'swoop').length > 1) two++; });
    expect(two).toBe(0); expect(log.filter(e => e.t === 'windup' && e.move === 'swoop').length).toBeGreaterThanOrEqual(4); expect(log.filter(e => e.t === 'hurt').length).toBeGreaterThanOrEqual(3);
  });
  it('are brought down by a parry, a cut, or stone behind him', () => {
    const parry = crown(carried(1)), a = run(parry, 9, s => ({ parry: due(s, 'swoop') < 0.1 }), s => { s.player.hp = 100; }); expect(a.some(e => e.t === 'parry')).toBe(true); expect(parry.enemies.some(e => !flying(e)) || a.some(e => e.t === 'kill')).toBe(true);
    const cut = crown(carried(1)); let down = false; const b = run(cut, 14, s => ({ attack: due(s, 'swoop') < 0.12 && s.tick % 2 === 0 }), s => { s.player.hp = 100; down ||= !flying(s.enemies[0]!); }); expect(b.some(e => e.t === 'hit' || e.t === 'kill')).toBe(true); expect(down).toBe(true);
  });
  it('fight on foot for a while, and are taken up again', () => {
    const s = crown(carried(1)); run(s, 3); const e = s.enemies[0]!; e.state = 'stagger'; e.t = 0.5; let foot = 0, up = 0; run(s, 20, () => ({}), q => { q.player.hp = 100; if (!flying(e) && e.p.y < 4.1) foot++; if (foot > 60 && flying(e)) up++; }); expect(foot).toBeGreaterThan(BREED.carried.foot[0] * 60); expect(up).toBeGreaterThan(0);
  });
  it('never go through stone', () => { const s = crown(carried(5), -1, 1); let inside = 0; run(s, 20, () => ({}), q => { q.player.hp = 100; for (const e of q.enemies) if (flying(e) && q.world.blocked(e.p.x, e.p.y + 0.4, e.p.z, 0.1, 0.8)) inside++; }); expect(inside).toBe(0); });
});
describe('the Clasped', () => {
  const two = [1, 2].map(i => foe(`two${i}`, { breed: 'clasped', pair: 'p' }));
  it('go together, and mend while they do', () => { const s = crown(two); run(s, 3); for (const e of s.enemies) e.hp = 60; let apart = 0; run(s, 4, () => ({}), q => { q.player.hp = 100; apart = Math.max(apart, Math.hypot(q.enemies[0]!.p.x - q.enemies[1]!.p.x, q.enemies[0]!.p.z - q.enemies[1]!.p.z)); }); expect(apart).toBeLessThan(1.5); expect(s.enemies[0]!.hp).toBeGreaterThan(70); });
  it('whirl through him, and a blade put up does not stop them', () => { const s = crown(two), log = run(s, 14, q => ({ parry: due(q, 'whirl') < 0.1 }), q => { q.player.hp = 100; }); expect(log.some(e => e.t === 'windup' && e.move === 'whirl' && e.tell === 'red')).toBe(true); expect(log.some(e => e.t === 'hurt')).toBe(true); });
  it('both fall when one is struck loose, and seek each other again', () => {
    const s = crown(two); run(s, 3); s.enemies[1]!.state = 'stagger'; s.enemies[1]!.t = 0.5; const log = run(s, 3.4); expect(s.enemies.some(flying)).toBe(false); expect(log.some(e => e.t === 'wing' && e.as === 'parted')).toBe(true);
    const back = run(s, 40, () => ({}), q => { q.player.hp = 100; }); expect(back.some(e => e.t === 'wing' && e.as === 'whole')).toBe(true);
  });
  it('go up to a stone to mend, out of reach, until he stands on it, and use each stone once', () => {
    const top = { x: AXIS.x + 9.2, y: 14.5, z: AXIS.z - 8.6 }, s = crown(two.map(e => ({ ...e, nests: [top] })), 2, 2), gone = () => s.enemies.every(e => e.wing!.mode === 'nest'); const log = run(s, 6); expect(gone()).toBe(true); expect(log.some(e => e.t === 'hint')).toBe(true); for (const e of s.enemies) { e.hp = 40; expect(e.p.y).toBeGreaterThan(top.y + 0.5); }
    run(s, 3); expect(gone()).toBe(true); for (const e of s.enemies) expect(e.hp).toBeGreaterThan(80); s.player.p = { ...top }; run(s, 0.5); expect(gone()).toBe(false); let again = false; run(s, 20, () => ({}), q => { q.player.hp = 100; again ||= gone(); }); expect(again).toBe(false);
  });
  it('do not forget him when one is knocked off the high stone to the floor below', () => { const s = crown(two, 2, 2); run(s, 3); s.fight.slay(s.enemies[0]!, 'light1', 99); run(s, 4, () => ({}), q => { q.player.hp = 100; }); s.player.p = { x: AXIS.x + 9.2, y: 14.5, z: AXIS.z - 8.6 }; run(s, 6, () => ({}), q => { q.player.hp = 100; }); expect(s.player.p.y).toBeCloseTo(14.5, 1); expect(s.enemies[1]!.state).not.toBe('idle'); expect(s.enemies[1]!.seen).toBeGreaterThan(0); });
  it('come down to him by themselves if he stays below', () => { const s = crown(two.map(e => ({ ...e, nests: [{ x: AXIS.x + 9.2, y: 14.5, z: AXIS.z - 8.6 }] })), 2, 2), log = run(s, BREED.clasped.stay + 14, () => ({}), q => { q.player.hp = 100; }); expect(log.some(e => e.t === 'windup' && e.move === 'whirl')).toBe(true); });
  it('leave one alone on the ground when the other dies', () => { const s = crown(two); run(s, 3); s.fight.slay(s.enemies[0]!, 'light1', 99); run(s, 20, () => ({}), q => { q.player.hp = 100; }); expect(flying(s.enemies[1]!)).toBe(false); expect(s.enemies[1]!.p.y).toBeCloseTo(4, 0); });
});
describe('the Claws', () => {
  const claws = (n: number) => Array.from({ length: n }, (_, i) => foe(`k${i}`, { breed: 'claw' })), pincer = (s: Sim) => s.enemies.find(e => e.act?.id === 'pincer');
  it('come one at a time with the hook, and now and then two at once from two sides', () => {
    const s = crown(claws(4)); let two = 0, wide = 9; const log = run(s, 30, () => ({}), q => { q.player.hp = 100; const n = q.enemies.filter(e => e.act?.id === 'pincer'); if (n.length === 2 && n[0]!.act!.t < 0.05) { two++; const [a, b] = n.map(e => Math.atan2(e.p.x - q.player.p.x, e.p.z - q.player.p.z)); let d = Math.abs(a! - b!); if (d > Math.PI) d = 2 * Math.PI - d; wide = Math.min(wide, d); } expect(q.enemies.filter(e => e.act?.id === 'gaff').length).toBeLessThan(2); });
    expect(two).toBeGreaterThan(1); expect(wide).toBeGreaterThan(1.5); expect(log.some(e => e.t === 'windup' && e.move === 'gaff' && e.tell === 'white')).toBe(true); expect(log.some(e => e.t === 'windup' && e.move === 'pincer' && e.tell === 'red')).toBe(true); expect(log.some(e => e.t === 'hurt')).toBe(true);
  });
  it('grapple with each other when he is not there, and fall', () => {
    const s = crown(claws(2)); let fell = false; const log = run(s, 40, q => ({ mz: 1, dodge: (pincer(q)?.act?.t ?? 0) > 0.98 && (pincer(q)?.act?.t ?? 9) < 1.06 }), (q, ev) => { q.player.hp = 100; q.player.p = { x: AXIS.x + 2, y: q.player.p.y, z: Math.min(q.player.p.z, AXIS.z + 4) }; if (ev.some(e => e.t === 'wing' && e.as === 'grappled')) { fell ||= q.enemies.every(e => !flying(e)); for (const e of q.enemies) expect(e.hp).toBeLessThan(T.enemy.umbra.hp); } });
    expect(log.some(e => e.t === 'wing' && e.as === 'grappled')).toBe(true); expect(fell).toBe(true);
  });
  it('do not grapple when they have him', () => { const s = crown(claws(2)); const log = run(s, 30, () => ({}), q => { q.player.hp = 100; }); expect(log.some(e => e.t === 'windup' && e.move === 'pincer')).toBe(true); expect(log.some(e => e.t === 'wing' && e.as === 'grappled')).toBe(false); });
});
describe('the Hurler', () => {
  const both = [foe('big', { kind: 'brute', breed: 'hurler' }), ...carried(3)];
  it('takes one out of the wind and throws it, and the thrown one can be parried', () => {
    const s = crown(both, 8, -9), log = run(s, 20, q => ({ parry: due(q, 'missile') < 0.1 }), q => { q.player.hp = 100; q.enemies[0]!.p = { x: AXIS.x - 4, y: 4, z: AXIS.z + 6 }; }); expect(log.some(e => e.t === 'windup' && e.move === 'heave')).toBe(true); expect(log.some(e => e.t === 'wing' && e.as === 'thrown')).toBe(true); expect(log.some(e => e.t === 'parry')).toBe(true);
  });
  it('lets go of whom he holds when he is broken', () => { const s = crown(both, 8, -9); let held = false; for (let i = 0; i < 1200 && !held; i++) { s.player.hp = 100; s.enemies[0]!.p = { x: AXIS.x - 4, y: 4, z: AXIS.z + 6 }; s.step({ ...NO_INPUT, look: 0 }); held = s.enemies.some(e => e.wing?.mode === 'grip' && e.wing.t > 0.4); } expect(held).toBe(true); s.fight.shatter(s.enemies[0]!); run(s, 0.2); expect(s.enemies.some(e => e.wing?.mode === 'grip')).toBe(false); });
});
describe('the storm', () => {
  const [id, x, z] = RISES[0]!, open = (s: Sim) => { (s as unknown as { off: Set<string> }).off.delete(id); return s; };
  it('lifts him from the floor of the crown to its upper floors', () => { const s = open(crown([], x, z)); let top = 0; run(s, 14, () => ({}), q => { top = Math.max(top, q.player.p.y); }); expect(top).toBeGreaterThan(14.5); expect(top).toBeLessThan(23); });
  it('carries whoever jumps into it up to where the Clasped mend, and a miss does not kill', () => {
    const [id2, x2, z2] = RISES[1]!, up = (steer: boolean) => { const s = crown([], x2, z2); (s as unknown as { off: Set<string> }).off.delete(id2); const w = s.level.winds.find(q => q.id === id2)!; let stood = false, left = false; run(s, 14, q => ({ jump: !left && q.blowing(w) && (q.clock + w.phase) % w.period < 0.6, mx: steer && q.player.p.y > 14.6 ? 1 : 0, mz: steer && q.player.p.y > 14.6 ? -0.5 : 0 }), q => { left ||= q.player.p.y > 10; stood ||= q.player.state === 'ground' && Math.abs(q.player.p.y - 14.5) < 0.1; }); return { stood, s }; };
    expect(up(true).stood).toBe(true); const miss = up(false); expect(miss.stood).toBe(false); expect(miss.s.deaths).toBe(0); expect(miss.s.player.state).not.toBe('dead');
  });
  it('takes whoever is thrown up into it, and gives its own back their wings', () => {
    for (const breed of [undefined, 'carried'] as const) { const s = open(crown([foe('a', { breed })], -6, 8)), e = s.enemies[0]!; let taken = false, rode = false; if (e.wing) e.wing.up = false; for (let i = 0; i < 60 * 14; i++) { s.player.hp = 100; if (i % 360 === 200 || !s.blowing(s.level.winds.find(w => w.id === id)!) && e.state === 'chase') { e.p = { x: AXIS.x + x, y: 4, z: AXIS.z + z }; } if (s.blowing(s.level.winds.find(w => w.id === id)!) && e.p.y < 4.1 && e.state === 'chase' && !flying(e)) { e.state = 'launch'; e.t = 9; e.vy = T.lift.v; e.lifted = 1; } for (const q of s.step({ ...NO_INPUT, look: 0 })) if (q.t === 'wing' && q.as === 'taken') taken = true; rode ||= flying(e); } expect(taken, `${breed}`).toBe(!breed); expect(rode, `${breed}`).toBe(!!breed); }
  });
  it('is still until it is called', () => { const s = crown([], x, z); let top = 0; run(s, 8, () => ({}), q => { top = Math.max(top, q.player.p.y); }); expect(top).toBeLessThan(4.2); });
  it('comes back as it was after a checkpoint', () => { const s = open(crown(carried(2), 8, 8)); run(s, 5, () => ({})); (s as unknown as { respawn(): void }).respawn(); expect(s.enemies.every(flying)).toBe(true); });
});
