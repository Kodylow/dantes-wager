import type { V3 } from '../sim/types.ts';
import type { Cast, Line, Scene } from './types.ts';
import '../levels/lust.ts';
import { ISLES, on, type Isle } from '../levels/lust/gale.ts';
import { SECRET } from '../levels/lust/rim.ts';
import { AXIS, MINOS, SUMMIT } from '../levels/lust/plan.ts';
const V = (x: number, y: number, z: number): V3 => ({ x, y, z });
const say = (who: string, a: number, b: number, text: string): Line => ({ who, text, ref: [5, a, b] });
const PREVIEW = 'https://www.theascent.io/p/the-saddest-story-in-hell (free preview)';

// The court. Dante and Virgil stand on the first ledge, small against the hall.
const court: Cast[] = [{ who: 'dante', p: V(0.6, -34, -98), yaw: 0.1 }, { who: 'virgil', p: V(-0.9, -34, -97.4), yaw: 0.1, pose: 'stand' }];
const M = MINOS;
/** His tail about the pillar: when each of its two turns begins and when it cracks home. Two turns, for the second circle; props/lust/minos.ts winds it. */
export const TURNS = [[0.12, 0.36], [0.52, 0.76]] as const;
const ROUND = V(14, -30, -150);
const minos: Scene = {
  id: 'lust-minos', canto: 'Canto V', teach: { point: 'Judgement here is exact: the soul tells everything, and the tail counts the circles.', source: 'Inferno 5.4–12; https://www.theascent.io/p/the-spiritual-harm-of-lust (free preview)' },
  shots: [
    { dur: 7, from: V(9, -24, -84), to: V(6, -27, -90), look: V(-6, -36, -140), lookTo: V(M.x, -27, M.z), fov: 54, cast: court, line: say('dante', 4, 5, 'There standeth Minos horribly, and snarls; Examines the transgressions at the entrance;') },
    { dur: 6.5, from: V(0, -56, -94), to: V(-1, -56, -99), look: V(M.x + 1, -44, M.z), lookTo: V(M.x, -41, M.z), fov: 62, line: say('dante', 13, 14, 'Always before him many of them stand; They go by turns each one unto the judgment;') },
    { dur: 9, from: V(0.5, -29.5, -115), to: V(0, -28, -119.5), look: V(5, -29.5, -150), lookTo: V(6, -27.5, -150), fov: 54, line: say('dante', 11, 12, 'Girds himself with his tail as many times As grades he wishes it should be thrust down.'), film: { hand: 1.6, path: 'line', focus: ROUND, beats: [
      { at: 0.04, sound: { name: 'g_growl', p: M, db: 6, rate: 0.7 } },
      ...TURNS.flatMap(([a, b], i) => [{ at: a, sound: { name: 'gust', p: ROUND, db: 6, rate: 0.7 } },
        { at: a + (b - a) * 0.6, shake: 0.7, secs: 0.8, burst: [{ p: V(21, -33.4 + i * 6, -146), what: 'dust' as const, size: 4, n: 14, wide: 2, deep: 3 }], sound: { name: 'g_slide', p: ROUND, db: 4 } },
        { at: b, shake: 1.7 + i * 0.7, secs: 1.5, ...(i ? { slow: [0.35, 0.5] as [number, number] } : {}), burst: [{ p: V(17, -32 + i * 5, -143.5), what: 'dust' as const, size: 8, n: 30, wide: 8, deep: 3 }], rubble: { p: V(17, -32 + i * 5, -143.4), n: 36 + i * 20, size: 0.9, speed: 6, wide: 9, deep: 1.5, dir: V(0.3, 0.3, 1), floor: -60 }, sound: [{ name: 'crack', p: ROUND, db: 8 }, { name: 'g_slam', p: ROUND, db: 4 }, { name: 'crumble', p: ROUND, db: 3, after: 0.15 }] }]),
    ] } },
    { dur: 7.5, from: V(3, -16, -164), to: V(2.4, -17, -161.5), look: V(-2.5, -29.5, -98), fov: 42, cast: court, line: say('minos', 19, 20, 'Look how thou enterest, and in whom thou trustest; Let not the portal’s amplitude deceive thee.') },
    { dur: 5.5, from: V(3.2, -31.9, -94.2), to: V(2.6, -32.1, -94.8), look: V(-5.4, -30.4, -118), fov: 54, cast: court, line: say('virgil', 21, 22, 'Why criest thou too? Do not impede his journey fate-ordained;') },
    { dur: 6.5, from: V(-1, -31.4, -91.4), to: V(-1, -30.6, -90), look: V(M.x, -28, M.z), fov: 50, cast: [court[0], { ...court[1], pose: 'point' }], line: say('virgil', 23, 24, 'It is so willed there where is power to do That which is willed; and ask no further question.') },
  ],
};

