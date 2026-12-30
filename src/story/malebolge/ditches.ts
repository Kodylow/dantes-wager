import type { Cast, Line, Scene } from '../types.ts';
import type { V3 } from '../../sim/types.ts';
import { brow, cutIn } from '../frame.ts';
import { at, FLAME } from './faces.ts';
import { dikeTop, dikeZ, ditch, PITCH_Y } from '../../levels/malebolge/layout.ts';

/** The cantos that were only walked through: Nicholas in his font (19), the grafter's trick (22), the climb and Vanni Fucci (24), the logician (27), Geri del Bello (29).
 *  They are played where the player stands, and what is not a figure is moved by render/props/malebolge/ditches.ts, east-flock.ts and east-crowds.ts: keep shot order in step there. */
const D = 'dante', V = 'virgil', S = Math.PI;
const on = (o: V3) => (x: number, y: number, z: number): V3 => ({ x: o.x + x, y: o.y + y, z: o.z + z });
const q = (who: string, c: number, a: number, b: number, text: string): Line => ({ who, text, ref: [c, a, b] });
const who = (n: string, p: V3, yaw: number, pose?: Cast['pose'], to?: V3): Cast => ({ who: n, p, yaw, pose, to });

/** The guarded font, on its stone table. */
export const FONT: V3 = { x: 8.5, y: ditch(3).floor + 2.6, z: -112 };
/** Where the Ten stop on the walk, and the edge they stop at. */
export const HALT: V3 = { x: -46, y: dikeTop(5), z: dikeZ(5) };
/** Where Vanni Fucci burns, and stands up. */
export const PYRE: V3 = { x: -311, y: dikeTop(7), z: dikeZ(7) + 0.5 };

