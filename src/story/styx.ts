import type { Cast, Line, Pose, Scene, Shot } from './types.ts';
import type { V3 } from '../sim/types.ts';
import { carried } from '../render/cine/beats.ts';
import { MID, SEA, WEST as SHIFT } from '../levels/styx.ts';

const v = (x: number, y: number, z: number): V3 => ({ x, y, z });
const say = (who: string, canto: number, a: number, b: number, text: string): Line => ({ who, text, ref: [canto, a, b] });
const on = (who: string, x: number, y: number, z: number, yaw: number, pose: Pose = 'stand', to?: V3): Cast => ({ who, p: v(x, y, z), yaw, pose, to });
/** Yaw that faces along (dx, dz). */
const face = (dx: number, dz: number) => Math.atan2(-dx, -dz);
/** The same shots further down the lake, for scenes that happen where the boat stops and on the far shore. */
const down = (m: number, shots: Shot[], w = 0): Shot[] => { const q = (p: V3) => v(p.x - w, p.y, p.z - m); return shots.map(s => ({ ...s, from: q(s.from), to: s.to && q(s.to), look: q(s.look), lookTo: s.lookTo && q(s.lookTo), film: s.film?.beats ? { ...s.film, beats: s.film.beats.map(b => carried(b, -w, -m)) } : s.film, cast: s.cast?.map(c => ({ ...c, p: q(c.p), to: c.to && q(c.to) })) })); };
/** The gate of Dis: when it begins to go, and when both leaves strike the wall behind them. */
export const TAP = 0.52, WIDE = 0.66;
const WEST = face(-1, 0), SOUTH = face(0, 1), NORTH = 0;

/** Things that move inside a shot but are not people (the boat, the gate, the crowd on the wall, the one who walks on
 *  the water) are driven from `src/render/props/styx/` by scene id and shot index. Keep the order in step with it. */
const brow = [on('dante', 3, 38, -10.6, NORTH), on('virgil', 5.1, 38, -10.4, NORTH)];
const fen: Shot[] = [
  { dur: 8, from: v(4, 42.5, 3), to: v(4, 40.4, -4.5), look: v(6, 22, -60), lookTo: v(8, 14, -90), fov: 50, cast: brow, line: say('dante', 7, 106, 106, 'A marsh it makes, which has the name of Styx,') },
  { dur: 8, from: v(-1, 1.9, -50), to: v(-3.5, 1.5, -53.5), look: v(-13, 0.9, -62), fov: 40, line: say('dante', 7, 112, 113, 'They smote each other not alone with hands, But with the head and with the breast and feet,') },
  { dur: 7, from: v(8.8, 40.3, -4.6), to: v(8, 40, -5.2), look: v(3.6, 38.9, -12), fov: 38, cast: brow, line: say('virgil', 7, 115, 116, 'Son, thou now beholdest The souls of those whom anger overcame;') },
];

const hold = [on('dante', 29.3, -5.2, -119.5, NORTH), on('virgil', 31.2, -5.2, -120.3, face(-1, -0.6))];
const sullen: Shot[] = [
  { dur: 8, from: v(27, -2.6, -110.5), to: v(28, -3.1, -112.5), look: v(30.4, -4.2, -121), fov: 44, cast: hold, line: say('virgil', 7, 118, 119, 'Beneath the water people are who sigh And make this water bubble at the surface,') },
  { dur: 9, from: v(53, -7, -101), to: v(54.6, -7.2, -103), look: v(63, -9, -112), fov: 46, line: say('the sullen', 7, 121, 122, 'We sullen were In the sweet air, which by the sun is gladdened,') },
  { dur: 9, from: v(59.2, -8, -104.8), to: v(59.6, -7.9, -105.6), look: v(61, -8.4, -109), lookTo: v(61.2, -7.5, -109), fov: 46, line: say('the sullen', 7, 123, 124, 'Bearing within ourselves the sluggish reek; Now we are sullen in this sable mire.') },
  { dur: 6, from: v(32.5, -3.3, -115.5), to: v(32.2, -3.4, -116), look: v(29.8, -4, -121), fov: 36, cast: [on('dante', 29.3, -5.2, -119.5, NORTH, 'kneel'), hold[1]], line: say('virgil', 7, 126, 126, 'For with unbroken words they cannot say it.') },
];

