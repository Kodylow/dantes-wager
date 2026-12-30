import type { Cast, Pose, Scene } from './types.ts';
import type { V3 } from '../sim/types.ts';
import { v } from '../sim/math.ts';
import { brow, face, looks, over, toward as bearing } from './frame.ts';
import { cavalcante, finger } from './heresy/talk.ts';

/** Yaw that turns a figure at (x, z) toward (tx, tz). */
const toward = (x: number, z: number, tx: number, tz: number) => Math.atan2(-(tx - x), -(tz - z));
const cast = (who: string, x: number, y: number, z: number, tx: number, tz: number, pose: Pose = 'stand', to?: V3): Cast => ({ who, p: v(x, y, z), yaw: toward(x, z, tx, tz), pose, to });

const ASCEND = 'Ascend: The Great Books Podcast, “The Spiritual Harm of Heresy” (free preview), theascent.io/p/the-spiritual-harm-of-heresy';

// --- the road, at the foot of the wall --------------------------------------
const roadD = cast('dante', 0.2, 0, 4, -20, -40), roadV = cast('virgil', -1.6, 0, 2.4, -20, -40);
/** The tombs burn: their light on a face. */
const FIRE = { colour: 0xffa868, power: 5 };
const plain: Scene = {
  id: 'heresy.plain', canto: 'Cantos IX–X',
  teach: { point: 'These souls made the soul die with the body, so their eternity is a grave. The lids stand open now, and will one day be shut for good.', source: 'Inferno 9.127–131, 10.7–15. On heresy as a bondage of the mind that calls itself freedom: ' + ASCEND },
  shots: [
    ...over({ who: 'Dante', text: 'And see on every hand an ample plain, Full of distress and torment terrible.', ref: [9, 110, 111] },
      { dur: 4.6, from: v(-3, 9, -2), to: v(-7, 12, -8), look: v(-50, -6, -90), lookTo: v(-56, -7, -114), fov: 48 },
      looks('dante', v(0.2, 0, 4), roadD.yaw, v(-20, 1.6, -40), 28, 3.2, { ...FIRE, power: 24 })),
    ...over({ who: 'Dante', text: 'The people who are lying in these tombs, Might they be seen? already are uplifted The covers all, and no one keepeth guard.', ref: [10, 7, 9] },
      { dur: 3.4, from: v(2.6, 1.7, 8.6), to: v(2.3, 1.75, 8), look: v(-8, 1.2, -12), fov: 40, cast: [roadD, roadV] },
      { ...looks('dante', v(0.2, 0, 4), roadD.yaw, v(-6, 0.6, -10), 30, 3, { ...FIRE, power: 24, h: 0.35, then: [{ at: 0.5, eyes: brow(v(-1.6, 0, 2.4)) }] }) },
      looks('virgil', v(-1.6, 0, 2.4), -0.6, brow(v(0.2, 0, 4)), -30, 3, { ...FIRE, power: 24 })),
    { dur: 7, from: v(-10, 9, -62), to: v(-12, 7.5, -66), look: v(-52, -10, -92), fov: 42, line: { who: 'Virgil', text: 'They all will be closed up When from Jehoshaphat they shall return Here with the bodies they have left above.', ref: [10, 10, 12] } },
    { dur: 7, from: v(-24, 26, -92), to: v(-20, 27, -100), look: v(-6, 12, -140), fov: 46, line: { who: 'Virgil', text: 'Their cemetery have upon this side With Epicurus all his followers, Who with the body mortal make the soul;', ref: [10, 13, 15] } },
  ],
};

