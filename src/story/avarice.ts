import type { Cast, Scene } from './types.ts';
import { v } from '../sim/math.ts';

const dante = (x: number, y: number, z: number, yaw: number, pose: Cast['pose'] = 'stand'): Cast => ({ who: 'dante', p: v(x, y, z), yaw, pose });
const virgil = (x: number, y: number, z: number, yaw: number, pose: Cast['pose'] = 'stand'): Cast => ({ who: 'virgil', p: v(x, y, z), yaw, pose });
const HARM = 'https://www.theascent.io/p/the-spiritual-harm-of-loving-money';

const scenes: Scene[] = [
  {
    id: 'avarice-plutus', canto: '7.1-6',
    teach: { point: 'The lord of riches makes a terrible noise and says nothing. Money loved for itself takes reason away.', source: HARM },
    shots: [
      { dur: 5.5, from: v(2.2, 35.3, 119.5), to: v(1.2, 35.3, 116.5), look: v(0, 43, 88), fov: 50, line: { who: 'Plutus', text: 'Pape Satan, Pape Satan, Aleppe!', ref: [7, 1, 1] }, cast: [dante(-1.4, 34, 109, 0), virgil(1, 34, 108, 0)] },
      { dur: 3.5, from: v(-13, 37, 101), to: v(-11, 40, 102), look: v(0, 44, 89), lookTo: v(0, 47, 90), fov: 46 },
      { dur: 7, from: v(3.8, 36.4, 106.6), to: v(3.2, 36.2, 107.4), look: v(-0.6, 35.4, 111.5), fov: 40, line: { who: 'Virgil', text: 'Let not thy fear Harm thee; for any power that he may have Shall not prevent thy going down this crag.', ref: [7, 4, 6] }, cast: [dante(-0.4, 34, 111, Math.PI + 0.4), virgil(0.9, 34, 110.2, 2.2, 'reach')] },
    ],
  },
  {
    id: 'avarice-plutus-falls', canto: '7.7-15',
    teach: { point: 'He is not beaten by force. Reason tells him what he is, and there is nothing inside to answer.', source: HARM },
    shots: [
      { dur: 6.5, from: v(14.6, 46.6, 95), to: v(13.6, 46.3, 94.6), look: v(3, 46.5, 90), fov: 48, line: { who: 'Virgil', text: 'Be silent, thou accursed wolf; Consume within thyself with thine own rage.', ref: [7, 8, 9] }, cast: [virgil(9, 44, 91.3, 1.5, 'point'), dante(11.2, 44, 91.2, 1.4)] },
      { dur: 6, from: v(-9, 42, 104), to: v(-5, 44, 102), look: v(1, 46, 90), fov: 44, line: { who: 'Virgil', text: 'Thus is it willed on high, where Michael wrought Vengeance upon the proud adultery.', ref: [7, 11, 12] }, cast: [virgil(9, 44, 91.3, 1.5, 'point'), dante(11.2, 44, 91.2, 1.4)] },
      { dur: 9, from: v(-3, 36.2, 119), to: v(-3, 37.5, 116), look: v(0, 45, 88), lookTo: v(0, 37, 90), fov: 52, line: { who: 'Dante', text: 'Even as the sails inflated by the wind Involved together fall when snaps the mast, So fell the cruel monster to the earth.', ref: [7, 13, 15] }, cast: [virgil(9, 44, 91.3, 1.5), dante(11.2, 44, 91.2, 1.4)] },
    ],
  },
  {
    id: 'avarice-dance', canto: '7.19-27',
    teach: { point: 'So many, and all of them busy, and nothing is ever moved from where it was.', source: 'Inferno 7.22-35' },
    shots: [
      { dur: 7.5, from: v(2.6, 47.6, 67.5), to: v(1.6, 47.2, 65.6), look: v(0, 14, 0), lookTo: v(0, 2, 0), fov: 62, line: { who: 'Dante', text: 'Justice of God, ah! who heaps up so many New toils and sufferings as I beheld?', ref: [7, 19, 20] }, cast: [dante(-0.9, 44, 61.7, 0), virgil(0.7, 44, 62, 0.15)] },
      { dur: 7.5, from: v(-26, 20, 24), to: v(-34, 5, 14), look: v(-30, -8, 0), lookTo: v(-38, -14, -1), fov: 58, line: { who: 'Dante', text: 'As doth the billow there upon Charybdis, That breaks itself on that which it encounters, So here the folk must dance their roundelay.', ref: [7, 22, 24] } },
      { dur: 7, from: v(18.5, -11, -32.5), to: v(18, -12.4, -32.2), look: v(34, -12.5, -17), fov: 52, line: { who: 'Dante', text: 'On one side and the other, with great howls, Rolling weights forward by main force of chest.', ref: [7, 26, 27] } },
    ],
  },
  {
    id: 'avarice-clash', canto: '7.28-30',
    teach: { point: 'Keeping and wasting look like opposites. They are one mistake seen from two sides, and here they meet head on.', source: 'Inferno 7.28-48; ' + HARM },
    shots: [
      { dur: 3.6, from: v(-8, 60, -59), to: v(-7, 59, -60), look: v(17, 48, -79), fov: 58, line: { who: 'The squanderers', text: 'Why keepest?', ref: [7, 30, 30] }, cast: [dante(0, 54, -68, 0)] },
      { dur: 3.6, from: v(8, 60, -59), to: v(7, 59, -60), look: v(-17, 48, -79), fov: 58, line: { who: 'The hoarders', text: 'Why squanderest thou?', ref: [7, 30, 30] }, cast: [dante(0, 54, -68, 0)] },
      { dur: 6, from: v(0, 60, -52), to: v(0, 78, -44), look: v(0, 52, -74), fov: 60, line: { who: 'Dante', text: 'And why doth our transgression waste us so?', ref: [7, 21, 21] }, cast: [dante(0, 54, -68, 0)] },
    ],
  },
  {
    id: 'avarice-fortune', canto: '7.37-97',
    teach: { point: 'Goods are lent, and they move on. The bowl you climbed is a wheel, and only from outside it can you see that it turns.', source: 'Inferno 7.61-96. The bowl drawn as a wheel is our own staging.' },
    shots: [
      { dur: 6, from: v(4.5, 78.2, -92.5), to: v(3.8, 78, -92), look: v(-1, 76.8, -86), fov: 44, line: { who: 'Dante', text: 'My Master, now declare to me What people these are', ref: [7, 37, 38] }, cast: [dante(-0.6, 76, -87.2, Math.PI), virgil(1.2, 76, -87.4, Math.PI)] },
      { dur: 8, from: v(-22, 70, -80), to: v(-28, 66, -76), look: v(-50, 40, -62), fov: 54, line: { who: 'Virgil', text: 'All of them were asquint In intellect in the first life, so much That there with measure they no spending made.', ref: [7, 40, 42] } },
      { dur: 8.5, from: v(5, 77.4, -84.5), to: v(4, 77.5, -84), look: v(-0.6, 77, -88.5), fov: 36, line: { who: 'Virgil', text: 'For all the gold that is beneath the moon, Or ever has been, of these weary souls Could never make a single one repose.', ref: [7, 64, 66] }, cast: [dante(-0.9, 76, -88.2, -1.2), virgil(0.9, 76, -88.6, 1.9, 'reach')] },
      { dur: 6.5, from: v(1.2, 78.4, -93), to: v(1, 78.6, -92), look: v(0, 74, -80), fov: 48, line: { who: 'Dante', text: 'What is this Fortune which thou speakest of, That has the world’s goods so within its clutches?', ref: [7, 68, 69] }, cast: [dante(-0.6, 76, -87.2, Math.PI), virgil(1.2, 76, -87.4, Math.PI)] },
      { dur: 8.5, from: v(0, 84, -82), to: v(0, 104, -56), look: v(0, 0, -16), lookTo: v(0, 0, -6), fov: 56, line: { who: 'Virgil', text: 'Ordained a general ministress and guide, That she might change at times the empty treasures From race to race, from one blood to another,', ref: [7, 78, 80] } },
      { dur: 10, from: v(0, 104, -56), to: v(0, 132, -8), look: v(0, 0, -6), lookTo: v(0, 0, 0), fov: 56, line: { who: 'Virgil', text: 'But she is blissful, and she hears it not; Among the other primal creatures gladsome She turns her sphere, and blissful she rejoices.', ref: [7, 94, 96] } },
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
];
export default scenes;