const crown = [on('dante', 11.2, 34, -213.6, NORTH), on('virgil', 12.9, 34, -212.6, NORTH)];
const phlegyas: Shot[] = [
  { dur: 8, from: v(21, 37.4, -198), to: v(19.6, 37.2, -199.5), look: v(-14, 31, -246), fov: 48, cast: [on('dante', 10.6, 34, -207, face(-1, -1)), on('virgil', 12.4, 34, -208, face(-1, -1), 'point')], line: say('dante', 8, 4, 5, 'By reason of two flamelets we saw placed there, And from afar another answer them,') },
  { dur: 7, from: v(1, 2.8, -224), to: v(2, 3, -225), look: v(70, 1.5, -256), lookTo: v(15, 1.8, -237), fov: 42, line: say('dante', 8, 13, 14, 'Cord never shot an arrow from itself That sped away athwart the air so swift,') },
  { dur: 5, from: v(9.8, 2.9, -230.6), to: v(10.1, 2.9, -229.8), look: v(12.2, 3.2, -225), fov: 36, line: say('phlegyas', 8, 18, 18, 'Now art thou arrived, fell soul?') },
  { dur: 7, from: v(14.6, 37.4, -207.6), to: v(14, 37, -208.4), look: v(11.6, 30, -226), fov: 42, cast: crown, line: say('virgil', 8, 19, 20, 'Phlegyas, Phlegyas, thou criest out in vain For this once,') },
];

const D = on('dante', 10.6, 1.2, -238, WEST), V = on('virgil', 12.4, 1.2, -236.6, WEST);
const argenti: Shot[] = [
  { dur: 8, from: v(29, 5.4, -229), to: v(26, 4.6, -231), look: v(9, 1.6, -241), fov: 44, cast: [D, V], line: say('dante', 8, 31, 32, 'While we were running through the dead canal, Uprose in front of me one full of mire,') },
  { dur: 6, from: v(13.6, 4.3, -240.4), to: v(13, 4.1, -240), look: v(6.4, 2.5, -237.4), fov: 40, cast: [D, V], line: say('argenti', 8, 33, 33, 'Who ’rt thou that comest ere the hour?') },
  { dur: 7, from: v(1.4, 4.4, -240.6), to: v(2, 4.3, -240), look: v(9.6, 2.5, -237.4), fov: 38, cast: [D, V], line: say('dante', 8, 37, 38, 'With weeping and with wailing, Thou spirit maledict, do thou remain;') },
  { dur: 5, from: v(13.4, 4, -233.8), to: v(12.8, 3.9, -234), look: v(6.6, 2.4, -238), fov: 38, cast: [on('dante', 10.9, 1.2, -238.6, WEST), on('virgil', 10.4, 1.2, -237.2, WEST, 'reach', v(8.7, 1.2, -237.6))], line: say('virgil', 8, 42, 42, 'Away there with the other dogs!') },
  { dur: 8, from: v(15.6, 3.1, -233.2), to: v(15, 3, -233.8), look: v(10.4, 2.3, -238), fov: 34, cast: [on('dante', 10.3, 1.2, -238, face(0.7, 0.4), 'embrace'), on('virgil', 11, 1.2, -237.6, face(-0.7, -0.4), 'embrace')], line: say('virgil', 8, 44, 45, 'Disdainful soul, Blessed be she who bore thee in her bosom.') },
  { dur: 7, from: v(1, 3, -226), to: v(0, 2.8, -225), look: v(-8, 0.2, -219.5), fov: 38, line: say('dante', 8, 58, 59, 'A little after that, I saw such havoc Made of him by the people of the mire,') },
];

