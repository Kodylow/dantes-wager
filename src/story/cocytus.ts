import type { V3 } from '../sim/types.ts';
import type { Cast, Line, Pose, Scene, Shot } from './types.ts';
import { ALBERIGO, ANTAEUS, BOCCA, BRANCA, BRIAREUS, FALL, BROTHERS, EPHIALTES, HOLE, LAKE as L, local, MEW, PALM, polar, SET_DOWN } from '../levels/cocytus/plan.ts';
import { brow as eyes, cutIn } from './frame.ts';
import { at as near } from './cold.ts';

const at = (x: number, y: number, z: number): V3 => ({ x, y, z });
const say = (who: string, c: number, a: number, b: number, text: string): Line => ({ who, text, ref: [c, a, b] });
const face = (p: V3, q: V3) => Math.atan2(-(q.x - p.x), -(q.z - p.z));
const cast = (who: string, p: V3, toward: V3, pose: Pose = 'stand', to?: V3): Cast => ({ who, p, yaw: face(p, toward), pose, to });
const shot = (dur: number, from: V3, to: V3, look: V3, lookTo: V3, o: Partial<Shot> = {}): Shot => ({ dur, from, to, look, lookTo, ...o });
const NARNIA = 'https://www.theascent.io/p/the-hidden-meaning-of-narnias-endless-064', LYING = 'https://www.theascent.io/p/the-spiritual-harm-of-lying-podcast';

// --- the bank, before the rampart ---
const D = at(-1.2, 1.6, 158), V = at(0.6, 1.6, 156.6), ahead = at(0, 6, 102);
const towers: Scene = {
  id: 'cocytus-towers', canto: 'Canto XXXI', teach: { point: 'Distance and fear make a town out of monsters. Virgil corrects the eye before the fear can settle.', source: 'Inferno 31.19–39' },
  shots: cutIn([
    shot(6, at(1.5, 3.4, 170), at(0.5, 4.2, 166), at(0, 9, 120), at(0, 10, 120), { fov: 40, cast: [cast('dante', at(-1.2, 1.6, 162), ahead, 'stand', D), cast('virgil', V, ahead)], line: say('Dante', 31, 21, 21, 'Master, say, what town is this?') }),
    shot(8, at(-3.8, 2.7, 154), at(-3.2, 2.9, 154.4), at(0.3, 3.1, 157), at(0.3, 3.1, 157), { fov: 38, cast: [cast('dante', D, V), cast('virgil', V, ahead, 'point')], line: say('Virgil', 31, 25, 26, 'Well shalt thou see, if thou arrivest there, How much the sense deceives itself by distance;') }),
    shot(9, at(16, 15, 141), at(12, 21, 134), at(-34, 9, 84), at(-44, 6, 70), { fov: 56, line: say('Virgil', 31, 31, 33, 'know that these are not towers, but giants, And they are in the well, around the bank, From navel downward, one and all of them.') }),
    shot(6, at(5, 9.6, 142), at(3.6, 10.6, 137), at(0, 14, 102), at(0, 16, 102), { fov: 40, line: say('Dante', 31, 39, 39, 'My error fled, and fear came over me;') }),
  ], {
    0: { own: { dur: 3.4 }, then: [near('dante', D, at(0, 8, 102), 28, 2.8)] },
    1: { own: { dur: 4 }, then: [near('virgil', V, eyes(D), -30, 4)] },
    2: { own: { dur: 6 }, then: [near('dante', D, at(-30, 9, 90), -28, 3.6, { h: 0.35 })] },
    3: { own: { dur: 3.4 }, then: [near('dante', D, at(0, 14, 102), 28, 3, { h: 0.38, push: 0.14 })] },
  }),
};

