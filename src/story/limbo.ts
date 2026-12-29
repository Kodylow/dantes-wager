import { at } from '../levels/kit.ts';
import { APART, BALCONY, DAIS, DOWN, EMPTY, H, LAST, pol, SEAT, STAIR } from '../levels/limbo/castle.ts';
import { ORPHEUS, STONE } from '../levels/limbo/descent.ts';
import type { Cast, Scene } from './types.ts';

const V = 'Virgil', D = 'Dante';
const dante = (x: number, y: number, z: number, yaw = 0, pose?: Cast['pose'], to?: Cast['to']): Cast => ({ who: 'dante', p: at(x, y, z), yaw, pose, to });
const virgil = (x: number, y: number, z: number, yaw = 0, pose?: Cast['pose'], to?: Cast['to']): Cast => ({ who: 'virgil', p: at(x, y, z), yaw, pose, to });
const S = H[7], back = LAST.a, off = (a: number, r: number, t = 0, y = 0) => pol(a, r, t, S + y);
/** From the middle of the summit toward the empty seat. */
const THRONE = off(EMPTY.a, 19, 0, 3), OUT = Math.atan2(-(THRONE.x), -(THRONE.z));
/** On a company's dais: `out` metres outward from its middle, `t` along it, `y` above it. */
const up = (c: keyof typeof DAIS, out: number, t: number, y: number) => pol(DAIS[c], SEAT.r + out, t, SEAT.y + y);
const six = (z: number, to?: number): Cast[] => [['homer', -4], ['horace', -2.4], ['ovid', -0.8], ['dante', 0.8], ['virgil', 2.4], ['lucan', 4]].map(([who, x]) => ({ who: who as string, p: at(x as number, 0, z + Math.abs((x as number) - 0.4) * 0.35), yaw: 0, to: to === undefined ? undefined : at(x as number, 0, to + Math.abs((x as number) - 0.4) * 0.35) }));
const four = (z: number, to: number): Cast[] => [['homer', 0, 0], ['horace', -1.9, -2], ['ovid', 1.7, -2.6], ['lucan', -0.2, -4.4]].map(([who, x, dz]) => ({ who: who as string, p: at(x as number, 0, z + (dz as number)), yaw: Math.PI, to: at(x as number, 0, to + (dz as number)) }));

