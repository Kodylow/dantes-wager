import { describe, expect, it } from 'vitest';
import type { Input, Level, V3 } from '../types.ts';
import { NO_INPUT } from '../types.ts';
import { angDiff, yawOf } from '../math.ts';
import { ARENAS } from './arenas.ts';
import { GuardedSim } from './index.ts';
import type { Nimrod, Phase } from './nimrod.ts';
import { K, RIDES } from './nimrod.ts';
import { elbowOf, FLAGS, HANDS, KEPT, N, RAMP, shoulderOf, STRIDE, toppled, wristOf } from './nimrod/plan.ts';
import { GuardianBot, trial } from './trial.ts';

const L = ARENAS.nimrod, of = (s: GuardedSim) => s.guardians.all[0] as Nimrod;
/** Bot-plays until something holds. */
const until = (f: (g: Nimrod, s: GuardedSim) => boolean, seed = 2, l: Level = L) => { const s = new GuardedSim(l, seed), b = new GuardianBot(s, undefined, seed); let k = 0; while (!f(of(s), s) && k++ < 60 * 240 && !s.done) s.step(b.think()); return { s, g: of(s), b }; };
const run = (s: GuardedSim, secs: number, i: Partial<Input> = {}) => { for (let k = 0; k < secs * 60; k++) s.step({ ...NO_INPUT, ...i }); };