// The slow road, under the lip of the gallery: near enough to the queue to hear it.
const under: Cast[] = [{ who: 'dante', p: V(5.6, -41.6, -114.4), yaw: 2.2 }];
const judged: Scene = {
  id: 'lust-judged', canto: 'Canto V', teach: { point: 'Nobody accuses them. Each soul says the whole of it aloud, and that is the trial.', source: 'Inferno 5.7–15' },
  shots: [
    { dur: 7, from: V(9.6, -38.4, -118.4), to: V(9, -38.6, -117.8), look: V(-4, -52, -104), fov: 58, cast: under, line: say('dante', 7, 8, 'I say, that when the spirit evil-born Cometh before him, wholly it confesses;') },
    { dur: 6.5, from: V(3, -52, -116), to: V(2, -50, -118), look: V(M.x, -50, -140), lookTo: V(M.x, -40, M.z), fov: 60, line: say('dante', 15, 15, 'They speak, and hear, and then are downward hurled.') },
  ],
};

const porch: Cast[] = [{ who: 'dante', p: V(-3.2, -23.4, -212.4), yaw: 0 }, { who: 'virgil', p: V(-5, -23.4, -211.6), yaw: -0.15 }];
const T = V(AXIS.x, 2, AXIS.z);
const storm: Scene = {
  id: 'lust-storm', canto: 'Canto V', teach: { point: 'The storm is desire with nothing in it that holds still: “who reason subjugate to appetite”.', source: `Inferno 5.39; ${PREVIEW}` },
  shots: [
    { dur: 7, from: V(-6.5, -20.6, -203), to: V(-5, -20.8, -205.5), look: V(-4, -21, -240), lookTo: V(-4, -12, -272), fov: 62, cast: porch, line: say('dante', 28, 29, 'I came into a place mute of all light, Which bellows as the sea does in a tempest,') },
    { dur: 6.5, from: V(52, 8, -226), to: V(46, 14, -218), look: T, lookTo: V(-20, 8, -280), fov: 52, line: say('dante', 31, 32, 'The infernal hurricane that never rests Hurtles the spirits onward in its rapine;') },
    { dur: 8, from: V(-50, 26, -230), to: V(-44, 34, -222), look: V(-4, 20, -272), lookTo: V(20, 24, -300), fov: 48, line: say('dante', 40, 42, 'And as the wings of starlings bear them on In the cold season in large band and full, So doth that blast the spirits maledict;') },
    { dur: 8, from: V(-1.2, -21.6, -207.6), to: V(-1.6, -21.7, -208.6), look: V(-5, -20, -224), fov: 46, cast: porch, line: say('dante', 37, 39, 'I understood that unto such a torment The carnal malefactors were condemned, Who reason subjugate to appetite.') },
  ],
};

