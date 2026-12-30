import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { Vector3 } from 'three/webgpu';
import type { Input, Level, V3 } from '../types.ts';
import { NO_INPUT } from '../types.ts';
import { angDiff, hdist, yawOf } from '../math.ts';
import { lint } from '../lint.ts';
import { Rail } from '../../render/camera.ts';
import { ARENAS } from './arenas.ts';
import { GuardedSim } from './index.ts';
import type { Cacus, Phase } from './cacus.ts';
import { K, RIDES } from './cacus.ts';
import { A, COUNT, fall, floorAt, LEGS, PILLARS, SAID, stride, WOUNDS } from './cacus/plan.ts';
import { GuardianBot, trial } from './trial.ts';

const L = ARENAS.cacus, of = (s: GuardedSim) => s.guardians.all[0] as Cacus, FIGHT = ['road', 'blade', 'cave', 'roof'] as const, novice = { skill: 0.45, aggression: 0.6 };
/** Bot-plays until something holds. */
const until = (f: (g: Cacus, s: GuardedSim) => boolean, seed = 2, l: Level = L) => { const s = new GuardedSim(l, seed), b = new GuardianBot(s, undefined, seed); let k = 0; while (!f(of(s), s) && k++ < 60 * 300 && !s.done) s.step(b.think()); return { s, g: of(s), b }; };
const run = (s: GuardedSim, secs: number, i: Partial<Input> = {}) => { for (let k = 0; k < secs * 60; k++) s.step({ ...NO_INPUT, ...i }); };
const far = (a: V3, b: V3) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

