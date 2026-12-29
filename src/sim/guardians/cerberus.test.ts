import { describe, expect, it, vi } from 'vitest';
import { EXPERT, NOVICE } from '../../bot/bot.ts';
import { angDiff, DT, hdist, inZone, rng } from '../math.ts';
import { T } from '../tuning.ts';
import { NO_INPUT, type Input, type Level, type V3 } from '../types.ts';
import { World } from '../world.ts';
import ARENA, { ruins } from './arenas/cerberus.ts';
import { local, toward } from './base.ts';
import { C, type Cerberus, type Sense } from './cerberus.ts';
import { GuardedSim } from './index.ts';
import { trial } from './trial.ts';

vi.setConfig({ testTimeout: 60000 }); // whole fights, on machines busy with other work
const at = (x: number, y: number, z: number): V3 => ({ x, y, z });
/** As the Gluttony level places him: a sunk basilica, columns, a gallery along one side. */
const BASILICA = ruins(52, 56, -6, [[-10, -14, 2, 2], [10, -14, 2, 2], [-10, 0, 2, 2], [10, 0, 2, 2], [-10, 14, 2, 2], [10, 14, 2, 2]], [at(-18, -6, 10), at(18, -6, -10), at(-16, -6, -20), at(15, -6, 20)], k => k.slab(-23, -1, 0, 6, 56, 1, { skin: 'masonry' }));
const him = (s: GuardedSim) => s.guardians.all[0] as Cerberus;
const head = (g: Cerberus, sense: Sense) => g.heads.find(q => q.sense === sense)!;
/** Awake and standing, with the player where we want them. */
function met(level: Level = ARENA, seed = 1) { const s = new GuardedSim(level, seed), g = him(s); while (g.state !== 'hunt' && s.time < 20) s.step(g.state === 'sleep' ? toward(s.player.p, at(0, 0, 0)) : NO_INPUT); return { s, g }; }
const put = (s: GuardedSim, p: V3) => { s.player.p = { ...p }; s.player.vel = at(0, 0, 0); s.player.state = 'ground'; s.player.climb = null; s.player.move = null; };
/** Skip to the last head. */
function lastHead(sense: Sense, level: Level = ARENA) { const m = met(level); for (const q of m.g.heads) if (q.sense !== sense) { q.fed = true; q.state = 'quiet'; } m.g.state = 'stalk'; m.g.t = 0; return m; }
const run = (s: GuardedSim, secs: number, f: (s: GuardedSim) => Input = () => NO_INPUT, each?: () => void) => { for (let t = 0; t < secs; t += DT) { s.step(f(s)); each?.(); } };
const offset = (g: Cerberus, p: V3) => local(at(0, 0, 0), -g.yaw, p.x - g.p.x, p.y - g.p.y, p.z - g.p.z);