const hymn: Shot[] = [
  { dur: 7, from: v(117.6, 7.6, -162.6), to: v(118, 7.2, -161.8), look: v(122.4, 5, -156), fov: 40, line: say('virgil', 7, 125, 125, 'This hymn do they keep gurgling in their throats,') },
  { dur: 7, from: v(126.4, 5.1, -160.6), to: v(126, 5.5, -160.2), look: v(121.6, 5, -157.4), fov: 38, cast: [on('dante', 120.6, 4.4, -159.6, face(1.8, 2.8)), on('virgil', 119.8, 4.4, -158, face(2.8, 1.4))], line: say('dante', 7, 129, 129, 'With eyes turned unto those who gorge the mire;') },
];
const kings: Shot[] = [
  { dur: 7, from: v(-1.2, 29.6, -94.6), to: v(-1.8, 29.8, -95), look: v(-6, 28.6, -101), fov: 44, line: say('virgil', 8, 49, 50, 'How many are esteemed great kings up there, Who here shall be like unto swine in mire,') },
  { dur: 7, from: v(-2.6, 32, -91), to: v(-2, 33.4, -88), look: v(-9, 26, -112), fov: 46, line: say('virgil', 8, 51, 51, 'Leaving behind them horrible dispraises!') },
];

const refused: Shot[] = [
  { dur: 8, from: v(-84, 6, -285), to: v(-84, 5.6, -289), look: v(-84, 10.5, -322), fov: 62, cast: [on('dante', -85.2, 3, -297, NORTH), on('virgil', -83, 3, -297.6, NORTH)], line: say('dante', 8, 82, 83, 'More than a thousand at the gates I saw Out of the Heavens rained down,') },
  { dur: 7, from: v(-96, 11, -304), to: v(-94, 12, -306), look: v(-78, 27, -324), fov: 44, line: say('the fallen', 8, 84, 85, 'Who is this that without death Goes through the kingdom of the people dead?') },
  { dur: 7, from: v(-89.5, 5.4, -295.5), to: v(-89, 5.2, -296.5), look: v(-84, 4, -320), fov: 44, cast: [on('dante', -86.6, 3, -300.5, NORTH), on('virgil', -84.6, 3, -303, NORTH, 'stand', v(-84, 3, -316))], line: say('the fallen', 8, 89, 90, 'Come thou alone, and he begone Who has so boldly entered these dominions.') },
  { dur: 5, from: v(-88.2, 4.2, -297.6), to: v(-88, 4.2, -298), look: v(-86, 3.9, -302), fov: 38, cast: [on('dante', -86.6, 3, -300.5, NORTH, 'reach'), on('virgil', -84, 3, -318, NORTH)], line: say('dante', 8, 100, 100, 'Do not desert me') },
  { dur: 7, from: v(-80.4, 4.6, -310), to: v(-81, 5, -309), look: v(-84, 6, -326), fov: 52, cast: [on('virgil', -84, 3, -319.6, NORTH)], line: say('dante', 8, 115, 116, 'They closed the portals, those our adversaries, On my Lord’s breast,') },
  { dur: 7, from: v(-87.6, 4.5, -297), to: v(-87.2, 4.6, -297.8), look: v(-84.4, 3.6, -316), fov: 42, cast: [on('dante', -86.4, 3, -300.5, NORTH), on('virgil', -84, 3, -317, SOUTH, 'stand', v(-84.6, 3, -309))], line: say('virgil', 8, 120, 120, 'Who has denied to me the dolesome houses?') },
];

const furies: Shot[] = [
  { dur: 7, from: v(-84, 5, -300), to: v(-84, 5.4, -304), look: v(-84, 12, -322), lookTo: v(-84, 25, -321), fov: 50, line: say('dante', 9, 37, 38, 'in a moment saw I swift uprisen The three infernal Furies stained with blood,') },
  { dur: 6, from: v(-90, 17, -308), to: v(-89, 19, -309.6), look: v(-84, 24.6, -320.5), fov: 40, line: say('the Furies', 9, 52, 52, 'Medusa come, so we to stone will change him!') },
  { dur: 6, from: v(-97, 5.4, -254.6), to: v(-96.4, 5.2, -255.4), look: v(-89, 5, -272), fov: 46, cast: [on('virgil', -92, 3, -262, NORTH, 'reach')], line: say('virgil', 9, 55, 55, 'Turn thyself round, and keep thine eyes close shut,') },
  { dur: 7, from: v(-89.6, 4.7, -266.4), to: v(-90, 4.7, -266), look: v(-92.6, 3.7, -260), fov: 40, cast: [on('virgil', -92, 3, -262, face(1, -1), 'point')], line: say('virgil', 9, 56, 57, 'For if the Gorgon appear, and thou shouldst see it, No more returning upward would there be.') },
];