const f = on(FONT), confessor = [who(D, f(0.5, 0, 2.1), 0.15), who(V, f(2.6, 0, 3), 0.7)];
const nicholas: Scene = {
  id: 'malebolge-nicholas', canto: 'Canto XIX',
  teach: { point: 'A pope sold what was given to him free. He takes Dante for the next pope, come to push him further down the hole: he knows his successor, because he knows the trade.', source: 'Inferno 19.52-57, 69-78, 90-114' },
  shots: cutIn([
    { dur: 5.5, from: f(-2.5, 0.75, -3.2), to: f(-1.9, 0.9, -2.7), look: f(0.3, 1.05, 0.6), fov: 46, cast: confessor, line: q('nicholas', 19, 53, 53, 'Dost thou stand there already, Boniface?'), film: { focus: f(0, 0.8, 0) } },
    { dur: 5, from: f(-1.9, 1.7, 4.8), to: f(-1.7, 1.6, 4.3), look: f(1.3, 1.2, 1.4), fov: 38, cast: [who(D, f(0.5, 0, 2.1), 0.15), who(V, f(2.3, 0, 2.7), 1.2, 'point')], line: q(V, 19, 61, 62, 'Say to him straightway,\n‘I am not he, I am not he thou thinkest.’') },
    { dur: 7, from: f(3.4, 0.45, -1.8), to: f(2.8, 0.5, -1.4), look: f(-0.2, 0.8, 0.2), fov: 40, cast: confessor, line: q('nicholas', 19, 71, 72, 'So eager to advance the cubs, that wealth\nAbove, and here myself, I pocketed.'), film: { focus: f(0, 0.8, 0) } },
    { dur: 7, from: f(-3.6, 1.5, 0.4), to: f(-3.1, 1.5, 0.7), look: f(0.2, 1.15, 1.6), fov: 38, cast: confessor, line: q(D, 19, 90, 92, 'I pray thee tell me now how great a treasure\nOur Lord demanded of Saint Peter first,') },
    { dur: 5, from: f(-1.7, 0.45, -3.4), to: f(-1.5, 0.5, -3), look: f(0.6, 1.3, 1.8), fov: 42, cast: [who(D, f(0.3, 0, 1.7), 0, 'point'), who(V, f(2.6, 0, 3), 0.7)], line: q(D, 19, 93, 93, 'Truly he nothing asked but ‘Follow me.’') },
    { dur: 5.5, from: f(3.6, 0.5, -3.2), to: f(3, 0.6, -2.8), look: f(0, 1.35, 1.2), fov: 44, cast: [who(D, f(0.3, 0, 1.7), 0, 'point'), who(V, f(2.6, 0, 3.6), 0.7)], line: q(D, 19, 112, 112, 'Ye have made yourselves a god of gold and silver;'), film: { focus: D } },
    { dur: 6, from: f(-3.2, 0.9, 3.9), to: f(-3.7, 1.1, 4.4), look: f(0, 0.9, 0), fov: 42, cast: [who(D, f(0.6, 0, 2.5), 0.2), who(V, f(2.6, 0, 3.6), 0.7)], line: q(D, 19, 120, 120, 'He struggled violently with both his feet.'), film: { focus: f(0, 0.8, 0), beats: [
      { at: 0.1, glow: { p: f(0, 1.5, 0), colour: 0xff7a2c, power: 40, radius: 9, secs: 4 }, burst: { p: f(0, 0.9, 0), what: 'embers', size: 3, n: 60, wide: 0.8, deep: 0.8, up: true }, sound: { name: 'burn', p: f(0, 1, 0), db: 2 } },
      { at: 0.62, shake: 0.9, secs: 0.9, slow: [0.35, 0.5], burst: [{ p: f(0, 0.4, 0), what: 'dust', size: 3, n: 22, wide: 2, deep: 2 }, { p: f(0, 0.8, 0), what: 'sparks', size: 3, n: 40, wide: 0.6, deep: 0.6 }], rubble: { p: f(0, 0.3, -0.4), n: 26, size: 0.3, speed: 4.2, wide: 1.4, deep: 1.2, floor: FONT.y, dir: { x: 0.3, y: 1, z: -0.8 } }, sound: [{ name: 'crack', p: f(0, 0.5, 0), db: 5 }, { name: 'crumble', p: f(0, 0.5, 0), db: 2, after: 0.12 }] },
    ] } },
  ], {
    0: { own: { dur: 4 }, then: [at('dante', f(0.5, 0, 2.1), f(-0.2, 1.25, -1), 28, 2.8, { ...FLAME })] },
    1: { first: [at('virgil', f(2.3, 0, 2.7), brow(f(0.5, 0, 2.1)), -30, 2.6, { ...FLAME })], own: { dur: 3 } },
    2: { own: { dur: 5.6 } },
    3: { own: { dur: 3.6 }, then: [at('dante', f(0.5, 0, 2.1), f(-0.2, 1.25, -1), -28, 3.6, { ...FLAME, h: 0.36 })] },
    5: { own: { dur: 2.6 }, then: [at('dante', f(0.3, 0, 1.7), f(-0.2, 1.25, -1), 28, 3.2, { ...FLAME, h: 0.38, push: 0.14 })] },
  }),
};