describe('winning', () => {
  it.each([['proving ground', ARENA], ['basilica at y -6', BASILICA]] as const)('expert wins 20 of 20, %s', (_n, level) => { for (let s = 1; s <= 20; s++) { const r = trial(level, s, EXPERT); expect(r.ok, JSON.stringify(r)).toBe(true); expect(r.deaths).toBeLessThanOrEqual(2); } });
  it.each([['proving ground', ARENA], ['basilica at y -6', BASILICA]] as const)('novice wins at least 8 of 10, %s', (_n, level) => { let ok = 0; for (let s = 1; s <= 10; s++) ok += +trial(level, s, NOVICE).ok; expect(ok).toBeGreaterThanOrEqual(8); });
  it('replays exactly', () => {
    const log: Input[] = [], a = trial(ARENA, 4, NOVICE, 600, undefined, (_s, i) => log.push(i)), s = new GuardedSim(ARENA, 4); for (const i of log) s.step(i);
    expect(s.hash()).toBe(a.hash); expect(trial(ARENA, 4, NOVICE).hash).toBe(a.hash);
  });
  it('blades never win', () => { let n = 0; const r = trial(ARENA, 1, EXPERT, 120, s => ({ ...toward(s.player.p, him(s).p), attack: n++ % 20 < 2 })); expect(r.ok).toBe(false); expect(r.beats.some(b => b[0] === 'steel')).toBe(true); expect(r.beats.some(b => b[0] === 'fed')).toBe(false); });
  it('standing still never wins', () => { const r = trial(ARENA, 1, EXPERT, 120, s => him(s).state === 'sleep' ? toward(s.player.p, at(0, 0, 0)) : NO_INPUT); expect(r.ok).toBe(false); expect(r.hurts).toBeGreaterThan(0); });
  it('death keeps what was fed, and the fight can still be won', () => { let killed = 0; const r = trial(ARENA, 2, EXPERT, 600, undefined, s => { const g = him(s); if (killed < g.fed && g.fed < 3 && g.state !== 'fed') { killed++; s.guardians.kill(); } }); expect(killed).toBe(2); expect(r.ok, JSON.stringify(r)).toBe(true); expect(r.deaths).toBeGreaterThanOrEqual(2); });
  it.each(['ear', 'nose', 'eye'] as const)('any head may be the last: %s', sense => { for (const level of [ARENA, BASILICA]) { let set = false; const r = trial(level, 3, EXPERT, 300, undefined, s => { const g = him(s); if (!set && g.state === 'hunt') { set = true; for (const q of g.heads) if (q.sense !== sense) { q.fed = true; q.state = 'quiet'; } g.state = 'stalk'; g.t = 0; } }); expect(r.ok, JSON.stringify(r)).toBe(true); } });
});

describe('three beliefs', () => {
  it('the ear keeps to where the noise was', () => { const { s, g } = met(); put(s, at(-6, 0, 16)); run(s, 1, s => toward(s.player.p, at(12, 0, 16))); const loud = { ...s.player.p }, ear = head(g, 'ear'); expect(ear.sure).toBeGreaterThan(0.5); put(s, at(14, 0, 2)); run(s, 1); expect(hdist(ear.belief, loud)).toBeLessThan(2.5); expect(hdist(ear.belief, s.player.p)).toBeGreaterThan(8); });
  it('earth cast away draws the ear to where it falls', () => {
    const { s, g } = met(); put(s, at(12, 0, 15)); run(s, 0.5); g.carrying = true; s.player.yaw = Math.PI / 2; s.step({ ...NO_INPUT, attack: true }); run(s, 1.2);
    const ear = head(g, 'ear'); expect(g.carrying).toBe(false); expect(ear.sure).toBeGreaterThan(0.45); expect(ear.belief.x).toBeLessThan(4); expect(hdist(ear.belief, s.player.p)).toBeGreaterThan(8);
  });
  it('the eye loses you behind a ruin', () => { const { s, g } = met(), eye = head(g, 'eye'); put(s, at(3, 0, 9)); g.p = at(0, 0, -4); run(s, 0.4, () => NO_INPUT, () => { g.yaw = Math.PI; }); expect(eye.sure).toBeGreaterThan(0.3); put(s, at(1, 0, 15)); const was = eye.sure; g.p = at(1, 0, -2); run(s, 0.8, () => NO_INPUT, () => { g.p = at(1, 0, -2); g.yaw = Math.PI; }); expect(eye.sure).toBeLessThan(was); });
  it('the nose follows the trail, not the player, until you carry earth', () => { const { s, g } = met(), nose = head(g, 'nose'); run(s, 2.2, s => toward(s.player.p, at(17, 0, 10))); expect(hdist(nose.belief, s.player.p)).toBeGreaterThan(5); g.carrying = true; run(s, 0.6); expect(hdist(nose.belief, s.player.p)).toBeLessThan(0.1); expect(nose.sure).toBeGreaterThan(0.5); });
  it('a bite into stone holds him longer', () => {
    const { s, g } = met(), q = head(g, 'ear'), hold = (p: V3) => { q.state = 'rear'; q.t = 0; q.locked = false; q.stone = false; q.sure = 1; let h = 0; for (let i = 0; i < 90 && !h; i++) { g.p = at(-10, 0, 0); g.yaw = Math.PI; q.belief = p; s.step(NO_INPUT); if ((q.state as string) === 'stuck') h = q.hold; } return h; };
    put(s, at(15, 0, -15)); const open = hold(at(-6, 0, 5)); q.state = 'track'; run(s, 0.1); const stone = hold(at(-10, 0, 8)); expect(open).toBeGreaterThan(1.5); expect(stone).toBeGreaterThan(open + 1);
  });
  it('one hit never kills, and it spills the earth', () => { const { s, g } = met(); g.carrying = true; const hp = s.player.hp; for (let i = 0; i < 60 * 20 && s.player.hp === hp; i++) s.step(NO_INPUT); run(s, 0.2); expect(s.player.hp).toBeLessThan(hp); expect(s.player.hp).toBeGreaterThan(50); expect(g.carrying).toBe(false); });
});