// --- Nimrod ---
const nD = at(-1.4, 0, 119), nV = at(1, 0, 117.5), nim = at(0, 14, 104);
const nimrod: Scene = {
  id: 'cocytus-nimrod', canto: 'Canto XXXI', teach: { point: 'Nimrod broke the one language of the world and is left with none. Speech is for truth; here only the noise of it remains.', source: `Inferno 31.67–81; on what speech is for, ${LYING}` },
  shots: cutIn([
    shot(7, at(3.4, 1.1, 126), at(2.6, 1.3, 124.4), at(0, 9, 104), at(0, 14.5, 104), { fov: 52, cast: [cast('dante', nD, nim), cast('virgil', nV, nim)], line: say('Nimrod', 31, 67, 67, 'Raphael mai amech izabi almi,') }),
    shot(8, at(7.5, 19, 101.5), at(6.6, 17.6, 102.4), at(0, 0.8, 118), at(0, 0.8, 118), { fov: 40, cast: [cast('dante', nD, nim), cast('virgil', nV, nim, 'point')], line: say('Virgil', 31, 70, 72, 'Soul idiotic, Keep to thy horn, and vent thyself with that, When wrath or other passion touches thee.') }),
    shot(7, at(-11, 6, 121), at(-9.5, 8, 119), at(0.4, 13, 104), at(0, 14.5, 104), { fov: 50, line: say('Virgil', 31, 80, 81, 'For even such to him is every language As his to others, which to none is known.') }),
  ], {
    0: { own: { dur: 5 }, then: [near('dante', nD, at(0, 8, 104), 28, 2.8)] },
    1: { own: { dur: 4.6 }, then: [near('virgil', nV, at(0, 7, 104), -28, 4, { power: 34 })] },
    2: { own: { dur: 4 }, then: [near('virgil', nV, eyes(nD), 30, 3.2, { h: 0.35 })] },
  }),
};

// --- the crown of Ephialtes, for those who climb it ---
const c = EPHIALTES.a, cD = local(c, -0.45, 103.9, 20.45), cV = local(c, 0.6, 103.6, 20.45), far = polar(BRIAREUS.a, BRIAREUS.r);
const briareus: Scene = {
  id: 'cocytus-briareus', canto: 'Canto XXXI', teach: { point: 'Dante asks to see the greatest of the giants and is refused. From the height of pride there is only more dark.', source: 'Inferno 31.97–105' },
  shots: cutIn([
    shot(8, local(c, -2.6, 108, 22.8), local(c, -2, 107.4, 22.9), local(c, 0.6, 100, 21.4), local(c, 0.6, 100, 21.4), { fov: 46, cast: [cast('dante', cD, far), cast('virgil', cV, far)], line: say('Dante', 31, 97, 99, 'If possible, I should wish That of the measureless Briareus These eyes of mine might have experience.') }),
    shot(9, local(c, 2, 103, 23), local(c, 3, 98, 23.6), { ...polar(BRIAREUS.a, BRIAREUS.r), y: 12 }, { ...polar(BRIAREUS.a, BRIAREUS.r), y: 13 }, { fov: 24, line: say('Virgil', 31, 103, 105, 'Much farther yon is he whom thou wouldst see, And he is bound, and fashioned like to this one, Save that he seems in aspect more ferocious.') }),
    shot(5, local(c, 0.4, 112, 21.4), local(c, 0.4, 114, 21.2), local(c, 0.2, 104, 21.6), local(c, 0.2, 104, 21.6), { fov: 38, cast: [cast('dante', cD, far), cast('virgil', cV, far)] }),
  ], {
    0: { own: { dur: 4.6 }, then: [near('dante', cD, { ...far, y: 16 }, 28, 3.6)] },
    1: { own: { dur: 6.4 }, then: [near('virgil', cV, eyes(cD), -30, 4)] },
    2: { own: { dur: 4 } },
  }),
};

