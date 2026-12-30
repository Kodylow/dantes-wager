import { Quaternion, Vector3 } from 'three/webgpu';
import { beforeAll, describe, expect, test } from 'vitest';
import { Hand, staged } from '../tools/duel/hand.ts';
import { ASHEN, at, Kit, level } from '../src/levels/kit.ts';
import { LEVELS } from '../src/levels/index.ts';
import { bent, GRIP } from '../src/render/body/arm.ts';
import { joints } from '../src/render/body/man.ts';
import { Sim } from '../src/sim/sim.ts';
import { NO_INPUT, type Input } from '../src/sim/types.ts';
import { HERO } from '../src/render/body/scene.ts';
import { BLOW_ACTS } from '../src/render/body/blows.ts';
import { onstage, type Seen } from './onstage.ts';

/** What is drawn of Dante while he fights, picture by picture: clips, the blends between them, blows taken, all of it. Wherever a hand on a hilt is bent as no hand bends, or he cowers over his own sword, it says when and in what. */
let make: Awaited<ReturnType<typeof onstage>>; beforeAll(async () => { make = await onstage(); });
const WITHIN = { 'wrist bends': GRIP.bends, 'wrist leans': GRIP.leans, 'forearm rolls': GRIP.rolls, 'elbow bends': [-8, 150] } as const, FREE = { 'wrist bends': [-65, 65], 'wrist leans': [-25, 43], 'forearm rolls': [-92, 92], 'elbow bends': [-8, 150] } as const, D = 180 / Math.PI, up = new Vector3(), q = new Quaternion();
interface Tally { n: number; bad: string[]; easy: number[]; states: Set<string>; stoops: Record<string, number[]> }
const tally = (): Tally => ({ n: 0, bad: [], easy: [], states: new Set(), stoops: {} });
function look(t: Tally, s: Sim, v: Seen) {
  const P = s.player, doing = P.act?.id ?? (P.fin ? `finisher ${P.fin.id}` : P.state); t.n++; t.states.add(P.act?.id ?? P.state); const bears = P.state === 'climb' || P.state === 'move' || !!P.air.wall;
  for (const j of joints(v.pose)) { const [a, b] = (j.side === 'right' && !bears ? WITHIN : FREE)[j.joint as keyof typeof WITHIN] ?? [-999, 999]; if ((j.at < a - 0.5 || j.at > b + 0.5) && !(bears && j.joint === 'wrist bends')) t.bad.push(`${s.time.toFixed(2)} s, ${doing}: ${j.side} ${j.joint} ${j.at.toFixed(0)}`); }
  if (!bears) { const a = (n: string) => joints(v.pose).find(j => j.side === 'right' && j.joint === n)!.at, e = bent(a('wrist bends'), a('wrist leans'), GRIP); if (e > 1.02) t.bad.push(`${s.time.toFixed(2)} s, ${doing}: his wrist is bent and leant at once, ${e.toFixed(2)} of what it can`); t.easy.push(e); }
  v.rig.root.updateMatrixWorld(true); up.set(0, 1, 0).applyQuaternion(v.bone('Chest').getWorldQuaternion(q)); (t.stoops[P.act ? 'blow' : P.state] ??= []).push(Math.atan2(-up.x * Math.sin(P.yaw) - up.z * Math.cos(P.yaw), up.y) * D);
}
const chance = (a: number) => () => { a = a + 0x6d2b79f5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
/** Someone who presses anything at any time, among six who mean him harm: every blend there is comes up sooner or later. */
function wild(seed: number, secs: number, t: Tally, spear = false) {
  const r = chance(seed), k = new Kit(); k.slab(0, 0, 0, 60, 60, 2); for (let i = 0; i < 6; i++) k.enemy('e' + i, 'umbra', (i % 3 - 1) * 3, 0, -5 - 2 * (i >> 1), 'g'); const s = new Sim(level(k, { id: 'a', title: '', canto: '', mood: ASHEN, spawn: at(0, 0, 0), yaw: 0, killY: -20, triggers: [], ...(spear ? { gifts: { weapons: ['blade', 'spear'], forms: { blade: 3, spear: 3 } } } : {}) }), seed), d = make(); if (spear) s.player.weapon = 'spear'; let mx = 0, mz = 0, wait = 0, hold = 0;
  for (let n = 0; n < 60 * secs; n++) {
    if (n % 25 === 0) { const a = r() * Math.PI * 2, go = r() < 0.3 ? 0 : r() < 0.5 ? 0.45 : 1; mx = Math.cos(a) * go; mz = Math.sin(a) * go; } const i: Input = { ...NO_INPUT, mx, mz };
    if (hold-- > 0) { i.parry = true; /* from behind the guard he throws it, and calls it home */ if (spear && hold % 40 > 36) i.attack = true; } else if (r() < 0.004) hold = 90; else if (--wait < 0) { wait = 6 + r() * 30; const b = r(); i[b < 0.4 ? 'attack' : b < 0.5 ? 'heavy' : b < 0.65 ? 'parry' : b < 0.8 ? 'dodge' : b < 0.9 ? 'jump' : 'lock'] = true; }
    s.player.hp = Math.max(60, s.player.hp); s.step(i); HERO.spear = s.warrior.armed === 'spear' && !s.player.fin; look(t, s, d.draw(s));
  } HERO.spear = false;
}
describe('Dante as he is drawn in a fight', () => {
  test('in the one fight in the wood no wrist, forearm or elbow goes past a swordsman\'s', () => { const t = tally(), s = new Sim(staged(LEVELS.wood!), 1), h = new Hand(s), d = make(); for (let n = 0; n < 60 * 60 && !h.over; n++) { s.step(h.think(s.player.yaw)); look(t, s, d.draw(s)); } expect(t.n).toBeGreaterThan(900); expect(t.bad.slice(0, 8)).toEqual([]); });
  test('nor when every button is pressed at any time, and he stands up straight behind his guard', () => {
    const t = tally(); const every = ['light1', 'light2', 'light3', 'light4', 'heavy', 'turn', 'rise', 'plunge', 'riposte', 'parry', 'guard', 'hurt', 'ground', 'dodge', 'air'];
    for (let seed = 1; seed <= 9 || seed <= 20 && !every.every(x => t.states.has(x)); seed++) wild(seed, 40, t); // at least nine, and on until everything has come up
    for (const x of every) expect([...t.states], 'the wild hand never came to it').toContain(x);
    expect(t.bad.slice(0, 8)).toEqual([]); const most = (k: string, share: number) => t.stoops[k].sort((a, b) => a - b)[Math.floor((t.stoops[k].length - 1) * share)]; expect(most('guard', 1), 'stoop on guard').toBeLessThan(20); expect(most('parry', 0.98), 'stoop in a parry').toBeLessThan(30); expect(most('ground', 0.99), 'stoop on his feet').toBeLessThan(42);
  });
  test('nor with the spear in both hands', () => {
    const t = tally(), every = ['pierce1', 'pierce2', 'pelian', 'haft', 'vault', 'hurl', 'recall', 'guard']; for (let seed = 1; seed <= 6 || seed <= 20 && !every.every(x => t.states.has(x)); seed++) wild(seed, 40, t, true);
    for (const x of every) expect([...t.states], 'the wild hand never came to it').toContain(x); expect(t.bad.slice(0, 8)).toEqual([]);
  });
  // A blow moves the trunk of him, and before the game hands him back he stands over his feet again. He never folds up over his own sword.
  for (const react of ['stagger', 'flinch'] as const) for (const [side, x, z] of [['front', 0, -2], ['back', 0, 2], ['left', -2, 0], ['right', 2, 0]] as const) test(`he goes with a blow from the ${side} (${react}) and is upright after it`, () => {
    const k = new Kit(); k.slab(0, 0, 0, 60, 60, 2); const s = new Sim(level(k, { id: 'a', title: '', canto: '', mood: ASHEN, spawn: at(0, 0, 0), yaw: 0, killY: -20, triggers: [] }), 1), d = make(), t = tally(); for (let i = 0; i < 90; i++) { s.step({ ...NO_INPUT, parry: i < 3 }); d.draw(s); }
    s.hurt(1, { x, y: 0, z }, 'blow', undefined, { react, way: 'left', push: 1.6, stop: 4 }); const lean: [number, number][] = [], dur = s.player.pain!.dur; let n = 0;
    while (s.player.state === 'hurt' || n < 10) { s.step(NO_INPUT); const v = d.draw(s); look(t, s, v); up.set(0, 1, 0).applyQuaternion(v.bone('Chest').getWorldQuaternion(q)); lean.push([Math.atan2(up.x, up.y) * D, Math.atan2(-up.z, up.y) * D]); if (++n > 90) break; }
    expect(t.bad).toEqual([]); expect(dur).toBeGreaterThan(0); const [r0, f0] = lean[0]; expect(Math.max(...lean.slice(0, 16).map(([r, f]) => Math.hypot(r - r0, f - f0))), 'it moves his trunk').toBeGreaterThan(6); if (side === 'front') expect(Math.min(...lean.map(([, f]) => f)), 'struck in the breast it goes back').toBeLessThan(-8);
    expect(Math.max(...lean.map(([, f]) => f)), 'folded forward').toBeLessThan(26); expect(Math.hypot(...lean.at(-1)!), 'upright again').toBeLessThan(14);
  });
  // Thrown off his feet he goes to the ground, never through it, and is standing over his feet again when the game hands him back.
  for (const [side, x, z] of [['front', 0, -2], ['back', 0, 2], ['left', -2, 0], ['right', 2, 0]] as const) test(`thrown down from the ${side} he rolls and gets up`, () => {
    const k = new Kit(); k.slab(0, 0, 0, 60, 60, 2); const s = new Sim(level(k, { id: 'a', title: '', canto: '', mood: ASHEN, spawn: at(0, 0, 0), yaw: 0, killY: -20, triggers: [] }), 1), d = make(), t = tally(), p = new Vector3(); for (let i = 0; i < 90; i++) { s.step({ ...NO_INPUT, parry: i < 3 }); d.draw(s); }
    s.hurt(1, { x, y: 0, z }, 'blow', undefined, { react: 'down', way: 'left', push: 2, stop: 4 }); const hips: number[] = [], head: number[] = []; let last = 0, n = 0;
    while (s.player.state === 'hurt' || n < 30) { s.step(NO_INPUT); const v = d.draw(s); look(t, s, v); hips.push(v.bone('Hips').getWorldPosition(p).y - s.player.p.y); head.push(v.bone('Head').getWorldPosition(p).y - s.player.p.y); up.set(0, 1, 0).applyQuaternion(v.bone('Chest').getWorldQuaternion(q)); last = up.angleTo(new Vector3(0, 1, 0)) * D; if (++n > 200) break; }
    expect(t.bad).toEqual([]); expect(Math.min(...hips), 'he goes to the ground').toBeLessThan(0.45); expect(Math.min(...hips, ...head), 'and not through it').toBeGreaterThan(0.05); expect(hips.at(-1)!, 'up again').toBeGreaterThan(0.75); expect(last, 'upright again').toBeLessThan(25);
  });
  // Which counter he gives is chosen elsewhere; each must be a man's own movement, and leave him standing up behind his guard.
  for (const id of ['riposte', 'riposte-b', 'riposte-c']) test(`${id} keeps to a swordsman's joints and ends upright`, () => {
    const row = BLOW_ACTS['hero/riposte'], was = { ...row }; Object.assign(row, { go: undefined }, BLOW_ACTS['hero/' + id]); try {
      const k = new Kit(); k.slab(0, 0, 0, 60, 60, 2); const s = new Sim(level(k, { id: 'a', title: '', canto: '', mood: ASHEN, spawn: at(0, 0, 0), yaw: 0, killY: -20, triggers: [] }), 1), d = make(), t = tally(); for (let i = 0; i < 60; i++) { s.step(NO_INPUT); d.draw(s); }
      s.fight.play('riposte', null); let last = 99, n = 0; while (s.player.act && n++ < 200) { s.step(NO_INPUT); const v = d.draw(s); look(t, s, v); up.set(0, 1, 0).applyQuaternion(v.bone('Chest').getWorldQuaternion(q)); last = up.angleTo(new Vector3(0, 1, 0)) * D; }
      expect(n).toBeGreaterThan(20); expect(t.bad).toEqual([]); expect(last, 'upright at the end').toBeLessThan(25);
    } finally { Object.assign(row, { go: undefined }, was); }
  });
});