describe('Nimrod', () => {
  it('is beaten by the expert on every seed', () => { let deaths = 0; for (let i = 1; i <= 20; i++) { const r = trial(L, i); expect(r.ok, JSON.stringify(r)).toBe(true); deaths += r.deaths; } expect(deaths / 20).toBeLessThan(1.5); }, 120000);
  it('is beaten by most novices, who die on the way', () => { let n = 0; for (let i = 1; i <= 10; i++) n += +trial(L, i, { skill: 0.45, aggression: 0.6 }).ok; expect(n).toBeGreaterThanOrEqual(8); }, 120000);
  it('replays exactly', () => expect(trial(L, 3).hash).toBe(trial(L, 3).hash), 60000);
  it('kills whoever stands and whoever only swings', () => { for (const i of [{}, { attack: true }] as Partial<Input>[]) { const { s, g } = until(g => g.phase === 'hunt'); let k = 0; for (let t = 0; t < 60 * 60 && !s.deaths; t++) s.step({ ...NO_INPUT, ...(i.attack ? { attack: k++ % 20 < 3 } : {}) }); expect(s.deaths, JSON.stringify(i)).toBeGreaterThan(0); expect(g.phase).toBe('hunt'); } });
  it('goes through the whole fight in order and leaves its marks on him', () => {
    const seen: Phase[] = []; const { g } = until(g => { if (seen.at(-1) !== g.phase) seen.push(g.phase); return g.won; }); expect(seen).toEqual(['sleep', 'rise', 'hunt', 'heaven', 'babel', 'horn', 'won']);
    expect(g.severed).toBe(true); for (const [id, k] of Object.entries(g.wounds)) expect(k, id).toBe(1);
  });
  it('breaks the floor, but never all of it', () => { const { g } = until(g => g.phase === 'babel'); expect([...g.flags.values()].filter(f => f.k > 0).length).toBeGreaterThan(3); for (const id of KEPT) expect(g.flags.get(id)!.k).toBeLessThan(2); expect(FLAGS.length).toBe(24); });
  it('crushes his own people with his fists', () => { let crushed = 0; until((g, s) => { if (g.phase === 'hunt' && s.events.some(e => e.t === 'kill' || e.t === 'slam')) crushed++; return g.phase === 'heaven'; }); expect(crushed).toBeGreaterThan(0); });
  it('throws off whoever hesitates on the body, and keeps what was torn', () => {
    const { s, g } = until(g => g.ride?.id === 'flay' && g.ride.step === 2); expect(g.wounds.wristL + g.wounds.wristR).toBeGreaterThan(0); run(s, K.answer + 0.3); expect(g.ride).toBeNull(); expect(s.player.hp).toBeGreaterThan(0); expect(Math.max(g.cuts.L, g.cuts.R)).toBeGreaterThan(0); run(s, 0.5); expect(s.player.p.y).toBeGreaterThan(-1);
  });
  it('leaves nobody inside a hand that lies down on a dodge', () => {
    for (const mark of ['stuck', 'pinned'] as const) for (let k = 0; k < 24; k++) {
      const { s, g } = until(g => g.act?.mark === mark && g.act.t === 0, 1 + k % 3), P = s.player, l = g.frame[g.act!.hand], r = 0.4 + k % 4 * 1.1, w = g.world({ x: l.p.x + Math.cos(k * 0.8) * r, y: 0.05, z: l.p.z + Math.sin(k * 0.8) * r });
      P.p = w; P.state = 'dodge'; run(s, 0.6); if ((P.state as string) === 'dead') continue; const q = P.p; expect(s.world.blocked(q.x, q.y + 0.5, q.z, 0.1, 1), `${mark} ${k}: ${q.x}, ${q.y}, ${q.z}`).toBe(false);
    }
  }, 60000);
  it('shakes the court when Ephialtes shakes himself: heard first, then stones, and a man who runs is not under them', () => {
    const at: number[] = [], { s, g } = until((g, s) => { for (const e of s.guardians.events) if (e.what === 'shake') at.push(s.time); return !!g.shake && g.phase === 'hunt'; }); expect(at.length).toBe(1); expect(g.act).toBeNull(); const k = g.shake!; expect(k.stones[0].land).toBeGreaterThan(1.5); expect(k.stones.length).toBeGreaterThan(1);
    // Whoever stands still under it is hit; whoever has gone four metres by then is not.
    for (const stay of [true, false]) { const { s, g } = until(g => !!g.shake), q = g.shake!, hp = s.player.hp, p = g.world({ ...q.stones[0].p }); let hit = false; for (let i = 0; i < 60 * (q.stones[0].land + 0.1); i++) { s.player.p = stay ? { ...p } : { x: p.x + 3.4, y: p.y, z: p.z }; const was = s.player.hp; s.step(NO_INPUT); if (s.guardians.events.some(e => e.what === 'rubble')) hit ||= s.player.hp < was; } expect(hit, stay ? 'stood' : 'ran').toBe(stay); void hp; }
    void s;
  });
  it('never shakes him off an arm, nor under a blow that has begun', () => { let began = 0; until((g, s) => { if (s.guardians.events.some(e => e.what === 'shake')) { began++; expect(g.act).toBeNull(); expect(g.ride).toBeNull(); } return g.phase === 'babel'; }); expect(began).toBeGreaterThan(1); });
  it('closes the floors again that were broken through on the way up: Hell is for ever', () => { const { s, g } = until(g => g.phase === 'babel'); const broken = [...g.flags.values()].filter(f => f.k >= 2).length; expect(broken).toBeGreaterThan(0); let closed = 0; const b = new GuardianBot(s, undefined, 2); for (let k = 0; k < 60 * 12 && g.phase === 'babel'; k++) { s.step(b.think()); closed += s.guardians.events.filter(e => e.what === 'flag-closes').length; } expect(closed).toBe(broken); expect([...g.flags.values()].every(f => f.k < 2)).toBe(true); });
  it('gives back the foot of the tower to whoever falls from it', () => { const { s, g } = until(g => g.phase === 'babel' && g.pt > 9); s.player.p = { x: 60, y: 10, z: 0 }; s.player.state = 'air'; run(s, 6); expect(s.deaths).toBeGreaterThan(0); expect(g.phase).toBe('babel'); expect(s.player.hp).toBeGreaterThan(0); });
  it('builds a ramp a runner can climb', () => { for (let i = 1; i < RAMP.length; i++) expect(RAMP[i].p.y - RAMP[i - 1].p.y).toBeLessThan(0.45); let w = 0; for (const s of RAMP) { w = s.gap ? w + 1 : 0; expect(w * STRIDE).toBeLessThan(6); } });
  it('keeps his arms joined to him', () => { until(g => { for (const h of HANDS) { const a = shoulderOf(g.frame, h), e = elbowOf(g.frame, h), w = wristOf(g.frame[h]), d = (p: typeof a, q: typeof a) => Math.hypot(p.x - q.x, p.y - q.y, p.z - q.z); for (const n of [d(a, e) / N.size.upper, d(e, w) / N.size.fore]) { expect(n).toBeGreaterThan(0.9); expect(n, `${g.phase} ${g.act?.kind} ${h}`).toBeLessThan(1.75); } } return g.won; }); });
  it('fights the same wherever the level puts him', () => {
    const yaw = Math.PI / 2, turn = (p: { x: number; y: number; z: number }) => ({ x: p.z + 300, y: p.y + 5, z: -p.x - 40 }), z = (q: { c: { x: number; y: number; z: number }; h: { x: number; y: number; z: number } }) => ({ c: turn(q.c), h: { x: q.h.z, y: q.h.y, z: q.h.x } });
    const l: Level = { ...L, killY: L.killY + 5, spawn: turn(L.spawn), yaw: L.yaw + yaw, solids: L.solids.map(s => ({ ...s, c: turn(s.c), yaw: s.yaw + yaw })), enemies: L.enemies.map(e => ({ ...e, p: turn(e.p), yaw: e.yaw + yaw })), route: L.route.map(r => ({ ...r, p: turn(r.p) })), triggers: L.triggers.map(t => t.zone ? { ...t, zone: z(t.zone) } : t), guardians: [{ kind: 'nimrod', id: 'nimrod', wake: 'margin', p: turn({ x: 0, y: 0, z: 0 }), yaw }] };
    const r = trial(l, 1); expect(r.ok, JSON.stringify(r)).toBe(true);
  });
  it('shows every blow he has', () => { const seen = new Set<string>(); until(g => { if (g.act) seen.add(g.act.kind + (g.act.dir === -1 ? '-back' : '')); if (g.hornState === 'slap') seen.add('slap'); if (g.ride?.swat != null) seen.add('swat'); return g.won; }); for (const k of ['slam', 'sweep', 'sweep-back', 'grab', 'gale', 'cast', 'spout', 'punch', 'slap', 'swat']) expect(seen, k).toContain(k); });
  it('gives back the last wall cut through to whoever falls above it, as often as he falls', () => {
    for (const [past, wall] of [[45, 30], [64, 60]]) {
      const { s, g } = until(g => g.phase === 'babel' && (g as unknown as { best: number }).best > past);
      for (let n = 0; n < 3; n++) {
        const d = s.deaths; s.player.p = { x: 60, y: 10, z: 0 }; s.player.state = 'air'; for (let k = 0; k < 360 && s.deaths === d; k++) s.step(NO_INPUT); expect(s.deaths).toBe(d + 1);
        run(s, 3.5); expect(s.deaths).toBe(d + 1); expect(s.player.state).toBe('ground'); expect(g.mine(s.player.p).y).toBeGreaterThan(RAMP[wall].p.y - 0.5);
      }
    }
  });
  it('leaves nobody standing safely in the wreck of the ramp', () => { const { s, g } = until(g => g.phase === 'babel'); for (let k = 0; k < 60 * 20 && !s.deaths; k++) s.step(NO_INPUT); expect(s.deaths).toBeGreaterThan(0); expect(g.phase).toBe('babel'); });
  it('does not let the crown be a refuge', () => { const { s, g } = until(g => g.phase === 'horn'); let k = 0; for (; k < 60 * 80 && !s.deaths; k++) s.step(NO_INPUT); expect(s.deaths).toBeGreaterThan(0); run(s, 3); expect(g.phase).toBe('horn'); expect(s.player.p.y).toBeGreaterThan(30); });
  it('leaves nobody wedged in the stone when a hand comes down on him', () => {
    const { s } = until(g => g.phase === 'heaven'), P = s.player, inside = () => s.world.blocked(P.p.x, 0.6, P.p.z, 0.1, 1); s.step(NO_INPUT); P.p = { x: 11.36, y: 0, z: 31.58 }; P.state = 'ground'; P.move = null; expect(inside()).toBe(true);
    s.step(NO_INPUT); expect(inside()).toBe(false); expect(s.world.ground(P.p.x, P.p.z, 0.5)).toBeTruthy();
  });
  it('knocks whoever perches on an arrow off it', () => { const { s, g } = until(g => g.phase === 'heaven' && g.shafts.some(q => q.down)); let safe = 0; for (let k = 0; k < 60 * 40; k++) { const q = g.shafts.find(q => q.down); if (q && k % 60 === 0) s.player.p = { x: q.p.x, y: 9, z: q.p.z }; const hp = s.player.hp; s.step(NO_INPUT); if (s.player.hp < hp) break; safe++; } expect(safe).toBeLessThan(60 * 39); });
  it('lets nobody wait him out on the far bank', () => { const { s, g } = until(g => g.phase === 'heaven'); for (let k = 0; k < 60 * 40 && !s.deaths; k++) { if (s.player.p.z < 53) s.player.p = { x: 3.8, y: 0, z: 54 }; s.step(NO_INPUT); expect(g.shafts.every(q => !q.down || q.p.z <= 47)).toBe(true); } expect(s.deaths).toBeGreaterThan(0); });
  it('never lets the picture go grey with him in it', () => { let dull = 0; until((g, s) => { if (g.phase !== 'sleep' && !g.won && s.band === 'sullen') dull++; return g.won; }); expect(dull).toBeLessThan(3); });
  it('lets nobody climb an arrow that is no longer there, live on top of one, or fight from the back of the pinned hand', () => {
    for (const seed of [1, 2, 3, 8, 11, 17]) { const s = new GuardedSim(L, seed), b = new GuardianBot(s, undefined, seed), g = of(s); let up = 0, over = 0, high = 0;
      while (!s.done && s.time < 500 && g.phase !== 'babel') { s.step(b.think()); const P = s.player.p.y; if (g.ride || g.phase !== 'hunt' && g.phase !== 'heaven' || g.tumble || g.act?.mark === 'held') { up = over = 0; continue; } high = Math.max(high, P); up = P < 3 ? 0 : P > 8.8 && ['ground', 'attack', 'guard', 'parry'].includes(s.player.state) ? up + 1 / 60 : up; over = P > 3.2 && g.act?.mark === 'pinned' && s.player.state === 'attack' ? over + 1 / 60 : 0; expect(up, `${seed} on an arrow at ${s.time.toFixed(1)}`).toBeLessThan(3); expect(over, `${seed} on the hand at ${s.time.toFixed(1)}`).toBeLessThan(0.8); }
      expect(high, `${seed}`).toBeLessThan(12.5); }
  }, 60000);
  it('asks for a button in every ride', () => { for (const r of Object.values(RIDES)) expect(r.some(b => b.ask)).toBe(true); });
  it('is one take: no cut, no leap and no spin of the lens, and nobody moved farther in a tick than he could go', () => {
    const far = (a: V3, b: V3) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z); for (const [seed, who] of [[1, undefined], [2, undefined], [3, undefined], [4, { skill: 0.45, aggression: 0.6 }]] as const) {
      const s = new GuardedSim(L, seed), b = new GuardianBot(s, who, seed), g = of(s); let was: { eye: V3; at: V3; d: V3 } | null = null, shots = 0, handed = 0;
      while (!s.done && s.time < 500) {
        s.step(b.think()); if (s.events.some(e => e.t === 'respawn') || s.player.state === 'dead') { was = null; continue; } const c = s.guardians.camera?.shot, d = { ...g.mine(s.player.p) }, at = `${seed} ${s.time.toFixed(2)} ${g.phase} ${g.ride?.id ?? g.act?.mark ?? ''}${g.ride?.step ?? ''}`; if (g.ride) { expect(c, at).toBeDefined(); expect(c!.rider, at).toBe(true); } if (!c) { was = null; handed++; continue; } shots++; expect(c.cut, at).toBe(0);
        if (was) { expect(far(was.eye, c.eye) - far(was.d, d), at).toBeLessThan(1.5); const turn = angDiff(yawOf(c.at.x - c.eye.x, c.at.z - c.eye.z), yawOf(was.at.x - was.eye.x, was.at.z - was.eye.z)); expect(Math.abs(turn), at).toBeLessThan(0.16); expect(far(was.d, d), at).toBeLessThan(0.66); } was = { eye: { ...c.eye }, at: { ...c.at }, d };
      }
      expect(shots).toBeGreaterThan(1800); expect(handed).toBeGreaterThan(1000);
    }
  }, 60000);
  it('lets nobody stand still on him, also while a button is asked for', () => {
    for (const id of ['flay', 'pierce', 'pendent', 'strap', 'ruin'] as const) for (let step = 0; step < RIDES[id].length; step++) {
      const { s, g } = until(g => g.ride?.id === id && g.ride.step === step), P: V3[] = [{ ...s.player.p }]; for (let k = 0; k < 24 && g.ride?.id === id && g.ride.step === step; k++) { s.step(NO_INPUT); P.push({ ...s.player.p }); }
      const way = P.slice(1).reduce((n, a, i) => n + Math.hypot(a.x - P[i].x, a.y - P[i].y, a.z - P[i].z), 0); expect(P.length, `${id}${step}`).toBeGreaterThan(20); expect(way, `${id}${step}`).toBeGreaterThan(0.18);
    }
  }, 60000);
  it('dies in one movement of 12 to 20 seconds, from the breaking of the tower to the ring in Dante\u2019s hand', () => {
    for (const seed of [1, 2, 3]) {
      const { s, g, b } = until(g => g.ride?.id === 'pendent', seed), t0 = s.time, seen: string[] = []; let ring = 0, rides = 0; expect(g.topple).toBe(0); expect(g.trophy).toBe(false);
      while (!g.won && s.time - t0 < 30) { s.step(b.think()); if (g.ride) rides++; for (const e of s.guardians.events) if (/^(pendent|strap|ruin)-(?!heave|mount)|^(ring|raft|won)$/.test(e.what)) seen.push(e.what); if (g.trophy && !ring) { ring = s.time - t0; expect(g.won).toBe(false); expect(g.mine(s.player.p).y).toBeGreaterThan(12); } }
      const all = s.time - t0; expect(g.won).toBe(true); expect(all).toBeGreaterThan(12); expect(all).toBeLessThan(20); expect(rides / 60, 'nothing between the rides').toBeGreaterThan(all - 0.1); expect(all - ring).toBeGreaterThan(3); expect(g.trophy).toBe(true); expect(s.fired.has('nimrod.won')).toBe(true);
      expect(seen.join(' ')).toMatch(/^pendent-break pendent-slide pendent-leap strap-cut strap-cut strap-part strap-parts ruin-swing ruin-turn ruin-breath ruin-burst ring ruin-fall raft ruin-rest( won)?$/);
    }
  });
  it('goes on falling with whoever will not leap, cut or haul, and makes him pay for it', () => {
    const { s, g } = until(g => g.ride?.id === 'pendent' && g.ride.step === 2), was = s.deaths; let hp = s.player.hp; run(s, K.answer + 0.2); expect(s.player.hp).toBeLessThan(hp); expect(g.ride?.go).toBe(true); run(s, 1.8); expect(g.ride?.id).toBe('strap'); hp = s.player.hp; run(s, K.answer + 0.2); expect(s.player.hp).toBeLessThan(hp);
    for (let k = 0; k < 60 * 30 && s.deaths === was; k++) s.step(NO_INPUT); expect(s.deaths).toBe(was + 1); run(s, 3); expect(g.phase).toBe('horn'); expect(g.topple).toBe(-1); expect(g.trophy).toBe(false); expect(g.ride).toBeNull();
  });
  it('throws the tower over as one stone, away from him', () => { const a = { x: 20, y: 33, z: 14 }, b = { x: -20, y: 24, z: 9 }, d = (p: V3, q: V3) => Math.hypot(p.x - q.x, p.y - q.y, p.z - q.z), w = d(a, b); for (const t of [0.5, 2, 3, 4]) expect(d(toppled(a, t), toppled(b, t))).toBeCloseTo(w, 6); expect(toppled(a, 0)).toEqual(a); expect(toppled(a, 3).y).toBeLessThan(a.y); expect(Math.hypot(toppled(a, 3).x, toppled(a, 3).z)).toBeGreaterThan(Math.hypot(a.x, a.z)); });
});
