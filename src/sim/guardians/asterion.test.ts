import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { Input, Level, V3 } from '../types.ts';
import { NO_INPUT } from '../types.ts';
import { angDiff, hdist, yawOf } from '../math.ts';
import { beatOf } from '../../audio/sfx/beasts.ts';
import { lint } from '../lint.ts';
import { ARENAS } from './arenas.ts';
import { GuardedSim } from './index.ts';
import type { Asterion, BlowKind, Phase } from './asterion.ts';
import { K, RIDES } from './asterion.ts';
import { A, alongOf, CLIPS, ISLE, ISLES, isleOf, PIERS, SAID, STEPS, toIsle, WALLS, wayAt, WOUNDS } from './asterion/plan.ts';
import { GuardianBot, trial } from './trial.ts';

const L = ARENAS.asterion, of = (s: GuardedSim) => s.guardians.all[0] as Asterion, FIGHT = ['cow', 'maze', 'horns', 'fists', 'slide'] as const;
/** Bot-plays until something holds. */
const until = (f: (g: Asterion, s: GuardedSim) => boolean, seed = 2, l: Level = L) => { const s = new GuardedSim(l, seed), b = new GuardianBot(s, undefined, seed); let k = 0; while (!f(of(s), s) && k++ < 60 * 300 && !s.done) s.step(b.think()); return { s, g: of(s), b }; };
const run = (s: GuardedSim, secs: number, i: Partial<Input> = {}) => { for (let k = 0; k < secs * 60; k++) s.step({ ...NO_INPUT, ...i }); };
const novice = { skill: 0.45, aggression: 0.6 };

