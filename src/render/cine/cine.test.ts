import { describe, expect, it } from 'vitest';
import { type Quaternion, Scene as Stage, Vector3 } from 'three/webgpu';
import { ASHEN, at, Kit, level } from '../../levels/kit.ts';
import { LEVELS } from '../../levels/index.ts';
import { SCENES } from '../../story/index.ts';
import type { Scene, Shot } from '../../story/types.ts';
import { Sim } from '../../sim/sim.ts';
import { DT } from '../../sim/math.ts';
import { Rail } from '../camera.ts';
import { Director, type Lens } from './director.ts';
import { RECIPES } from '../../audio/sfx/bank.ts';
import { list } from './beats.ts';
import { alike, frame, headroom, shotLength } from './film.ts';

const shot = (o: Partial<Shot> = {}): Shot => ({ dur: 2, from: at(0, 1.6, 6), look: at(0, 1.4, 0), ...o });
const wide = shot({ from: at(9, 4, 9), cast: [{ who: 'dante', p: at(3, 0, 0), yaw: 0 }] });
const film = (shots: Shot[], choice?: Scene['choice']): Scene => ({ id: 'x', canto: '', teach: { point: '', source: '' }, shots, choice });
const set = (build?: (k: Kit) => void) => {
  const k = new Kit(); k.slab(0, 0, 0, 80, 80, 1); build?.(k); const sim = new Sim(level(k, { id: 'f', title: '', canto: '', mood: ASHEN, spawn: at(0, 0, 0), yaw: 0, triggers: [] })), rail = new Rail(), root = new Stage(), log: string[] = [], veil: number[] = [];
  for (let i = 0; i < 10; i++) sim.step({ mx: 0, mz: 0, sprint: false, jump: false, attack: false, parry: false, dodge: false, interact: false, sense: false }); rail.snap(sim.player.p, 0); rail.follow(sim, new Vector3().copy(sim.player.p as Vector3), DT);
  const d = new Director(rail, root, sim, { line: l => log.push(l ? `line ${l.text}` : 'quiet'), veil: o => veil.push(o), ask: () => log.push('ask'), over: () => { log.push('over'); sim.endCutscene(); rail.snap(sim.player.p, sim.player.yaw); } });
  /** Plays to the end, or for `max` seconds, and hands over every frame. */
  const run = (s: Scene, each?: (time: number) => void, max = 200, skip = false) => { sim.cutscene = s.id; let t = 0; while (sim.cutscene && t < max) { d.play(s, 1 / 30, skip); t += 1 / 30; if (sim.cutscene) each?.(t); } return t; };
  return { sim, rail, root, d, log, veil, run };
};
const eye = (r: Rail) => r.cam.position.clone();

