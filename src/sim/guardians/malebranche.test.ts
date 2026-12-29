import { describe, expect, it } from 'vitest';
import arena, { CHASE } from './arenas/malebranche.ts';
import { trial, GuardianBot } from './trial.ts';
import { GuardedSim } from './index.ts';
import type { Malebranche } from './malebranche.ts';
import { EXPERT, NOVICE, type Profile } from '../../bot/bot.ts';
import { NO_INPUT, type Input } from '../types.ts';
import { hdist, v, yawOf } from '../math.ts';
import { at as point, Kit, level } from '../../levels/kit.ts';

const them = (s: GuardedSim) => s.guardians.all[0] as Malebranche, still = (): Input => ({ ...NO_INPUT });
const ID = 'malebranche', path = them(new GuardedSim(arena)).track;
/** Play with the bot, or with `o.with` once it returns an input, until `f` holds. */
function drive(f: (s: GuardedSim) => boolean, o: { seed?: number; skill?: number; limit?: number; with?: (s: GuardedSim, m: Malebranche) => Input | null; each?: (s: GuardedSim, m: Malebranche) => void } = {}) {
  const pr: Profile = { skill: o.skill ?? 1, aggression: 1 }, s = new GuardedSim(arena, o.seed ?? 1), bot = new GuardianBot(s, pr, 1), cues: string[] = [];
  while (!f(s) && s.time < (o.limit ?? 200) && !s.done) { if (s.cutscene) s.endCutscene(); const b = bot.think(); s.step(o.with?.(s, them(s)) ?? b); for (const e of s.guardians.events) cues.push(e.what); o.each?.(s, them(s)); }
  return { s, m: them(s), cues, ok: f(s) };
}
const at = (state: string) => (s: GuardedSim) => them(s).state === state;

describe('the ground', () => it('is what the contract promises', () => { expect(CHASE).toBeGreaterThanOrEqual(180); expect(path.cum[arena.guardians![0].kind === 'malebranche' ? arena.guardians![0].betray : 0]).toBeGreaterThanOrEqual(40); }));