const h = on(HALT), pitch = PITCH_Y - HALT.y, pair = [who(D, h(4.6, 0, -2.4), S - 0.5), who(V, h(5.8, 0, -1.2), S - 0.8)];
const grafter: Scene = {
  id: 'malebolge-grafter', canto: 'Canto XXII',
  teach: { point: 'A grafter lives by the deal under the table, and he does it to the devils too. They are made fools of by the very thing they punish, and it is Dante who will be made to pay for it.', source: 'Inferno 22.97-132; the last clause is 23.13-18' },
  shots: cutIn([
    { dur: 6, from: h(6.4, 1.3, 12.6), to: h(4, 0.9, 11.4), look: h(-0.4, 1.2, 1), fov: 44, cast: pair, line: q('ciampolo', 22, 99, 100, 'Tuscans or Lombards, I will make them come.\nBut let the Malebranche cease a little,'), film: { focus: h(0, 0.8, 5), path: 'line' } },
    { dur: 6, from: h(3.7, 1.5, 7.4), to: h(3.2, 1.5, 7), look: h(-1.6, 1.7, 1), fov: 25, line: q('cagnazzo', 22, 107, 108, 'Just hear the trick\nWhich he has thought of, down to throw himself!'), film: { focus: h(-2, 2, 1), beats: [{ at: 0.1, sound: { name: 'g_jeer', p: h(-2, 2, 1), db: 3 } }] } },
    { dur: 7, from: h(-4.6, 0.8, 7.6), to: h(-4, 0.9, 7), look: h(1.1, 1.35, 1.8), fov: 48, line: q('alichino', 22, 113, 115, 'If thou dive,\nI will not follow thee upon the gallop,\nBut I will beat my wings above the pitch;'), film: { focus: h(1.6, 2, 1.4), beats: [{ at: 0.35, sound: { name: 'wing', p: h(1.6, 2, 1.4), db: 4 } }] } },
    { dur: 5.5, from: h(7.6, 0.5, 9.4), to: h(8, 0.2, 10.2), look: h(-0.2, 0.9, 6), lookTo: h(-0.4, -1.4, 9), fov: 48, line: q(D, 22, 122, 123, 'Planted his feet on land, and in a moment\nLeaped, and released himself from their design.'), film: { focus: h(0, 0.6, 7), path: 'line', beats: [{ at: 0.52, slow: [0.35, 0.7], sound: { name: 'gust', p: h(0, 0, 8), db: 2 } }] } },
    { dur: 6, from: h(9, pitch + 2, 17), to: h(8, pitch + 1.6, 16), look: h(-0.4, pitch + 3.4, 11.5), lookTo: h(-0.4, pitch + 5, 11), fov: 50, line: q(D, 22, 130, 131, 'Not otherwise the duck upon a sudden\nDives under, when the falcon is approaching,'), film: { focus: h(0, pitch + 2, 11), path: 'line', beats: [
      { at: 0.23, shake: 0.4, secs: 0.6, burst: { p: h(0, pitch + 0.2, 11.4), what: 'spray', size: 4, n: 60, wide: 1.4, deep: 1.4, up: true, tint: 0x1a120c }, sound: { name: 'land_crush', p: h(0, pitch, 11.4), db: 3 } },
      { at: 0.42, shake: 0.5, secs: 0.6, burst: { p: h(0, pitch + 0.4, 11), what: 'smoke', size: 3, n: 14, wide: 3, deep: 2 }, sound: [{ name: 'wing', p: h(0, pitch + 2, 11), db: 6 }, { name: 'g_growl', p: h(0, pitch + 3, 11), db: 3 }] },
    ] } },
    { dur: 5.5, from: h(8, 1.9, -5), to: h(7.2, 1.8, -4.4), look: h(-0.6, 1.5, 3), fov: 44, cast: pair, line: q(D, 22, 124, 124, 'Whereat each one was suddenly stung with shame'), film: { focus: h(0, 2, 3), beats: [{ at: 0.45, shake: 0.3, secs: 0.4, sound: [{ name: 'growl', p: h(0, 1.5, 3), db: 5 }, { name: 'g_snuffle', p: h(-2, 1.5, 3), db: 3, after: 0.5 }] }] } },
  ], {
    0: { own: { dur: 5 }, then: [at('dante', h(4.6, 0, -2.4), h(0, 2, 3), -28, 2.8)] },
    5: { then: [at('dante', h(4.6, 0, -2.4), h(0, 2, 3), 28, 2.8, { h: 0.36 })] },
  }),
};