describe('Cacus', () => {
  it('is a sound level', () => expect(lint(L)).toEqual([]));
  it('is beaten by the expert on every seed, in three minutes or so', () => { let deaths = 0, time = 0; for (let i = 1; i <= 20; i++) { const r = trial(L, i); expect(r.ok, JSON.stringify(r)).toBe(true); deaths += r.deaths; time += r.time; } expect(deaths / 20).toBeLessThan(1.5); expect(time / 20).toBeGreaterThan(165); expect(time / 20).toBeLessThan(240); }, 180000);
  it('is beaten by most novices, who die on the way', () => { let n = 0, deaths = 0; for (let i = 1; i <= 10; i++) { const r = trial(L, i, novice); n += +r.ok; deaths += r.deaths; } expect(n).toBeGreaterThanOrEqual(8); expect(deaths).toBeGreaterThan(5); }, 180000);
  it('replays exactly', () => expect(trial(L, 3).hash).toBe(trial(L, 3).hash), 60000);
  // Three ways to lose him, and each of them loses.
  const ways: Record<string, (g: Cacus, P: V3, k: number, t: number) => Partial<Input>> = {
    'only stands': () => ({}), 'only swings': (_g, _P, k) => ({ attack: k % 20 < 3 }), 'swings and closes': (g, P, k) => { const q = g.mine(P), d = hdist(g.p, q) || 1; return { attack: k % 20 < 3, mx: (g.p.x - q.x) / d, mz: (g.p.z - q.z) / d }; },
    'only runs': (g, P, _k, t) => { const q = g.mine(P); if (g.tip >= 1) { const a = Math.atan2(q.x, q.z - 46) + 0.5, x = Math.sin(a) * 14 - q.x, z = 46 + Math.cos(a) * 14 - q.z, l = Math.hypot(x, z) || 1; return { mx: x / l, mz: z / l, sprint: true }; } return { mx: Math.sin(t * 0.9) * 0.5, mz: Math.floor(t / 11) % 2 ? 1 : -1, sprint: true }; },
  };
  for (const phase of FIGHT) for (const [how, f] of Object.entries(ways)) it(`${phase}: kills whoever ${how}`, () => {
    for (const seed of [2, 3]) { const { s, g } = until(g => g.phase === phase && !g.ride && g.pt > 0.5, seed), t0 = s.time, d0 = s.deaths; let k = 0; while (s.time - t0 < 170 && s.deaths === d0 && !g.won && (g.phase === phase || phase === 'cave') && (!g.ride || g.ride.id === 'sky')) s.step({ ...NO_INPUT, ...f(g, s.player.p, k++, s.time) }); if (g.ride) run(s, 40); expect(s.deaths, `${phase} ${how} ${seed}: ${g.phase} ${g.ride?.id} after ${s.time - t0}`).toBeGreaterThan(d0); }
  }, 60000);
  it('goes through the whole fight in order, and leaves its marks on him, and the end takes them away', () => {
    const seen: Phase[] = [], rides: string[] = [], had = new Set<string>(); let pillars = 0, bare = false, sword = 0; const { g } = until(g => { if (seen.at(-1) !== g.phase) seen.push(g.phase); if (g.ride && rides.at(-1) !== g.ride.id) rides.push(g.ride.id); for (const w of WOUNDS) if (g.wounds[w] >= 1) had.add(w); pillars = Math.max(pillars, g.pillars.filter(t => t >= 0).length); bare ||= g.bare; if (g.lodged) sword++; return g.won; });
    expect(seen).toEqual(['sleep', ...FIGHT, 'won']); expect(rides).toEqual(['theft', 'tip', 'sky', 'back', 'end', 'after']); expect([...had].sort()).toEqual([...WOUNDS].sort()); expect(pillars).toBe(4); expect(bare).toBe(true); expect(g.bare).toBe(false); expect(sword).toBeGreaterThan(300); for (const w of WOUNDS) expect(g.wounds[w], w).toBe(0); expect(g.ash).toBe(0);
  });
  it('is counted: ten that he feels, each longer than the last, and then more that he does not', () => {
    const at: number[] = [], deaf: number[] = []; let tight = 0; const { g } = until((g, s) => { for (const e of s.guardians.events) { if (e.what === 'mace') { at.push(s.time); expect(e.k).toBe(at.length); expect(g.bound).toBeGreaterThanOrEqual(tight - 0.01); tight = g.bound; } if (e.what === 'unfelt') deaf.push(s.time); } return g.won; }); expect(at.length).toBe(COUNT); expect(deaf.length).toBeGreaterThan(4); expect(at[9] - at[8]).toBeGreaterThan(at[2] - at[1]); expect(deaf[0]).toBeGreaterThan(at[9]); expect(g.count).toBe(0);
  });
  it('tells every blow for more than half a second', () => {
    let blows = 0; for (const [p, seed] of [[undefined, 4], [novice, 4], [novice, 5]] as const) { const s = new GuardedSim(L, seed), b = new GuardianBot(s, p, seed), g = of(s); let since = 9, was: unknown = null, hit = false;
      while (!s.done && s.time < 400) { s.step(b.think()); since += 1 / 60; if (s.guardians.events.some(e => e.what.endsWith('-tell'))) since = 0; const a = g.act; if (a === was && a && a.hit && !hit && !['cry', 'pass', 'off', 'bolt'].includes(a.kind)) { blows++; expect(since, a.kind).toBeGreaterThan(0.5); } hit = !!a?.hit; was = a; } }
    expect(blows).toBeGreaterThan(25); for (const t of [K.pass.tell, K.spit.warn, K.rubble.warn, K.doom, K.rear.down]) expect(t).toBeGreaterThan(0.55);
  });
  it('seldom gives four seconds without a threat or an opening', () => {
    for (const seed of [1, 5, 9]) { let quiet = 0, long = 0; until((g, s) => { const a = g.act; if (!!g.ride || g.tender || g.won || g.phase === 'sleep' || !!a && !['come', 'walk', 'wheel'].includes(a.kind) || s.guardians.events.some(e => /^(spit|rubble)$/.test(e.what))) quiet = 0; else { quiet += 1 / 60; if (quiet > 4 && quiet - 1 / 60 <= 4) long++; } return g.won; }, seed); expect(long, `seed ${seed}`).toBeLessThan(3); }
  });
  it('steals the sword at the third deep cut, and fights with it, and gives it back only into his own shoulder', () => {
    const { s, g } = until(g => g.phase === 'road' && g.deep === 2), rode = () => g.ride?.id; expect(g.bare).toBe(false); const b = new GuardianBot(s, undefined, 2); while (!g.ride) s.step(b.think()); expect(rode()).toBe('theft'); expect(g.deep).toBe(3); while (g.ride) s.step(b.think()); expect(g.phase).toBe('blade'); expect(g.bare && g.armed).toBe(true); while (g.phase !== 'cave') s.step(b.think()); expect(g.blaze).toBeGreaterThan(0.9); while (!g.lodged) { expect(g.bare || rode() === 'end').toBe(true); s.step(b.think()); } expect(g.armed).toBe(false); expect(g.wounds.shoulder).toBe(1);
  });
  it('leaves prints in the cave that point where he came from', () => { let n = 0; until(g => { if (g.phase === 'cave' && g.act?.kind === 'lurk' && g.speed > 6 && g.prints.length > 6) { const q = g.prints.at(-1)!; if (q.t < 0.05) { n++; expect(Math.abs(angDiff(q.yaw, g.yaw))).toBeGreaterThan(2.9); } } return g.phase === 'roof'; }); expect(n).toBeGreaterThan(8); });
  it('goes on the feet of a horse: four beats and a leap at the gallop, never fewer than two feet down at a walk', () => {
    const down = (u: number, v: number) => LEGS.filter(l => { const f = fall(l, v, -1); return ((u - f.at) % 1 + 1) % 1 < f.duty; }).length, U = Array.from({ length: 200 }, (_, i) => i / 200); expect(Math.min(...U.map(u => down(u, 2)))).toBeGreaterThanOrEqual(2); const air = U.filter(u => down(u, 15) === 0).length / 200; expect(air).toBeGreaterThan(0.1); expect(air).toBeLessThan(0.35); expect(Math.max(...U.map(u => down(u, 15)))).toBeLessThanOrEqual(2);
    expect(new Set(LEGS.map(l => fall(l, 15, -1).at)).size).toBe(4); expect(stride(15)).toBeGreaterThan(10); expect(stride(15)).toBeLessThan(13.5); for (let v = 1; v < 15; v += 0.2) expect(stride(v + 0.2)).toBeGreaterThanOrEqual(stride(v));
  });
  it('lays a slope from the road into the cave that a man can walk', () => { for (let z = 0; z < A.cave.foot; z += 0.1) expect(floorAt(z, 1) - floorAt(z + 0.1, 1)).toBeLessThan(0.075); expect(floorAt(-5, 1)).toBeCloseTo(0); expect(floorAt(A.cave.to, 1)).toBeCloseTo(-A.cave.deep); });
  it('begins again the movement in which Dante dies', () => {
    for (const p of FIGHT) { const { s, g, b } = until(g => g.phase === p && g.pt > (p === 'roof' ? 1 : 5)); s.kill('blow'); run(s, 2.2); expect(g.phase).toBe(p); expect(g.bare).toBe(p !== 'road'); expect(s.player.hp).toBeGreaterThan(60); expect(g.mine(s.player.p).y).toBeCloseTo(p === 'road' || p === 'blade' ? 0 : -A.cave.deep, 0); let k = 0; while (!s.done && k++ < 60 * 300) s.step(b.think()); expect(s.done, p).toBe(true); }
  }, 60000);
  it('starts the road again for whoever dies on his back, and the cave for nobody', () => { const { s, g } = until(g => g.ride?.id === 'back' && g.ride.step === 5); s.kill('blow'); run(s, 2.2); expect(g.phase).toBe('roof'); expect(g.ride).toBeNull(); expect(g.scorched).toBe(0); });
  it('makes whoever does not hold on pay for it, and asks again', () => { const { s, g } = until(g => g.ride?.id === 'back' && g.ride.step === 3 && !g.ride.go), hp = s.player.hp; run(s, K.answer + 0.2); expect(s.player.hp).toBeLessThan(hp); expect(g.ride?.id).toBe('back'); expect(g.ride?.step).toBe(3); });
  it('asks for a hand in every ride that is Dante\'s to win', () => { for (const [id, n] of [['theft', 3], ['back', 8], ['end', 4]] as const) expect(RIDES[id].filter(b => b.ask).length, id).toBeGreaterThanOrEqual(n); for (const b of Object.values(RIDES).flat()) if (b.hint) expect(b.hint.replace(/\{\w+\} ?/g, '').split(' ').length).toBeLessThan(6); });
  it('fights the same wherever the level puts him', () => {
    const yaw = Math.PI / 2, move = (p: V3) => ({ x: p.z + 300, y: p.y + 5, z: -p.x - 40 }), z = (q: { c: V3; h: V3 }) => ({ c: move(q.c), h: { x: q.h.z, y: q.h.y, z: q.h.x } });
    const l: Level = { ...L, killY: L.killY + 5, spawn: move(L.spawn), yaw: L.yaw + yaw, solids: L.solids.map(s => ({ ...s, c: move(s.c), yaw: s.yaw + yaw })), route: L.route.map(r => ({ ...r, p: move(r.p) })), triggers: L.triggers.map(t => t.zone ? { ...t, zone: z(t.zone) } : t), guardians: [{ kind: 'cacus', id: 'cacus', wake: 'dike', p: move({ x: 0, y: 0, z: 0 }), yaw }] };
    for (const seed of [1, 2, 3]) { const r = trial(l, seed); expect(r.ok, JSON.stringify(r)).toBe(true); expect(r.deaths).toBeLessThan(2); }
  });
  it('is one take: no cut, no leap and no spin of the lens, and nobody moved farther in a tick than he could go', () => {
    for (const seed of [1, 2, 3]) { const s = new GuardedSim(L, seed), b = new GuardianBot(s, undefined, seed), g = of(s); let was: { eye: V3; at: V3; d: V3; p: V3; turned: boolean; live: boolean } | null = null, shots = 0, gap = 0;
      while (!s.done && s.time < 400) { s.step(b.think()); const c = s.guardians.camera?.shot, d = { ...g.mine(s.player.p) }, p = { ...g.p }, at = `${seed} ${s.time.toFixed(2)} ${g.phase} ${g.carry?.id} ${g.act?.kind}`; if (g.ride && ['back', 'end', 'after'].includes(g.ride.id) && !c) gap++;
        if (was && was.turned === g.turned && !s.guardians.events.some(e => e.what === 'phase-cave')) { expect(far(was.d, d), at).toBeLessThan(0.66); expect(far(was.p, p), at).toBeLessThan(g.ride?.id === 'tip' ? 0.7 : 0.4); }
        if (c) { shots++; expect(c.cut, at).toBe(0); if (was?.live && was.turned === g.turned) { expect(far(was.eye, c.eye) - far(was.d, d), at).toBeLessThan(0.7); const turn = angDiff(yawOf(c.at.x - c.eye.x, c.at.z - c.eye.z), yawOf(was.at.x - was.eye.x, was.at.z - was.eye.z)); expect(Math.abs(turn), at).toBeLessThan(0.13); } }
        was = { eye: { ...c?.eye ?? d }, at: { ...c?.at ?? d }, d, p, turned: g.turned, live: !!c }; }
      expect(shots).toBeGreaterThan(3000); expect(gap).toBe(0); }
  }, 60000);
  it('keeps Dante in the picture, and the head of the beast in it too unless he is hidden in the smoke', () => {
    let n = 0, dante = 0, hid = 0, seen = 0, m = 0, head = 0; const q = new Vector3();
    for (const [seed, who] of [[1, undefined], [2, undefined], [3, novice]] as const) { const s = new GuardedSim(L, seed), b = new GuardianBot(s, who, seed), g = of(s), r = new Rail(); r.cam.aspect = 16 / 9; r.cam.updateProjectionMatrix(); r.snap(s.player.p, s.level.yaw); const see = (p: V3, up = 0, k = 1) => { q.set(p.x, p.y + up, p.z).project(r.cam); return Math.abs(q.x) < k && Math.abs(q.y) < k && q.z < 1; };
      while (!s.done && s.time < 420) { for (const e of s.step(b.think())) { r.feel(e, s); if (e.t === 'respawn') r.snap(s.player.p, s.player.yaw); } const P = s.player.p; r.follow(s, new Vector3(P.x, P.y, P.z), 1 / 60); r.cam.updateMatrixWorld(true); if (g.phase === 'sleep' || g.won || s.player.state === 'dead') continue; n++; const on = see(P, 0.3, 0.98) && see(P, 1.6, 0.98), dim = g.phase === 'cave' && g.act?.kind === 'lurk'; if (dim) hid++; if (on) { dante++; if (dim) seen++; } if (g.phase === 'cave' && (!g.act || g.act.kind === 'lurk')) continue; m++; if (see(g.world(g.head))) head++; } }
    expect(dante / n).toBeGreaterThan(0.98); expect(seen / hid, 'and in the dark, among the pillars').toBeGreaterThan(0.98); expect(head / m).toBeGreaterThan(0.85);
  }, 120000);
  it('keeps the lens over the blood in the cave, and no pillar between it and Dante', () => {
    let n = 0, wet = 0, shut = 0; for (const seed of [1, 2, 3]) until((g, s) => {
      const c = g.phase === 'cave' ? s.guardians.camera?.shot : null; if (!c) return g.phase === 'roof'; n++; const e = g.mine(c.eye), d = g.mine(s.player.p); if (e.y < g.floor(e.z) + 0.9) wet++;
      if (PILLARS.some((p, i) => { if (g.pillars[i] >= 0) return false; const x = e.x - d.x, z = e.z - d.z, u = ((p.p.x - d.x) * x + (p.p.z - d.z) * z) / (x * x + z * z); return u > 0.05 && Math.hypot(d.x + x * Math.min(1, u) - p.p.x, d.z + z * Math.min(1, u) - p.p.z) < A.pillar.r; })) shut++; return false;
    }, seed); expect(n).toBeGreaterThan(1000); expect(wet).toBe(0); expect(shut / n).toBeLessThan(0.01);
  }, 120000);
  it('tears the shoulder in two hauls, and only then does he fall', () => {
    const said: string[] = [], { s, g, b } = until(g => g.ride?.id === 'end'); for (let k = 0; k < 3600 && !(g.ride?.id === 'end' && g.ride.step === 5); k++) { s.step(b.think()); for (const e of s.guardians.events) if (e.what === 'rent' || e.what === 'end-drive') said.push(e.what); } expect(said.filter(x => x === 'rent').length).toBe(2); expect(said.indexOf('rent')).toBeGreaterThan(said.indexOf('end-drive')); expect(g.tore).toBe(1);
  });
  it('is still under the road, and the road broken the same way, for a player who comes back', () => { const s = new GuardedSim(L, 2), b = new GuardianBot(s, undefined, 2), g = of(s); let save = '', owed = false; while (!save && s.time < 300) { if (s.step(b.think()).some(e => e.t === 'checkpoint')) owed = true; const k = owed && !g.ride ? s.keep() : null; if (k) { owed = false; if (g.phase === 'cave') save = JSON.stringify(k); } } const n = new GuardedSim(L, 5); expect(save).not.toBe(''); expect(n.resume(JSON.parse(save))).toBe(true); expect(of(n).phase).toBe('cave'); expect(of(n).turned).toBe(g.turned); expect(of(n).tip).toBe(1); }, 60000);
  it('says of him what the poem says, word for word', () => {
    const poem = JSON.parse(readFileSync('content/poem/longfellow.json', 'utf8')) as Record<string, string[]>, flat = (x: string) => x.toLowerCase().replace(/[^a-z' ]+/g, ' ').replace(/ +/g, ' ').trim(); for (const { text, ref: [c, a, b] } of Object.values(SAID)) { const P = poem as unknown as Record<string, unknown>, C = P[c] as string[]; expect(C, `canto ${c}`).toBeDefined(); expect(flat(C.slice(a - 1, b).join(' ')), text).toContain(flat(text)); }
    const said = new Set<string>(Object.values(SAID).map(x => x.text)), ours = ['He runs. Go with him', 'Nobody in Hell is ever finished with']; const { s } = until(g => g.won); void s; const src = readFileSync('src/sim/guardians/cacus.ts', 'utf8'); for (const [, x] of src.matchAll(/say\('objective', '([^']+)'\)/g)) expect(ours.includes(x) || said.has(x), x).toBe(true);
  });
});