// --- Antaeus ---
const a = ANTAEUS.a, A = (x: number, r: number, y: number) => local(a, x, r, y), pD = A(0.7, 106.8, PALM.y), pV = A(-0.7, 106, PALM.y), brow = A(0, 96, 18), low = polar(SET_DOWN.a, SET_DOWN.r, L);
const onPalm = (pose: Pose = 'stand') => [cast('dante', pD, brow, pose), cast('virgil', pV, brow)];
/** The stooping shots, by index: the giant's pose follows the camera through these. */
export const STOOP = { lean: 3 };
/** The parting, by index in its own scene. */
export const MAST = { open: 0, rise: 1 };
const antaeus: Scene = {
  id: 'cocytus-antaeus', canto: 'Canto XXXI', teach: { point: 'Strength that never fought against heaven is still down here, but unbound, and moved by the smallest thing: a promise to be remembered.', source: 'Inferno 31.112–145' },
  shots: cutIn([
    shot(8, A(9, 115, 1.8), A(7.6, 114, 1.7), A(0, 99, 7), A(0, 98, 11), { fov: 52, cast: [cast('dante', pD, brow), cast('virgil', pV, brow, 'point')], line: say('Virgil', 31, 122, 123, 'Place us below, nor be disdainful of it, There where the cold doth lock Cocytus up.') }),
    shot(7, A(-5.5, 99.5, 19), A(-4.6, 100, 17.4), A(0, 106.6, 1.4), A(0, 106.6, 1.4), { fov: 36, cast: onPalm(), line: say('Virgil', 31, 127, 128, 'Still in the world can he restore thy fame; Because he lives, and still expects long life,') }),
    shot(6, A(4.4, 109.6, 2.9), A(3.8, 109.2, 2.6), A(0, 106.4, 1.7), A(0, 106.3, 1.5), { fov: 40, cast: [cast('dante', A(1.8, 107.4, PALM.y), pV, 'stand', A(0.3, 106.5, PALM.y)), cast('virgil', pV, pD, 'embrace')], line: say('Virgil', 31, 134, 134, 'Draw nigh, that I may take thee;') }),
    shot(11, A(1.2, 108.4, 1.3), A(0.9, 108.2, 1.2), A(0, 98, 12), A(0, 101, 14), { fov: 66, line: say('Dante', 31, 139, 141, 'Such did Antaeus seem to me, who stood Watching to see him stoop, and then it was I could have wished to go some other way.') }),
  ], {
    0: { own: { dur: 4.4 }, then: [near('virgil', pV, A(0, 98, 5), 28, 3.8, { power: 34 })] },
    1: { own: { dur: 4 }, then: [near('virgil', pV, A(0, 98, 7), -28, 3.6, { h: 0.36 })] },
    2: { own: { dur: 3.4 }, then: [near('dante', A(0.3, 106.5, PALM.y), A(0, 98, 5), 28, 2.8, { power: 30 })] },
    3: { own: { dur: 7.4 }, then: [near('dante', A(0.3, 106.5, PALM.y), A(0, 98, 7), -28, 3.8, { h: 0.38, push: 0.14 })] },
  }),
};
// The stoop itself is not filmed: the player rides it. This picks up where his hand touches the ice.
const mast: Scene = {
  id: 'cocytus-mast', canto: 'Canto XXXI', teach: { point: 'The strongest thing in the pit is gentle for a moment, and leaves at once. Nobody down here stays.', source: 'Inferno 31.142–145' },
  shots: cutIn([
    shot(6, polar(SET_DOWN.a + 7, SET_DOWN.r - 7, L + 1.5), polar(SET_DOWN.a + 6.4, SET_DOWN.r - 6.4, L + 1.4), { ...low, y: L + 2 }, { ...low, y: L + 2.4 }, { fov: 50, cast: [cast('dante', { ...low, y: L + 0.5 }, polar(SET_DOWN.a + 8, SET_DOWN.r)), cast('virgil', { ...low, x: low.x - 1.2, y: L + 0.5 }, polar(SET_DOWN.a + 8, SET_DOWN.r))], line: say('Dante', 31, 142, 143, 'But lightly in the abyss, which swallows up Judas with Lucifer, he put us down;') }),
    shot(7, polar(SET_DOWN.a + 7, SET_DOWN.r - 6, L + 1.2), polar(SET_DOWN.a + 6, SET_DOWN.r - 5.5, L + 1), A(-10, 93, -22), A(-2, 95, 8), { fov: 62, cast: [cast('dante', { ...low, y: L + 0.4 }, brow), cast('virgil', { ...low, x: low.x - 1.2, y: L + 0.4 }, brow)], line: say('Dante', 31, 145, 145, 'But, as a mast does in a ship, uprose.') }),
  ], {
    0: { own: { dur: 3.6 }, then: [near('dante', { ...low, y: L + 0.5 }, { ...A(0, 97, 0), y: L + 9 }, 28, 2.8)] },
  }),
};