const pair = [on('dante', -91.2, 3, -261, SOUTH), on('virgil', -91.3, 3, -261.8, SOUTH, 'embrace')];
const bowed = [on('dante', -92.4, 3, -265.6, face(1, 0.4), 'kneel'), on('virgil', -93, 3, -267.6, face(1, 0.4))];
const messenger: Shot[] = [
  { dur: 7, from: v(-94.4, 5.2, -265.4), to: v(-93.8, 5, -264.8), look: v(-91.2, 4.1, -260.6), fov: 38, cast: pair, line: say('dante', 9, 58, 59, 'he turned me round Himself, and trusted not unto my hands') },
  { dur: 9, from: v(-101, 5.6, -293), to: v(-102.5, 5, -289.5), look: v(-122, 2, -215), fov: 40, line: say('dante', 9, 64, 65, 'And now there came across the turbid waves The clangour of a sound with terror fraught,') },
  { dur: 7, from: v(-88.2, 5.2, -266), to: v(-88.6, 5, -265.2), look: v(-99, 2.8, -246), fov: 42, cast: [on('dante', -92, 3, -260.4, face(-0.7, 1)), on('virgil', -90.6, 3, -260.8, face(-0.7, 1), 'point')], line: say('virgil', 9, 73, 74, 'Direct the nerve Of vision now along that ancient foam,') },
  { dur: 11, from: v(-133, 1.4, -262), to: v(-130, 1.6, -264), look: v(-117, 1.4, -236), lookTo: v(-112, 1.6, -252), fov: 40, line: say('dante', 9, 79, 79, 'More than a thousand ruined souls I saw,') },
  { dur: 8, from: v(-110.6, 0.42, -262.8), to: v(-110.2, 0.44, -264.2), look: v(-108.5, 0.2, -259.6), lookTo: v(-107.5, 0.2, -262), fov: 32, line: say('dante', 9, 80, 81, 'one who on foot Was passing o’er the Styx with soles unwet.') },
  { dur: 7, from: v(-94.4, 5, -260), to: v(-94, 4.9, -260.6), look: v(-87, 2.8, -271), fov: 48, cast: bowed, line: say('dante', 9, 86, 87, 'he made sign That I should quiet stand, and bow before him.') },
];
const DOOR = v(-84, 9, -322);
const opened: Shot[] = [
  // He walks up, and the wall is still. One tap. Nothing. Then sixteen metres of iron go like a curtain (props/styx/dis.ts swings them from TAP to WIDE).
  { dur: 11.5, from: v(-83.2, 4.2, -297), to: v(-83.7, 4.4, -303), look: v(-84, 6, -322), lookTo: v(-84, 7.4, -322), fov: 60, line: say('dante', 9, 89, 90, 'He reached the gate, and with a little rod He opened it, for there was no resistance.'), film: { path: 'line', hand: 0.7, focus: DOOR, beats: [
    { at: 0.42, sound: { name: 'clang', p: DOOR, db: -8, rate: 1.7 } },
    { at: TAP - 0.01, slow: [0.3, 0.8], sound: { name: 'g_inhale', p: DOOR, db: 2, rate: 0.6 } },
    { at: TAP + 0.02, shake: 1.6, secs: 1.4, burst: [{ p: v(-84, 3.2, -324), what: 'dust', size: 11, n: 34, wide: 9, deep: 1 }, { p: v(-84, 10, -327), what: 'embers', size: 18, n: 260, wide: 9, deep: 3 }, { p: v(-84, 19, -323.5), what: 'dust', size: 6, n: 18, wide: 10, deep: 0.6 }], rubble: { p: v(-84, 19, -323), n: 46, size: 0.6, speed: 3, wide: 10, deep: 0.6, dir: v(0, 0.2, 1), floor: 3 }, sound: [{ name: 'thunder', p: DOOR, db: 3 }, { name: 'creak', p: DOOR, db: 4, rate: 0.6 }] },
    { at: WIDE - 0.01, shake: 2.4, secs: 2, burst: [{ p: v(-88.4, 9, -328), what: 'sparks', size: 12, n: 90, wide: 0.6, deep: 5 }, { p: v(-79.6, 9, -328), what: 'sparks', size: 12, n: 90, wide: 0.6, deep: 5 }, { p: v(-84, 3.2, -323), what: 'smoke', size: 10, n: 18, wide: 8, deep: 2 }], rubble: { p: v(-84, 18.6, -323), n: 40, size: 0.9, speed: 4, wide: 10, deep: 0.6, dir: v(0, 0.2, 1), floor: 3 }, sound: [{ name: 'g_slam', p: DOOR, db: 6 }, { name: 'g_steel', p: DOOR, db: 6, rate: 0.4 }, { name: 'boulder', p: DOOR, db: 2, after: 0.1 }] },
  ] } },
  { dur: 7, from: v(-87.6, 4, -314), to: v(-87.2, 4.1, -314.6), look: v(-83.2, 4.6, -322), fov: 44, line: say('the messenger', 9, 97, 97, 'What helpeth it to butt against the fates?') },
  { dur: 7, from: v(-87.6, 5.6, -258), to: v(-87.2, 5.4, -260), look: v(-84.6, 4.4, -300), fov: 36, cast: [on('dante', -85.6, 3, -266, NORTH, 'stand', v(-85, 3, -270)), on('virgil', -83.9, 3, -266.6, NORTH, 'stand', v(-83.4, 3, -270.6))], line: say('dante', 9, 104, 105, 'And we our feet directed tow’rds the city, After those holy words all confident.') },
];