const r = on({ x: -318, y: dikeTop(6), z: dikeZ(6) + 2.2 });
const rise: Scene = {
  id: 'malebolge-rise', canto: 'Canto XXIV',
  teach: { point: 'Seeing Hell truly is not enough to get out of it. Dante has breath for the climb only after he says that he has.', source: 'Inferno 24.43-60; the reading is ours' },
  shots: cutIn([
    { dur: 5, from: r(4.4, 0.7, 3), to: r(3.9, 0.75, 2.6), look: r(0, 0.7, 0), fov: 38, cast: [who(D, r(0, 0, 0), S + 0.9, 'sit'), who(V, r(-3.4, 0, -1.6), S + 0.3)], line: q(D, 24, 44, 45, 'I could go no farther,\nNay, I sat down upon my first arrival.') },
    { dur: 5.5, from: r(1.7, 1, 2.9), to: r(1.4, 1.1, 2.6), look: r(-1.4, 1.35, -0.8), fov: 40, cast: [who(D, r(0, 0, 0), S + 0.9, 'sit'), who(V, r(-2.2, 0, -1.2), S + 1.0)], line: q(V, 24, 46, 46, 'Now it behoves thee thus to put off sloth') },
    { dur: 6.5, from: r(-5, 1, 2.6), to: r(-4.4, 1.05, 2.4), look: r(-1, 1.1, -0.5), fov: 40, cast: [who(D, r(0, 0, 0), S + 0.9, 'sit'), who(V, r(-2.2, 0, -1.2), S + 1.0, 'point')], line: q(V, 24, 52, 53, 'And therefore raise thee up, o’ercome the anguish\nWith spirit that o’ercometh every battle,') },
    { dur: 5.5, from: r(3, 0.5, 3.8), to: r(3.8, 0.8, 4.6), look: r(-0.2, 1.3, -0.4), fov: 42, cast: [who(D, r(0, 0, 0), S + 0.5, 'stand', r(0.3, 0, 0.5)), who(V, r(-2.2, 0, -1.2), S + 1.2)], line: q(D, 24, 60, 60, 'Go on, for I am strong and bold.') },
  ], {
    0: { own: { dur: 4.6 } },
    1: { first: [at('virgil', r(-2.2, 0, -1.2), r(0, 1, 0), 32, 2.8, { power: 30 })], own: { dur: 2.8 } },
    2: { own: { dur: 4 }, then: [at('virgil', r(-2.2, 0, -1.2), r(0, 1.2, 0), -30, 3, { h: 0.36, power: 30 })] },
    3: { first: [at('dante', r(0.3, 0, 0.5), brow(r(-2.2, 0, -1.2)), -32, 3.2, { h: 0.37, push: 0.14 })], own: { dur: 3 } },
  }),
};