// --- the ice ---
const ice = (ang: number, r: number, y = 0) => polar(ang, r, L + y);
const b0 = ice(BROTHERS.a, BROTHERS.r, 0.3), bD = ice(BROTHERS.a + 1.6, BROTHERS.r + 0.6);
const brothers: Scene = {
  id: 'cocytus-brothers', canto: 'Canto XXXII', teach: { point: 'Two brothers who killed each other are frozen breast to breast. The nearest bond, betrayed, becomes the one that cannot be escaped.', source: 'Inferno 32.40–69' },
  shots: cutIn([
    shot(7, ice(BROTHERS.a - 1, BROTHERS.r - 2.4, 1), ice(BROTHERS.a - 0.6, BROTHERS.r - 2.1, 0.9), b0, b0, { fov: 40, cast: [cast('dante', bD, b0, 'kneel')], line: say('Camicion', 32, 54, 54, 'Why dost thou so mirror thyself in us?') }),
    shot(9, ice(BROTHERS.a - 1.6, BROTHERS.r + 0.4, 2.6), ice(BROTHERS.a - 1.4, BROTHERS.r + 0.3, 2), b0, b0, { fov: 34, line: say('Camicion', 32, 58, 60, 'They from one body came, and all Caina Thou shalt search through, and shalt not find a shade More worthy to be fixed in gelatine;') }),
  ], {
    0: { own: { dur: 4 }, then: [near('dante', bD, { ...b0, y: L + 0.7 }, 28, 3.2, { low: 'kneel' })] },
    1: { own: { dur: 6 }, then: [near('dante', bD, { ...b0, y: L + 0.7 }, -28, 4.2, { low: 'kneel', h: 0.36 })] },
  }),
};
const k0 = ice(BOCCA.a, BOCCA.r, 0.4), kD = ice(BOCCA.a + 1, BOCCA.r + 0.35), kV = ice(BOCCA.a + 5, BOCCA.r + 2.4);
const bocca: Scene = {
  id: 'cocytus-bocca', canto: 'Canto XXXII', teach: { point: 'Fame was the bribe that moved Antaeus. Here it is the one thing a soul begs to be spared.', source: 'Inferno 32.76–111' },
  shots: cutIn([
    shot(6, ice(BOCCA.a + 4, BOCCA.r - 1.8, 1.1), ice(BOCCA.a + 3.4, BOCCA.r - 1.6, 1), k0, k0, { fov: 40, cast: [cast('dante', kD, k0, 'kneel'), cast('virgil', kV, k0)], line: say('Bocca', 32, 79, 79, 'Why dost thou trample me?') }),
    shot(7, ice(BOCCA.a + 2.2, BOCCA.r - 2, 0.5), ice(BOCCA.a + 1.8, BOCCA.r - 1.7, 0.5), ice(BOCCA.a, BOCCA.r, 0.7), k0, { fov: 38, cast: [cast('dante', kD, k0, 'kneel')], line: say('Dante', 32, 98, 99, 'It must needs be thou name thyself, Or not a hair remain upon thee here.') }),
    shot(7, ice(BOCCA.a - 1.4, BOCCA.r - 1.9, 0.8), ice(BOCCA.a - 1.2, BOCCA.r - 1.7, 0.75), k0, k0, { fov: 32, cast: [cast('dante', kD, k0, 'kneel')], line: say('Bocca', 32, 100, 101, 'Though thou strip off my hair, I will not tell thee who I am, nor show thee,') }),
    shot(6, ice(BOCCA.a + 3.6, BOCCA.r - 1.7, 1.5), ice(BOCCA.a + 3.1, BOCCA.r - 1.5, 1.4), k0, k0, { fov: 38, cast: [cast('dante', kD, k0, 'kneel')], line: say('Dante', 32, 103, 104, 'I had his hair in hand already twisted, And more than one shock of it had pulled out,') }),
    shot(5, ice(BOCCA.a + 12, BOCCA.r - 3, 2.2), ice(BOCCA.a + 11, BOCCA.r - 2.6, 2), ice(BOCCA.a + 1, BOCCA.r, 0.6), ice(BOCCA.a + 1, BOCCA.r, 0.6), { fov: 36, cast: [cast('dante', kD, k0, 'kneel'), cast('virgil', kV, k0)], line: say('Another in the ice', 32, 106, 106, 'What doth ail thee, Bocca?') }),
  ], {
    0: { own: { dur: 3.4 }, then: [near('dante', kD, { ...k0, y: L + 0.95 }, 28, 2.8, { low: 'kneel' })] },
    1: { first: [near('dante', kD, { ...k0, y: L + 0.95 }, -28, 3.4, { low: 'kneel', h: 0.36 })], own: { dur: 3.8 } },
    2: { own: { dur: 4 }, then: [near('dante', kD, { ...k0, y: L + 0.95 }, 28, 3, { low: 'kneel', h: 0.35 })] },
    3: { own: { dur: 4 }, then: [near('dante', kD, { ...k0, y: L + 0.95 }, -28, 3.2, { low: 'kneel', h: 0.38, push: 0.14 })] },
  }),
  choice: { prompt: 'Another traitor has given you his name.', options: [{ id: 'tell', text: 'Carry it up into the world', ire: 45, note: 'What Dante does (32.110–111).' }, { id: 'keep', text: 'Leave it under the ice', ire: 16, note: 'What Bocca asked for.' }] },
};