// --- the court of Farinata ---------------------------------------------------
const foot = cast('dante', -10, 2, -288, -10, -299), guide = cast('virgil', -12.2, 2, -286.4, -10, -299);
// His tomb: the rim stands at 6.6, four metres either side of him. It shakes, it breaks, and it burns from inside for as long as he speaks.
const rim = (z: number, x = -10, y = 6.4) => v(x, y, z);
const farinata: Scene = {
  id: 'heresy.farinata', canto: 'Canto X',
  teach: { point: 'Farinata is magnificent, and it does him no good. He holds Hell itself in contempt and asks a stranger first of all about his family and his party.', source: 'Inferno 10.22–42' },
  shots: [
    ...over({ who: 'A voice from the tombs', text: 'O Tuscan, thou who through the city of fire Goest alive, thus speaking modestly, Be pleased to stay thy footsteps in this place.', ref: [10, 22, 24] },
  { dur: 5, cue: [0, 0.6], from: v(-3, 4.2, -266), to: v(-5, 3.6, -271), look: v(-11, 5, -296), fov: 46, cast: [cast('dante', -10, 2, -279, -10, -299, 'stand', v(-10, 2, -282.5)), cast('virgil', -12.4, 2, -277, -10, -299, 'stand', v(-12.4, 2, -280.5))], film: { beats: [
        { at: 0.4, shake: 0.35, secs: 1.2, burst: { p: rim(-295), what: 'dust', size: 5, n: 16, wide: 16, deep: 1 }, sound: { name: 'g_earth', p: rim(-299), db: -6 } },
        { at: 0.78, shake: 0.7, secs: 1.6, burst: [{ p: rim(-295), what: 'dust', size: 7, n: 24, wide: 17, deep: 1 }, { p: rim(-296), what: 'embers', size: 6, n: 60, wide: 15, deep: 3 }], rubble: { p: rim(-294.8), n: 10, size: 0.7, speed: 3, wide: 15, deep: 0.5, dir: v(0, 0.4, 1), floor: 2 }, sound: { name: 'crumble', p: rim(-295), db: -2 } },
      ] } },
      { ...looks('dante', v(-10, 2, -282.5), 0, v(-10, 6, -297), 28, 3.2, { ...FIRE, h: 0.35 }), cue: [0.6, 0.99] }),
    ...over({ who: 'Virgil', text: 'Turn thee; what dost thou? Behold there Farinata who has risen; From the waist upwards wholly shalt thou see him.', ref: [10, 31, 33] },
      { ...looks('virgil', v(-12.6, 2, -280.8), -1.8, brow(v(-11.2, 2, -282.4)), 30, 3, FIRE), cue: [1, 1.45] },
  { dur: 4, cue: [1.45, 1.99], from: v(-15, 3.2, -286.4), to: v(-14.7, 3.1, -286), look: v(-11.8, 3.3, -281.4), fov: 42, cast: [cast('dante', -11.2, 2, -282.4, -12.6, -280.6), cast('virgil', -12.6, 2, -280.8, -10, -299, 'point')], film: { beats: [
        { at: 0.55, shake: 0.5, secs: 1.4, sound: { name: 'g_earth', p: rim(-299), db: -3 } },
        { at: 0.86, shake: 0.9, secs: 1.5, burst: { p: v(-12, 9, -290), what: 'dust', size: 5, n: 18, wide: 9, deep: 3 }, sound: { name: 'crack', p: rim(-299) } },
      ] } }),
    // One take: between the two of them, low, and on toward him as he comes.
    { dur: 10.5, cue: [2, 2.9999], from: v(-13, 2.6, -276.6), to: v(-10.7, 6.2, -286.2), look: v(-10.2, 6.6, -299), lookTo: v(-10, 11.8, -299), fov: 60,
      cast: [cast('dante', -9.4, 2, -283.4, -10, -299, 'stand', v(-9.2, 2, -282.7)), cast('virgil', -13, 2, -282.6, -10, -299)], film: { path: 'line', hand: 1.6, exact: true, beats: [
        { at: 0.03, shake: 0.5, secs: 1, burst: { p: rim(-299), what: 'embers', size: 9, n: 90, wide: 14, deep: 6 }, sound: { name: 'g_earth', p: rim(-299) } },
        { at: 0.13, shake: 2.2, secs: 2.2, slow: [0.3, 0.9],
          fire: [{ p: rim(-295.4, -10, 5.8), wide: 16, deep: 0.8, size: 3.4, n: 14, rise: 0.3, secs: 2.6, lift: 3 }, { p: rim(-295.4, -10, 6), wide: 16, deep: 0.8, size: 1.1, n: 14, rise: 1.5, secs: 60 }, { p: rim(-302.4, -10, 5.8), wide: 17, deep: 1, size: 5.5, n: 12, rise: 0.4, secs: 60, lift: 6 }, { p: rim(-299, -17, 5.8), wide: 2, deep: 6, size: 4.5, n: 6, rise: 0.35, secs: 60, lift: 4 }, { p: rim(-299, -3, 5.8), wide: 2, deep: 6, size: 4.5, n: 6, rise: 0.35, secs: 60, lift: 4 }, { p: rim(-299, -10, 6), wide: 13, deep: 4, size: 8, n: 12, rise: 0.4, secs: 2.2, lift: 9 }],
          burst: [{ p: rim(-297), what: 'flash', size: 16 }, { p: rim(-299), what: 'sparks', size: 26, n: 220, wide: 15, deep: 6, up: true }, { p: rim(-299), what: 'smoke', size: 14, n: 22, wide: 14, deep: 5, up: true }, { p: v(-10, 2.2, -293), what: 'dust', size: 9, n: 28, wide: 16, deep: 2 }],
          rubble: [{ p: rim(-295), n: 70, size: 1.6, speed: 11, wide: 16, deep: 1.5, dir: v(0, 1, 0.32), floor: 2 }, { p: rim(-299), n: 50, size: 1.1, speed: 16, wide: 15, deep: 6, floor: 2 }],
          sound: [{ name: 'g_slam', p: rim(-297), db: 6, rate: 0.8 }, { name: 'g_shatter', p: rim(-297), db: 9 }, { name: 'burn', p: rim(-299), db: 8 }, { name: 'collapse', p: rim(-297), db: 8, after: 0.15 }] },
        { at: 0.4, shake: 0.6, secs: 1.2, burst: { p: rim(-296), what: 'embers', size: 14, n: 150, wide: 16, deep: 5 }, sound: { name: 'crumble', p: rim(-296) } },
        { at: 0.79, shake: 1.1, secs: 1.6, burst: [{ p: rim(-299, -10, 8), what: 'embers', size: 16, n: 160, wide: 14, deep: 6 }, { p: rim(-295), what: 'dust', size: 8, n: 22, wide: 17, deep: 1 }], sound: [{ name: 'g_slam', p: rim(-299), db: 3 }, { name: 'horn', p: rim(-299), db: -4 }] },
      ] } },
    ...over({ who: 'Dante', text: 'And he uprose erect with breast and front E’en as if Hell he had in great despite.', ref: [10, 35, 36] },
      { dur: 3.6, cue: [3, 3.6], from: v(-22, 3.2, -283), to: v(-20.8, 3.3, -282), look: v(-10, 11, -299), fov: 48, cast: [foot, guide] },
      { ...looks('dante', v(-10, 2, -288), 0, v(-10, 15.6, -299), 26, 3.2, { ...FIRE, h: 0.35, push: 0.14 }), cue: [3.6, 3.99] }),
    { dur: 3.8, cue: [4, 4.99], from: v(-6.2, 3.4, -282.4), to: v(-6.4, 3.3, -283), look: v(-11.2, 4.2, -291), fov: 44, cast: [cast('dante', -10.9, 2, -287, -10, -299, 'stand', v(-10, 2, -290.6)), guide], line: { who: 'Virgil', text: 'Let thy words explicit be.', ref: [10, 39, 39] } },
    ...over({ who: 'Farinata', text: 'Who were thine ancestors?', ref: [10, 42, 42] },
      { dur: 3.8, cue: [5, 5.5], from: v(-4.6, 20.4, -302.8), to: v(-4.9, 20, -302.6), look: v(-9.6, 4, -290), fov: 44, cast: [cast('dante', -10, 2, -290.6, -10, -299), cast('virgil', -13.4, 2, -285.4, -10, -299)] },
      { ...looks('dante', v(-10, 2, -290.6), 0, v(-10, 13, -298), -28, 3, { ...FIRE, h: 0.36 }), cue: [5.5, 5.99] }),
  ],
  choice: {
    prompt: 'He looks down at you and waits.',
    options: [
      { id: 'all', text: 'Tell him everything', ire: 40, note: 'What Dante does (10.43–44).' },
      { id: 'less', text: 'Tell him as little as you can', ire: 20, note: 'Dante has just told Virgil that he learned to speak the less (10.20).' },
      { id: 'proud', text: 'Throw the name at him', ire: 70, note: 'He will recognise the tone. It is his own.' },
    ],
  },
};

