import type { Cast, Line, Pose, Scene, Shot } from './types.ts';
import { v } from '../sim/math.ts';
import type { V3 } from '../sim/types.ts';

const say = (who: string, canto: number, a: number, b: number, text: string): Line => ({ who, text, ref: [canto, a, b] });
const at = (who: string, x: number, y: number, z: number, yaw: number, pose?: Pose, to?: V3): Cast => ({ who, p: v(x, y, z), yaw, pose, to });
const E = -Math.PI / 2, W = Math.PI / 2, S = Math.PI, N = 0;                 // facing +x, -x, +z, -z
const D = 'Dante', V = 'Virgil';

const waking: Shot[] = [
  { dur: 9, from: v(3, 15, 22), to: v(1.6, 4.2, 16.6), look: v(0, -0.6, 13.6), fov: 44, cast: [at('dante', 0, 0.05, 14, 0.5, 'fallen')], line: say(D, 1, 1, 2, 'Midway upon the journey of our life\nI found myself within a forest dark,') },
  { dur: 5, from: v(-3.1, 0.75, 12.7), to: v(-2.7, 0.62, 12.3), look: v(-0.15, 0.12, 13.6), fov: 40, cast: [at('dante', 0, 0.05, 14, 0.5, 'wake')], line: say(D, 1, 3, 3, 'For the straightforward pathway had been lost.') },
  { dur: 7, from: v(-3.6, 0.55, 10.6), to: v(-2.9, 0.5, 11), look: v(0.1, 0.62, 13.4), fov: 38, cast: [at('dante', 0, 0, 13.4, 0.5, 'kneel')], line: say(D, 1, 5, 6, 'What was this forest savage, rough, and stern,\nWhich in the very thought renews the fear.') },
  { dur: 7.5, from: v(1.3, 0.7, 15.6), to: v(1.7, 0.5, 16.6), look: v(-0.4, 2.6, 0), lookTo: v(0, 6.4, -14), fov: 50, cast: [at('dante', 0, 0, 13.4, N)], line: say(D, 1, 16, 17, 'Upward I looked, and I beheld its shoulders,\nVested already with that planet’s rays') },
  { dur: 5, from: v(0, 7, 6), to: v(0, 7.5, 2), look: v(0, 38, -110), fov: 34, line: say(D, 1, 18, 18, 'Which leadeth others right by every road.') },
];
const leopard: Shot[] = [
  { dur: 5, from: v(1.6, 15, -198.4), to: v(1.3, 14.9, -199), look: v(0, 17.8, -210), fov: 44, cast: [at('dante', 0, 13, -202, N)], line: say(D, 1, 32, 32, 'A panther light and swift exceedingly,') },
  { dur: 4.5, from: v(4.8, 17.8, -206.6), to: v(3.6, 17.9, -206.4), look: v(1, 18.5, -210.6), fov: 40, line: say(D, 1, 33, 33, 'Which with a spotted skin was covered o’er!') },
  { dur: 5.5, from: v(-12, 14.8, -198), to: v(-9, 14.8, -197.6), look: v(2, 16.6, -208), fov: 44, cast: [at('dante', -3, 13, -203, N, 'stand', v(3, 13, -203))], line: say(D, 1, 34, 34, 'And never moved she from before my face,') },
  { dur: 7, from: v(-5, 21.5, -216), to: v(-4, 21, -215.4), look: v(0, 14, -201), fov: 46, cast: [at('dante', 1, 13, -203.5, N, 'stand', v(1.5, 13, -200))], line: say(D, 1, 35, 36, 'Nay, rather did impede so much my way,\nThat many times I to return had turned.') },
];
const star: Shot[] = [
  { dur: 6, from: v(101.6, 41.4, -261.4), to: v(101, 41.2, -261.8), look: v(99.5, 46, -274), fov: 52, cast: [at('dante', 99.5, 40, -266, N)], line: say('A voice', 2, 61, 61, 'A friend of mine, and not the friend of fortune,') },
  { dur: 7, from: v(99.5, 42, -262), to: v(99.5, 43, -263), look: v(99.5, 60, -290), lookTo: v(99.5, 74, -300), fov: 44, line: say('A voice', 2, 62, 63, 'Upon the desert slope is so impeded\nUpon his way, that he has turned through terror,') },
  { dur: 7, from: v(96, 52, -254), to: v(94, 56, -250), look: v(99.5, 41, -266), fov: 46, cast: [at('dante', 99.5, 40, -266, N)], line: say('A voice', 2, 64, 65, 'And may, I fear, already be so lost,\nThat I too late have risen to his succour,') },
  { dur: 5.5, from: v(99.5, 43, -263), look: v(99.5, 78, -302), fov: 26, line: say('A voice', 2, 72, 72, 'Love moved me, which compelleth me to speak.') },
];
const bough = [at('shade', 107, 25, -400.2, 2.2, 'kneel'), at('shade', 108.5, 25, -400.8, 2.8), at('shade', 113.2, 25, -400.6, -2.8), at('shade', 114.2, 25, -399.2, -2.2, 'kneel')];
const hound: Shot[] = [
  { dur: 6, from: v(106.6, 26.4, -393.8), to: v(107, 26.5, -394.4), look: v(111, 27.4, -402), fov: 44, cast: [at('dante', 109.6, 25, -396.6, N), ...bough], line: say('A voice', 1, 101, 102, 'And more they shall be still, until the Greyhound\nComes, who shall make her perish in her pain.') },
  { dur: 6, from: v(114.4, 27, -397), to: v(113.8, 27.4, -397.4), look: v(111, 27.8, -402), fov: 40, cast: bough, line: say('A voice', 1, 103, 104, 'He shall not feed on either earth or pelf,\nBut upon wisdom, and on love and virtue;') },
  { dur: 7, from: v(108.2, 27.2, -392), to: v(108.6, 26.9, -392.8), look: v(110.8, 26.6, -401), fov: 54, cast: [at('dante', 109.6, 25, -396.6, N, 'kneel'), ...bough], line: say('A voice', 1, 106, 108, 'Of that low Italy shall he be the saviour,\nOn whose account the maid Camilla died,\nEuryalus, Turnus, Nisus, of their wounds;') },
];
const lion: Shot[] = [
  { dur: 6, from: v(88.2, 21.4, -409), to: v(87.8, 21.3, -410.4), look: v(86, 28.5, -438), fov: 40, cast: [at('dante', 86, 20, -414, N)], line: say(D, 1, 44, 45, 'But not so much, that did not give me fear\nA lion’s aspect which appeared to me.') },
  { dur: 6.5, from: v(91.5, 27.6, -431), to: v(90.3, 27.8, -431.6), look: v(86, 30.3, -439), fov: 44, line: say(D, 1, 46, 47, 'He seemed as if against me he were coming\nWith head uplifted, and with ravenous hunger,') },
  { dur: 5, from: v(91, 34, -447), to: v(90.5, 33.6, -446.4), look: v(86, 21, -416), fov: 44, cast: [at('dante', 86, 20, -416, N, 'stand', v(86, 20, -412))], line: say(D, 1, 48, 48, 'So that it seemed the air was afraid of him;') },
];
/** The she-wolf's charge: when she starts, when she leaves the shelf, when she lands. */
export const LEAP = [0.18, 0.46, 0.6];
const SHE = v(4, 75, -574);
const wolf: Shot[] = [
  { dur: 5, from: v(5.8, 73.6, -558.5), to: v(5.4, 73.4, -561), look: v(3, 82, -600), fov: 48, cast: [at('dante', 4, 72, -566, N, 'reach')], line: say(D, 1, 38, 38, 'And up the sun was mounting with those stars') },
  { dur: 7.5, from: v(7.6, 72.9, -561.5), to: v(7, 72.8, -562.6), look: v(3.4, 77.5, -580), lookTo: v(3.8, 78.5, -580), fov: 46, cast: [at('dante', 4, 72, -567, N)], line: say(D, 1, 49, 50, 'And a she-wolf, that with all hungerings\nSeemed to be laden in her meagreness,') },
  { dur: 5, from: v(11, 78, -573), to: v(9.6, 78.6, -572.6), look: v(4, 80, -583), fov: 42, line: say(D, 1, 51, 51, 'And many folk has caused to live forlorn!') },
  { dur: 6.5, from: v(9, 72.6, -557), to: v(7.6, 72.5, -558.6), look: v(4, 79.5, -577), lookTo: v(4, 76.6, -574), fov: 64, cast: [at('dante', 4, 72, -568, N, 'stand', v(3.6, 72, -565.5))], line: say(D, 1, 52, 53, 'She brought upon me so much heaviness,\nWith the affright that from her aspect came,'), film: { path: 'line', hand: 2.2, exact: true, focus: SHE, beats: [
    { at: 0.06, sound: { name: 'g_growl', p: SHE, db: 4 } }, { at: LEAP[0], shake: 0.4, secs: 1.2, sound: { name: 'g_snarl', p: SHE, db: 5 } },
    { at: LEAP[0] + 0.1, shake: 0.5, secs: 0.7, sound: { name: 'g_step', p: SHE, db: 4 } }, { at: LEAP[0] + 0.17, shake: 0.6, secs: 0.7, sound: { name: 'g_step', p: SHE, db: 6 } },
    { at: LEAP[1], slow: [0.22, 0.9], burst: { p: v(4, 76, -576.5), what: 'dust', size: 5, n: 18, wide: 4, deep: 1 }, rubble: { p: v(4, 76, -575), n: 26, size: 0.5, speed: 4, wide: 5, deep: 0.6, dir: v(0, 0.4, 1), floor: 72 }, sound: { name: 'gust', p: SHE, db: 4 } },
    { at: LEAP[2], shake: 2.2, secs: 1.6, burst: [{ p: v(4, 72.1, -571.5), what: 'dust', size: 7, n: 30, wide: 5, deep: 3 }], rubble: { p: v(4, 72.1, -571.5), n: 30, size: 0.4, speed: 6, wide: 4, deep: 2, floor: 72 }, sound: [{ name: 'g_slam', p: SHE, db: 3 }, { name: 'land_crush', p: SHE, db: 3 }] },
    { at: LEAP[2] + 0.09, shake: 1, secs: 2, burst: { p: v(4, 75.6, -569), what: 'spray', size: 2, n: 24, wide: 0.6, deep: 0.6 }, sound: [{ name: 'g_roar', p: SHE, db: 6, rate: 1.15 }, { name: 'g_howl', p: SHE, db: 0, after: 0.2 }] },
  ] } },
  { dur: 5, from: v(14.5, 75, -564.6), to: v(13.6, 74.7, -565.4), look: v(4.4, 73, -569.2), fov: 50, cast: [at('dante', 4, 72, -565.5, N, 'kneel')], line: say(D, 1, 54, 54, 'That I the hope relinquished of the height.') },
];
const ahead: Shot[] = [
  { dur: 5.5, from: v(-60.6, 28.2, -279.4), to: v(-59.8, 27.9, -277.6), look: v(-52.6, 26.6, -252), fov: 40, cast: [at('dante', -58, 26.2, -273, -2.8)], line: say(D, 1, 57, 58, 'Who weeps in all his thoughts and is despondent,\nE’en such made me that beast withouten peace,') },
  { dur: 6, from: v(-49.6, 25.6, -258.6), to: v(-50, 25.8, -259.4), look: v(-52.6, 27.4, -250.6), fov: 44, line: say(D, 1, 59, 60, 'Which, coming on against me by degrees\nThrust me back thither where the sun is silent.') },
];
const him = at('virgil', 0, 0, 14, W), low = at('dante', -6.5, 0, 14, E, 'kneel'), up = at('dante', -4, 0, 14, E);
const virgil: Shot[] = [
  { dur: 7, from: v(-13, 1.5, 16.6), to: v(-11, 1.4, 16.2), look: v(0, 1.5, 14), fov: 40, cast: [at('dante', -9, 0, 14, E, 'stand', v(-6.5, 0, 14)), him], line: say(D, 1, 62, 63, 'Before mine eyes did one present himself,\nWho seemed from long-continued silence hoarse.') },
  { dur: 6, from: v(-8.8, 1.7, 12), to: v(-8.5, 1.6, 12.2), look: v(-2, 1.1, 14), fov: 40, cast: [low, him], line: say(D, 1, 65, 66, '“Have pity on me,” unto him I cried,\n“Whiche’er thou art, or shade or real man!”') },
  { dur: 4.5, from: v(-3.4, 0.6, 15.6), to: v(-3.2, 0.7, 15.5), look: v(0, 1.75, 14), fov: 38, cast: [him], line: say(V, 1, 67, 67, 'Not man; man once I was,') },
  { dur: 6.5, from: v(2.6, 2, 17.2), to: v(2.2, 2, 17.5), look: v(-3, 0.9, 13.8), fov: 42, cast: [low, him], line: say(V, 1, 73, 74, 'A poet was I, and I sang that just\nSon of Anchises, who came forth from Troy,') },
  { dur: 6.5, from: v(-7.5, 1.2, 15.4), look: v(0, 3, 6), lookTo: v(0, 12, -40), fov: 46, cast: [low, { ...him, pose: 'point', yaw: N }], line: say(V, 1, 76, 77, 'But thou, why goest thou back to such annoyance?\nWhy climb’st thou not the Mount Delectable,') },
  { dur: 6.5, from: v(1.8, 1.9, 12), to: v(1.6, 1.9, 12.2), look: v(-4, 1.2, 14.2), fov: 42, cast: [up, him], line: say(D, 1, 79, 80, 'Now, art thou that Virgilius and that fountain\nWhich spreads abroad so wide a river of speech?') },
  { dur: 4.5, from: v(-6.2, 1.8, 16), look: v(0, 1.6, 13.8), fov: 38, cast: [up, him], line: say(D, 1, 85, 85, 'Thou art my master, and my author thou,') },
  { dur: 5.5, from: v(-5, 1.6, 10), to: v(-6.5, 1.8, 10.6), look: v(-43, 14.5, 23), fov: 26, line: say(D, 1, 88, 88, 'Behold the beast, for which I have turned back;') },
  { dur: 4.5, from: v(-4.4, 1.5, 11.6), look: v(0, 1.7, 14), fov: 36, cast: [him], line: say(V, 1, 91, 91, 'Thee it behoves to take another road,') },
  { dur: 6.5, from: v(-2.4, 1.6, 7), to: v(-2.2, 1.5, 6.2), look: v(-1, 1.5, 28), fov: 44, cast: [at('dante', -3, 0, 14.5, S), at('virgil', 0, 0, 15, S, 'point')], line: say(V, 1, 113, 114, 'Thou follow me, and I will be thy guide,\nAnd lead thee hence through the eternal place,') },
  { dur: 5.5, from: v(-1.5, 2.2, 12), to: v(-1.2, 3.6, 13), look: v(0, 1, 30), fov: 42, cast: [at('dante', -1.6, 0, 18, S, 'stand', v(-0.8, 0, 22)), at('virgil', 0, 0, 23, S, 'stand', v(0, 0, 28))], line: say(D, 1, 136, 136, 'Then he moved on, and I behind him followed.') },
];
// The way down falls 9 m between z 42.4 and z 100.
const gy = (z: number) => -9 * (z - 42.4) / 57.6, son = (z: number, yaw: number, pose?: Pose): Cast => at('dante', -0.4, gy(z), z, yaw, pose), sage = (z: number, yaw: number, pose?: Pose): Cast => at('virgil', 0.8, gy(z), z, yaw, pose);
const refusal: Shot[] = [
  { dur: 7, from: v(-2.6, gy(56) + 2.1, 56), to: v(-2.2, gy(58) + 2, 58), look: v(0.4, gy(74) + 1.4, 74), fov: 42, cast: [{ ...son(62, S), to: v(-0.4, gy(65), 65) }, { ...sage(67, S), to: v(0.8, gy(72), 72) }], line: say(D, 2, 1, 2, 'Day was departing, and the embrowned air\nReleased the animals that are on earth') },
  { dur: 6, from: v(2.6, gy(68) + 1.2, 68), look: v(-0.6, gy(65) + 1.3, 65), fov: 40, cast: [son(65, S)], line: say(D, 2, 3, 4, 'and I the only one\nMade myself ready to sustain the war,') },
  { dur: 5.5, from: v(-2.4, gy(62.4) + 1.9, 62.4), look: v(0.6, gy(72) + 1.4, 72), fov: 40, cast: [son(65, S), sage(72, N)], line: say(D, 2, 31, 31, 'But I, why thither come, or who concedes it?') },
  { dur: 7.5, from: v(0.4, gy(52) + 4.6, 52), to: v(0.3, gy(49) + 6, 49), look: v(0, gy(72) + 0.5, 72), fov: 44, cast: [son(64, S), sage(72, N)], line: say(D, 2, 32, 33, 'I not Aeneas am, I am not Paul,\nNor I, nor others, think me worthy of it.') },
  { dur: 5, from: v(-1.6, gy(67.5) + 1.2, 67.5), look: v(0.8, gy(71) + 1.7, 71), fov: 38, cast: [sage(71, N)], line: say(V, 2, 45, 45, 'Thy soul attainted is with cowardice,') },
  { dur: 5, from: v(2.2, gy(72.6) + 2, 72.6), look: v(-0.4, gy(65) + 1, 65), fov: 40, cast: [son(65, N), sage(71, N, 'reach')], line: say(V, 2, 121, 121, 'What is it, then? Why, why dost thou delay?') },
];
// Virgil meets the answer the player gave, in words from the same speech.
const toFear: Shot[] = [{ dur: 6.5, from: v(-2, gy(66.6) + 1.5, 66.6), to: v(-1.6, gy(66.8) + 1.5, 66.8), look: v(0.8, gy(70) + 1.6, 70), fov: 38, cast: [sage(70, N, 'reach')], line: say(V, 2, 88, 89, 'Of those things only should one be afraid\nWhich have the power of doing others harm;') }];
const toShame: Shot[] = [{ dur: 6.5, from: v(-2, gy(66.6) + 1.5, 66.6), to: v(-1.6, gy(66.8) + 1.5, 66.8), look: v(0.8, gy(70) + 1.6, 70), fov: 38, cast: [sage(70, N)], line: say(V, 2, 47, 48, 'It turns him back from honoured enterprise,\nAs false sight doth a beast, when he is shy.') }];
const answer: Shot[] = [
  { dur: 7, from: v(-2.2, gy(66.2) + 1.6, 66.2), look: v(0.7, gy(70) + 1.6, 70), fov: 40, cast: [son(67, S, 'kneel'), sage(70, N)], line: say(V, 2, 50, 51, 'I’ll tell thee why I came, and what I heard\nAt the first moment when I grieved for thee.') },
  { dur: 5.5, from: v(0.2, gy(64) + 1.4, 64), look: v(0, 4, 82), lookTo: v(0, 24, 100), fov: 44, cast: [son(67, S, 'kneel'), sage(70, S)], line: say(V, 2, 53, 53, 'And a fair, saintly Lady called to me') },
  { dur: 5.5, from: v(0, gy(66) + 2.4, 66), look: v(0, 44, 140), fov: 30, line: say(V, 2, 70, 70, 'Beatrice am I, who do bid thee go;') },
  { dur: 5, from: v(0, gy(66) + 2.4, 66), look: v(0, 46, 140), fov: 20, line: say(V, 2, 72, 72, 'Love moved me, which compelleth me to speak.') },
  { dur: 6.5, from: v(2.4, gy(71.4) + 1.9, 71.4), look: v(-0.4, gy(67) + 0.8, 67), fov: 40, cast: [son(67, S, 'kneel'), sage(70, N, 'reach')], line: say(V, 2, 123, 124, 'Daring and hardihood why hast thou not,\nSeeing that three such Ladies benedight') },
  { dur: 7, from: v(-3, gy(69) + 0.7, 69), to: v(-2.8, gy(69) + 1, 69.2), look: v(-0.4, gy(67) + 1, 67), fov: 42, cast: [son(67, S)], line: say(D, 2, 128, 129, 'when the sun whitens them,\nUplift themselves all open on their stems;') },
  { dur: 7, from: v(-2, gy(64.6) + 1.8, 64.6), look: v(0.6, gy(71) + 1.5, 71), fov: 42, cast: [son(67, S), sage(70, N)], line: say(D, 2, 139, 140, 'Now go, for one sole will is in us both,\nThou Leader, and thou Lord, and Master thou.') },
  { dur: 7, from: v(0, gy(61) + 2.4, 61), to: v(0, gy(58) + 4.2, 58), look: v(0, gy(84), 84), fov: 42, cast: [{ ...son(69, S), to: v(-0.4, gy(76), 76) }, { ...sage(74, S), to: v(0.8, gy(84), 84) }], line: say(D, 2, 142, 142, 'I entered on the deep and savage way.') },
];