describe('the last head', () => {
  it('the howl floors those in the open and spares those behind stone', () => {
    for (const [p, falls] of [[at(6, 0, 14), true], [at(0, 0, -16.5), false]] as const) {
      const { s, g } = lastHead('ear'); g.p = at(0, 0, 0); g.yaw = 0; put(s, p); g.state = 'inhale'; g.t = 0; g.carrying = true; g.howled = 0; let floored = false; for (let t = 0; t < 2.6; t += DT) { s.step(NO_INPUT); if (s.guardians.events.some(e => e.what === 'floored')) floored = true; }
      expect(floored).toBe(falls); expect(g.carrying).toBe(!falls); expect(s.player.hp).toBe(falls ? T.hp - C.howlDmg : T.hp);
    }
  });
  it('the throat is out of reach until he has been ridden', () => { const { s, g } = lastHead('eye'); g.carrying = true; let open = 0; run(s, 20, s => { if (!g.carrying) g.carrying = true; return hdist(s.player.p, g.p) > 6 ? toward(s.player.p, g.p) : NO_INPUT; }, () => { if (s.player.p.y < 2 && g.open(s.guardians)) open++; }); expect(open).toBe(0); });
  it('a rider who holds still stays on, and one who walks is thrown', () => {
    const go = (f: (g: Cerberus) => Input) => { const { s, g } = lastHead('nose'); let thrown = false; run(s, 0.2); put(s, local(g.p, g.yaw, 0, 3.32, 0.5)); run(s, 9, () => f(g), () => { if (s.guardians.events.some(e => e.what === 'thrown')) thrown = true; }); return { thrown, g }; };
    const still = go(() => NO_INPUT); expect(still.thrown).toBe(false); expect(still.g.ride!.held).toBeGreaterThanOrEqual(2);
    expect(go(g => g.ride?.phase === 'shake' ? { ...NO_INPUT, mx: 0.4, parry: true } : NO_INPUT).thrown).toBe(false);
    expect(go(g => g.ride?.phase === 'shake' ? { ...NO_INPUT, mx: 1 } : NO_INPUT).thrown).toBe(true);
  });
});