// --- Ugolino. Nothing is shown that he does not say, and the deaths are not shown at all. ---
const h0 = ice(HOLE.a, HOLE.r, 0.35), hD = ice(HOLE.a - 2.6, HOLE.r + 0.5), hV = ice(HOLE.a - 4.2, HOLE.r - 0.6), M = (x: number, y: number, z: number) => at(MEW.x + x, MEW.y + y, MEW.z + z);
/** Indices of the shots inside the tower: the shadows and the light follow the camera through these. */
export const FAMINE = { first: 3, door: 4, five: 5, asks: 6, silent: 7, gaddo: 8, three: 9, empty: 10, dark: 11 };
const wall = M(0, 1.5, -3);
const ugolino: Scene = {
  id: 'cocytus-ugolino', canto: 'Cantos XXXII–XXXIII', teach: { point: 'He asks for tears and gets silence. He was betrayed, and he was a traitor; his children were neither. Notice that they spoke to him, and he never answered.', source: 'Inferno 33.1–90' },
  shots: cutIn([
    shot(8, ice(HOLE.a - 5.2, HOLE.r + 1.6, 1.9), ice(HOLE.a - 4.6, HOLE.r + 1.3, 1.7), h0, h0, { fov: 36, cast: [cast('dante', ice(HOLE.a - 2.4, HOLE.r - 1.7), h0), cast('virgil', ice(HOLE.a - 3.6, HOLE.r - 2.6), h0)], line: say('Dante', 32, 133, 134, 'O thou, who showest by such bestial sign Thy hatred against him whom thou art eating,') }),
    shot(8, ice(HOLE.a - 1.9, HOLE.r + 1.5, 1.5), ice(HOLE.a - 1.6, HOLE.r + 1.4, 1.35), h0, h0, { fov: 32, line: say('Ugolino', 33, 4, 6, 'Thou wilt that I renew The desperate grief, which wrings my heart already To think of only, ere I speak of it;') }),
    shot(7, ice(HOLE.a - 1.2, HOLE.r - 2, 0.7), ice(HOLE.a - 1, HOLE.r - 1.8, 0.75), h0, h0, { fov: 32, line: say('Ugolino', 33, 13, 14, 'Thou hast to know I was Count Ugolino, And this one was Ruggieri the Archbishop;') }),
    shot(8, M(0.7, 1.2, 2.3), M(0.4, 1.4, 1.7), M(0, 3.9, -3), M(0, 4.1, -3), { film: { cut: 'dip' }, fov: 44, line: say('Ugolino', 33, 22, 23, 'A narrow perforation in the mew, Which bears because of me the title of Famine,') }),
    shot(9, M(-1, 1.7, -1.6), M(-0.8, 1.6, -0.9), M(1.6, 0.9, 3), M(1.6, 0.9, 3), { fov: 40, line: say('Ugolino', 33, 46, 48, 'And I heard locking up the under door Of the horrible tower; whereat without a word I gazed into the faces of my sons.') }),
    shot(8, M(0.2, 1.5, 2.6), M(0.1, 1.5, 2.3), wall, wall, { fov: 46, line: say('Ugolino', 33, 49, 50, 'I wept not, I within so turned to stone; They wept;') }),
    shot(6, M(0.7, 0.9, 0.9), M(0.6, 0.95, 0.6), M(-0.7, 1.3, -3), M(-0.7, 1.3, -3), { fov: 40, line: say('Anselm', 33, 51, 51, 'Thou dost gaze so, father, what doth ail thee?') }),
    shot(8, M(0.25, 1.6, 2.6), M(0.2, 1.6, 2.55), wall, wall, { film: { cut: 'dip' }, fov: 46, line: say('Ugolino', 33, 65, 65, 'That day we all were silent, and the next.') }),
    shot(6, M(0.5, 1.3, 2.2), M(0.5, 1.3, 2.1), M(0.5, 1.1, -3), M(0.5, 1.1, -3), { film: { cut: 'dip' }, fov: 42, line: say('Gaddo', 33, 69, 69, 'My father, why dost thou not help me?') }),
    shot(8, M(0.05, 1.6, 2.7), M(0, 1.6, 2.65), wall, wall, { film: { cut: 'dip' }, fov: 46, line: say('Ugolino', 33, 71, 72, 'I saw the three fall, one by one, between The fifth day and the sixth;') }),
    shot(7, M(0, 2.6, 2.2), M(0, 2.8, 2.3), M(0, 0, -1), M(0, 0, -1), { film: { cut: 'dip' }, fov: 48, line: say('Ugolino', 33, 74, 74, 'And three days called them after they were dead;') }),
    shot(7, M(0, 1.2, 2.5), M(0, 1.2, 2.45), M(0, 3.9, -3), M(0, 3.9, -3), { fov: 40, line: say('Ugolino', 33, 75, 75, 'Then hunger did what sorrow could not do.') }),
    shot(6, ice(HOLE.a + 9, HOLE.r + 5, 2.6), ice(HOLE.a + 11, HOLE.r + 5.6, 3.2), h0, h0, { film: { cut: 'dip' }, fov: 34, cast: [cast('dante', hD, h0), cast('virgil', hV, h0)] }),
  ], {
    0: { own: { dur: 4.4 }, then: [near('dante', ice(HOLE.a - 2.4, HOLE.r - 1.7), { ...h0, y: L + 1.1 }, 28, 3.8)] },
    1: { own: { dur: 5.4 }, then: [near('dante', ice(HOLE.a - 2.4, HOLE.r - 1.7), { ...h0, y: L + 1.1 }, -28, 3.8, { h: 0.35 })] },
    2: { own: { dur: 5 } },
    3: { own: { dur: 6 } },
    4: { own: { dur: 7 } },
    5: { own: { dur: 6 } },
    6: { own: { dur: 5 } },
    7: { own: { dur: 6 } },
    8: { own: { dur: 5 } },
    9: { own: { dur: 6 } },
    10: { own: { dur: 6 } },
    11: { own: { dur: 6 } },
    12: { own: { dur: 4 }, then: [near('dante', hD, { ...h0, y: L + 1.1 }, 28, 3.8, { h: 0.38, push: 0.14 })] },
  }),
};