const scenes: Scene[] = [
  {
    id: 'limbo.wake', canto: '4.1-22',
    teach: { point: 'Virgil goes pale. Dante takes it for fear; it is pity, for the place is his own.', source: 'Inferno 4.13-21, 4.39' },
    shots: [
      { dur: 5, from: at(1.6, 12.5, 309.4), to: at(1.1, 12.7, 308.6), look: at(-0.4, 12.3, 305), fov: 38, line: { who: D, text: 'Broke the deep lethargy within my head A heavy thunder,', ref: [4, 1, 2] }, cast: [dante(0, 12, 306.5, 2.2, 'fallen')] },
      { dur: 6.5, from: at(3.5, 14.4, 297), to: at(2.4, 16, 299), look: at(0, 14, 250), lookTo: at(0, 26, 100), fov: 48, line: { who: D, text: 'True is it, that upon the verge I found me Of the abysmal valley dolorous,', ref: [4, 7, 8] }, cast: [dante(0, 12, 283, 0)] },
      { dur: 6, from: at(3.9, 13.6, 287.2), look: at(0, 13.2, 283), fov: 34, line: { who: D, text: 'How shall I come, if thou art afraid, Who’rt wont to be a comfort to my fears?', ref: [4, 17, 18] }, cast: [dante(-0.6, 12, 284.4, -0.6), virgil(1, 12, 282.6, 0)] },
      { dur: 7.5, from: at(3, 13.5, 285.6), to: at(2.5, 13.6, 285.1), look: at(0.9, 13.2, 282), lookTo: at(0.5, 12.8, 278), fov: 34, line: { who: V, text: 'The anguish of the people Who are below here in my face depicts That pity which for terror thou hast taken.', ref: [4, 19, 21] }, cast: [virgil(1, 12, 282.6, 0.1)] },
      { dur: 4.5, from: at(0, 17, 294), to: at(0, 18.5, 296), look: at(0, 10, 268), fov: 50, line: { who: V, text: 'Let us go on, for the long way impels us.', ref: [4, 22, 22] }, cast: [virgil(0.8, 12, 283.6, 0, 'stand', at(0.4, 12, 281)), dante(-0.6, 12, 286, 0, 'stand', at(-0.4, 12, 283.5))] },
    ],
  },
  {
    id: 'limbo.sighs', canto: '4.25-45',
    teach: { point: 'No torment, no fault, only the lack of one thing: to want the good for ever, and to know it will not come. Virgil is one of them.', source: 'Inferno 4.25-42' },
    shots: [
      { dur: 7, from: at(-14, 1.7, 238), to: at(-7, 2, 233), look: at(4, 1.6, 218), lookTo: at(6, 1.6, 212), fov: 40, line: { who: D, text: 'Were lamentations none, but only sighs, That tremble made the everlasting air.', ref: [4, 26, 27] } },
      { dur: 6.5, from: at(4, 1.8, 242.8), look: at(0.4, 1.5, 239.6), fov: 38, line: { who: V, text: 'they sinned not; and if they merit had, ’Tis not enough, because they had not baptism', ref: [4, 34, 35] }, cast: [dante(-0.7, 0, 241.4, -0.6), virgil(0.9, 0, 239.6, 0.1)] },
      { dur: 7, from: at(0.4, 3.4, 247), to: at(0.2, 5, 248), look: at(0, 0.2, 230), lookTo: at(0, 0.6, 216), fov: 48, line: { who: V, text: 'And if they were before Christianity, In the right manner they adored not God;', ref: [4, 37, 38] }, cast: [dante(-0.9, 0, 241.4), virgil(0.9, 0, 239.6)] },
      { dur: 5, from: at(2.9, 1.6, 241.6), to: at(2.4, 1.6, 241), look: at(0.8, 1.5, 238), fov: 30, line: { who: V, text: 'And among such as these am I myself.', ref: [4, 39, 39] }, cast: [virgil(0.9, 0, 239.6, 0)] },
      { dur: 8, from: at(1.6, 2.2, 243), to: at(1.3, 3.6, 247), look: at(0.4, 1.0, 236), lookTo: at(0, 4.5, 200), fov: 46, line: { who: V, text: 'Lost are we and are only so far punished, That without hope we live on in desire.', ref: [4, 41, 42] }, cast: [virgil(0.9, 0, 239.6, 0), dante(-0.9, 0, 241.4, -0.3)] },
      { dur: 5, from: at(-3.8, 1.9, 245.4), look: at(-0.4, 0.35, 240.6), fov: 40, line: { who: D, text: 'Great grief seized on my heart when this I heard,', ref: [4, 43, 43] }, cast: [dante(-0.9, 0, 241.4, -0.5, 'weep')] },
    ],
  },
  {
    id: 'limbo.poets', canto: '4.68-108',
    teach: { point: 'The highest honour the world can give, given to Dante, by men who cannot leave.', source: 'Inferno 4.80-102' },
    shots: [
      { dur: 6, from: at(5, 1.2, 190), to: at(3.5, 1.4, 187), look: at(0, 9, 150), lookTo: at(0, 26, 60), fov: 60, line: { who: D, text: 'I saw a fire That overcame a hemisphere of darkness.', ref: [4, 68, 69] }, cast: [dante(-0.6, 0, 181), virgil(1.1, 0, 180)] },
      { dur: 7, from: at(-4.6, 1.1, 180.5), to: at(-4, 1.2, 179), look: at(0, 1.0, 166), fov: 38, line: { who: 'A voice', text: 'All honour be to the pre-eminent Poet; His shade returns again, that was departed.', ref: [4, 80, 81] }, cast: [...four(158, 166), virgil(1.3, 0, 177.5)] },
      { dur: 6, from: at(4.2, 2.3, 159.5), to: at(3.6, 2.3, 160.2), look: at(-0.3, 1.1, 170), fov: 44, line: { who: V, text: 'That one is Homer, Poet sovereign; He who comes next is Horace, the satirist;', ref: [4, 88, 89] }, cast: [...four(167, 168.6), virgil(1.2, 0, 174.5, 0)] },
      { dur: 7, from: at(-9, 2.2, 180), to: at(-4, 2, 182.5), look: at(0.5, 1.4, 171), fov: 42, line: { who: D, text: 'they made me one of their own band; So that the sixth was I, ’mid so much wit.', ref: [4, 101, 102] }, cast: six(173, 171.6) },
      { dur: 8, from: at(0, 2.4, 184), to: at(0, 13, 200), look: at(0, 3, 150), lookTo: at(0, 24, 60), fov: 58, line: { who: D, text: 'We came unto a noble castle’s foot, Seven times encompassed with lofty walls,', ref: [4, 106, 107] }, cast: six(171.6) },
    ],
  },
  {
    id: 'limbo.summit', canto: '4.111-113, 4.49-61',
    teach: { point: 'All that reason and virtue can build is here, and it is truly good, and it is not enough. Souls have left this place, but none by climbing.', source: 'Inferno 4.49-63, 4.111-134. We move the question of 4.49 to the summit; the walls as the seven liberal arts are an old gloss, not in the text' },
    shots: [
      { dur: 7, from: off(back, 21, 1.4, 1.5), to: off(back, 17, 1, 1.9), look: off(back, 0, 0, 4), fov: 54, line: { who: D, text: 'We came into a meadow of fresh verdure.', ref: [4, 111, 111] } },
      { dur: 8, from: off(120, 21, -4, 1.3), to: off(112, 20, -2, 1.4), look: off(60, 14, 0, 1.6), lookTo: off(48, 14, 0, 1.6), fov: 38, line: { who: D, text: 'People were there with solemn eyes and slow, Of great authority in their countenance;', ref: [4, 112, 113] } },
      { dur: 7.5, from: off(back, 17, -3, 1.7), look: off(back, 12, 0.4, 1.5), fov: 36, line: { who: D, text: 'Came any one by his own merit hence, Or by another’s, who was blessed thereafter?', ref: [4, 49, 50] }, cast: [{ who: 'dante', p: off(back, 13.2, -0.8), yaw: back * Math.PI / 180 - 0.6 }, { who: 'virgil', p: off(back, 11.8, 0.9), yaw: back * Math.PI / 180 + 0.2 }] },
      // It has broken in here once. The dark over the castle splits, the light stands on the seat that is empty now, and what had waited there goes up it (4.52-61).
      { dur: 11, from: off(EMPTY.a, 5.4, 0.6, 1.1), to: off(EMPTY.a, 7.6, 0.2, 1.2), look: off(EMPTY.a, 19, 0, 3), lookTo: off(EMPTY.a, 19, 0, 7.5), fov: 58, line: { who: V, text: 'I was a novice in this state, When I saw hither come a Mighty One, With sign of victory incoronate.', ref: [4, 52, 54] },
        cast: [{ who: 'virgil', p: off(EMPTY.a, 11.2, -1.5), yaw: OUT, to: off(EMPTY.a, 10.7, -1.6) }, { who: 'dante', p: off(EMPTY.a, 10.4, 1.7), yaw: OUT }], film: { path: 'line', hand: 1.2, focus: off(EMPTY.a, 19, 0, 4), beats: [
          { at: 0.16, shake: 0.5, secs: 1.6, sound: { name: 'g_earth', p: THRONE, db: 2 } },
          { at: 0.29, sound: { name: 'g_inhale', p: THRONE, db: 2, rate: 0.6 } },
          { at: 0.34, shaft: { p: off(EMPTY.a, 19, 0, -0.5), wide: 9, high: 110, rise: 0.3, secs: 30, sign: 9 }, sound: { name: 'thunder', p: THRONE, db: 5 } },
          { at: 0.368, shake: 2.4, secs: 2, slow: [0.3, 0.8], glow: [{ p: off(EMPTY.a, 17.5, 0, 5), colour: 0xffedc8, power: 2600, radius: 60, secs: 7 }], burst: [{ p: off(EMPTY.a, 19, 0, 0.3), what: 'dust', size: 13, n: 40, wide: 6, deep: 6, tint: 0xb9a888 }, { p: off(EMPTY.a, 19, 0, 1), what: 'sparks', size: 16, n: 150, wide: 6, deep: 6, tint: 0xfff0cc }], rubble: { p: off(EMPTY.a, 19, 0, 0.3), n: 60, size: 0.8, speed: 9, wide: 6, deep: 6, floor: S }, sound: [{ name: 'g_shatter', p: THRONE, db: 5 }, { name: 'collapse', p: THRONE, db: 2 }, { name: 'horn', p: THRONE, db: -2, after: 0.5, rate: 1.5 }] },
          ...[0.52, 0.64, 0.76, 0.88].map(at => ({ at, burst: { p: off(EMPTY.a, 19, 0, 0.5), what: 'embers' as const, size: 20, n: 90, wide: 6, deep: 6, tint: 0xfff4d8 } })),
        ] } },
      { dur: 8, from: off(EMPTY.a, 11.5, 4.4, 1.5), to: off(EMPTY.a, 12, 3.6, 1.4), look: off(EMPTY.a, 18.6, -0.6, 0.9), fov: 40, line: { who: V, text: 'Hence he drew forth the shade of the First Parent, And that of his son Abel, and of Noah,', ref: [4, 55, 56] } },
      { dur: 5, from: off(EMPTY.a, 15, 2.6, 1.2), to: off(EMPTY.a, 15, 1.6, 1.2), look: off(EMPTY.a, 18.6, -0.8, 0.6), fov: 34, line: { who: V, text: 'And others many, and he made them blessed;', ref: [4, 61, 61] } },
    ],
  },
  {
    id: 'limbo.heroes', canto: '4.121-123',
    teach: { point: 'Troy and Rome, the line that Virgil sang. Electra is mother of them all.', source: 'Inferno 4.121-123' },
    shots: [
      { dur: 6.5, from: up('heroes', -5.6, -3.4, 2.4), to: up('heroes', -5.2, -2, 2.2), look: up('heroes', 1.2, 0.2, 1.2), fov: 40, line: { who: D, text: 'I saw Electra with companions many, ’Mongst whom I knew both Hector and Aeneas,', ref: [4, 121, 122] } },
      { dur: 4.5, from: up('heroes', -1.4, 2.6, 0.7), to: up('heroes', -1.2, 2.2, 0.8), look: up('heroes', 1.4, -1.2, 1.6), fov: 34, line: { who: D, text: 'Caesar in armour with gerfalcon eyes;', ref: [4, 123, 123] } },
    ],
  },
  {
    id: 'limbo.others', canto: '4.124-126',
    teach: { point: 'On the other side: those who fought against Aeneas sit in the same light as he does.', source: 'Inferno 4.124-126' },
    shots: [{ dur: 8, from: up('others', -5.4, 3.2, 1.6), to: up('others', -4.8, 1.4, 1.5), look: up('others', 1.2, -0.2, 1.1), fov: 40, line: { who: D, text: 'I saw Camilla and Penthesilea On the other side, and saw the King Latinus, Who with Lavinia his daughter sat;', ref: [4, 124, 126] } }],
  },
  {
    id: 'limbo.makers', canto: '4.139-144',
    teach: { point: 'Measurers and healers, Greek and Arab together. Avicenna and Averroes are set among the wise.', source: 'Inferno 4.142-144' },
    shots: [{ dur: 8, from: up('makers', -5.2, -3.4, 1.8), to: up('makers', -5.2, -1.6, 1.6), look: up('makers', 1.2, 0.3, 1.1), fov: 40, line: { who: D, text: 'Euclid, geometrician, and Ptolemy, Galen, Hippocrates, and Avicenna, Averroes, who the great Comment made.', ref: [4, 142, 144] } }],
  },
  {
    id: 'limbo.family', canto: '4.130-136',
    teach: { point: 'Dante never names Aristotle here. He is only the Master of those who know.', source: 'Inferno 4.131' },
    shots: [
      { dur: 7, from: up('family', -5.4, 3.6, 0.9), to: up('family', -4.4, 2.6, 1.1), look: up('family', 1.6, 0, 1.9), fov: 42, line: { who: D, text: 'The Master I beheld of those who know, Sit with his philosophic family.', ref: [4, 131, 132] } },
      { dur: 5, from: up('family', -2, 0.2, 1.4), to: up('family', -1.8, 0.8, 1.4), look: up('family', 1.2, 2.7, 1.15), fov: 38, line: { who: D, text: 'Democritus, who puts the world on chance,', ref: [4, 136, 136] } },
    ],
  },
  {
    id: 'limbo.lofty', canto: '4.115-120, 4.42',
    teach: { point: 'Every one of the great can be seen from here, and so can the edge of the light.', source: 'Inferno 4.116-120, 4.42' },
    shots: [
      { dur: 8, from: at(0, BALCONY.y + 2.6, 34), to: at(0, BALCONY.y + 3.4, 35.5), look: off(0, 6, 0, 3), fov: 58, line: { who: D, text: 'Thus we withdrew ourselves upon one side Into an opening luminous and lofty, So that they all of them were visible.', ref: [4, 115, 117] }, cast: [dante(-0.8, BALCONY.y, 27.4, 0), virgil(1, BALCONY.y, 28, 0.2)] },
      { dur: 6, from: at(4.6, BALCONY.y + 0.7, 32), to: at(4, BALCONY.y + 0.8, 32.6), look: at(-0.2, BALCONY.y + 1, 26), fov: 40, line: { who: D, text: 'Whom to have seen I feel myself exalted.', ref: [4, 120, 120] }, cast: [dante(-0.6, BALCONY.y, 27.4, 0.1), virgil(1, BALCONY.y, 28.4, -0.2)] },
      { dur: 8, from: off(0, 38, 0, 24), to: at(0, 170, 190), look: off(0, 0, 0, 3), lookTo: at(0, 30, 0), fov: 50 },
      { dur: 11, from: at(0, 210, 300), to: at(0, 270, 350), look: at(0, 25, 0), lookTo: at(0, 50, 0), fov: 68, line: { who: V, text: 'without hope we live on in desire.', ref: [4, 42, 42] } },
    ],
  },
  {
    id: 'limbo.apart', canto: '4.129',
    teach: { point: 'Saladin, an enemy of Dante’s own side, is honoured here with Hector and Caesar, and sits by himself.', source: 'Inferno 4.121-129' },
    shots: [
      { dur: 7, from: pol(APART.a, APART.r + 10, 7, APART.y + 3), to: pol(APART.a, APART.r + 9, 5, APART.y + 2.4), look: pol(APART.a, APART.r + 1, 0, APART.y + 1), fov: 40, line: { who: D, text: 'And saw alone, apart, the Saladin.', ref: [4, 129, 129] } },
      { dur: 8, from: pol(APART.a, APART.r - 1.4, 2.6, APART.y + 1.7), to: pol(APART.a, APART.r - 2, 3.4, APART.y + 2.2), look: pol(APART.a, APART.r + 12, -6, APART.y - 1), fov: 46 },
    ],
  },
  {
    id: 'limbo.small', canto: '4.145-146',
    teach: { point: 'Everything reason can light, seen from outside: one fire on one hill, and dark all round it.', source: 'Inferno 4.68-69, 4.145-151' },
    shots: [{ dur: 8, from: pol(DOWN, STONE.r + 3.4, 1.5, STONE.y + 1.2), to: pol(DOWN, STONE.r + 4.6, 1.9, STONE.y + 1.6), look: pol(DOWN, 90, -3, STONE.y + 8), lookTo: pol(DOWN, 90, -3, STONE.y + 13), fov: 56, line: { who: D, text: 'I cannot all of them pourtray in full, Because so drives me onward the long theme,', ref: [4, 145, 146] }, cast: [{ who: 'dante', p: pol(DOWN, STONE.r, -0.5, STONE.y), yaw: DOWN * Math.PI / 180 }] }],
  },
  {
    id: 'limbo.orpheus', canto: '4.139-141',
    teach: { point: 'Orpheus went down alive, as Dante does, and lost what he came for by looking back.', source: 'Inferno 4.140; Ovid, Metamorphoses 10' },
    shots: [
      { dur: 6.5, from: pol(ORPHEUS.a, ORPHEUS.r + 6, 5, ORPHEUS.y + 2.6), to: pol(ORPHEUS.a, ORPHEUS.r + 5.4, 4, ORPHEUS.y + 2), look: pol(ORPHEUS.a, ORPHEUS.r, 0, ORPHEUS.y + 0.9), fov: 38, line: { who: D, text: 'and Orpheus saw I,', ref: [4, 140, 140] } },
      { dur: 7, from: pol(ORPHEUS.a, ORPHEUS.r - 2.4, -1.6, ORPHEUS.y + 1.9), to: pol(ORPHEUS.a, ORPHEUS.r - 3, -1.8, ORPHEUS.y + 2.3), look: pol(ORPHEUS.a, ORPHEUS.r + 12, 3, ORPHEUS.y - 3), fov: 46 },
    ],
  },
  {
    id: 'limbo.leave', canto: '4.149-151',
    teach: { point: 'The way on begins where the light ends.', source: 'Inferno 4.150-151' },
    shots: [
      { dur: 6, from: at(STAIR.x + 5.5, 1.5, 206), to: at(STAIR.x + 4.5, 1.7, 204), look: at(STAIR.x, 2.4, 192), lookTo: at(STAIR.x + 1, 3, 180), fov: 46, line: { who: D, text: 'Another way my sapient Guide conducts me', ref: [4, 149, 149] }, cast: [virgil(STAIR.x + 0.8, 0, 197, 0, 'stand', at(STAIR.x + 0.6, 0, 195.6)), dante(STAIR.x - 0.8, 0, 200, 0, 'stand', at(STAIR.x - 0.6, 0, 198.2))] },
      // The one look back: seven walls, and a light no wider than a hand held out.
      { dur: 7, from: at(STAIR.x - 10, 1.3, 232), to: at(STAIR.x - 10.6, 1.6, 236), look: at(-20, 9, 170), lookTo: at(-18, 16, 170), fov: 52, line: { who: D, text: 'Forth from the quiet to the air that trembles;', ref: [4, 150, 150] }, cast: [dante(STAIR.x - 8.6, 0, 226, 0)] },
      { dur: 7.5, from: at(STAIR.x + 0.4, 3.4, 198), to: at(STAIR.x, -0.6, 191), look: at(STAIR.x, -2.6, 185), lookTo: at(STAIR.x, -2.9, 182), fov: 44, line: { who: D, text: 'And to a place I come where nothing shines.', ref: [4, 151, 151] }, cast: [virgil(STAIR.x, -4, 186.2, 0, 'stand', at(STAIR.x, -4, 184.4))] },
    ],
  },
];
export default scenes;