// --- the secret, on the great lid --------------------------------------------
const guido: Scene = {
  id: 'heresy.guido', canto: 'Canto X',
  teach: { point: 'Dante was silent because he was puzzling over a question, and a father took the silence for a death. He asks for the mistake to be put right.', source: 'Inferno 10.109–114. Climbing up to say it in person is our addition; in the poem he asks Farinata to pass it on.' },
  shots: [
    ...over({ who: 'Dante', text: 'And if just now, in answering, I was dumb, Tell him I did it because I was thinking', ref: [10, 112, 113] },
      { dur: 3.2, from: v(-4, 23.4, -300.5), to: v(-4.3, 23.3, -300.7), look: v(-10, 22.2, -304.4), fov: 34, cast: [cast('dante', -10, 21, -304, -10, -290)] },
      looks('dante', v(-10, 21, -304), Math.PI, v(-8, 21.4, -294), 28, 3.4, { ...FIRE, h: 0.36 })),
    { dur: 4.4, from: v(-4.4, 26.6, -298.6), to: v(-4.8, 25.6, -298.8), look: v(-9.4, 21.4, -303.6), fov: 46, cast: [cast('dante', -10, 21, -304, -8, -290)], line: { who: 'Dante', text: 'That still his son is with the living joined.', ref: [10, 111, 111] } },
    { dur: 4, from: v(-13, 20, -290), to: v(-12, 16, -291), look: v(-7, 6, -298.4), fov: 44 },
  ],
};