const y = on(PYRE), us = [who(D, y(3.4, 0, 1.4), 1.1), who(V, y(4.8, 0, 2.6), 1.0)];
const ashes: Scene = {
  id: 'malebolge-ashes', canto: 'Canto XXIV',
  teach: { point: 'The poets gave the phoenix this death, and it was a wonder. Here it is a sentence: he is given himself back so that it can be done to him again.', source: 'Inferno 24.97-120; the reading is ours' },
  shots: cutIn([
    { dur: 5.5, from: y(-3.6, 0.9, 3.8), to: y(-3.1, 1, 3.4), look: y(0.4, 1.1, 0), fov: 42, cast: [who('umbra', y(0, 0, 0), -1.9, 'reach'), ...us], line: q(D, 24, 101, 102, 'He took fire, and burned; and ashes wholly\nBehoved it that in falling he became.'), film: { focus: y(0, 1.1, 0), beats: [
      { at: 0.06, shake: 0.5, secs: 0.6, fire: { p: y(0, 0, 0), n: 14, size: 0.85, wide: 0.8, deep: 0.8, rise: 0.25, secs: 7, lift: 0.7 }, burst: [{ p: y(0, 1, 0), what: 'flash', size: 3, n: 1 }, { p: y(0, 1, 0), what: 'embers', size: 4, n: 90, wide: 0.7, deep: 0.7, up: true }], sound: { name: 'burn', p: y(0, 1, 0), db: 6 } },
    ] } },
    { dur: 6, from: y(-2.6, 0.45, 2.7), to: y(-2.1, 0.35, 2.2), look: y(0, 0.35, 0), fov: 38, cast: us, line: q(D, 24, 104, 105, 'The ashes drew together, and of themselves\nInto himself they instantly returned.'), film: { focus: y(0, 0.3, 0), beats: [
      { at: 0.05, burst: { p: y(0, 0.15, 0), what: 'smoke', size: 1.3, n: 8, wide: 0.8, deep: 0.8, up: true } },
      { at: 0.55, glow: { p: y(0, 0.5, 0), colour: 0xff6a22, power: 18, radius: 7, secs: 2.5 }, burst: { p: y(0, 0.2, 0), what: 'embers', size: 2, n: 70, wide: 0.8, deep: 0.8, up: true }, sound: { name: 'gust', p: y(0, 0.5, 0), db: 4 } },
    ] } },
    { dur: 6.5, from: y(-3.2, 0.7, 2.6), to: y(-3.6, 0.9, 3), look: y(0.2, 0.95, 0.1), fov: 42, cast: [who('umbra', y(0, 0, 0), -2.1, 'kneel'), ...us], line: q(D, 24, 115, 116, 'When he arises and around him looks,\nWholly bewildered by the mighty anguish'), film: { focus: y(0, 0.9, 0), beats: [
      { at: 0.0, burst: [{ p: y(0, 0.7, 0), what: 'smoke', size: 2, n: 14, wide: 0.7, deep: 0.7, up: true }, { p: y(0, 0.6, 0), what: 'embers', size: 2.4, n: 50, wide: 0.6, deep: 0.6, up: true }], sound: { name: 'gust', p: y(0, 0.5, 0), db: 5 } },
    ] } },
    { dur: 5, from: y(5.6, 1.9, 4), to: y(5.2, 1.8, 3.6), look: y(0.2, 1.1, 0), fov: 38, cast: [who('umbra', y(0, 0, 0), -2.1, 'stand'), ...us], line: q(D, 24, 119, 119, 'Justice of God! O how severe it is,'), film: { focus: y(0, 1.2, 0) } },
  ], {
    1: { then: [at('dante', y(3.4, 0, 1.4), y(0, 1.4, 0), 28, 2.8, { ...FLAME })] },
    3: { own: { dur: 2.8 }, then: [at('dante', y(3.4, 0, 1.4), y(0, 1.6, 0), -28, 3.2, { ...FLAME, h: 0.36 })] },
  }),
};