const POEM = 'Longfellow’s translation, Inferno';
const scenes: Scene[] = [
  { id: 'wood.waking', canto: '1', teach: { point: 'He did not choose the wood. He was asleep when he left the way, and the light was there the whole time.', source: `${POEM} 1.10–18` }, shots: waking },
  { id: 'wood.leopard', canto: '1', teach: { point: 'The first beast does no harm. She is only always in front of him.', source: `${POEM} 1.31–36` }, shots: leopard },
  { id: 'wood.star', canto: '2', teach: { point: 'Someone saw him turn back before he knew he was seen.', source: `${POEM} 2.61–72, words Virgil will report later` }, shots: star },
  { id: 'wood.hound', canto: '1', teach: { point: 'Two Trojans, a Latin and a girl of the Volsci. They died on both sides of one war, and the poem mourns them in one breath.', source: `${POEM} 1.100–111, words Virgil will say later` }, shots: hound },
  { id: 'wood.lion', canto: '1', teach: { point: 'The second beast frightens the air itself.', source: `${POEM} 1.44–48` }, shots: lion },
  { id: 'wood.wolf', canto: '1', teach: { point: 'It is the hungry one that breaks him. Ascend reads her as incontinence: desire without a bridle.', source: 'https://www.theascent.io/p/the-spiritual-harm-of-loving-money' }, shots: wolf },
  { id: 'wood.ahead', canto: '1', teach: { point: 'She does not chase him down the hill. She only comes on, a step at a time, and he gives the ground himself.', source: `${POEM} 1.55–60` }, shots: ahead },
  { id: 'wood.virgil', canto: '1', teach: { point: 'Help comes at the bottom, not the top, and it points the other way. The way up is down.', source: `${POEM} 1.61–136` }, shots: virgil },
  { id: 'wood.refusal', canto: '2', teach: { point: 'He agrees, and then thinks better of it. Fear can sound exactly like humility.', source: `${POEM} 2.31–48` }, shots: refusal,
    choice: { prompt: 'What holds you?', options: [{ id: 'unworthy', text: 'I am not worthy of it.', ire: 18, note: 'He called it humility.' }, { id: 'afraid', text: 'I am afraid.', ire: 30, note: 'He called it by its name.' }, { id: 'sent', text: 'Who sent you to me?', ire: 24, note: 'He asked who cared.' }] } },
  { id: 'wood.answer-afraid', canto: '2', teach: { point: 'Fear named is already smaller. Beatrice said this first, and Virgil passes it on.', source: `${POEM} 2.88–90` }, shots: toFear },
  { id: 'wood.answer-unworthy', canto: '2', teach: { point: 'Shying from a good thing is not modesty.', source: `${POEM} 2.45–48` }, shots: toShame },
  { id: 'wood.answer', canto: '2', teach: { point: 'What moves him is not a better argument. It is learning that he is loved.', source: `${POEM} 2.49–142` }, shots: answer },
];
export default scenes;