// --- the margin of the lofty bank --------------------------------------------
const restD = cast('dante', -233.4, 1, -273.8, -236, -273.4, 'sit'), restV = cast('virgil', -236.2, 1, -273.4, -262, -281);
const order: Scene = {
  id: 'heresy.order', canto: 'Canto XI',
  teach: { point: 'Hell is ordered by what sin does to a person. Fraud lies below force because it turns reason, the thing that makes us human, against the love that binds us.', source: 'Inferno 11.16–66' },
  shots: [
    { dur: 5.4, from: v(-232, 2.8, -276.4), to: v(-232.8, 2.7, -275.8), look: v(-235, 2.6, -271.6), fov: 40, line: { who: 'The writing on the tomb', text: 'Pope Anastasius I hold, Whom out of the right way Photinus drew.', ref: [11, 8, 9] } },
    ...over({ who: 'Virgil', text: 'Slow it behoveth our descent to be, So that the sense be first a little used To the sad blast,', ref: [11, 10, 12] },
      { dur: 3.4, from: v(-229.8, 2.6, -277.4), to: v(-230, 2.55, -277.2), look: v(-235.2, 2, -273), fov: 36, cast: [restD, restV] },
      looks('virgil', v(-236.2, 1, -273.4), -1.4, v(-233.4, 2, -273.8), 34, 3.4, FIRE)),
    { dur: 5.8, from: v(-268, 3, -256), to: v(-274, 7, -254), look: v(-322, -46, -288), lookTo: v(-324, -54, -290), fov: 60, line: { who: 'Virgil', text: 'are three small circles, From grade to grade, like those which thou art leaving.', ref: [11, 17, 18] } },
    ...over({ who: 'Virgil', text: 'Of every malice that wins hate in Heaven, Injury is the end; and all such end Either by force or fraud afflicteth others.', ref: [11, 22, 24] },
      { dur: 4.2, from: v(-235.4, 2.9, -278.8), to: v(-235.2, 2.85, -278.4), look: v(-234.8, 2, -273.4), fov: 32, cast: [restD, cast('virgil', -236.4, 1, -273.6, -233.4, -273.8)] },
      looks('virgil', v(-236.4, 1, -273.6), -1.5, v(-233.4, 2, -273.8), 32, 4, FIRE),
      { ...looks('dante', v(-233.4, 1, -273.8), restD.yaw, brow(v(-236.4, 1, -273.6)), -30, 3.6, { ...FIRE, power: 2, low: 'sit' }), ...face(v(-233.4, 1.7, -273.8), bearing(restD.p, v(-236.4, 1, -273.6)) - 30, { h: 0.33, fov: 19 }) }),
    ...over({ who: 'Virgil', text: 'But because fraud is man’s peculiar vice, More it displeases God; and so stand lowest The fraudulent, and greater dole assails them.', ref: [11, 25, 27] },
      { dur: 4, from: v(-232, 2.5, -276.2), to: v(-232.2, 2.45, -276), look: v(-237, 2.4, -272.6), fov: 32, cast: [restD, cast('virgil', -236.2, 1, -273.4, -233.4, -273.8, 'point')] },
      looks('virgil', v(-236.2, 1, -273.4), -1.4, v(-233.4, 2, -273.8), 30, 4.4, { ...FIRE, h: 0.36, push: 0.12 })),
    { dur: 8, from: v(-300, -38, -258), to: v(-304, -56, -264), look: v(-324, -86, -290), fov: 56, line: { who: 'Virgil', text: 'Hence in the smallest circle, where the point is Of the Universe, upon which Dis is seated, Whoe’er betrays for ever is consumed.', ref: [11, 64, 66] } },
    { dur: 4.4, from: v(-233, 2.6, -283.6), to: v(-233.6, 2.5, -283.2), look: v(-242, 2.4, -278), fov: 44, cast: [cast('dante', -238, 1, -277.4, -250, -280, 'stand', v(-240, 1, -278)), cast('virgil', -240.4, 1, -278.2, -260, -281, 'stand', v(-243, 1, -279))], line: { who: 'Virgil', text: 'But follow, now, as I would fain go on,', ref: [11, 112, 112] } },
  ],
};