const E = SECRET.at, ex = E.x - AXIS.x, ez = E.z - AXIS.z, el = Math.hypot(ex, ez), O = V(ex / el, 0, ez / el), out = (d: number, y: number, side = 0) => V(E.x + O.x * d - O.z * side, E.y + y, E.z + O.z * d + O.x * side);
const faceOut = Math.atan2(-O.x, -O.z), empressAt: Cast = { who: 'semiramis', p: out(3, 2.4, -7), to: out(4, 3, -7.6), yaw: faceOut - 1.2, pose: 'reach' };
const onSpire: Cast[] = [{ who: 'dante', p: out(0.6, 0, 0.5), yaw: faceOut }, { who: 'virgil', p: out(0, 0, -0.9), yaw: faceOut }];
const semiramis: Scene = {
  id: 'lust-semiramis', canto: 'Canto V', teach: { point: 'She did not master her desire. She rewrote the law until it was no longer a fault.', source: 'Inferno 5.52–60' },
  shots: [
    { dur: 6.5, from: out(-1, 3, 6.5), to: out(-0.8, 2.9, 5.8), look: out(2, 2.2, -6), fov: 48, cast: [...onSpire, empressAt], line: say('virgil', 52, 53, 'The first of those, of whom intelligence Thou fain wouldst have,') },
    { dur: 4.5, from: out(0.4, 1.5, 3.2), to: out(0.5, 1.6, 2.6), look: out(3.4, 3.2, -7.2), fov: 38, cast: [...onSpire, empressAt], line: say('virgil', 54, 54, 'The empress was of many languages.') },
    { dur: 8, from: out(1.4, 1.7, -2.4), to: out(1.7, 1.9, -3), look: out(3.5, 3.6, -7.3), fov: 42, cast: [empressAt], line: say('virgil', 55, 57, 'To sensual vices she was so abandoned, That lustful she made licit in her law, To remove the blame to which she had been led.') },
    { dur: 5.5, from: out(-4, 4, 8), to: out(-5, 5, 9.5), look: out(2, 1.8, -5), fov: 50, cast: [...onSpire, { ...empressAt, p: out(4, 3, -7.6), to: out(14, 8, -26) }], line: say('virgil', 58, 58, 'She is Semiramis, of whom we read') },
  ],
};

// The stones in the storm. Each soul stands at the outer end of her own, turned from us, and the storm goes by behind.
const at = (q: Isle) => (out: number, side: number, up = 0): V3 => on(q, out, side, up), outward = (q: Isle) => q.deg * Math.PI / 180 + Math.PI;
/** Dante where he landed, Virgil at his side, and the one who was carried here. */
const met = (q: Isle, who: string, p: V3, pose?: Cast['pose']): Cast[] => { const f = at(q), y = outward(q); return [{ who: 'dante', p: f(2.6, -0.7), yaw: y }, { who: 'virgil', p: f(2.2, 1), yaw: y, pose: 'point' }, { who, p, yaw: y + 0.5, pose }]; };
const dd = at(ISLES.dido), cl = at(ISLES.cleopatra), he = at(ISLES.helen), ac = at(ISLES.achilles);
const dido: Scene = {
  id: 'lust-dido', canto: 'Canto V', teach: { point: 'A promise to the dead is still a promise. Dante names the broken faith beside the love.', source: 'Inferno 5.61–62' },
  shots: [
    { dur: 6, from: dd(-3, -6, 5), to: dd(-2, -5, 4), look: dd(7, 1, 0.6), fov: 52, cast: met(ISLES.dido, 'dido', dd(8.2, 2.3), 'weep'), line: say('virgil', 61, 61, 'The next is she who killed herself for love,') },
    { dur: 5.5, from: dd(4.4, 0.6, 1.5), to: dd(5, 0.9, 1.4), look: dd(8.3, 2, 0.9), fov: 42, cast: met(ISLES.dido, 'dido', dd(8.2, 2.3), 'weep'), line: say('virgil', 62, 62, 'And broke faith with the ashes of Sichaeus;') },
  ],
};
const cleopatra: Scene = {
  id: 'lust-cleopatra', canto: 'Canto V', teach: { point: 'Three words, and no story. A queen of Egypt is given less room than the wind.', source: 'Inferno 5.63' },
  shots: [
    { dur: 4, from: cl(-7, 9, 6), to: cl(-5.4, 7.4, 5.4), look: cl(7, 0, 0.9), fov: 56, cast: met(ISLES.cleopatra, 'cleopatra', cl(13.6, 0, 2.4)) },
    { dur: 5, from: cl(4.4, -2.6, 1.2), to: cl(5.4, -2, 1.4), look: cl(13.6, 0, 3.7), fov: 36, cast: met(ISLES.cleopatra, 'cleopatra', cl(13.6, 0, 2.4)), line: say('virgil', 63, 63, 'Then Cleopatra the voluptuous.') },
  ],
};
const helen: Scene = {
  id: 'lust-helen', canto: 'Canto V', teach: { point: 'The seasons are ruthless, not she. The line lets the reader ask who was to blame.', source: 'Inferno 5.64–65' },
  shots: [
    { dur: 7, from: he(-7, -9, 2), to: he(-6, -7, 4), look: he(6, 0, 6), lookTo: he(7, 0, 8), fov: 56, cast: met(ISLES.helen, 'helen', he(5.2, -1, 9)), line: say('dante', 64, 65, 'Helen I saw, for whom so many ruthless Seasons revolved; and saw the great Achilles,') },
    { dur: 4.5, from: he(1, 2, 10.6), to: he(1.6, 1.4, 10.8), look: he(5.4, -1, 10.1), fov: 40, cast: met(ISLES.helen, 'helen', he(5.2, -1, 9)) },
  ],
};
const achilles: Scene = {
  id: 'lust-achilles', canto: 'Canto V', teach: { point: 'The strongest of the Greeks is here too. Strength of arm was no defence.', source: 'Inferno 5.65–66' },
  shots: [
    { dur: 4, from: ac(-4, -8, 5), to: ac(-3, -6, 4), look: ac(9, 0, 0.8), fov: 52, cast: met(ISLES.achilles, 'achilles', ac(12.8, 1.6)) },
    { dur: 5.5, from: ac(7, -3, 1.2), to: ac(8, -2.4, 1.2), look: ac(12.8, 1.6, 1.2), fov: 38, cast: met(ISLES.achilles, 'achilles', ac(12.8, 1.6)), line: say('dante', 66, 66, 'Who at the last hour combated with Love.') },
  ],
};

