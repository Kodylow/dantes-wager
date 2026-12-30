import { looks, over } from './frame.ts';
import type { Cast, Line, Scene } from './types.ts';
import { v } from '../sim/math.ts';

const dante = (x: number, y: number, z: number, yaw: number, pose: Cast['pose'] = 'stand'): Cast => ({ who: 'dante', p: v(x, y, z), yaw, pose });
const virgil = (x: number, y: number, z: number, yaw: number, pose: Cast['pose'] = 'stand'): Cast => ({ who: 'virgil', p: v(x, y, z), yaw, pose });
const HARM = 'https://www.theascent.io/p/the-spiritual-harm-of-loving-money';

/** Plutus, for the ear. */
const HIM = v(0, 44, 92);

const say = (who: string, a: number, b: number, text: string): Line => ({ who, text, ref: [7, a, b] });
/** His fire on a face. */
const HOARD = { colour: 0xffa24c, power: 5 }, EYES = v(0, 47, 91);
/** Where the two stand on the rim, and at the hats. */
const D7 = v(-0.6, 76, -87.2), V7 = v(1.2, 76, -87.4), HEAD = (p: { x: number; y: number; z: number }) => v(p.x, p.y + 1.62, p.z);

const scenes: Scene[] = [
  {
    id: 'avarice-plutus', canto: '7.1-6',
    teach: { point: 'The lord of riches makes a terrible noise and says nothing. Money loved for itself takes reason away.', source: HARM },
    shots: [
      ...over(say('Plutus', 1, 1, 'Pape Satan, Pape Satan, Aleppe!'),
        { dur: 3.6, cue: [0, 0.5], from: v(2.2, 35.3, 119.5), to: v(1.6, 35.3, 117.6), look: v(0, 43, 88), fov: 46, cast: [dante(-1.4, 34, 109, 0), virgil(1, 34, 108, 0)] },
        { dur: 3.2, cue: [0.5, 0.99], from: v(-10.4, 39.4, 102.4), to: v(-9.6, 41, 102.6), look: v(0, 44, 89), lookTo: v(0, 47, 90), fov: 40 }),
      // He gives ground, by one breath.
      { ...looks('dante', v(-1.4, 34, 109), 0, EYES, -26, 2.8, { ...HOARD, h: 0.34 }), cue: [1, 1.99] },
      ...over(say('Virgil', 4, 6, 'Let not thy fear Harm thee; for any power that he may have Shall not prevent thy going down this crag.'),
        { ...looks('virgil', v(1, 34, 110.4), 1.9, v(-0.5, 35.62, 111), -30, 3.2, HOARD), cue: [2, 2.3] },
        { dur: 3.4, cue: [2.3, 2.7], from: v(3.4, 36.3, 116), to: v(2.9, 36.1, 115), look: v(-0.9, 36.9, 100), fov: 46, cast: [dante(-0.5, 34, 111, -0.7), virgil(1, 34, 110.4, 1.9, 'reach')] },
        { ...looks('dante', v(-0.5, 34, 111), -0.7, v(1, 35.62, 110.4), 28, 2.8, { ...HOARD, h: 0.36, then: [{ at: 0.55, eyes: EYES }] }), cue: [2.7, 2.99] }),
    ],
  },
  {
    id: 'avarice-plutus-falls', canto: '7.7-15',
    teach: { point: 'He is not beaten by force. Reason tells him what he is, and there is nothing inside to answer.', source: HARM },
    shots: [
      ...over(say('Virgil', 8, 9, 'Be silent, thou accursed wolf; Consume within thyself with thine own rage.'),
        { dur: 4, cue: [0, 0.6], from: v(14.6, 46.6, 95), to: v(13.6, 46.3, 94.6), look: v(3, 46.5, 90), fov: 44, cast: [virgil(9, 44, 91.3, 1.5, 'point'), dante(11.2, 44, 91.2, 1.4)] },
        { ...looks('virgil', v(9, 44, 91.3), 1.5, EYES, 28, 3.2, { ...HOARD, h: 0.35, push: 0.12 }), cue: [0.6, 0.99] }),
      ...over(say('Virgil', 11, 12, 'Thus is it willed on high, where Michael wrought Vengeance upon the proud adultery.'),
        { dur: 3.4, cue: [1, 1.5], from: v(8.4, 46.6, 99), to: v(7.8, 46.7, 98.2), look: v(0.3, 46.8, 91), fov: 34, film: { focus: EYES } },
        { ...looks('dante', v(11.2, 44, 91.2), 1.4, EYES, 26, 2.6, HOARD), cue: [1.5, 1.7] },
        { dur: 3, cue: [1.7, 1.99], from: v(-9, 42, 104), to: v(-7, 43, 103), look: v(1, 46, 90), fov: 40, cast: [virgil(9, 44, 91.3, 1.5, 'point'), dante(11.2, 44, 91.2, 1.4)] }),
      { dur: 6, from: v(-3, 36.2, 119), to: v(-3, 36.8, 117.5), look: v(0, 46, 88), fov: 54, line: { who: 'Dante', text: 'Even as the sails inflated by the wind Involved together fall when snaps the mast,', ref: [7, 13, 14] }, cast: [virgil(9, 44, 91.3, 1.5), dante(11.2, 44, 91.2, 1.4)], cue: [2, 2.99], film: { hand: 1.4, focus: HIM, beats: [
        { at: 0.25, shake: 0.35, secs: 1.2, sound: { name: 'creak', p: HIM, db: 4 } }, { at: 0.6, shake: 0.5, secs: 1.4, sound: [{ name: 'timber', p: HIM, db: 3 }, { name: 'g_whine', p: HIM, rate: 0.6 }] }, { at: 0.88, shake: 0.5, sound: { name: 'creak', p: HIM, db: 6 } },
      ] } },
      // The mast goes, he howls, and all of him comes down at the lens. The mast breaks at 0.05 and he strikes at 0.31 (LANDS in props/avarice/plutus.ts).
      { dur: 7.5, from: v(-3, 36.6, 117.5), to: v(-3, 37.2, 113.5), look: v(0, 41.5, 88), lookTo: v(0, 37, 90), fov: 54, line: { who: 'Dante', text: 'So fell the cruel monster to the earth.', ref: [7, 15, 15] }, cast: [virgil(9, 44, 91.3, 1.5), dante(11.2, 44, 91.2, 1.4)], cue: [3, 3.99], film: { path: 'line', hand: 1.6, focus: HIM, beats: [
        { at: 0.045, shake: 1.2, secs: 0.9, burst: { p: v(0, 45, 84.6), what: 'dust', size: 6, n: 16 }, rubble: { p: v(0, 46, 85), n: 24, size: 0.5, speed: 6, floor: 34, tone: 'earth' }, sound: [{ name: 'crack', p: HIM, db: 6 }, { name: 'timber', p: HIM, db: 5 }, { name: 'g_howl', p: HIM, db: 3, rate: 0.75 }] },
        { at: 0.25, slow: [0.3, 0.7], sound: { name: 'gust', p: HIM, db: 3 } },
        { at: 0.31, shake: 2.8, secs: 2.4, glow: { p: v(-5, 40, 111), colour: 0xffa23c, power: 700, radius: 34, secs: 14 }, burst: [{ p: v(0, 35, 96), what: 'dust', size: 16, n: 44, wide: 12, deep: 12 }, { p: v(0, 35.5, 96), what: 'sparks', size: 12, n: 160, wide: 10, deep: 8 }], rubble: [{ p: v(0, 35, 97), n: 70, size: 0.42, speed: 9, wide: 10, deep: 9, floor: 34, tone: 'gold' }, { p: v(0, 35, 97), n: 30, size: 0.9, speed: 6, wide: 10, deep: 6, floor: 34 }], sound: [{ name: 'g_fall', p: HIM, db: 6 }, { name: 'collapse', p: HIM, db: 4 }, { name: 'g_steel', p: HIM, db: 4, rate: 0.5, after: 0.1 }] },
      ] } },
    ],
  },
  {
    id: 'avarice-dance', canto: '7.19-27',
    teach: { point: 'So many, and all of them busy, and nothing is ever moved from where it was.', source: 'Inferno 7.22-35' },
    shots: [
      ...over(say('Dante', 19, 20, 'Justice of God, ah! who heaps up so many New toils and sufferings as I beheld?'),
        { dur: 4.2, cue: [0, 0.6], from: v(2.6, 47.6, 67.5), to: v(1.9, 47.3, 66.2), look: v(0, 14, 0), lookTo: v(0, 2, 0), fov: 58, cast: [dante(-0.9, 44, 61.7, 0), virgil(0.7, 44, 62, 0.15)] },
        { ...looks('dante', v(-0.9, 44, 61.7), 0, v(0, 30, 0), -26, 3.4, { ...HOARD, h: 0.35 }), cue: [0.6, 0.99] }),
      { dur: 6, cue: [1, 1.99], from: v(-30, 7, -31), to: v(-33.5, -7, -26.5), look: v(-37, -10, 4), lookTo: v(-38.5, -13.5, -4), fov: 52, line: say('Dante', 24, 24, 'So here the folk must dance their roundelay.') },
      { dur: 6.5, cue: [2, 2.99], from: v(-43.6, -13.6, -0.8), to: v(-43.1, -13.6, -6.4), look: v(-38.0, -14.4, -4.7), lookTo: v(-37.1, -14.4, -9.6), fov: 56, line: say('Dante', 26, 27, 'On one side and the other, with great howls, Rolling weights forward by main force of chest.') },
    ],
  },
  {
    id: 'avarice-clash', canto: '7.28-30',
    teach: { point: 'Keeping and wasting look like opposites. They are one mistake seen from two sides, and here they meet head on.', source: 'Inferno 7.28-48; ' + HARM },
    shots: [
      { dur: 4, from: v(46.7, 41, -55.6), to: v(37.4, 41, -62.2), look: v(43.0, 39, -67.5), lookTo: v(32.5, 39, -73.1), fov: 56, line: say('The squanderers', 30, 30, 'Why keepest?'), cast: [dante(-0.6, 54, -67.5, -0.7)] },
      { dur: 4, from: v(-40.5, 40.5, -60.1), to: v(-32.9, 40.5, -64.6), look: v(-37.6, 38.5, -70.6), lookTo: v(-27.4, 38.5, -75.2), fov: 54, line: say('The hoarders', 30, 30, 'Why squanderest thou?'), cast: [dante(0.6, 54, -67.5, 0.7)] },
      ...over(say('Dante', 28, 29, 'They clashed together, and then at that point Each one turned backward, rolling retrograde'),
        { dur: 5.2, cue: [2, 2.75], from: v(0, 66, -54), to: v(0, 73, -49), look: v(0, 50, -78), fov: 58, cast: [dante(0, 54, -68, 0, 'kneel')] },
        { ...looks('dante', v(0, 54, -68), 0, v(-6, 52.4, -84), -26, 3, { ...HOARD, h: 0.35 }), cue: [2.75, 2.99] }),
    ],
  },
  {
    id: 'avarice-fortune', canto: '7.37-97',
    teach: { point: 'Goods are lent, and they move on. The bowl you climbed is a wheel, and only from outside it can you see that it turns.', source: 'Inferno 7.61-96. The bowl drawn as a wheel is our own staging.' },
    shots: [
      ...over(say('Dante', 37, 38, 'My Master, now declare to me What people these are'),
        { dur: 3, cue: [0, 0.6], from: v(4.5, 78.2, -92.5), to: v(3.9, 78.1, -92.1), look: v(-1, 76.8, -86), fov: 38, cast: [dante(-0.6, 76, -87.2, Math.PI), virgil(1.2, 76, -87.4, Math.PI)] },
        { ...looks('dante', D7, Math.PI, HEAD(V7), -30, 2.8), cue: [0.6, 0.99] }),
      ...over(say('Virgil', 40, 41, 'All of them were asquint In intellect in the first life'),
        { ...looks('virgil', V7, Math.PI, v(-14, 71, -60), -28, 2.8), cue: [0.99, 0.999] },
        { dur: 4.4, cue: [1, 1.99], from: v(-44.2, 40.4, -53.6), to: v(-46, 39.6, -52.4), look: v(-50.7, 37.8, -62.6), fov: 52 }),
      ...over(say('Virgil', 64, 65, 'For all the gold that is beneath the moon, Or ever has been,'),
        { dur: 4, cue: [2, 2.99], from: v(5, 77.4, -84.5), to: v(4.6, 77.5, -84.2), look: v(-0.6, 77, -88.5), fov: 32, cast: [dante(-0.9, 76, -88.2, -1.2), virgil(0.9, 76, -88.6, 1.9, 'reach')] }),
      ...over(say('Virgil', 65, 66, 'of these weary souls Could never make a single one repose.'),
        { ...looks('virgil', v(0.9, 76, -88.6), 1.9, v(-0.9, 77.62, -88.2), 28, 3), cue: [3, 3.5] },
        { ...looks('dante', v(-0.9, 76, -88.2), -1.2, v(0.9, 77.62, -88.6), -30, 2.8, { h: 0.35, then: [{ at: 0.5, eyes: v(-5, 74, -70) }] }), cue: [3.5, 3.99] }),
      ...over(say('Dante', 68, 69, 'What is this Fortune which thou speakest of, That has the world’s goods so within its clutches?'),
        { ...looks('dante', D7, Math.PI, HEAD(V7), -30, 3.2, { h: 0.36, push: 0.12 }), cue: [4, 4.5] },
        { dur: 3.4, cue: [4.5, 4.99], from: v(1.2, 78.4, -93), to: v(1, 78.6, -92), look: v(0, 74, -80), fov: 44, cast: [dante(-0.6, 76, -87.2, Math.PI), virgil(1.2, 76, -87.4, Math.PI)] }),
      // She never appears. The lens goes up until the bowl is seen to turn.
      { dur: 7, cue: [5, 5.99], from: v(0, 84, -82), to: v(0, 104, -56), look: v(0, 0, -16), lookTo: v(0, 0, -6), fov: 56, line: say('Virgil', 79, 80, 'she might change at times the empty treasures From race to race, from one blood to another,') },
      { dur: 5, cue: [6, 6.99], from: v(0, 104, -56), to: v(0, 122, -26), look: v(0, 0, -6), lookTo: v(0, 0, -2), fov: 56, line: say('Virgil', 94, 94, 'But she is blissful, and she hears it not;') },
      { dur: 5.5, cue: [7, 7.99], from: v(0, 122, -26), to: v(0, 132, -8), look: v(0, 0, -2), lookTo: v(0, 0, 0), fov: 56, line: say('Virgil', 96, 96, 'She turns her sphere, and blissful she rejoices.') },
      { dur: 4, cue: [8, 8.99], from: v(2.5, 77.6, -98), to: v(2.5, 77.6, -99), look: v(-1, 77.2, -90), fov: 34, line: say('Virgil', 97, 97, 'Let us descend now unto greater woe'), cast: [dante(-1, 76, -89.5, 0), virgil(0.9, 76, -91, 0)] },
    ],
  },
  {
    id: 'avarice-secret', canto: '7.49-54',
    teach: { point: 'They spent their lives without discernment, so nobody can now tell who they were.', source: 'Inferno 7.49-54' },
    shots: [
      ...over(say('Dante', 50, 51, 'I ought forsooth to recognise some few, Who were infected with these maladies.'),
        { dur: 4, from: v(-12.6, 79, 67.4), to: v(-13.2, 78.8, 66.8), look: v(-16.4, 78, 62.5), fov: 36, cast: [dante(-15.4, 77, 65.2, 0.2, 'reach')] },
        looks('dante', v(-15.4, 77, 65.2), 0.2, v(-16.2, 78.4, 62.5), -28, 3.4, { h: 0.35 })),
      { dur: 6, from: v(-18.6, 78.7, 66.2), to: v(-18, 78.5, 65.6), look: v(-15.8, 77.8, 62.6), fov: 34, line: say('Virgil', 53, 54, 'The undiscerning life which made them sordid Now makes them unto all discernment dim.'), cast: [dante(-15.4, 77, 65.2, 0.2)] },
    ],
  },
  {
    id: 'avarice-clerks', canto: '7.46-48',
    teach: { point: 'A high office is lent as much as gold is. Here the hats are all that is left of it.', source: 'Inferno 7.36-48' },
    shots: [
      ...over(say('Virgil', 46, 47, 'Clerks those were who no hairy covering Have on the head, and Popes and Cardinals,'),
        { dur: 4, from: v(12.6, 75.6, -167.4), to: v(13.2, 75.4, -168), look: v(17.8, 74.7, -170.2), fov: 40, cast: [dante(16, 73.6, -168.2, -2.2)] },
        looks('dante', v(16, 73.6, -168.2), -2.2, v(17.2, 75.2, -170.2), 14, 3, HOARD)),
      { dur: 4.4, from: v(14.4, 75.2, -172.6), to: v(14.8, 75.1, -172.2), look: v(17.9, 74.8, -170), fov: 34, line: say('Virgil', 48, 48, 'In whom doth Avarice practise its excess.'), cast: [] },
    ],
  },
];
export default scenes;