describe('The Minotaur, Asterion', () => {
  it('is a sound level', () => expect(lint(L)).toEqual([]));
  it('is beaten by the expert on every seed, in two and a half to three and a half minutes', () => { let deaths = 0, time = 0; for (let i = 1; i <= 20; i++) { const r = trial(L, i); expect(r.ok, JSON.stringify(r)).toBe(true); deaths += r.deaths; time += r.time; } expect(deaths / 20).toBeLessThan(1.5); expect(time / 20).toBeGreaterThan(150); expect(time / 20).toBeLessThan(210); }, 120000);
  it('is beaten by most novices, who die on the way', () => { let n = 0, deaths = 0; for (let i = 1; i <= 10; i++) { const r = trial(L, i, novice); n += +r.ok; deaths += r.deaths; } expect(n).toBeGreaterThanOrEqual(8); expect(deaths).toBeGreaterThan(4); }, 120000);
  it('replays exactly', () => expect(trial(L, 3).hash).toBe(trial(L, 3).hash), 60000);
  for (const phase of FIGHT) it(`${phase}: kills whoever only stands, only swings, swings and closes, or only runs`, () => {
    const ways: Record<string, (g: Asterion, P: V3, k: number, t: number) => Partial<Input>> = {
      stands: () => ({}), swings: (_g, _P, k) => ({ attack: k % 20 < 3 }), closes: (g, P, k) => { const d = hdist(g.p, P) || 1; return { attack: k % 20 < 3, mx: (g.p.x - P.x) / d, mz: (g.p.z - P.z) / d }; },
      // Round the court, or to and fro across it; on the slide, straight down the middle of the way.
      circles: (_g, P) => { const a = Math.atan2(P.x, P.z) + 0.5, x = Math.sin(a) * 13 - P.x, z = Math.cos(a) * 13 - P.z, l = Math.hypot(x, z) || 1; return { mx: x / l, mz: z / l, sprint: true }; }, bolts: (_g, _P, _k, t) => { const a = Math.floor(t / 2.2) * 2.4; return { mx: Math.sin(a), mz: Math.cos(a), sprint: true }; },
    }; const down = (P: V3) => { const q = wayAt(alongOf(P) + 1.5), d = hdist(q, P) || 1; return { mx: (q.x - P.x) / d, mz: (q.z - P.z) / d, sprint: true }; };
    for (const [how, f] of Object.entries(ways)) for (const seed of [2, 3]) { const { s, g } = until(g => g.phase === phase && !g.ride, seed), t0 = s.time, d0 = s.deaths; let k = 0; while (s.time - t0 < 150 && s.deaths === d0 && g.phase === phase) { k++; const P = g.mine(s.player.p); s.step({ ...NO_INPUT, ...(phase === 'slide' && (how === 'circles' || how === 'bolts') ? down(P) : f(g, P, k, s.time)) }); } expect(s.deaths, `${phase} ${how} ${seed}: ${g.phase} after ${s.time - t0}`).toBe(d0 + 1); expect(g.phase).toBe(phase); }
  }, 60000);
  it('goes through the whole fight in order and leaves its marks on him', () => {
    const seen: Phase[] = [], bites: number[] = [], clips = new Set<string>(); const { g } = until(g => { if (seen.at(-1) !== g.phase) seen.push(g.phase); const b = Math.round(g.wounds.forearm * 3); if (b !== (bites.at(-1) ?? 0)) bites.push(b); clips.add(g.clip.id); return g.won; }); expect(seen).toEqual(['sleep', ...FIGHT, 'won']);
    expect(bites).toEqual([1, 2, 3]); for (const w of WOUNDS) expect(g.wounds[w], w).toBe(1); expect(g.hornR).toBe(false); expect(g.bare).toBe(true); expect(g.risen).toBe(1); expect(g.slide).toBe(1); expect(g.taken).toBe(1); expect(clips.size).toBeGreaterThan(17);
  });
  it('tells every blow for 0.55 s or more, and lands it on the strike of its clip', () => {
    let blows = 0; for (const [p, seed] of [[undefined, 4], [novice, 4], [novice, 5]] as const) { const s = new GuardedSim(L, seed), b = new GuardianBot(s, p, seed), g = of(s); let was = '', since = 0;
      while (!s.done && s.time < 400) { const key = g.act ? `${g.act.kind}${g.act.hit}` : ''; s.step(b.think()); const a = g.act; since += 1 / 60; if (s.guardians.events.some(e => e.what.endsWith('-tell') && !/^(rock|burst|rift)-tell$/.test(e.what))) since = 0;
        if (a && a.hit && `${a.kind}${a.hit}` !== key && was === `${a.kind}false`) { const C = CLIPS[(a.kind === 'tear' ? 'slam' : a.kind) as BlowKind]; if (C && 'hit' in C && a.kind !== 'feed') { blows++; expect(since, a.kind).toBeGreaterThan(0.54); if (g.clip.id in CLIPS && !a.mark && a.got !== 'parried') expect(Math.abs(g.clip.t - C.hit), a.kind).toBeLessThan(0.03); } } was = a ? `${a.kind}${a.hit}` : ''; } }
    expect(blows).toBeGreaterThan(40); for (const t of [K.charge.tell, K.slide.tell, K.slide.warn, K.cow.creak]) expect(t).toBeGreaterThanOrEqual(0.55);
  });
  it('seldom gives four seconds without a threat or an opening', () => {
    for (const seed of [1, 5, 9]) { let quiet = 0, long = 0; until((g, s) => { const a = g.act, u = Math.round(alongOf(g.mine(s.player.p))), way = g.phase === 'slide' && [0, 1, 2, 3].some(k => STEPS[u + k]?.gap || STEPS[u + k]?.bar); if (!!g.ride || g.tender || g.won || g.phase === 'sleep' || way || !!a && !['roam', 'skid', 'birth', 'open', 'fury'].includes(a.kind) || s.guardians.events.some(e => /^(rock|rift)-tell$/.test(e.what))) quiet = 0; else { quiet += 1 / 60; if (quiet > 4 && quiet - 1 / 60 <= 4) long++; } return g.won; }, seed); expect(long, `seed ${seed}`).toBeLessThan(2); }
  });
  it('comes through walls, and takes Dante with him', () => {
    const { s, g } = until(g => g.phase === 'maze' && g.risen === 1 && !g.act); let horned = false; const what = new Set<string>(), whole = [...g.walls.values()].filter(w => !w.broken).length; for (let k = 0; k < 60 * 60 && !s.deaths; k++) { s.step(NO_INPUT); horned ||= g.carry?.id === 'horned'; for (const e of s.guardians.events) what.add(e.what); }
    expect(horned).toBe(true); expect(what.has('wall') && what.has('thrown')).toBe(true); expect([...g.walls.values()].filter(w => !w.broken).length).toBeLessThan(whole - 2);
    for (const [id, w] of g.walls) if (w.broken) expect(s.world.present(`asterion.${id}`), id).toBe(false);
  });
  it('raises a maze with a way to every cell, and never on top of Dante', () => { expect(WALLS.filter(w => w.of === 'maze').length).toBe(25); for (let seed = 1; seed <= 6; seed++) until((g, s) => { if (g.phase === 'maze' && s.player.state === 'ground') expect(s.player.p.y, `seed ${seed}`).toBeLessThan(0.5); return g.phase === 'horns'; }, seed); });
  it('slaughters the fourteen as he goes, and is heard before he is seen', () => { let dead = 0, unseen = 0; const { g } = until(g => { if (g.phase === 'maze') { dead = g.souls.filter(s => s.dead >= 0).length; expect(g.souls.length).toBe(14); if (g.heard.hidden && g.heard.loud > 0.3) unseen++; } return g.phase === 'horns'; }); expect(dead).toBeGreaterThan(4); expect(g.souls.every(s => s.dead >= 0)).toBe(true); expect(unseen).toBeGreaterThan(60); });
  it('loses his horn only in a pier, and throws whoever hesitates on his neck', () => {
    const a = until(g => g.act?.kind === 'stuck'); expect(Math.min(...PIERS.map(p => hdist(p.p, a.g.head)))).toBeLessThan(2.5); expect(a.g.hornR).toBe(true);
    const { s, g } = until(g => g.ride?.id === 'neck' && g.ride.step === 3); expect(g.wounds.hump).toBe(0.5); run(s, K.answer + 0.3); expect(g.ride).toBeNull(); expect(g.hornR).toBe(false); expect(g.wounds.hump).toBe(0.5); expect(s.player.hp).toBeGreaterThan(0); expect(g.bare).toBe(false);
  });
  it('begins again the movement in which Dante dies', () => {
    for (const p of FIGHT) { const { s, g, b } = until(g => g.phase === p && g.pt > 5); s.kill('blow'); run(s, 2.2); expect(g.phase).toBe(p); expect(g.wear).toBeLessThan(1); expect(s.player.hp).toBeGreaterThan(60); expect(s.player.p.y).toBeGreaterThan(-2); if (p === 'horns') expect(g.hornR).toBe(true); let k = 0; while (!s.done && k++ < 60 * 300) s.step(b.think()); expect(s.done, p).toBe(true); }
  }, 60000);
  it('lays a way down that a runner can keep to', () => { let w = 0; for (const s of STEPS) { w = s.gap ? w + 1 : 0; expect((w + 1) * A.slide.stride - 3.5).toBeLessThan(6); } for (let i = 1; i < STEPS.length; i++) { expect(STEPS[i - 1].p.y - STEPS[i].p.y).toBeLessThan(0.45); expect(Math.abs(angDiff(STEPS[i].yaw, yawOf(STEPS[i].p.x - STEPS[i - 1].p.x, STEPS[i].p.z - STEPS[i - 1].p.z)))).toBeLessThan(0.1); } });
  it('has a voice for everything he does', () => { const mute = new Set<string>(); for (const p of [undefined, novice]) { const s = new GuardedSim(L, 5), b = new GuardianBot(s, p, 5); while (!s.done && s.time < 400) { s.step(b.think()); for (const e of s.guardians.events) if (!beatOf(e)) mute.add(e.what); } } for (const x of mute) expect(x).toMatch(/^(awake|won|phase-.*|bout-close)$/); });
  it('fights the same wherever the level puts him', () => {
    const yaw = Math.PI / 2, move = (p: V3) => ({ x: p.z + 300, y: p.y + 5, z: -p.x - 40 }), z = (q: { c: V3; h: V3 }) => ({ c: move(q.c), h: { x: q.h.z, y: q.h.y, z: q.h.x } });
    const l: Level = { ...L, killY: L.killY + 5, spawn: move(L.spawn), yaw: L.yaw + yaw, solids: L.solids.map(s => ({ ...s, c: move(s.c), yaw: s.yaw + yaw })), route: L.route.map(r => ({ ...r, p: move(r.p) })), triggers: L.triggers.map(t => t.zone ? { ...t, zone: z(t.zone) } : t), guardians: [{ kind: 'asterion', id: 'asterion', wake: 'slope', p: move({ x: 0, y: 0, z: 0 }), yaw }] };
    for (const seed of [1, 2, 3]) { const r = trial(l, seed); expect(r.ok, JSON.stringify(r)).toBe(true); expect(r.deaths).toBeLessThan(2); }
  });
  it('is one take: no cut, no leap and no spin of the lens, and nobody moved farther in a tick than he could go', () => {
    for (const seed of [1, 2, 3]) { const s = new GuardedSim(L, seed), b = new GuardianBot(s, undefined, seed), g = of(s); let was: { eye: V3; at: V3; d: V3; p: V3; ride: string } | null = null, shots = 0;
      while (!s.done && s.time < 400) { s.step(b.think()); const c = s.guardians.camera?.shot, d = { ...g.mine(s.player.p) }, ride = g.ride?.id ?? '', p = { ...g.p }, far = (a: V3, b: V3) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z), at = `${seed} ${s.time.toFixed(2)} ${g.phase} ${ride}`; if (!c) { was = null; continue; } shots++; expect(c.cut, at).toBe(0);
        if (was) { expect(far(was.eye, c.eye) - far(was.d, d), at).toBeLessThan(1.5); const turn = angDiff(yawOf(c.at.x - c.eye.x, c.at.z - c.eye.z), yawOf(was.at.x - was.eye.x, was.at.z - was.eye.z)); expect(Math.abs(turn), at).toBeLessThan(0.16);
          expect(far(was.d, d), at).toBeLessThan(0.66); if (ride && ride === was.ride && g.hornL) expect(far(was.p, p), at).toBeLessThan(0.45); } was = { eye: { ...c.eye }, at: { ...c.at }, d, p, ride }; }
      expect(shots).toBeGreaterThan(1000); }
  }, 60000);
  it('lets neither of them stand still while a hand is asked for', () => {
    for (const [id, step] of [['bout', 1], ['bout', 2], ['bout', 3], ['bout', 4], ['taken', 1]] as const) { const { s, g } = until(g => g.ride?.id === id && g.ride.step === step), P: V3[] = [], B: V3[] = []; for (let k = 0; k < 40 && g.ride?.step === step && !g.ride.go; k++) { s.step(NO_INPUT); P.push({ ...s.player.p }); B.push({ ...g.p }); }
      const way = (q: V3[]) => q.slice(1).reduce((n, a, i) => n + hdist(a, q[i]), 0); expect(P.length, `${id}${step}`).toBeGreaterThan(20); expect(way(P), `${id}${step}`).toBeGreaterThan(0.1); if (id === 'bout') expect(way(B), `${id}${step}`).toBeGreaterThan(0.05); }
  });
  it('is held at the lip by the left horn until it breaks, and falls, and Dante stands up with it', () => {
    const { s, g, b } = until(g => g.ride?.id === 'taken'), t0 = s.time, seen: string[] = []; expect(g.hornL).toBe(true); expect(g.trophy).toBe(false); let broke = 0;
    while (!g.won && s.time - t0 < 12) { s.step(b.think()); for (const e of s.guardians.events) if (['taken-leap', 'taken-lip', 'horn-cracks', 'horn-breaks', 'taken-gone', 'won'].some(w => e.what.endsWith(w))) seen.push(e.what.replace('asterion.', '')); if (!g.hornL && !broke) { broke = s.time; expect(g.trophy).toBe(true); expect(g.won).toBe(false); } }
    expect(seen.filter(w => w !== 'taken-leap').join(' ')).toMatch(/^taken-lip horn-cracks (horn-breaks taken-gone|taken-gone horn-breaks)( won)?$/); expect(g.won).toBe(true); expect(g.trophy).toBe(true); expect(s.time - t0).toBeGreaterThan(3.2); expect(s.time - t0).toBeLessThan(5.2); expect(s.time - broke).toBeLessThan(2.2);
  });
  it('makes whoever will not pull at the lip pay, and asks again', () => { const { s, g } = until(g => g.ride?.id === 'taken' && g.ride.step === 1), hp = s.player.hp; run(s, K.answer + 0.3); expect(s.player.hp).toBeLessThan(hp); expect(g.ride?.id).toBe('taken'); expect(g.ride?.step).toBe(1); expect(g.hornL).toBe(true); expect(g.won).toBe(false); });
  it('asks for a button in every ride that he can still win', () => { for (const id of ['neck', 'bout'] as const) expect(RIDES[id].filter(b => b.ask).length).toBeGreaterThan(3); });
  it('says of him what the poem says, word for word', () => {
    const poem = JSON.parse(readFileSync('content/poem/longfellow.json', 'utf8')) as Record<string, string[]>, flat = (x: string) => x.toLowerCase().replace(/[^a-z' ]+/g, ' ').replace(/ +/g, ' ').trim(), said = new Set<string>(Object.values(SAID).map(x => x.text)), heard = new Set<string>();
    for (const { text, ref: [c, a, b] } of Object.values(SAID)) expect(flat(poem[c].slice(a - 1, b).join(' ')), text).toContain(flat(text));
    const s = new GuardedSim(L, 2), b = new GuardianBot(s, undefined, 2); while (!s.done && s.time < 300) { s.step(b.think()); for (const e of s.events) if (e.t === 'objective' && said.has(e.text)) heard.add(e.text); } expect([...heard].sort()).toEqual([...said].sort());
  });
  it('lies along the edge of the chasm, sees Dante, bites himself, and only then goes into the cow', () => {
    const { s, g, b } = until(g => !!g.act); expect(g.act!.kind).toBe('wake'); expect(g.lies).toBeGreaterThan(0.95); expect(g.within).toBe(false); expect(g.wounds.forearm).toBe(0);
    let up = -1, bit = -1, into = -1; const t0 = s.time; while (g.act?.kind === 'wake') { const f = g.wounds.forearm; s.step(b.think()); if (up < 0 && g.lies < 0.05) up = s.time - t0; if (f === 0 && g.wounds.forearm > 0) { bit = s.time - t0; expect(g.lies).toBe(0); expect(hdist(g.p, g.mine(s.player.p))).toBeGreaterThan(6); } if (into < 0 && g.into > 0) into = s.time - t0; }
    expect(g.wounds.forearm).toBe(K.bites[0]); expect(up).toBeGreaterThan(0.8); expect(bit).toBeGreaterThan(up - 0.1); expect(into).toBeGreaterThan(bit + 1); expect(g.within).toBe(true); expect(s.player.hp).toBe(100);
  });
  it('gets his death blow and staggers here and there, before the slide takes him', () => {
    const { s, g, b } = until(g => g.act?.kind === 'mortal'); expect(g.phase).toBe('fists'); expect(g.wounds.shoulder).toBeGreaterThan(0.9); const from = { ...g.p }, way: V3[] = []; let walked = 0, turned = 0, was = g.yaw, stone = false;
    while (g.act?.kind === 'mortal' && way.length < 60 * 20) { const q = { ...g.p }; s.step(b.think()); walked += hdist(q, g.p); expect(hdist(q, g.p)).toBeLessThan(0.3); turned += Math.abs(angDiff(g.yaw, was)); was = g.yaw; way.push({ ...g.p }); stone ||= s.guardians.events.some(e => e.what === 'pier'); expect(g.phase).toBe('fists'); }
    expect(way.length / 60).toBeGreaterThan(4); expect(walked).toBeGreaterThan(7); expect(turned).toBeGreaterThan(3); expect(stone).toBe(true); expect(Math.max(...way.map(p => hdist(p, from)))).toBeGreaterThan(3); expect(g.ride?.id).toBe('bout'); while (g.phase === 'fists' && !s.deaths) s.step(b.think()); expect(g.phase).toBe('slide');
  });
  it('fights on islands that move: he turns, the next one swings away, and only beaten does he leave it', () => {
    for (const seed of [1, 4]) { const s = new GuardedSim(L, seed), b = new GuardianBot(s, undefined, seed), g = of(s), fought = new Map<number, number>(); let leaned = 0, off = 0, was = { ...s.player.p }, met = 0;
      while (!s.done && s.time < 400) { s.step(b.think()); const P = g.mine(s.player.p); if (g.phase !== 'slide') { was = { ...s.player.p }; continue; }
        // Nothing under him ever throws him: up, down or aside.
        if (!s.deaths) { expect(Math.hypot(s.player.p.x - was.x, s.player.p.y - was.y, s.player.p.z - was.z), `${seed} ${s.time.toFixed(2)}`).toBeLessThan(0.66); expect(P.y, `${seed} ${s.time.toFixed(2)}`).toBeLessThan(wayAt(alongOf(P)).y + 6); } was = { ...s.player.p };
        for (const l of g.leans) { leaned = Math.max(leaned, Math.hypot(l.pitch, l.roll)); off = Math.max(off, l.off); }
        if (g.duel) { fought.set(g.duel.k, Math.max(fought.get(g.duel.k) ?? 0, g.duel.hits)); if (g.duel.t > 2) { expect(g.leans[g.duel.k + 1].off).toBeGreaterThan(0.95); met++; const e = toIsle(ISLES[g.duel.k], g.leans[g.duel.k], g.p); expect(Math.abs(e.f)).toBeLessThan(ISLE.long + 0.1); expect(Math.abs(e.r)).toBeLessThan(ISLE.wide + 0.1); } } }
      expect(s.done).toBe(true); expect([...fought.keys()]).toEqual(ISLES.filter(i => i.duel).map(i => i.k)); if (!s.deaths) for (const n of fought.values()) expect(n).toBeGreaterThanOrEqual(K.duel.need - 1); expect(met).toBeGreaterThan(60); expect(off).toBeGreaterThan(0.95); expect(leaned).toBeGreaterThan(0.06); expect(leaned).toBeLessThan(0.3); }
  }, 60000);
  it('has fire between the islands, and up through their seams, that burns', () => {
    const { s, g } = until((g, s) => { const u = alongOf(g.mine(s.player.p)); return g.phase === 'slide' && s.player.state === 'ground' && isleOf(u).k === 1 && u > isleOf(u).a + 1; }), hp = s.player.hp; let seared = false; for (let k = 0; k < 60 * 12 && !s.deaths; k++) { s.step(NO_INPUT); seared ||= s.guardians.events.some(e => e.what === 'burnt' || e.what === 'rift'); } expect(seared).toBe(true); expect(s.deaths || s.player.hp < hp).toBeTruthy();
    const q = until((g, s) => { const u = alongOf(g.mine(s.player.p)); return g.phase === 'slide' && s.player.state === 'ground' && u > 4 && u < 5; }), to = wayAt(20), P = q.g.mine(q.s.player.p), d = hdist(to, P); let k = 0, fell = false; while (!q.s.deaths && k++ < 600) { q.s.step({ ...NO_INPUT, mx: (to.x - P.x) / d * 0.5, mz: (to.z - P.z) / d * 0.5 }); fell ||= q.s.guardians.events.some(e => e.what === 'burnt'); } expect(q.s.deaths).toBe(1); expect(fell).toBe(true);
  }, 60000);
});