// The silence. Dante at S. The two hang a little above the stone, always from behind or as one dark shape.
const S = SUMMIT, s = (x: number, y: number, z: number) => V(S.x + x, S.y + y, S.z + z);
const D: Cast = { who: 'dante', p: s(0, 0, 0), yaw: 0.9 }, G: Cast = { who: 'virgil', p: s(2.4, 0, 1.6), yaw: 0.9 };
/** The two, turned from whoever is looking. Never a face, hers above all. */
const pair = (from: V3, x = -4, y = 0.9, z = -3): Cast[] => { const f = s(x, y, z), yaw = Math.atan2(from.x - f.x, from.z - f.z) + 0.35; return [{ who: 'francesca', p: f, to: s(x + 0.1, y + 0.12, z), yaw, pose: 'embrace' }, { who: 'paolo', p: s(x - 0.42, y + 0.12, z - 0.34), to: s(x - 0.32, y + 0.24, z - 0.34), yaw: yaw - 0.5, pose: 'weep' }]; };
const bowed: Cast = { ...D, pose: 'kneel' };
const francesca: Scene = {
  id: 'lust-francesca', canto: 'Canto V', teach: { point: 'She tells it beautifully, and in each of her three great lines it is Love that acts.', source: `Inferno 5.100–106; ${PREVIEW}` },
  shots: [
    { dur: 5, from: s(9, 9, 15), to: s(8, 7, 13), look: s(-3, 0.5, -5), fov: 58, cast: [D, G] },
    { dur: 7.5, from: s(5, 1.5, 4.6), to: s(4.2, 1.5, 4), look: s(-5, 4, -8), lookTo: s(-5, 2.6, -7), fov: 54, cast: [D, { ...G, pose: 'point' }], line: say('dante', 67, 69, 'Paris I saw, Tristan; and more than a thousand Shades did he name and point out with his finger, Whom Love had separated from our life.') },
    { dur: 5.5, from: s(-2.8, 1.3, 1.6), to: s(-2.4, 1.3, 1.4), look: s(0.2, 1.2, -0.2), fov: 38, cast: [bowed, G], line: say('dante', 72, 72, 'Pity prevailed, and I was nigh bewildered.') },
    { dur: 7, from: s(3.4, 1.9, 3), to: s(2.8, 1.9, 2.6), look: s(-7, 3, -5.4), fov: 40, cast: [D, ...pair(s(3.4, 1.9, 3), -9.5, 4.4, -7.6)], line: say('dante', 73, 75, 'O Poet, willingly Speak would I to those two, who go together, And seem upon the wind to be so light.') },
    { dur: 5, from: s(-3.2, 1.2, 2.6), to: s(-2.8, 1.2, 2.4), look: s(0.4, 1.5, -0.6), fov: 38, cast: [{ ...D, pose: 'reach' }, G], line: say('dante', 80, 81, 'O ye weary souls! Come speak to us, if no one interdicts it.') },
    { dur: 8, from: s(4, 2.4, 4.4), to: s(3.2, 2.2, 3.6), look: s(-9, 4, -7), lookTo: s(-3.4, 1.7, -2.6), fov: 46, cast: [D, ...pair(s(4, 2.4, 4.4)).map((c, i) => ({ ...c, p: s(-10.5 - i * 0.42, 5.6 + i * 0.12, -8.6 - i * 0.34), to: c.p }))], line: say('dante', 82, 84, 'As turtle-doves, called onward by desire, With open and steady wings to the sweet nest Fly through the air by their volition borne,') },
    { dur: 7.5, from: s(-8.6, 2.5, -6.6), to: s(-8.2, 2.4, -6.2), look: s(-1, 1.9, -0.8), fov: 46, cast: [D, G, ...pair(s(-8.6, 2.5, -6.6))], line: say('francesca', 94, 96, 'Of what it pleases thee to hear and speak, That will we hear, and we will speak to you, While silent is the wind, as it is now.') },
    { dur: 8, from: s(1.6, 1.7, 2), to: s(0.9, 1.7, 1.4), look: s(-4, 2.1, -3), fov: 36, cast: [D, ...pair(s(1.6, 1.7, 2))], line: say('francesca', 100, 102, 'Love, that on gentle heart doth swiftly seize, Seized this man for the person beautiful That was ta’en from me, and still the mode offends me.') },
    { dur: 8, from: s(-9, 1.1, 1.5), to: s(-8.4, 1.2, 1.2), look: s(-4, 2.2, -3), fov: 36, cast: [...pair(s(-9, 1.1, 1.5))], line: say('francesca', 103, 105, 'Love, that exempts no one beloved from loving, Seized me with pleasure of this man so strongly, That, as thou seest, it doth not yet desert me;') },
    { dur: 6, from: s(-4, 7, 9), to: s(-4, 8.5, 10), look: s(-2.6, 0.8, -2), fov: 38, cast: [bowed, G, ...pair(s(-4, 7, 9))], line: say('francesca', 106, 107, 'Love has conducted us unto one death; Caina waiteth him who quenched our life!') },
    { dur: 5, from: s(-2.6, 1.1, 1.8), to: s(-2.2, 1.1, 1.6), look: s(1.2, 1.1, 0.6), fov: 40, cast: [bowed, { ...G, p: s(1.8, 0, 1) }], line: say('virgil', 111, 111, 'What thinkest?') },
  ],
  // Ours. None is wrong, and none is explained. `malebolge` recalls the answer when pity is rebuked (20.28).
  choice: { prompt: 'What thinkest?', options: [
    { id: 'same', text: 'That I would have done as they did.', ire: 25, note: 'He sees himself in her.' },
    { id: 'weep', text: 'That no one should weep like this.', ire: 25, note: 'He feels her sorrow.' },
    { id: 'more', text: 'I do not know. Let her go on.', ire: 25, note: 'He wants the rest of the story.' },
  ] },
};
const BOOK = s(-1.4, 0, -4.6);
const book: Scene = {
  id: 'lust-book', canto: 'Canto V', teach: { point: 'Then it is the book’s fault. She never says that she chose. Dante is carried away too.', source: `Inferno 5.127–142; ${PREVIEW}` },
  shots: [
    { dur: 7, from: s(-3, 1.3, 2), to: s(-2.5, 1.3, 1.8), look: s(0.6, 1.2, -0.3), fov: 38, cast: [bowed, G], line: say('dante', 112, 114, 'Alas! How many pleasant thoughts, how much desire, Conducted these unto the dolorous pass!') },
    { dur: 6, from: s(1.4, 1.9, 2.2), to: s(1, 1.9, 1.8), look: s(-3.6, 1.8, -2.8), fov: 38, cast: [bowed, ...pair(s(1.4, 1.9, 2.2))], line: say('dante', 116, 117, 'Thine agonies, Francesca, Sad and compassionate to weeping make me.') },
    { dur: 7.5, from: s(3, 1.9, 1.8), to: s(2.4, 1.9, 1.4), look: s(-4, 1.9, -3), fov: 40, cast: [{ ...D, pose: 'reach' }, ...pair(s(3, 1.9, 1.8))], line: say('dante', 118, 120, 'But tell me, at the time of those sweet sighs, By what and in what manner Love conceded, That you should know your dubious desires?') },
    { dur: 6.5, from: s(-7.4, 1.8, -6), to: s(-7, 1.8, -5.4), look: s(-2.4, 2, -1.6), fov: 38, cast: [D, ...pair(s(-7.4, 1.8, -6))], line: say('francesca', 121, 123, 'There is no greater sorrow Than to be mindful of the happy time In misery, and that thy Teacher knows.') },
    { dur: 8, from: V(BOOK.x + 1.6, BOOK.y + 1.5, BOOK.z + 1.8), to: V(BOOK.x + 1.1, BOOK.y + 1.35, BOOK.z + 1.3), look: V(BOOK.x, BOOK.y + 0.55, BOOK.z), fov: 34, line: say('francesca', 127, 129, 'One day we reading were for our delight Of Launcelot, how Love did him enthral. Alone we were and without any fear.') },
    { dur: 8, from: V(BOOK.x + 0.7, BOOK.y + 1.1, BOOK.z + 1), to: V(BOOK.x + 0.3, BOOK.y + 1.3, BOOK.z + 0.7), look: V(BOOK.x, BOOK.y + 0.6, BOOK.z - 0.1), lookTo: s(-4, 3, -3), fov: 44, cast: [...pair(V(BOOK.x + 0.7, BOOK.y + 1.1, BOOK.z + 1))], line: say('francesca', 130, 132, 'Full many a time our eyes together drew That reading, and drove the colour from our faces; But one point only was it that o’ercame us.') },
    { dur: 6.5, from: s(-1, 1.5, 0.6), to: s(-1.6, 1.6, 0), look: s(-4.2, 2.3, -3.2), fov: 32, cast: [...pair(s(-1, 1.5, 0.6))], line: say('francesca', 135, 136, 'This one, who ne’er from me shall be divided, Kissed me upon the mouth all palpitating.') },
    { dur: 7.5, from: s(5, 4, 5), to: s(6, 5, 6), look: s(-3, 1.6, -2.6), fov: 40, cast: [D, G, ...pair(s(5, 4, 5))], line: say('francesca', 137, 138, 'Galeotto was the book and he who wrote it. That day no farther did we read therein.') },
    { dur: 4, from: s(-3.4, 0.7, 1.8), to: s(-3.2, 0.6, 1.7), look: s(0, 1.1, 0), fov: 38, cast: [{ ...D, pose: 'weep' }], line: say('dante', 141, 141, 'I swooned away as if I had been dying,') },
    { dur: 5, from: s(-3.2, 0.6, 1.7), to: s(-3.4, 0.35, 1.8), look: s(0, 0.4, 0), fov: 40, cast: [{ ...D, pose: 'fallen' }], line: say('dante', 142, 142, 'And fell, even as a dead body falls.') },
    { dur: 6, from: s(2, 8, 5), to: s(4, 20, 9), look: s(0, 0, 0), lookTo: s(-10, 6, -8), fov: 50, cast: [{ ...D, pose: 'fallen' }, G, ...pair(s(2, 8, 5)).map((c, i) => ({ ...c, to: s(-34 - i, 24, 14 + i) }))] },
  ],
};
/** Subtitles and bars cover the foot of the frame, so every spoken shot is aimed a little low: its subject then sits clear above them. */
const settle = (c: Scene): Scene => ({ ...c, shots: c.shots.map(q => {
  if (!q.line) return q; const low = (l: V3, f: V3) => ({ ...l, y: l.y - 0.17 * Math.tan((q.fov ?? 42) * Math.PI / 360) * Math.hypot(l.x - f.x, l.y - f.y, l.z - f.z) });
  return { ...q, look: low(q.look, q.from), lookTo: low(q.lookTo ?? q.look, q.to ?? q.from) };
}) });
const scenes: Scene[] = [minos, judged, storm, semiramis, dido, cleopatra, helen, achilles, francesca, book].map(settle);
export default scenes;
