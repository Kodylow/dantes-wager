import type { Cast, Scene } from './types.ts';
import { v } from '../sim/math.ts';

const dante = (x: number, y: number, z: number, yaw: number, pose: Cast['pose'] = 'stand'): Cast => ({ who: 'dante', p: v(x, y, z), yaw, pose });
const virgil = (x: number, y: number, z: number, yaw: number, pose: Cast['pose'] = 'stand'): Cast => ({ who: 'virgil', p: v(x, y, z), yaw, pose });
const HARM = 'https://www.theascent.io/p/the-spiritual-harm-of-loving-money';

/** Plutus, for the ear. */
const HIM = v(0, 44, 92);

const scenes: Scene[] = [
  {
    id: 'avarice-plutus', canto: '7.1-6',
    teach: { point: 'The lord of riches makes a terrible noise and says nothing. Money loved for itself takes reason away.', source: HARM },
    shots: [
      { dur: 5.5, from: v(2.2, 35.3, 119.5), to: v(1.2, 35.3, 116.5), look: v(0, 43, 88), fov: 50, line: { who: 'Plutus', text: 'Pape Satan, Pape Satan, Aleppe!', ref: [7, 1, 1] }, cast: [dante(-1.4, 34, 109, 0), virgil(1, 34, 108, 0)] },
      { dur: 3.5, from: v(-13, 37, 101), to: v(-11, 40, 102), look: v(0, 44, 89), lookTo: v(0, 47, 90), fov: 46 },
      { dur: 7, from: v(3.4, 36.3, 116), to: v(2.9, 36.1, 115), look: v(-0.9, 36.9, 100), fov: 50, line: { who: 'Virgil', text: 'Let not thy fear Harm thee; for any power that he may have Shall not prevent thy going down this crag.', ref: [7, 4, 6] }, cast: [dante(-0.5, 34, 111, -0.7), virgil(1, 34, 110.4, 1.9, 'reach')] },
    ],
  },
  {
    id: 'avarice-plutus-falls', canto: '7.7-15',
    teach: { point: 'He is not beaten by force. Reason tells him what he is, and there is nothing inside to answer.', source: HARM },
    shots: [
      { dur: 6.5, from: v(14.6, 46.6, 95), to: v(13.6, 46.3, 94.6), look: v(3, 46.5, 90), fov: 48, line: { who: 'Virgil', text: 'Be silent, thou accursed wolf; Consume within thyself with thine own rage.', ref: [7, 8, 9] }, cast: [virgil(9, 44, 91.3, 1.5, 'point'), dante(11.2, 44, 91.2, 1.4)] },
      { dur: 6, from: v(-9, 42, 104), to: v(-5, 44, 102), look: v(1, 46, 90), fov: 44, line: { who: 'Virgil', text: 'Thus is it willed on high, where Michael wrought Vengeance upon the proud adultery.', ref: [7, 11, 12] }, cast: [virgil(9, 44, 91.3, 1.5, 'point'), dante(11.2, 44, 91.2, 1.4)] },
      { dur: 6, from: v(-3, 36.2, 119), to: v(-3, 36.8, 117.5), look: v(0, 46, 88), fov: 54, line: { who: 'Dante', text: 'Even as the sails inflated by the wind Involved together fall when snaps the mast,', ref: [7, 13, 14] }, cast: [virgil(9, 44, 91.3, 1.5), dante(11.2, 44, 91.2, 1.4)], film: { hand: 1.4, focus: HIM, beats: [
        { at: 0.25, shake: 0.35, secs: 1.2, sound: { name: 'creak', p: HIM, db: 4 } }, { at: 0.6, shake: 0.5, secs: 1.4, sound: [{ name: 'timber', p: HIM, db: 3 }, { name: 'g_whine', p: HIM, rate: 0.6 }] }, { at: 0.88, shake: 0.5, sound: { name: 'creak', p: HIM, db: 6 } },
      ] } },
      // The mast goes, he howls, and all of him comes down at the lens. The mast breaks at 0.05 and he strikes at 0.31 (LANDS in props/avarice/plutus.ts).
      { dur: 7.5, from: v(-3, 36.6, 117.5), to: v(-3, 37.2, 113.5), look: v(0, 41.5, 88), lookTo: v(0, 37, 90), fov: 54, line: { who: 'Dante', text: 'So fell the cruel monster to the earth.', ref: [7, 15, 15] }, cast: [virgil(9, 44, 91.3, 1.5), dante(11.2, 44, 91.2, 1.4)], film: { path: 'line', hand: 1.6, focus: HIM, beats: [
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
      { dur: 7.5, from: v(2.6, 47.6, 67.5), to: v(1.6, 47.2, 65.6), look: v(0, 14, 0), lookTo: v(0, 2, 0), fov: 62, line: { who: 'Dante', text: 'Justice of God, ah! who heaps up so many New toils and sufferings as I beheld?', ref: [7, 19, 20] }, cast: [dante(-0.9, 44, 61.7, 0), virgil(0.7, 44, 62, 0.15)] },
      { dur: 7.5, from: v(-30, 7, -31), to: v(-33.5, -7, -26.5), look: v(-37, -10, 4), lookTo: v(-38.5, -13.5, -4), fov: 56, line: { who: 'Dante', text: 'So here the folk must dance their roundelay.', ref: [7, 24, 24] } },
      { dur: 7, from: v(-43.6, -13.6, -0.8), to: v(-43.1, -13.6, -6.4), look: v(-38.0, -14.4, -4.7), lookTo: v(-37.1, -14.4, -9.6), fov: 62, line: { who: 'Dante', text: 'On one side and the other, with great howls, Rolling weights forward by main force of chest.', ref: [7, 26, 27] } },
    ],
  },
  {
    id: 'avarice-clash', canto: '7.28-30',
    teach: { point: 'Keeping and wasting look like opposites. They are one mistake seen from two sides, and here they meet head on.', source: 'Inferno 7.28-48; ' + HARM },
    shots: [
      { dur: 4, from: v(46.7, 41, -55.6), to: v(37.4, 41, -62.2), look: v(43.0, 39, -67.5), lookTo: v(32.5, 39, -73.1), fov: 62, line: { who: 'The squanderers', text: 'Why keepest?', ref: [7, 30, 30] }, cast: [dante(-0.6, 54, -67.5, -0.7)] },
      { dur: 4, from: v(-40.5, 40.5, -60.1), to: v(-32.9, 40.5, -64.6), look: v(-37.6, 38.5, -70.6), lookTo: v(-27.4, 38.5, -75.2), fov: 60, line: { who: 'The hoarders', text: 'Why squanderest thou?', ref: [7, 30, 30] }, cast: [dante(0.6, 54, -67.5, 0.7)] },
      { dur: 7, from: v(0, 62, -48), to: v(0, 74, -40), look: v(0, 50, -78), fov: 62, line: { who: 'Dante', text: 'They clashed together, and then at that point Each one turned backward, rolling retrograde', ref: [7, 28, 29] }, cast: [dante(0, 54, -68, 0, 'kneel')] },
    ],
  },
  {
    id: 'avarice-fortune', canto: '7.37-97',
    teach: { point: 'Goods are lent, and they move on. The bowl you climbed is a wheel, and only from outside it can you see that it turns.', source: 'Inferno 7.61-96. The bowl drawn as a wheel is our own staging.' },
    shots: [
      { dur: 6, from: v(4.5, 78.2, -92.5), to: v(3.8, 78, -92), look: v(-1, 76.8, -86), fov: 44, line: { who: 'Dante', text: 'My Master, now declare to me What people these are', ref: [7, 37, 38] }, cast: [dante(-0.6, 76, -87.2, Math.PI), virgil(1.2, 76, -87.4, Math.PI)] },
      { dur: 7, from: v(-44.2, 40.4, -53.6), to: v(-46, 39.6, -52.4), look: v(-50.7, 37.8, -62.6), fov: 58, line: { who: 'Virgil', text: 'All of them were asquint In intellect in the first life', ref: [7, 40, 41] } },
      { dur: 5.5, from: v(5, 77.4, -84.5), to: v(4.6, 77.5, -84.2), look: v(-0.6, 77, -88.5), fov: 36, line: { who: 'Virgil', text: 'For all the gold that is beneath the moon, Or ever has been,', ref: [7, 64, 65] }, cast: [dante(-0.9, 76, -88.2, -1.2), virgil(0.9, 76, -88.6, 1.9, 'reach')] },
      { dur: 5.5, from: v(4.6, 77.5, -84.2), to: v(4, 77.5, -84), look: v(-0.6, 77, -88.5), fov: 36, line: { who: 'Virgil', text: 'of these weary souls Could never make a single one repose.', ref: [7, 65, 66] }, cast: [dante(-0.9, 76, -88.2, -1.2, 'weep'), virgil(0.9, 76, -88.6, 1.9)] },
      { dur: 6.5, from: v(1.2, 78.4, -93), to: v(1, 78.6, -92), look: v(0, 74, -80), fov: 48, line: { who: 'Dante', text: 'What is this Fortune which thou speakest of, That has the world’s goods so within its clutches?', ref: [7, 68, 69] }, cast: [dante(-0.6, 76, -87.2, Math.PI), virgil(1.2, 76, -87.4, Math.PI)] },
      { dur: 7.5, from: v(0, 84, -82), to: v(0, 104, -56), look: v(0, 0, -16), lookTo: v(0, 0, -6), fov: 56, line: { who: 'Virgil', text: 'she might change at times the empty treasures From race to race, from one blood to another,', ref: [7, 79, 80] } },
      { dur: 5.5, from: v(0, 104, -56), to: v(0, 122, -26), look: v(0, 0, -6), lookTo: v(0, 0, -2), fov: 56, line: { who: 'Virgil', text: 'But she is blissful, and she hears it not;', ref: [7, 94, 94] } },
      { dur: 6.5, from: v(0, 122, -26), to: v(0, 132, -8), look: v(0, 0, -2), lookTo: v(0, 0, 0), fov: 56, line: { who: 'Virgil', text: 'She turns her sphere, and blissful she rejoices.', ref: [7, 96, 96] } },
      { dur: 4.5, from: v(2.5, 77.6, -98), to: v(2.5, 77.6, -99), look: v(-1, 77.2, -90), fov: 42, line: { who: 'Virgil', text: 'Let us descend now unto greater woe', ref: [7, 97, 97] }, cast: [dante(-1, 76, -89.5, 0), virgil(0.9, 76, -91, 0)] },
    ],
  },
  {
    id: 'avarice-secret', canto: '7.49-54',
    teach: { point: 'They spent their lives without discernment, so nobody can now tell who they were.', source: 'Inferno 7.49-54' },
    shots: [
      { dur: 7, from: v(-12.6, 79, 67.4), to: v(-13.2, 78.8, 66.8), look: v(-16.4, 78, 62.5), fov: 42, line: { who: 'Dante', text: 'I ought forsooth to recognise some few, Who were infected with these maladies.', ref: [7, 50, 51] }, cast: [dante(-15.4, 77, 65.2, 0.2, 'reach')] },
      { dur: 8, from: v(-18.6, 78.7, 66.2), to: v(-18, 78.5, 65.6), look: v(-15.8, 77.8, 62.6), fov: 38, line: { who: 'Virgil', text: 'The undiscerning life which made them sordid Now makes them unto all discernment dim.', ref: [7, 53, 54] }, cast: [dante(-15.4, 77, 65.2, 0.2)] },
    ],
  },
  {
    id: 'avarice-clerks', canto: '7.46-48',
    teach: { point: 'A high office is lent as much as gold is. Here the hats are all that is left of it.', source: 'Inferno 7.36-48' },
    shots: [
      { dur: 7, from: v(12.6, 75.6, -167.4), to: v(13.2, 75.4, -168), look: v(17.8, 74.7, -170.2), fov: 44, line: { who: 'Virgil', text: 'Clerks those were who no hairy covering Have on the head, and Popes and Cardinals,', ref: [7, 46, 47] }, cast: [dante(16, 73.6, -168.2, -2.2)] },
      { dur: 6, from: v(14.4, 75.2, -172.6), to: v(14.8, 75.1, -172.2), look: v(17.9, 74.8, -170), fov: 40, line: { who: 'Virgil', text: 'In whom doth Avarice practise its excess.', ref: [7, 48, 48] }, cast: [dante(16, 73.6, -168.2, -2.2, 'weep')] },
    ],
  },
];
export default scenes;