// --- Branca d'Oria, for those who push the wrong shard over ---
const q0 = ice(BRANCA.a, BRANCA.r + 1.2, FALL.top + 0.2), qD = ice(BRANCA.a - 0.7, BRANCA.r - 1.3, FALL.top), qV = ice(BRANCA.a + 1, BRANCA.r - 2.2, FALL.top);
const branca: Scene = {
  id: 'cocytus-branca', canto: 'Canto XXXIII', teach: { point: 'His body still walks about in Genoa. Treachery can empty a man before he dies, and nobody at his table would know.', source: 'Inferno 33.124–147' },
  shots: cutIn([
    // From low beside the way they came: two living men and one who is only thought to be.
    shot(8, ice(BRANCA.a - 1.7, BRANCA.r - 2.6, FALL.top + 0.9), ice(BRANCA.a - 1.5, BRANCA.r - 2.2, FALL.top + 0.8), ice(BRANCA.a + 0.3, BRANCA.r, FALL.top + 0.9), ice(BRANCA.a + 0.3, BRANCA.r, FALL.top + 0.8), { fov: 46, cast: [cast('dante', qD, q0, 'kneel'), cast('virgil', qV, q0)], line: say('Alberigo', 33, 134, 135, 'And still perchance above appears the body Of yonder shade, that winters here behind me.') }),
    // Over his shoulder, out to the lake: what he looks at while someone else wears his clothes.
    shot(8, ice(BRANCA.a + 0.7, BRANCA.r + 2.6, FALL.top + 0.9), ice(BRANCA.a + 0.45, BRANCA.r + 2.9, FALL.top + 1), ice(BRANCA.a - 0.3, BRANCA.r - 4, FALL.top + 0.7), ice(BRANCA.a - 0.3, BRANCA.r - 4, FALL.top + 0.7), { fov: 40, cast: [cast('dante', qD, q0, 'kneel')], line: say('Dante', 33, 140, 141, 'For Branca d’ Oria is not dead as yet, And eats, and drinks, and sleeps, and puts on clothes.') }),
  ], {
    0: { own: { dur: 4.6 }, then: [near('dante', qD, { ...q0, y: FALL.top + L + 0.8 }, 28, 3.6, { low: 'kneel' })] },
    1: { own: { dur: 4.6 }, then: [near('dante', qD, { ...q0, y: FALL.top + L + 0.8 }, -28, 3.6, { low: 'kneel', h: 0.36 })] },
  }),
};