describe('shots', () => {
  it('begin and end where they were written, and hold their distance on the way round', () => {
    const s = shot({ from: at(6, 2, 0), to: at(0, 2, 6), look: at(0, 1, 0) }), a = frame(s, 0).eye, b = frame(s, 1).eye; expect(Math.hypot(a.x - 6, a.z)).toBeLessThan(1e-9); expect(Math.hypot(b.x, b.z - 6)).toBeLessThan(1e-9);
    for (const u of [0.2, 0.5, 0.8]) { const m = frame(s, u).eye; expect(Math.hypot(m.x, m.z)).toBeCloseTo(6, 5); } const l = frame({ ...s, film: { path: 'line' } }, 0.5).eye; expect(Math.hypot(l.x, l.z)).toBeLessThan(4.5);
  });
  it('last as long as their words need', () => { expect(shotLength(shot())).toBe(2); expect(shotLength(shot({ line: { who: 'a', text: 'one '.repeat(29), ours: true } }))).toBeCloseTo(10.9, 5); });
  it('leave air over a head, but not over one left out on purpose', () => {
    const c = [{ who: 'virgil', p: at(0, 0, 0), yaw: 0 }]; expect(headroom(shot({ from: at(0, 1.3, 1.8), look: at(0, 1.1, 0), cast: c }), 0, 42, 1.78)).toBeGreaterThan(0.01);
    expect(headroom(shot({ from: at(0, 1.6, 7), cast: c }), 0, 42, 1.78)).toBe(0); expect(headroom(shot({ from: at(0, 1, 2), look: at(0, 0.5, 0), cast: c }), 0, 42, 1.78)).toBe(0);
  });
  it('know a jump cut from a clean one', () => { expect(alike(shot(), shot({ from: at(0.5, 1.6, 5) }))).not.toBeNull(); expect(alike(shot(), shot({ from: at(6, 1.6, 0) }))).toBeNull(); expect(alike(shot(), shot({ from: at(0, 1.6, 2) }))).toBeNull(); });
});
describe('the director', () => {
  it('closes on play, shows every line once in order, and hands back once', () => {
    const o = set(), t = o.run(film([{ ...wide, line: { who: 'dante', text: 'a', ours: true } }, shot({ line: { who: 'virgil', text: 'b', ours: true } }), wide]));
    expect(o.log).toEqual(['line a', 'line b', 'quiet', 'quiet', 'quiet', 'over']); expect(t).toBeGreaterThan(6); expect(t).toBeLessThan(7.5); expect(Math.min(...o.veil)).toBe(0); expect(o.d.rolling).toBe(false); expect(o.d.onScreen).toBeNull();
    for (let i = 0; i < 40; i++) o.d.idle(1 / 30); expect(o.veil.at(-1)).toBe(1);
  });
  it('waits for an answer with the camera still creeping in, and goes on when it has one', () => {
    const o = set(); let asked = 0, a = 0, b = 0, told = false; const s = film([wide], { prompt: '?', options: [] }); o.run(s, t => { if (o.log.includes('ask')) { asked ||= t; if (t - asked < 0.05) a = eye(o.rail).length(); b = eye(o.rail).length(); if (t - asked > 5 && !told) { told = true; o.d.finish(); } } }, 20);
    expect(asked).toBeGreaterThan(1.9); expect(b).toBeLessThan(a - 0.3); expect(o.log.filter(x => x === 'over')).toHaveLength(1);
  });
  it('walks back to the player without a cut when Dante stands where they are', () => {
    const o = set(), s = film([shot({ from: at(2.5, 1.8, 4), look: at(0, 1.4, 0), cast: [{ who: 'dante', p: { ...o.sim.player.p }, yaw: 0 }] })]); let last = eye(o.rail); o.run(s, () => { last = eye(o.rail); });
    expect(o.veil.at(-1)).toBe(1); const P = new Vector3().copy(o.sim.player.p as Vector3); for (let i = 0; i < 150; i++) { o.d.idle(DT); o.rail.follow(o.sim, P, DT); expect(eye(o.rail).distanceTo(last), `frame ${i}`).toBeLessThan(0.16); last = eye(o.rail); }
    const fresh = new Rail(); fresh.snap(P, 0); fresh.follow(o.sim, P, DT); expect(last.distanceTo(eye(fresh))).toBeLessThan(0.15);
  });
  it('joins two nearly equal pictures into one move, and cuts when told to', () => {
    const cast = wide.cast, two = (cut?: 'cut', x = cast) => { const o = set(); let last: Vector3 | null = null, most = 0; o.run(film([shot({ cast }), shot({ from: at(1.5, 1.6, 5), cast: x, film: cut && { cut } })]), () => { if (o.d.rolling) { const e = eye(o.rail); if (last) most = Math.max(most, e.distanceTo(last)); last = e; } }); return most; };
    expect(two()).toBeLessThan(0.1); expect(two('cut')).toBeGreaterThan(1); expect(two(undefined, []), 'nobody in it: the props may have moved on').toBeGreaterThan(1); expect(two(undefined, [{ ...cast![0], p: at(-3, 0, 0) }])).toBeGreaterThan(1);
  });
  it('steps a camera out of rock, but not when told to leave it', () => {
    const block = (k: Kit) => { k.slab(0, 5, 6, 3, 3, 5); }, z = (exact?: boolean) => { const o = set(block); let least = 99, most = 0; o.run(film([shot({ cast: wide.cast, film: exact ? { exact } : undefined })]), () => { if (o.d.rolling) { least = Math.min(least, eye(o.rail).z); most = Math.max(most, eye(o.rail).z); } }); return [least, most]; };
    expect(z()[1]).toBeLessThan(4.5); expect(z()[0]).toBeGreaterThan(3); expect(z(true)[0]).toBeGreaterThan(5.9);
  });
  it('gives the image a focus and the figures while it films, and takes them back', () => {
    const o = set(), lens: Lens = { focus: null, figures: null }, bare = {}; o.run(film([shot({ from: at(0, 1.6, 4), line: { who: 'dante', text: 'a', ours: true }, cast: wide.cast })]), () => { o.d.dress(lens); o.d.dress(bare); if (o.d.rolling) { expect(lens.focus!.dist).toBeCloseTo(4, 0); expect(lens.focus!.amount).toBeGreaterThan(0.5); expect(lens.figures).toHaveLength(1); } }); o.d.dress(lens); expect(lens).toEqual({ focus: null, figures: null }); expect(bare).toEqual({});
  });
  it('can be skipped through, and stopped dead, leaving nobody behind', () => {
    const o = set(); expect(o.run(film([wide, shot(), wide]), undefined, 20, true)).toBeLessThan(0.5); expect(o.log.filter(x => x === 'over')).toHaveLength(1); o.run(film([wide]), undefined, 1); o.d.stop(); expect(o.root.children.filter(c => c.visible)).toHaveLength(0); expect(o.veil.at(-1)).toBe(1);
  });
  it('goes from line to line at a press, over what is silent between them, and ends after the last', () => {
    const say = (t: string) => shot({ dur: 5, line: { who: 'a', text: t, ours: true } }), o = set(), s = film([shot({ dur: 5 }), say('one'), shot({ dur: 5 }), shot({ dur: 5 }), say('two'), shot({ dur: 5 })]), seen: number[] = []; o.sim.cutscene = 'x'; o.d.play(s, 1, false);
    for (let i = 0; i < 3 && o.sim.cutscene; i++) { o.d.play(s, 1 / 30, true); seen.push(o.d.onScreen?.shot ?? -1); } expect(seen).toEqual([1, 4, 4]); for (let t = 0; o.sim.cutscene && t < 1; t += 1 / 30) o.d.play(s, 1 / 30, false); expect(o.sim.cutscene).toBeNull(); expect(o.log.filter(x => x.startsWith('line'))).toEqual(['line one', 'line two']);
  });
  it('goes straight to the first line when pressed while the view still closes', () => { const s = film([shot({ dur: 5 }), shot({ dur: 5, line: { who: 'a', text: 'one', ours: true } })]), o = set(); o.sim.cutscene = 'x'; o.d.play(s, 0.01, false); o.d.play(s, 1 / 30, true); expect(o.d.onScreen?.shot).toBe(1); });
  it('goes past every picture of the same line at one press', () => {
    const one = { who: 'a', text: 'one', ours: true as const }, s = film([shot({ dur: 5, line: one }), shot({ dur: 5, line: one, on: true }), shot({ dur: 5, line: one, on: true }), shot({ dur: 5, line: { who: 'a', text: 'two', ours: true } })]), o = set(); o.sim.cutscene = 'x'; o.d.play(s, 1, false); expect(o.d.onScreen?.shot).toBe(0); o.d.play(s, 1 / 30, true); expect(o.d.onScreen?.shot).toBe(3);
  });
  it('is passed over whole at once, from any moment, but still waits for an answer', () => {
    const s = film([wide, shot(), wide]); for (const at of [0, 0.2, 1, 3]) { const o = set(); o.run(s, undefined, at); o.d.play(s, 1 / 30, 'scene'); expect(o.sim.cutscene, `${at}`).toBeNull(); expect(o.log.filter(x => x === 'over')).toHaveLength(1); expect(o.d.rolling).toBe(false); expect(o.root.children.filter(c => c.visible)).toHaveLength(0); }
    const o = set(), q = film([wide, shot(), wide], { prompt: '?', options: [] }); o.run(q, undefined, 1); for (let i = 0; i < 5; i++) o.d.play(q, 1 / 30, 'scene'); expect(o.log.filter(x => x === 'ask')).toHaveLength(1); expect(o.sim.cutscene).toBe('x'); expect(o.d.onScreen).toMatchObject({ shot: 2, u: 1 }); o.d.finish(); for (let i = 0; i < 30 && o.sim.cutscene; i++) o.d.play(q, 1 / 30, false); expect(o.sim.cutscene).toBeNull();
  });
  it('never catches someone standing still in the middle of a stride, after a cut or a long absence', () => {
    const o = set(), at1 = (x: number, to?: number): Shot => shot({ from: at(9, 4, 9), cast: [{ who: 'virgil', p: at(x, 0, 0), yaw: x, to: to === undefined ? undefined : at(to, 0, 0) }] }), feet = () => { const f = (o.d as unknown as { troupe: Map<string, { rig: { feet: { f: { x: number; y: number; z: number }[] } } }> }).troupe.get('virgil')!.rig.feet.f; return f.map(q => ({ ...q })); };
    let i = -1, was: ReturnType<typeof feet> = [], most = 0; o.run(film([at1(0, 2), at1(3.5), shot({ from: at(4, 3, -9) }), at1(1.5)]), () => { const n = o.d.onScreen?.shot ?? -1; if (n !== 1 && n !== 3) { i = n; return; } if (n !== i) { i = n; was = feet(); return; } feet().forEach((f, k) => { most = Math.max(most, Math.hypot(f.x - was[k].x, f.y - was[k].y, f.z - was[k].z)); }); });
    expect(was.length).toBe(2); expect(most).toBeLessThan(0.02);
  });
  it('strikes every beat of a shot once, in order, whatever the frame rate, and none after the scene is cut short', () => {
    for (const h of [1 / 60, 0.4]) {
      const o = set(), heard: string[] = [], noise = (n: { name: string }) => { heard.push(n.name); }, beats = [0, 0.3, 0.31, 1].map((at, i) => ({ at, sound: { name: 'abcd'[i] } })); (o.d as unknown as { crew: { noise: typeof noise } }).crew.noise = noise; const s = film([shot({ film: { beats } }), shot({ film: { beats: [{ at: 0.5, sound: { name: 'e' } }] } })]);
      o.sim.cutscene = 'x'; for (let t = 0; o.sim.cutscene && t < 20; t += h) o.d.play(s, h, false); expect(heard.join('')).toBe('abcde'); heard.length = 0; o.sim.cutscene = 'x'; for (let t = 0; t < 1; t += 1 / 60) o.d.play(s, 1 / 60, false); o.d.stop(); expect('abc'.startsWith(heard.join(''))).toBe(true);
    }
  });
  it('stretches a shot by its slow motion, and is back at full speed after it', () => {
    const slow = set(), plain = set(), s = (b: boolean) => film([shot({ film: b ? { beats: [{ at: 0.4, slow: [0.2, 1] }] } : {} })]); let least = 1, end = 0; const a = slow.run(s(true), () => { least = Math.min(least, slow.d.rate); end = slow.d.rate; }), b = plain.run(s(false));
    expect(least).toBeCloseTo(0.2, 5); expect(end).toBe(1); expect(a - b).toBeGreaterThan(0.75); expect(a - b).toBeLessThan(1.15);
  });
  it('is shaken by a blow, dies down, and holds still for those who ask for less motion', () => {
    const go = (still: boolean, beat: boolean) => { const o = set(), out: Quaternion[] = []; o.rail.opts.reducedMotion = still; o.run(film([shot({ dur: 4, film: { hand: 0, beats: beat ? [{ at: 0.25, shake: 1.5, secs: 1 }] : [] } })]), () => { if (o.d.rolling) out.push(o.rail.cam.quaternion.clone()); }); return out; };
    const off = (still: boolean) => { const a = go(still, true), b = go(still, false); return a.map((q, i) => b[i] ? q.angleTo(b[i]) : 0); }, k = off(false); expect(Math.max(...k)).toBeGreaterThan(0.008); expect(Math.max(...k)).toBeLessThan(0.05); expect(Math.max(...k.slice(75))).toBeLessThan(1e-3); expect(Math.max(...off(true))).toBeLessThan(1e-3);
  });
  it('throws stone that lands on its floor, lies still there and is swept away with the scene', () => {
    const o = set(), bits = () => (o.d as unknown as { rubble: { bits: { p: Vector3; v: Vector3 }[]; mesh: { count: number } } }).rubble; let last: Vector3[] = [], slid = 0; o.run(film([shot({ dur: 9, film: { beats: [{ at: 0.02, rubble: { p: at(0, 3, 0), n: 40, size: 1, speed: 8, floor: 0 } }] } })]), t => { const b = bits().bits; for (const q of b) { expect(q.p.y).toBeGreaterThan(0); expect(q.p.y).toBeLessThan(12); } if (t > 8.5) { if (last.length) slid = Math.max(slid, ...b.map((q, i) => q.p.distanceTo(last[i]))); last = b.map(q => q.p.clone()); } });
    expect(last).toHaveLength(40); expect(Math.max(...last.map(p => p.y))).toBeLessThan(0.5); expect(slid).toBeLessThan(1e-3); expect(bits().mesh.count).toBe(0);
  });
  it('asks only for sounds that exist, and for beats inside their shot', () => {
    for (const s of Object.values(SCENES)) for (const [i, q] of s.shots.entries()) for (const b of q.film?.beats ?? []) { const at = `${s.id} ${i} ${b.at}`; expect(b.at, at).toBeGreaterThanOrEqual(0); expect(b.at, at).toBeLessThanOrEqual(1); for (const n of list(b.sound)) expect(RECIPES[n.name], `${at} ${n.name}`).toBeDefined(); }
  });
  it('lets every scene in the game be passed over, line by line or whole', () => {
    for (const s of Object.values(SCENES)) for (const how of [true, 'scene'] as const) {
      const id = Object.keys(LEVELS).find(k => s.id.startsWith(k)); if (!id) continue; const rail = new Rail(); let over = 0, asked = 0; const d: Director = new Director(rail, new Stage(), new Sim(LEVELS[id], 1), { line() {}, veil() {}, ask: () => { asked++; d.finish(); }, over: () => { over++; } });
      let n = 0; d.play(s, 0.4, false); while (!over && n++ < s.shots.length + 4) d.play(s, 0.4, how); expect(over, `${s.id} ${how}`).toBe(1); expect(asked, s.id).toBe(s.choice ? 1 : 0); d.dispose();
    }
  }, 60000);
  it('plays every scene in the game to the end', () => {
    for (const s of Object.values(SCENES)) { if (s.talk) continue; const id = Object.keys(LEVELS).find(k => s.id.startsWith(k)); if (!id) continue; const sim = new Sim(LEVELS[id], 1), rail = new Rail(); let over = 0; const d: Director = new Director(rail, new Stage(), sim, { line() {}, veil() {}, ask: () => d.finish(), over: () => { over++; } }); let t = 0; while (!over && t < 400) { d.play(s, 0.4, false); t += 0.4; expect(rail.cam.matrix.elements.every(Number.isFinite) && Number.isFinite(rail.cam.position.lengthSq() + rail.cam.quaternion.x), s.id).toBe(true); } expect(over, s.id).toBe(1); d.dispose(); }
  }, 60000);
});