const WRATH = 'Ascend, "The Spiritual Harm of Wrath" (public preview): https://www.theascent.io/p/the-spiritual-harm-of-wrath';
const HERESY = 'Ascend, "The Spiritual Harm of Heresy" (public preview): https://www.theascent.io/p/the-spiritual-harm-of-heresy';
const scenes: Scene[] = [
  { id: 'styx.fen', canto: '7.106–116', teach: { point: 'These are the wrathful: anger kept until it ate everything, themselves first.', source: `Inferno 7.109–116; ${WRATH}` }, shots: fen },
  { id: 'styx.sullen', canto: '7.118–126', teach: { point: 'Sullenness is the same fault turned inward. The sun shone on them and they would not have it.', source: 'Inferno 7.118–126, and the text of the lines themselves' }, shots: sullen },
  { id: 'styx.phlegyas', canto: '8.4–20', teach: { point: 'The guard of this circle is anger that has been cheated of its prey. He may carry Dante, but not keep him.', source: 'Inferno 8.1–24' }, shots: phlegyas },
  { id: 'styx.argenti', canto: '8.31–59', teach: { point: 'Dante has wept for the damned until now, and here Virgil embraces him for his anger. There is an anger that sees evil and calls it so.', source: `Inferno 8.31–60. That anger is a good and wrath its excess: ${WRATH}` }, shots: down(MID, argenti) },
  { id: 'styx.hymn', canto: '7.125–129', teach: { point: 'Whoever swallows grief for a lifetime ends with no words left for it.', source: 'Inferno 7.121–126' }, shots: hymn },
  { id: 'styx.kings', canto: '8.49–51', teach: { point: 'Rank does not come down here. Only what a man was.', source: 'Inferno 8.46–51' }, shots: kings },
  { id: 'styx.refused', canto: '8.82–120', teach: { point: 'Reason has opened every door so far. This one is shut in its face.', source: `Inferno 8.82–130; ${HERESY}` }, shots: down(SEA, refused, SHIFT) },
  { id: 'styx.furies', canto: '9.37–57', teach: { point: 'Some things are not beaten by looking harder at them. Turning away is the brave act.', source: 'Inferno 9.34–63' }, shots: down(SEA, furies, SHIFT) },
  { id: 'styx.messenger', canto: '9.58–87', teach: { point: 'Nobody fights for the gate. Grace comes from outside, on foot, thinking of something else, and there is no resistance.', source: `Inferno 9.64–87; ${HERESY}` }, shots: down(SEA, messenger, SHIFT) },
  { id: 'styx.opened', canto: '9.89–105', teach: { point: 'He never looks at Dante. The errand was the gate, and it was never in doubt.', source: 'Inferno 9.89–105' }, shots: down(SEA, opened, SHIFT) },
];
export default scenes;