// --- Alberigo ---
const f0 = ice(ALBERIGO.a, ALBERIGO.r, 0.25), fD = ice(ALBERIGO.a - 2, ALBERIGO.r + 0.5), fV = ice(ALBERIGO.a - 6, ALBERIGO.r + 1.8), mid = ice(262, 2, 9);
const alberigo: Scene = {
  id: 'cocytus-alberigo', canto: 'Canto XXXIII', teach: { point: 'A traitor asks for one kindness, and is given a promise worded to deceive. The poem calls the refusal courtesy. Whether it was is left with you.', source: `Inferno 33.91–150; on cold as the image of evil, ${NARNIA}` },
  shots: cutIn([
    shot(7, ice(ALBERIGO.a + 9, ALBERIGO.r - 3, 2), ice(ALBERIGO.a + 7.5, ALBERIGO.r - 2.6, 1.8), ice(ALBERIGO.a - 4, ALBERIGO.r + 1.2, 1.3), ice(ALBERIGO.a - 4, ALBERIGO.r + 1.2, 1.3), { fov: 40, cast: [cast('dante', fD, mid), cast('virgil', fV, mid)], line: say('Dante', 33, 104, 104, 'My Master, who sets this in motion?') }),
    shot(7, ice(ALBERIGO.a - 1, ALBERIGO.r - 6.5, 1.1), ice(ALBERIGO.a - 1.5, ALBERIGO.r - 6, 1.2), ice(ALBERIGO.a - 4, ALBERIGO.r + 1, 1.7), ice(ALBERIGO.a - 4, ALBERIGO.r + 1, 1.7), { fov: 38, cast: [cast('dante', fD, mid), cast('virgil', fV, mid, 'point')], line: say('Virgil', 33, 106, 107, 'Full soon shalt thou be where Thine eye shall answer make to thee of this,') }),
    shot(9, ice(ALBERIGO.a + 2.6, ALBERIGO.r - 1.1, 1.3), ice(ALBERIGO.a + 2.2, ALBERIGO.r - 1, 1), f0, f0, { fov: 34, line: say('Alberigo', 33, 112, 114, 'Lift from mine eyes the rigid veils, that I May vent the sorrow which impregns my heart A little,') }),
    shot(8, ice(ALBERIGO.a + 3.4, ALBERIGO.r - 0.6, 0.5), ice(ALBERIGO.a + 3.2, ALBERIGO.r - 0.6, 0.55), ice(ALBERIGO.a - 1.6, ALBERIGO.r + 0.4, 1.1), ice(ALBERIGO.a - 1.6, ALBERIGO.r + 0.4, 1.1), { fov: 40, cast: [cast('dante', fD, f0, 'kneel')], line: say('Dante', 33, 116, 117, 'Say who thou wast; and if I free thee not, May I go to the bottom of the ice.') }),
    shot(5, ice(ALBERIGO.a - 3.6, ALBERIGO.r - 1.2, 1.3), ice(ALBERIGO.a - 3.2, ALBERIGO.r - 1.1, 1.15), f0, f0, { fov: 32, line: say('Alberigo', 33, 118, 118, 'I am Friar Alberigo;') }),
    shot(9, ice(ALBERIGO.a + 7, ALBERIGO.r - 4.5, 2.6), ice(ALBERIGO.a + 8, ALBERIGO.r - 5, 3), f0, ice(ALBERIGO.a - 1, ALBERIGO.r + 0.6, 0.3), { fov: 40, cast: [cast('dante', fD, f0, 'kneel'), cast('virgil', fV, f0)], line: say('Alberigo', 33, 129, 131, 'as soon as any soul betrays As I have done, his body by a demon Is taken from him, who thereafter rules it,') }),
    shot(7, ice(ALBERIGO.a + 1.8, ALBERIGO.r + 0.9, 0.9), ice(ALBERIGO.a + 1.6, ALBERIGO.r + 0.8, 0.8), f0, f0, { fov: 34, cast: [cast('dante', fD, f0, 'reach')], line: say('Alberigo', 33, 148, 149, 'But hitherward stretch out thy hand forthwith, Open mine eyes;') }),
  ], {
    0: { own: { dur: 4 }, then: [near('dante', fD, mid, 28, 3)] },
    1: { own: { dur: 4 }, then: [near('virgil', fV, eyes(fD), -30, 3.4)] },
    2: { own: { dur: 5.6 }, then: [near('dante', fD, { ...f0, y: L + 0.8 }, 28, 3.6, { low: 'kneel' })] },
    3: { first: [near('dante', fD, { ...f0, y: L + 0.8 }, -28, 4, { low: 'kneel', h: 0.36 })], own: { dur: 4 } },
    4: { own: { dur: 4 } },
    5: { own: { dur: 6.4 }, then: [near('dante', fD, { ...f0, y: L + 0.8 }, 28, 4.2, { low: 'kneel', h: 0.35 })] },
    6: { own: { dur: 4 }, then: [near('dante', fD, { ...f0, y: L + 0.8 }, -28, 3, { low: 'kneel', h: 0.38 })] },
  }),
  choice: { prompt: 'You gave your word.', options: [{ id: 'open', text: 'Reach for the ice', ire: 30, note: 'The hand will not close.' }, { id: 'refuse', text: 'Take your hand away', ire: 16, note: 'What Dante does (33.149).' }] },
};
const unkept: Scene = {
  id: 'cocytus-unkept', canto: 'Canto XXXIII', teach: { point: 'Whatever you chose, the hand is numb and the promise is not kept.', source: 'Inferno 33.149–150' },
  shots: cutIn([
    shot(6, ice(ALBERIGO.a + 2.8, ALBERIGO.r - 1.3, 1.1), ice(ALBERIGO.a + 3.4, ALBERIGO.r - 1.7, 1.3), f0, ice(ALBERIGO.a - 1, ALBERIGO.r + 0.4, 0.9), { fov: 36, cast: [cast('dante', fD, f0, 'kneel')], line: say('Dante', 33, 149, 149, 'and open them I did not,') }),
    shot(7, ice(ALBERIGO.a + 8.5, ALBERIGO.r - 0.8, 1.2), ice(ALBERIGO.a + 9.3, ALBERIGO.r - 0.6, 1.4), ice(ALBERIGO.a - 8, ALBERIGO.r - 3, 1.4), ice(ALBERIGO.a - 12, ALBERIGO.r - 5, 1.6), { fov: 38, cast: [cast('dante', fD, mid, 'stand', ice(ALBERIGO.a - 9, ALBERIGO.r - 4)), cast('virgil', ice(ALBERIGO.a - 9, ALBERIGO.r - 2), mid, 'stand', ice(ALBERIGO.a - 14, ALBERIGO.r - 6))], line: say('Dante', 33, 150, 150, 'And to be rude to him was courtesy.') }),
  ], {
    0: { first: [near('dante', fD, { ...f0, y: L + 0.8 }, 28, 2.8, { low: 'kneel', h: 0.38 })], own: { dur: 3.2, from: ice(ALBERIGO.a + 3.2, ALBERIGO.r - 1.6, 1.3), look: ice(ALBERIGO.a - 0.7, ALBERIGO.r + 0.2, 0.75) } },
    1: { own: { dur: 4 }, then: [near('dante', ice(ALBERIGO.a - 7, ALBERIGO.r - 3), ice(ALBERIGO.a - 16, ALBERIGO.r - 7, 1.4), 28, 3.4, { h: 0.36 })] },
  }),
};
// The hall before the first voice, seen as he comes in: the ice stands on its head here, as the people in it soon will.
const inD = ice(313.5, 65.2), inV = ice(311.8, 63.6), deepIn = ice(329, 66.5);
const reversed: Scene = {
  id: 'cocytus-fangs', canto: 'Canto XXXIII', teach: { point: 'Here the dead lie face up in the ice, so that their tears freeze over their eyes. Everything in this place is turned the wrong way.', source: 'Inferno 33.91–99' },
  shots: [
    shot(4.5, ice(311, 68.2, 1.2), ice(312.4, 67.4, 1.5), ice(326, 66, 9.5), ice(330, 66, 11), { fov: 58, cast: [cast('dante', inD, deepIn), cast('virgil', inV, deepIn)], line: say('Dante', 33, 91, 93, 'We passed still farther onward, where the ice Another people ruggedly enswathes, Not downward turned, but all of them reversed.') }),
    shot(3.5, ice(322, 62, 0.7), ice(324.5, 62.6, 0.9), ice(331, 67.5, 9), ice(343, 66, 7), { fov: 64, cast: [cast('dante', inD, deepIn), cast('virgil', inV, deepIn)], on: true }),
  ],
};
const scenes: Scene[] = [towers, nimrod, briareus, antaeus, mast, brothers, bocca, ugolino, branca, reversed, alberigo, unkept];
export default scenes;