describe('by the bot', () => {
  it('expert wins 20 of 20 with at most 2 deaths', () => { for (let i = 1; i <= 20; i++) { const t = trial(arena, i); expect(t.ok, `seed ${i}: ${t.why}`).toBe(true); expect(t.deaths).toBeLessThanOrEqual(2); } });
  it('novice wins at least 8 of 10, and suffers for it', () => { const r = Array.from({ length: 10 }, (_, i) => trial(arena, i + 1, NOVICE)); expect(r.filter(t => t.ok).length).toBeGreaterThanOrEqual(8); expect(r.reduce((a, t) => a + t.hurts, 0)).toBeGreaterThan(20); });
  it('replays to the same world', () => {
    const log: Input[] = [], a = trial(arena, 5, NOVICE, 600, undefined, (_, i) => log.push({ ...i })); let n = 0; const b = trial(arena, 5, NOVICE, 600, () => log[n++] ?? still()); expect(b.hash).toBe(a.hash);
  });
});
describe('by the wrong act', () => {
  it('striking for two minutes never wins', () => { let n = 0; const t = trial(arena, 2, EXPERT, 120, s => { const d = them(s).devils.map(d => ({ d, q: hdist(d.p, s.player.p) })).sort((a, b) => a.q - b.q)[0], q = d.q || 1; return { ...still(), mx: (d.d.p.x - s.player.p.x) / q, mz: (d.d.p.z - s.player.p.z) / q, attack: n++ % 24 < 2 }; }); expect(t.ok).toBe(false); });
  it('striking and walking on never gets past the chase unhurt', () => { const r = drive(s => s.deaths > 0 || them(s).won, { with: (s, m) => m.state === 'chase' ? { ...still(), attack: s.tick % 24 < 2 } : null }); expect(r.s.deaths).toBeGreaterThan(0); });
  it('standing still never wins', () => { const t = trial(arena, 3, EXPERT, 120, still); expect(t.ok).toBe(false); });
  it('running about on the ledge never wins, however long', () => { const r = drive(s => them(s).won, { limit: 100, with: (s, m) => m.state === 'bank' ? { ...still(), mx: Math.sin(s.time * 3), mz: Math.cos(s.time * 3) } : null }); expect(r.m.won).toBe(false); });
});
describe('the false escort', () => {
  it('never touches one who keeps his nerve', () => { let near = 9; const r = drive(at('signal'), { each: (s, m) => { for (const d of m.devils) if (d.act === 'jab' && d.aim && d.t > 1) near = Math.min(near, Math.hypot(d.aim.x - s.player.p.x, d.aim.z - s.player.p.z)); } }); expect(r.s.player.hp).toBe(100); expect(r.m.suspicion).toBeLessThan(0.1); expect(near).toBeLessThan(0.7); expect(near).toBeGreaterThan(0.4); });
  it('turns early on one who strikes, or runs', () => {
    const calm = drive(at('signal')), blow = drive(at('signal'), { with: s => s.time > 6 ? { ...still(), attack: s.tick % 40 < 2 } : null }), run = drive(at('signal'), { with: (s, m) => { const q = path.at(m.s + 3), d = hdist(q, s.player.p); return { ...still(), mx: (q.x - s.player.p.x) / d, mz: (q.z - s.player.p.z) / d, sprint: true }; } });
    expect(calm.s.time).toBeGreaterThan(20); expect(blow.s.time).toBeLessThan(calm.s.time - 8); expect(run.s.time).toBeLessThan(calm.s.time - 8); expect(blow.s.fired.has(`${ID}.betrayed`)).toBe(true);
  });
  it('shows on sense what it is about to do', () => { const r = drive((s) => them(s).s > path.cum[4] - 4); expect(r.m.sensing).toBe(true); expect(r.m.omen).toBeGreaterThan(0.5); expect(r.m.devils.filter(d => d.tongue > 0.3).length).toBeGreaterThan(5); });
});
describe('the chase', () => {
  it('stays just behind a clean runner and catches a walker', () => {
    const gaps: number[] = []; const clean = drive(at('bank'), { each: (_, m) => { if (m.state === 'chase' && m.t > 8) gaps.push(m.gap); } }); expect(clean.cues).not.toContain('caught'); expect(Math.max(...gaps)).toBeLessThan(14); expect(Math.min(...gaps)).toBeGreaterThan(2);
    const slow = drive(s => s.player.hp < 100 && them(s).state === 'chase', { with: (s, m) => { if (m.state !== 'chase') return null; const q = path.at(m.s + 3), d = hdist(q, s.player.p); return { ...still(), mx: (q.x - s.player.p.x) / d, mz: (q.z - s.player.p.z) / d }; } }); expect(slow.ok).toBe(true);
  });
  it('gives every blow at least 0.7 s of warning, and no single one kills', () => {
    for (let i = 1; i <= 8; i++) { let hp = 100, worst = 0; const tell = new Map<object, number>(); drive(s => them(s).won, { seed: i, skill: 0.2, each: (s, m) => {
      if (s.player.hp < hp - 1 && s.player.state !== 'dead') worst = Math.max(worst, hp - s.player.hp); hp = s.player.hp; for (const e of s.events) if (e.t === 'warn') expect(e.dur).toBeGreaterThanOrEqual(0.7);
      for (const b of m.beats) if (b.state === 'tell') tell.set(b, b.t); else if (b.state === 'live') expect(tell.get(b)!).toBeGreaterThan(0.7);
    } }); expect(worst).toBeLessThan(60); }
  });
  it('leaves a way past: no devil is ever solid', () => expect(them(new GuardedSim(arena)).solids).toHaveLength(0));
  it('lets a dodge between two set them on each other, and drops the last pair in the pitch', () => { const r = drive(at('bank')); expect(r.cues.filter(c => c === 'clash').length).toBeGreaterThanOrEqual(2); expect(r.s.fired.has(`${ID}.grappled`)).toBe(true); expect(r.m.devils.filter(d => d.out).map(d => d.name)).toEqual(expect.arrayContaining(['Alichino', 'Calcabrina'])); });
  it('hooks a fallen player out of the pitch, once, if he has the strength', () => {
    const r = drive(s => them(s).state === 'bank' || s.deaths > 0, { with: (s, m) => { if (m.state !== 'chase' || m.s < 70 || m.s > 76 || s.player.hp < 100) return null; const d = m.track.dir(m.s); return { ...still(), mx: -d.z, mz: d.x, jump: s.tick % 20 < 2, sprint: true }; } });
    expect(r.cues).toContain('hoist'); expect(r.cues).toContain('thrown'); expect(r.s.deaths).toBe(0); expect(r.m.state).toBe('bank');
  });
  it('takes up again after a death with a fair start, and what fell stays fallen', () => {
    let killed = false, lead = 0, was = 0; const r = drive(s => s.done, { each: (s, m) => { if (!killed && s.fired.has(`${ID}.grappled`) && m.state === 'chase') { killed = true; (s as unknown as { kill(): void }).kill(); } if (killed && !lead && s.events.some(e => e.t === 'respawn')) { lead = m.gap; was = m.devils.filter(d => d.out).length; expect(m.state).toBe('chase'); } } });
    expect(killed).toBe(true); expect(lead).toBeGreaterThan(10); expect(was).toBeGreaterThanOrEqual(2); expect(r.s.deaths).toBe(1); expect(r.m.won).toBe(true);
  });
});
describe('the bank', () => {
  const ways: [string, (s: GuardedSim) => Input][] = [['standing still', still], ['letting go', s => ({ ...still(), mx: 0.2, interact: s.tick % 20 < 2 })], ['leaping without him', s => { const f = arena.guardians![0].kind === 'malebranche' ? arena.guardians![0].foot : s.player.p, y = yawOf(f.x - s.player.p.x, f.z - s.player.p.z); return { ...still(), mx: -Math.sin(y), mz: -Math.cos(y), sprint: true, jump: s.tick % 20 < 2 }; }]];
  it.each(ways)('%s ends in his arms and at the foot, unhurt', (_, act) => {
    let top = 0, hp = 0; const r = drive(s => them(s).won, { with: (s, m) => m.state === 'bank' ? act(s) : null, each: (s, m) => { if (m.state === 'slide') { if (!hp) hp = s.player.hp; top = Math.max(top, m.t); } } });
    const g = arena.guardians![0]; if (g.kind !== 'malebranche') throw 0; expect(r.ok).toBe(true); expect(top).toBeGreaterThan(2.8); for (let i = 0; i < 10; i++) r.s.step(still()); expect(hdist(r.s.player.p, g.foot)).toBeLessThan(0.3); expect(r.s.player.p.y).toBeCloseTo(g.foot.y, 1); expect(r.s.player.state).toBe('ground'); expect(r.s.player.hp).toBeGreaterThanOrEqual(hp);
  });
  it('halts the ten at the rim', () => { const r = drive(s => them(s).won), y = r.s.level.guardians![0].kind === 'malebranche' ? path.pts[path.pts.length - 1].y : 0; for (let i = 0; i < 300; i++) r.s.step(still()); for (const d of r.m.devils) if (!d.out) expect(d.p.y).toBeGreaterThan(y - 1); });
});
describe('what a hostile player tried', () => {
  const back = (s: GuardedSim, m: Malebranche): Input => { const q = path.at(Math.max(0, m.s - 3)), d = hdist(q, s.player.p) || 1; return { ...still(), mx: (q.x - s.player.p.x) / d, mz: (q.z - s.player.p.z) / d, sprint: m.state !== 'escort' }; };
  it('pacing backward does not keep the truce for ever', () => { const r = drive(at('signal'), { limit: 90, with: (s, m) => m.state === 'escort' ? back(s, m) : null }); expect(r.ok).toBe(true); });
  it('the ring on the bank cannot be run back through', () => { let far = 0; const r = drive(s => s.deaths > 0, { limit: 120, with: (s, m) => m.state === 'bank' ? back(s, m) : null, each: (s, m) => { if (m.state === 'bank') far = Math.max(far, m.track.len - m.s); } }); expect(r.ok).toBe(true); expect(r.cues).toContain('hoist'); expect(far).toBeLessThan(8); });
  it('no hooks land twice in one breath', () => { let last = -9, hp = 100, least = 9; for (let i = 1; i <= 12; i++) { last = -9; hp = 100; drive(s => them(s).state === 'bank', { seed: i, skill: 0.3, each: s => { if (s.events.some(e => e.t === 'hurt') && s.player.hp < hp) { least = Math.min(least, s.time - last); last = s.time; } hp = s.player.hp; } }); } expect(least).toBeGreaterThan(0.6); });
  it.each([150, 350])('%i m of plain dike with corners and no cliff is won, with no dead stretch', len => {
    const k = new Kit(), pts = [point(0, 0, 8)]; let x = 0, z = 8, yaw = 0; const go = (l: number, w: number) => { const f = { x: -Math.sin(yaw), z: -Math.cos(yaw) }; k.slab(x + f.x * l / 2, 0, z + f.z * l / 2, w, l + w * 0.8, 26, { yaw }); x += f.x * l; z += f.z * l; pts.push(point(x, 0, z)); };
    for (let i = 0; i < 4; i++) go(11.5, 6); for (let d = 0, n = 0; d < len - 3; d += 12, n++) { if (n && n % 3 === 0) yaw = yaw ? 0 : 0.6; go(Math.min(12, len - d), 4); } yaw = 0; z -= 3; const c = point(x, 0, z), foot = point(x, -20, z - 21); pts.push(c); k.slab(x, 0, z, 7, 7, 24); k.slab(x, -20, z - 31, 60, 38, 2); k.go('run', 0, 0, 8, 1.4); k.go('run', x, -20, z - 21, 1.6); k.go('run', x, -20, z - 28);
    const l = level(k, { id: 'plain', title: '', canto: '', mood: arena.mood, spawn: point(0, 0, 10), yaw: 0, killY: -45, guardians: [{ kind: 'malebranche', id: ID, path: pts, betray: 4, ledge: { c: point(x, 1, z), h: v(3.4, 3, 3.4) }, foot }], triggers: [{ id: 'run', after: `${ID}.betrayed`, actions: [{ do: 'checkpoint' }] }, { id: 'end', after: `${ID}.won`, zone: { c: point(x, -19, z - 28), h: v(6, 4, 6) }, actions: [{ do: 'next', level: 'gym' }] }] });
    let laid: number[] = []; const t = trial(l, 2, EXPERT, 200, undefined, s => { if (!laid.length) laid = them(s).beats.map(b => b.s); }); expect(t.ok).toBe(true); expect(t.deaths).toBe(0); expect(laid.length).toBeGreaterThanOrEqual(len > 300 ? 14 : 10);
    // The one long breath is after the two have been set on each other.
    expect(laid.slice(1).map((s, i) => s - laid[i]).filter(d => d > 31).length).toBeLessThanOrEqual(1);
  });
});