// --- the field: the stones he named, in whatever order they are found --------
const stone = (id: string, point: string, source: string, shots: Scene['shots']): Scene => ({ id: 'heresy.' + id, canto: 'Canto X', teach: { point, source }, shots });
const frederick = stone('frederick', 'The most powerful man of his century has a line of verse and a lid. Rank is what Farinata still counts, so rank is what he names.', 'Inferno 10.119. Frederick II, Emperor, died 1250. The climb to his tomb is our addition.', [
  { dur: 6, from: v(-68.6, 30.6, -245.4), to: v(-69.4, 30.2, -245), look: v(-74, 28, -238), fov: 44, cast: [cast('dante', -74, 27, -240.4, -74, -237), cast('virgil', -76.4, 27, -241, -74, -237)], line: { who: 'Farinata', text: 'Within here is the second Frederick,', ref: [10, 119, 119] } },
]);
const cardinal = stone('cardinal', 'A prince of the Church lies here beside an emperor who fought it. The two parties of the age end in one fire.', 'Inferno 10.120. Early commentators take him to be Ottaviano degli Ubaldini, a cardinal of the Ghibelline party.', [
  { dur: 6, from: v(-137.4, -1.6, -254), to: v(-137.9, -1.8, -254.4), look: v(-143.4, -3.2, -258.4), fov: 46, cast: [cast('dante', -141.4, -4.4, -258, -145, -258), cast('virgil', -140.4, -4.4, -260.4, -145, -258)], line: { who: 'Farinata', text: 'And the Cardinal,', ref: [10, 120, 120] } },
]);
const nameless = stone('nameless', 'He will name an emperor and a cardinal. The others are not worth his breath, and he does not see what that says about him.', 'Inferno 10.118–120', [
  { dur: 6, from: v(-42.6, 6.2, -190.6), to: v(-43, 5.8, -190.2), look: v(-47, 4.4, -183.6), fov: 46, cast: [cast('dante', -47, 3.6, -186.4, -47, -183)], line: { who: 'Farinata', text: 'and of the rest I speak not.', ref: [10, 120, 120] } },
  { dur: 5, from: v(-47, 6.8, -181), to: v(-47, 9, -180), look: v(-52, 4, -215), fov: 56, cast: [cast('dante', -47, 3.6, -186.4, -47, -220)] },
]);
const epicurus = stone('epicurus', 'The heresy that matters here is to live as if the soul did not go on. A life measured by itself can see nothing beyond its own few years.', 'Inferno 10.13–15, with Dcn. Harrison Garlick and Dr. Jason Baxter on Canto 10 in Ascend: The Great Books Podcast, theascent.io. Finding his tomb is our addition.', [
  { dur: 7, from: v(-30.6, 6.4, -201), to: v(-30.2, 6, -200.6), look: v(-25, 4.6, -196.8), fov: 46, cast: [cast('dante', -27.4, 3.8, -196.8, -24, -197)], line: { who: 'Virgil', text: 'Who with the body mortal make the soul;', ref: [10, 15, 15] } },
]);

const scenes: Scene[] = [plain, farinata, cavalcante, finger, frederick, cardinal, nameless, epicurus, guido, order];
export default scenes;