const held = [who(D, y(2.8, 0, 1.6), 1.0, 'point'), who(V, y(4.4, 0, 2.9), 1.0)];
const fucci: Scene = {
  id: 'malebolge-fucci', canto: 'Canto XXIV',
  teach: { point: 'He has nothing left to steal but Dante’s peace, so he foretells the ruin of the Whites, which is Dante’s own party. Then he makes an obscene sign at God, and the snakes shut his mouth.', source: 'Inferno 24.122-151; 25.1-9. The poet, writing in exile, knew that it had come true.' },
  shots: cutIn([
    { dur: 7, from: y(-2.7, 0.95, 3), to: y(-2.3, 1, 2.7), look: y(0.5, 1.1, 0.3), fov: 42, cast: held, line: q('fucci', 24, 125, 126, 'I’m Vanni Fucci,\nBeast, and Pistoia was my worthy den.'), film: { focus: y(0, 1, 0) } },
    { dur: 6, from: y(-1.9, 0.75, 3.3), to: y(-1.6, 0.8, 2.9), look: y(0, 0.95, 0), fov: 25, cast: [], line: q('fucci', 24, 137, 138, 'So low am I put down because I robbed\nThe sacristy of the fair ornaments'), film: { focus: y(0, 1, 0) } },
    { dur: 6.5, from: y(-3.2, 0.5, 1.8), to: y(-2.6, 0.55, 1.6), look: y(0.6, 1.2, 0.4), fov: 42, cast: held, line: q('fucci', 24, 149, 150, 'It shall suddenly rend the mist asunder,\nSo that each Bianco shall thereby be smitten.'), film: { focus: y(0, 1.3, 0), beats: [{ at: 0.3, shake: 0.35, secs: 1.4, sound: { name: 'g_earth', p: y(0, 6, -12), db: 2 } }] } },
    { dur: 5.5, from: y(1, 1.75, -1.9), to: y(0.8, 1.7, -1.6), look: y(2.9, 1.35, 1.7), fov: 38, cast: [who(D, y(2.8, 0, 1.6), 1.0), who(V, y(4.4, 0, 2.9), 1.0)], line: q('fucci', 24, 151, 151, 'And this I’ve said that it may give thee pain.'), film: { focus: D } },
    { dur: 5.5, from: y(-1.8, 0.35, 3.3), to: y(-1.5, 0.3, 3), look: y(0, 1.6, 0), fov: 48, cast: [], line: q('fucci', 25, 3, 3, 'Take that, God, for at thee I aim them.'), film: { focus: y(0, 1.5, 0) } },
    { dur: 7, from: y(-3.1, 1.2, 2.7), to: y(-2.5, 1.15, 2.2), look: y(0, 1.15, 0), fov: 30, cast: [], line: q(D, 25, 5, 6, 'For one entwined itself about his neck\nAs if it said: “I will not thou speak more;”'), film: { focus: y(0, 1, 0), beats: [
      { at: 0.22, sound: { name: 'gust', p: y(0, 0.5, 0), db: 3 } }, { at: 0.5, shake: 0.4, secs: 0.5, burst: { p: y(0, 0.1, 0), what: 'dust', size: 1.4, n: 12, wide: 1, deep: 1 }, sound: { name: 'g_snuffle', p: y(0, 1, 0), db: 2 } },
    ] } },
  ], {
    0: { own: { dur: 4.4 }, then: [at('dante', y(2.8, 0, 1.6), y(0, 1.5, 0), 28, 3)] },
    3: { own: { dur: 2.6 }, then: [at('dante', y(2.8, 0, 1.6), y(0, 1.5, 0), -28, 3.4, { h: 0.38, push: 0.14 })] },
  }),
};

/** Where Guido's flame stands by the road to hear who holds it. */
export const GUIDO: V3 = { x: -263.4, y: dikeTop(8), z: dikeZ(8) - 2.6 };
const c = on({ x: -262, y: dikeTop(8), z: dikeZ(8) }), walkers = [who(D, c(1.2, 0, 0.9), 0.35), who(V, c(2.6, 0, 1.9), 0.5)], flame = c(-1.4, 1.2, -2.6), black = who('cherub', c(-26, 0, 0), -S / 2, 'point');
const logician: Scene = {
  id: 'malebolge-logician', canto: 'Canto XXVII',
  teach: { point: 'Guido was forgiven before he sinned, so he sinned. It cannot work: to repent is to stop wanting the thing, and he still wanted it. Hell’s lawyer wins the case with plain logic.', source: 'Inferno 27.67-123' },
  shots: cutIn([
    { dur: 6, from: c(-4.8, 1.2, 1.9), to: c(-4.4, 1.2, 1.6), look: c(0, 1.25, -0.9), fov: 46, cast: walkers, line: q('guido', 27, 67, 67, 'I was a man of arms, then Cordelier'), film: { focus: flame, beats: [
      { at: 0, sound: { name: 'burn', p: flame, db: 1 } } ] } },
    { dur: 8, from: c(-2.9, 1.1, -6), to: c(-2.7, 1.15, -5.6), look: c(0.3, 0.95, -0.6), fov: 46, cast: walkers, line: q('guido', 27, 112, 114, 'Francis came afterward, when I was dead,\nFor me; but one of the black Cherubim\nSaid to him: ‘Take him not; do me no wrong;'), film: { focus: flame, beats: [
      { at: 0.1, shaft: { p: c(4.2, 0, 4.6), wide: 1.8, secs: 6 } } ] } },
    { dur: 7, from: c(-19.4, 1, 1.8), to: c(-20.4, 1.1, 1.4), look: c(-26, 1.8, 0), fov: 46, cast: [black], line: q('cherub', 27, 118, 119, 'For who repents not cannot be absolved,\nNor can one both repent and will at once,'), film: { focus: 'cherub', beats: [{ at: 0.1, sound: { name: 'g_growl', p: c(-26, 2, 0), db: 2 } }] } },
    { dur: 6, from: c(-4.4, 0.9, -5.4), to: c(-4.9, 0.8, -5.9), look: c(-0.6, 1.4, -1.2), fov: 48, cast: walkers, line: q('guido', 27, 121, 122, 'O miserable me! how I did shudder\nWhen he seized on me'), film: { focus: flame, beats: [
      { at: 0.5, shake: 0.7, secs: 0.8, burst: [{ p: flame, what: 'embers', size: 4, n: 90, wide: 0.6, deep: 0.6, up: true }, { p: flame, what: 'smoke', size: 2.5, n: 12, wide: 0.6, deep: 0.6, up: true }], sound: [{ name: 'wing', p: flame, db: 6 }, { name: 'gust', p: flame, db: 4, after: 0.1 }] } ] } },
  ], {
    0: { then: [at('dante', c(1.2, 0, 0.9), c(-1.4, 1.5, -2.6), 28, 3, { ...FLAME })] },
    2: { own: { dur: 5.6 } },
  }),
};