describe('a body that can be stood on', () => {
  it('carries whoever stands on the moving, turning back', () => {
    const { s, g } = lastHead('nose'); run(s, 0.2); put(s, local(g.p, g.yaw, 0.6, 3.32, 0.4)); run(s, 0.1); const o = offset(g, s.player.p), p0 = { ...g.p }, y0 = g.yaw; let turned = 0, gone = 0;
    run(s, 14, () => NO_INPUT, () => { const q = offset(g, s.player.p); expect(Math.hypot(q.x - o.x, q.z - o.z)).toBeLessThan(0.15); expect(q.y).toBeGreaterThan(2.4); expect(s.player.state).toBe('ground'); turned = Math.max(turned, Math.abs(angDiff(g.yaw, y0))); gone = Math.max(gone, hdist(g.p, p0)); }); expect(turned + gone).toBeGreaterThan(1);
  });
  it('carries whoever clings to the haunch as he walks, and lets them climb onto the back', () => {
    const { s, g } = lastHead('ear'); run(s, 0.2); put(s, local(g.p, g.yaw, 0.3, 0, 4.7)); let clung = 0; const up = () => { const f = local(at(0, 0, 0), g.yaw, 0, 0, -1); return { ...NO_INPUT, mx: f.x, mz: f.z, sprint: true }; };
    for (let i = 0; i < 40 && s.player.state !== 'climb'; i++) s.step(up()); expect(s.player.state).toBe('climb'); const o = offset(g, s.player.p); 
    for (let i = 0; i < 90; i++) { g.ride && (g.ride.phase = 'calm', g.ride.t = 0.2); s.step(NO_INPUT); if (s.player.state === 'climb') { clung++; const q = offset(g, s.player.p); expect(Math.hypot(q.x - o.x, q.z - o.z)).toBeLessThan(0.2); } } expect(clung).toBe(90);
    for (let i = 0; i < 200 && !(s.player.state === 'ground' && s.player.p.y > g.p.y + 2.4); i++) { g.ride && (g.ride.phase = 'calm', g.ride.t = 0.2); s.step(up()); } expect(s.player.p.y).toBeGreaterThan(g.p.y + 3); expect(g.on(s.guardians)).toBe(true);
  });
  it.each([['proving ground', ARENA], ['basilica', BASILICA]] as const)('never presses the player into stone nor leaves his own ground: %s', (_n, level) => {
    const walls = new World(level.solids), a = level.guardians![0]; if (a.kind !== 'cerberus') return;
    for (let seed = 1; seed <= 40; seed++) {
      const { s, g } = met(level, seed), r = rng(seed * 31); let i: Input = NO_INPUT, k = 0; if (seed % 3 === 0) for (const q of g.heads.slice(0, seed % 2 + 1)) { q.fed = true; q.state = 'quiet'; }
      run(s, 60, () => { if (k-- <= 0) { k = 20 + r() * 60; const y = r() * 6.28; i = { ...NO_INPUT, mx: Math.sin(y), mz: Math.cos(y), sprint: r() < 0.6 }; if (r() < 0.4) i = { ...toward(s.player.p, g.p), sprint: r() < 0.5 }; } return { ...i, jump: k > 0 && r() < 0.03, dodge: r() < 0.02 }; }, () => {
        const P = s.player.p; if (s.player.state === 'dead') return; expect(P.y, `seed ${seed} t ${s.time}`).toBeGreaterThan(a.p.y - 0.5); expect(inZone(P, { c: a.arena.c, h: at(a.arena.h.x + 0.1, 40, a.arena.h.z + 0.1) }), `seed ${seed} t ${s.time} ${JSON.stringify(P)}`).toBe(true);
        if (s.player.state === 'ground') expect(walls.blocked(P.x, P.y + T.step, P.z, 0.2, 1.2), `inside stone, seed ${seed} t ${s.time} ${JSON.stringify([P, g.p, g.yaw, g.state, i])}`).toBe(false);
        expect(Math.abs(g.p.x - a.arena.c.x)).toBeLessThan(a.arena.h.x); expect(Math.abs(g.p.z - a.arena.c.z)).toBeLessThan(a.arena.h.z);
      });
    }
  }, 60000);
  it('lies down at the end, low enough to cross', () => {
    const s = new GuardedSim({ ...ARENA, triggers: ARENA.triggers.filter(t => t.id !== 'after') }, 1), g = him(s); s.step(NO_INPUT); while (g.state !== 'hunt') s.step(g.state === 'sleep' ? toward(s.player.p, at(0, 0, 0)) : NO_INPUT); for (const q of g.heads) { q.fed = true; q.state = 'quiet'; } g.state = 'settle'; g.t = 0; run(s, 6); expect(g.won).toBe(true); expect(s.fired.has('cerberus.won')).toBe(true);
    for (const b of g.solids) expect(b.c.y + b.h.y - g.p.y).toBeLessThanOrEqual(T.mantleMax - 0.6);
    put(s, local(g.p, g.yaw, 6, 0, 0.4)); const far = local(g.p, g.yaw, -6, 0, 0.4); let over = false; run(s, 5, s => toward(s.player.p, far), () => { if (s.player.p.y > g.p.y + 0.9) over = true; }); expect(hdist(s.player.p, far)).toBeLessThan(1); expect(over).toBe(true);
  });
});
