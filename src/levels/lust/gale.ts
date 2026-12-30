import type { RouteMode, V3 } from '../../sim/types.ts';
import { at } from '../kit.ts';
import { AXIS, type Plan } from './plan.ts';
/** 4b. Inside the storm. One river of air turns about the tower; three torn stones hang in it, each with a soul who was carried here. Any order. */
export const RING = 33;
/** How far under the middle of the wind a stone's top lies: whoever jumps at its inner edge is taken. */
const UNDER = 1.4, EDGE = 37.3;
export const ringY = (deg: number) => 17 - 3 * Math.cos((deg - 180) * Math.PI / 180);
/** A point on the storm: angle in degrees (0 is south, 90 east), distance from the axis, height. It turns the way the dead do, angle falling. */
export const gale = (deg: number, r = RING, y = ringY(deg)): V3 => at(AXIS.x + Math.sin(deg * Math.PI / 180) * r, y, AXIS.z + Math.cos(deg * Math.PI / 180) * r);
/** A stone in the storm. `d` is its length outward from the wind, `w` its width along it, `y` its top. */
export interface Isle { id: string; deg: number; w: number; d: number; y: number; r: number }
const isle = (id: string, deg: number, w: number, d: number, y = ringY(deg) - UNDER, near = EDGE): Isle => ({ id, deg, w, d, y, r: near + d / 2 });
export const ISLES: Record<'dido' | 'cleopatra' | 'helen' | 'achilles', Isle> = {
  dido: isle('dido', 105, 12, 11), cleopatra: isle('cleopatra', 352, 17, 15), helen: isle('helen', 245, 13, 13), achilles: isle('achilles', 302, 16, 15, 37, 43),
};
/** A place on a stone: `out` metres from its inner edge, `side` metres along it the way the wind goes, `up` above its top. */
export const on = (s: Isle, out: number, side = 0, up = 0): V3 => { const a = s.deg * Math.PI / 180, r = s.r - s.d / 2 + out; return at(AXIS.x + Math.sin(a) * r - Math.cos(a) * side, s.y + up, AXIS.z + Math.cos(a) * r + Math.sin(a) * side); };
export const STREAMS: { id: string; path: V3[]; radius: number; speed: number; loop?: boolean; off?: boolean; land?: V3 }[] = [
  { id: 'gale', path: Array.from({ length: 24 }, (_, i) => gale(180 - i * 15)), loop: true, radius: 3.2, speed: 11 },
  /** From the pulpit into the ring. It opens when the crown is won. */
  { id: 'mouth', off: true, path: [at(-5, 13.4, -284), at(-6, 13.8, -291), at(-4.6, 14, -299), gale(172)], radius: 3, speed: 11 },
  /** The harder way: a thread of faster air outside the ring, up to a stone that nothing points at; and the way home from it. */
  { id: 'thread', path: [gale(76, 36.4, ringY(76) + 0.6), gale(64, 37.2, ringY(64) + 1.6), gale(50, 40, 24), gale(32, 44, 28), gale(10, 45, 34), gale(345, 43, 37), gale(326, 47, 39.5), gale(312, 49, 38.6)], radius: 2, speed: 13 },
  { id: 'home', path: [gale(314, 40.4, 38.2), gale(303, 40, 38.2), gale(292, 38.6, 34), gale(280, 35.6, 25), gale(268, 33.4, ringY(268) + 1.4), gale(254, RING, ringY(254) + 0.2), gale(246, RING, ringY(246))], radius: 2.6, speed: 12 },
  /** When the last keeper falls: up and round, inside the ring. It dies before it arrives; whoever would rise must leap in to the next. */
  { id: 'ascent', off: true, path: [gale(244, 31.6, ringY(244) + 0.4), gale(230, 31.2, ringY(230) + 0.8), gale(214, 30, 18.6), gale(190, 28.6, 21.5), gale(160, 28.5, 24.5), gale(130, 28.5, 27), gale(100, 28, 29.5), gale(70, 27, 31.5), gale(42, 26, 32.5), gale(20, 26, 32.5)], radius: 3, speed: 13 },
  /** Down from the top of Helen's tower: whoever steps off its inner side is carried back to the ring. It wakes when nothing keeps her. */
  { id: 'fall', off: true, path: [gale(253, 38.2, 21.2), gale(246, 38.2, 20.2), gale(237, 36, 17.6), gale(228, 33.6, ringY(228) + 0.4)], radius: 2.6, speed: 12 },
  { id: 'heart', off: true, path: [gale(96, 18, 29), gale(74, 18, 31), gale(46, 18.6, 33.4), gale(14, 18, 36.5), gale(340, 18, 40), gale(310, 17, 42), gale(326, 9, 41.5)], land: at(-8.4, 24, -280.4), radius: 2.6, speed: 12 },
  /** From the stone past the end of the ascent, up into the wind about the keep. */
  { id: 'after', off: true, path: [at(-8.9, 30.1, -248.2), at(-13, 32.6, -252), at(-17.6, 37.4, -256.6), at(-17, 41.6, -261.4), at(-9, 41.5, -264.5)], land: at(-8.4, 24, -280.4), radius: 2.4, speed: 12 },
];
/** "And more than a thousand / Shades did he name and point out with his finger" (5.67-68). Whoever stays in the ascent until it dies is flung on to this, and it is not empty. Nobody has to come here. */
export const FLUNG = { x: -5.7, y: 28, z: -242, w: 10, d: 12, yaw: -1.06 };
/** Teeth of rock standing in the wind: steer. Worn through, so none bears a man's weight and nobody is left stranded on one. Angle, offset across, and which height they reach. */
export const TEETH: [deg: number, r: number, top: number][] = [[140, 34.6, 21], [68, 31.4, 24], [30, 34.6, 25], [330, 31.4, 24], [283, 34.4, 22], [212, 35.8, 20], [146, 30.2, 31], [6, 21.6, 41], [22, 22.6, 40]];
export function storm(p: Plan) {
  const { k, triggers, enemies } = p, rad = Math.PI / 180, go = (mode: RouteMode, v: V3, r?: number) => k.go(mode, v.x, v.y, v.z, r), low = (v: V3) => at(v.x, v.y - 0.9, v.z);
  for (const { path, ...o } of STREAMS) k.stream(path, o);
  TEETH.forEach(([deg, r, top], i) => { const c = gale(deg, r); k.lie(c.x, top, c.z, 1.7, 1.7, top + 60, { id: `tooth${i}`, yaw: deg * rad, delay: 0.9, back: 5 }); });
  const { dido, cleopatra, helen, achilles } = ISLES;
  for (const s of Object.values(ISLES)) { const c = on(s, s.d / 2); k.slab(c.x, s.y, c.z, s.w, s.d, 7, { id: `isle-${s.id}`, yaw: s.deg * rad }); }
  const block = (s: Isle, id: string, out: number, side: number, w: number, d: number, h: number, o = {}) => { const c = on(s, out, side); return k.slab(c.x, s.y + h, c.z, w, d, h, { id, yaw: s.deg * rad, skin: 'masonry', ...o }); };
  const foe = (s: Isle, id: string, kind: 'umbra' | 'archer' | 'brute', out: number, side: number, up = 0, patrol?: V3[]) => enemies.push({ id, kind, p: on(s, out, side, up), yaw: s.deg * rad, group: id === 'keep-h2' ? 'gate' : s.id, patrol });
  const arrive = (s: Isle, scene: string, more: Parameters<Plan['check']>[6] = []) => { const c = on(s, s.d / 2), l = Math.min(s.w, s.d) - 3; p.check(`cp-${s.id}`, c.x, s.y, c.z, l, l, [{ do: 'cutscene', id: scene }, { do: 'heal' }, ...more!]); };
  // Dido: she broke faith with the ashes. A bier, and two who keep her there.
  block(dido, 'bier', 8.6, 0, 3, 1.4, 0.9); foe(dido, 'keep-d1', 'umbra', 6.5, -3.4); foe(dido, 'keep-d2', 'umbra', 6.5, 3.4); arrive(dido, 'lust-dido');
  // Cleopatra: two bowmen on her dais command the wind as well as the stone. Whoever rides past is shot at.
  block(cleopatra, 'dais', 12.6, 0, 16, 4.4, 2.4, { climb: true }); block(cleopatra, 'dais-wall1', 3.6, -5, 3, 0.9, 1.5); block(cleopatra, 'dais-wall2', 3.6, 5, 3, 0.9, 1.5);
  foe(cleopatra, 'keep-c1', 'archer', 12.4, -5.6, 2.4); foe(cleopatra, 'keep-c2', 'archer', 12.4, 5.6, 2.4); foe(cleopatra, 'keep-c3', 'umbra', 8.4, 0); arrive(cleopatra, 'lust-cleopatra');
  // Helen: a tower of her own. Up the side the watch does not look at, and down on them from behind; then a long fall back into the wind.
  block(helen, 'topless', 8.2, 0, 8.6, 8.4, 9, { climb: true }); foe(helen, 'keep-h1', 'umbra', 9.4, 0, 9, [on(helen, 9.8, -2.6, 9), on(helen, 9.8, 2.6, 9)]); foe(helen, 'keep-h2', 'umbra', 2, 3.6, 0, [on(helen, 2, 4.4), on(helen, 2, -3)]); arrive(helen, 'lust-helen');
  // Achilles, whom nothing points at.
  for (const s of [-1, 1]) block(achilles, `shield${s}`, 9, s * 7.4, 0.8, 11, 1.1); block(achilles, 'shield0', 14.4, 0, 14, 0.8, 1.1);
  foe(achilles, 'myrmidon1', 'umbra', 8, -4, 0); foe(achilles, 'myrmidon2', 'umbra', 8, 4, 0); foe(achilles, 'pelides', 'brute', 11, 0, 0); arrive(achilles, 'lust-achilles');
  triggers.push({ id: 'combated', cleared: 'achilles', actions: [{ do: 'checkpoint' }, { do: 'heal' }, { do: 'ire', to: 100 }, { do: 'hint', text: 'Leap from the inner edge. The storm will bring you home' }] });
  // One keeper after another, in any order: each pair of these waits for the one before.
  for (const [q, name, more] of [[dido, 'Dido', {}], [cleopatra, 'Cleopatra', {}], [helen, 'Helen', { after: 'free-gate' }]] as const) triggers.push({ id: `free-${q.id}`, cleared: q.id, ...more, actions: [{ do: 'checkpoint' }, { do: 'heal' }, { do: 'hint', text: `Nothing keeps ${name} now but the wind` }, ...(q === helen ? [{ do: 'switch', id: 'fall', on: true } as const] : [])] });
  triggers.push({ id: 'free-two', cleared: 'cleopatra', after: 'free-dido', actions: [] }, { id: 'free-gate', cleared: 'gate', actions: [] }, { id: 'free-three', cleared: 'gate', after: 'free-two', actions: [] }, { id: 'keepers-gone', cleared: 'helen', after: 'free-three', delay: 1.5, actions: [{ do: 'switch', id: 'ascent', on: true }, { do: 'switch', id: 'heart', on: true }, { do: 'checkpoint' }, { do: 'objective', text: 'Rise with the storm' }, { do: 'hint', text: 'A new wind climbs inside the ring. Lean right to take it. Before it dies, leap right, to the wind about the keep' }] });
  { const q = FLUNG, c = Math.cos(q.yaw), n = Math.sin(q.yaw), off = (x: number, z: number, y = 0): V3 => at(q.x + x * c + z * n, q.y + y, q.z - x * n + z * c);
    k.slab(q.x, q.y, q.z, q.w, q.d, 3, { id: 'isle-flung', yaw: q.yaw }).astray = true; /* What is left of its house: two corners, too low to hide behind and high enough to be thrown against. */ for (const [i, x, z, w, d, h] of [[1, 4.5, 3.4, 0.9, 5, 2.4], [2, 1.6, 5.5, 5, 0.9, 1.5]] as const) { const b = off(x, z); k.slab(b.x, q.y + h, b.z, w, d, h, { id: `flung-wall${i}`, yaw: q.yaw, skin: 'masonry' }).astray = true; }
    for (const [i, x, z] of [[1, -2, 3.6], [2, 2, 3.6]] as const) enemies.push({ id: `flung${i}`, kind: 'umbra', breed: 'clasped', pair: 'flung', p: off(x, z), yaw: q.yaw, group: 'flung', dormant: true }); enemies.push({ id: 'flung3', kind: 'umbra', breed: 'carried', rank: 'common', p: off(3, -1), yaw: q.yaw, group: 'flung', dormant: true });
    triggers.push({ id: 'flung', zone: { c: at(q.x, q.y + 1.4, q.z), h: at(5, 2, 5) }, actions: [{ do: 'spawn', group: 'flung' }] }, { id: 'flung-free', cleared: 'flung', actions: [{ do: 'switch', id: 'after', on: true }, { do: 'heal' }, { do: 'ire', to: 100 }, { do: 'hint', text: 'The wind takes hold again. Leap in, and it goes up to the keep' }] }); }
  // The way the bot goes: with the wind, one stone after another.
  const fly = (...d: number[]) => d.forEach(q => go('fly', low(gale(q)), 3.4)), until = (s: Isle, out: number, side = 0, id = s.id) => { const c = on(s, out, side); k.wait(c.x, c.y, c.z, `free-${id}`, 1.4); };
  k.go('run', -5, 12, -283.4, 1); go('fly', low(at(-5.6, 13.9, -293)), 3); fly(158, 122); go('run', on(dido, 2.4)); go('fight', on(dido, 6)); until(dido, 5); go('run', on(dido, 1.6));
  fly(84, 48, 14); go('run', on(cleopatra, 2.4)); go('fight', on(cleopatra, 8.4)); go('climb', on(cleopatra, 11.4, 0, 2.4)); go('fight', on(cleopatra, 12.4, -5, 2.4)); go('fight', on(cleopatra, 12.4, 5, 2.4)); go('run', on(cleopatra, 8, 5)); until(cleopatra, 7); go('run', on(cleopatra, 1.6));
  fly(336, 306, 264); go('run', on(helen, 2)); go('fight', on(helen, 1.9, 3.4)); until(helen, 2, 1, 'gate'); go('climb', on(helen, 5.6, 0, 9)); go('fight', on(helen, 9, 0, 9)); { const c = on(helen, 7, 0, 9); k.wait(c.x, c.y, c.z, 'keepers-gone', 1.4); } go('run', on(helen, 5, 0, 9));
  const way = (id: string, ...n: number[]) => n.forEach(q => go('fly', low(STREAMS.find(s => s.id === id)!.path[q]), 3)); fly(236); way('ascent', 2, 3, 4, 5); way('heart', 2, 3, 4, 5); go('run', at(-8.4, 24, -280.4), 1.6);
}