const g = on({ x: -295.4, y: dikeTop(9), z: dikeZ(9) + 4.4 }), floor = dikeTop(8) - 2 - dikeTop(9);   // the last length of the dike from which the ninth floor can be seen
const geri: Scene = {
  id: 'malebolge-geri', canto: 'Canto XXIX',
  teach: { point: 'Geri was Dante’s own kin, murdered, and nobody has avenged him. Dante has just watched what revenge makes of men, and the debt still pulls at him. He goes on and leaves it unpaid.', source: 'Inferno 29.18-36; the reading of the last sentence is ours' },
  shots: cutIn([
    { dur: 6.5, from: g(2, 1.8, -5), to: g(1.7, 1.75, -4.4), look: g(-0.2, 1.4, 1.4), fov: 42, cast: [who(D, g(-0.4, 0, 0.4), S), who(V, g(-1.9, 0, -1.4), S + 0.9, 'point')], line: q(V, 29, 26, 27, 'Pointing at thee, and threatening with his finger\nFiercely, and heard him called Geri del Bello.') },
    { dur: 6, from: g(-1.1, 2.6, -1.4), to: g(-0.7, 2.7, -0.4), look: g(3.6, floor + 1.4, 14), fov: 30, cast: [who('shade', g(3.6, floor, 14), 0.26, 'point')], line: q(D, 29, 31, 32, 'His own violent death,\nWhich is not yet avenged for him'), film: { focus: 'shade' } },
    { dur: 6.5, from: g(-2.1, 1.7, 3.6), to: g(-1.8, 1.65, 3.2), look: g(0.1, 1.3, -0.4), fov: 38, cast: [who(D, g(-0.4, 0, 0.4), S), who(V, g(1.4, 0, -2.4), S - 0.5)], line: q(D, 29, 36, 36, 'And thereby made me pity him the more.') },
  ], {
    0: { first: [at('virgil', g(-1.9, 0, -1.4), brow(g(-0.4, 0, 0.4)), 30, 2.8, { power: 26 })], own: { dur: 4 } },
    1: { own: { dur: 4 } },
    2: { own: { dur: 3 }, then: [at('dante', g(-0.4, 0, 0.4), g(3.6, 0, 14), -28, 3.4, { h: 0.37 })] },
  }),
};

export const ditches: Scene[] = [nicholas, grafter, rise, ashes, fucci, logician, geri];
