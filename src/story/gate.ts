import type { Cast, Line, Scene, Shot } from './types.ts';
import { v } from '../sim/math.ts';

/** Canto III, in the poem's order except where the player's own act stands between two lines. */
const L = (who: string, a: number, b: number, text: string): Line => ({ who, text, ref: [3, a, b] });
const pair = (x: number, y: number, z: number, yaw = 0, o: Partial<Cast> = {}): Cast[] => [{ who: 'dante', p: v(x, y, z), yaw, ...o }, { who: 'virgil', p: v(x + 1.3, y, z - 0.7), yaw }];
const LUKEWARM = 'https://www.theascent.io/p/the-spiritual-harm-of-being-lukewarm (free preview)';

const inscription: Shot[] = [
  { dur: 8, from: v(-9, 1.1, 41), to: v(-7, 1.4, 37), look: v(0, 14, 4), lookTo: v(0, 34, 4), fov: 58, line: L('The Gate', 1, 1, 'Through me the way is to the city dolent;'), cast: pair(-3, 0, 30) },
  { dur: 7, from: v(-19, 57, 17), to: v(6, 56, 17), look: v(-15, 55.6, 4), lookTo: v(9, 54.6, 4), fov: 46, line: L('The Gate', 2, 3, 'Through me the way is to eternal dole;\nThrough me the way among the people lost.') },
  { dur: 9, from: v(16, 47, 15), to: v(-8, 48, 15), look: v(11, 49.5, 4), lookTo: v(-10, 49, 4), fov: 46, line: L('The Gate', 4, 6, 'Justice incited my sublime Creator;\nCreated me divine Omnipotence,\nThe highest Wisdom and the primal Love.') },
  { dur: 7, from: v(-16, 36.5, 13), to: v(4, 38, 14), look: v(-10, 44, 4), lookTo: v(5, 43, 4), fov: 50, line: L('The Gate', 7, 8, 'Before me there were no created things,\nOnly eterne, and I eternal last.') },
  { dur: 7, from: v(0, 2, 37), to: v(0, 1.2, 33.5), look: v(0, 36, 4), lookTo: v(0, 39, 4), fov: 60, line: L('The Gate', 9, 9, 'All hope abandon, ye who enter in!'), cast: pair(-0.7, 0, 27) },
  { dur: 5, from: v(-5.5, 1.9, 33), to: v(-5, 1.8, 32), look: v(-0.5, 2.6, 26), fov: 40, line: L('Dante', 12, 12, 'Their sense is, Master, hard to me!'), cast: pair(-0.7, 0, 27, 0.1) },
  { dur: 7, from: v(5.6, 1.5, 31.5), to: v(4.8, 1.5, 31), look: v(0, 2.2, 24), fov: 40, line: L('Virgil', 14, 15, 'Here all suspicion needs must be abandoned,\nAll cowardice must needs be here extinct.'), cast: pair(-0.7, 0, 27, -0.1) },
  { dur: 8, from: v(0.2, 2.4, 33), to: v(0.2, 9, 39), look: v(0, 2, 20), lookTo: v(0, 18, 4), fov: 52, line: L('Dante', 19, 21, 'And after he had laid his hand on mine\nWith joyful mien, whence I was comforted,\nHe led me in among the secret things.'), cast: [{ who: 'dante', p: v(-0.6, 0, 27), to: v(-0.6, 0, 17), yaw: 0 }, { who: 'virgil', p: v(0.3, 0, 26.2), to: v(0.3, 0, 16), yaw: 0, pose: 'reach' }] },
];

const neutrals: Shot[] = [
  { dur: 7, from: v(-3, -42.6, -73), to: v(-2, -43.4, -80), look: v(6, -50, -112), fov: 56, line: L('Dante', 22, 23, 'There sighs, complaints, and ululations loud\nResounded through the air without a star,'), cast: pair(0, -46, -88) },
  { dur: 6, from: v(-22, -47.6, -100), to: v(4, -47.8, -101), look: v(-8, -48.8, -110), lookTo: v(18, -48.8, -111), fov: 50, line: L('Dante', 28, 30, 'Made up a tumult that goes whirling on\nFor ever in that air for ever black,\nEven as the sand doth, when the whirlwind breathes.') },
  { dur: 5, from: v(3.4, -44.2, -85.5), to: v(3, -44.3, -86), look: v(-6, -47.5, -104), fov: 44, line: L('Dante', 33, 33, 'What folk is this, which seems by pain so vanquished?'), cast: pair(0, -46, -90, 0.2) },
  { dur: 7, from: v(-40, -30, -86), to: v(-10, -26, -80), look: v(20, -52, -140), fov: 58, line: L('Virgil', 34, 36, 'This miserable mode\nMaintain the melancholy souls of those\nWho lived withouten infamy or praise.') },
  { dur: 7, from: v(12, -48.9, -101), to: v(16, -48.6, -101), look: v(30, -47.5, -116), fov: 46, line: L('Virgil', 40, 41, 'The heavens expelled them, not to be less fair;\nNor them the nethermore abyss receives,') },
  { dur: 6, from: v(-3.6, -44, -86.5), to: v(-3, -44.2, -87), look: v(5, -47, -104), fov: 40, line: L('Virgil', 51, 51, 'Let us not speak of them, but look, and pass.'), cast: pair(-0.6, -46, -90.4, -0.2) },
  { dur: 7, from: v(-20, -46.5, -100), to: v(-2, -46.2, -99), look: v(-30, -45, -112), lookTo: v(22, -45.5, -112), fov: 48, line: L('Dante', 52, 53, 'And I, who looked again, beheld a banner,\nWhich, whirling round, ran on so rapidly,') },
  { dur: 9, from: v(0, -38, -76), to: v(0, -18, -62), look: v(0, -50, -120), lookTo: v(10, -54, -150), fov: 58, line: L('Dante', 55, 57, 'And after it there came so long a train\nOf people, that I ne’er would have believed\nThat ever Death so many had undone.'), cast: pair(0, -46, -91) },
];

const refusal: Shot[] = [
  { dur: 8, from: v(-46.4, -7.4, -133), to: v(-47, -7.8, -134), look: v(-53, -9.4, -138), fov: 44, line: L('Dante', 58, 60, 'When some among them I had recognised,\nI looked, and I beheld the shade of him\nWho made through cowardice the great refusal.'), cast: [{ who: 'dante', p: v(-49.4, -10, -135.4), yaw: 0.8 }] },
  { dur: 8, from: v(-52, -5.6, -134.4), to: v(-51, 1, -129), look: v(-53, -10, -140), lookTo: v(-60, -48, -172), fov: 50, line: L('Dante', 61, 63, 'Forthwith I comprehended, and was certain,\nThat this the sect was of the caitiff wretches\nHateful to God and to his enemies.') },
  { dur: 6, from: v(-60, -9.6, -146), to: v(-61, -9.4, -148), look: v(-52, -9, -137), fov: 36, line: L('Dante', 64, 64, 'These miscreants, who never were alive,') },
];

const charon: Shot[] = [
  { dur: 6, from: v(-52, -39, -262), to: v(-54, -36, -264), look: v(-90, -45, -300), lookTo: v(-80, -48, -320), fov: 56, line: L('Dante', 71, 71, 'People I saw on a great river’s bank;') },
  { dur: 8, from: v(-56.4, -16.6, -291), to: v(-57, -17, -293), look: v(-60, -30, -345), lookTo: v(-60, -34, -360), fov: 48, line: L('Dante', 82, 83, 'And lo! towards us coming in a boat\nAn old man, hoary with the hair of eld,'), cast: pair(-60, -20, -298) },
  { dur: 7, from: v(-50, -52, -314), to: v(-52, -51, -318), look: v(-60, -40, -384), lookTo: v(-60, -34, -384), fov: 40, line: L('Charon', 84, 85, 'Woe unto you, ye souls depraved!\nHope nevermore to look upon the heavens;') },
  { dur: 7, from: v(-30, -40, -318), to: v(-44, -41, -318), look: v(-74, -46, -298), fov: 50, line: L('Charon', 86, 87, 'I come to lead you to the other shore,\nTo the eternal shades in heat and frost.') },
  { dur: 7, from: v(-60, -24, -346), to: v(-60, -25, -356), look: v(-60, -27, -384), fov: 44, line: L('Charon', 88, 89, 'And thou, that yonder standest, living soul,\nWithdraw thee from these people, who are dead!') },
  { dur: 7, from: v(-55, -18, -303.6), to: v(-56, -18.2, -303.6), look: v(-61, -18.7, -296), fov: 40, line: L('Charon', 91, 92, 'By other ways, by other ports\nThou to the shore shalt come, not here, for passage;'), cast: pair(-60.6, -20, -298) },
  { dur: 9, from: v(-104, -47, -318), to: v(-92, -48, -322), look: v(-84, -46, -300), lookTo: v(-66, -48, -306), fov: 46, line: L('Dante', 112, 114, 'As in the autumn-time the leaves fall off,\nFirst one and then another, till the branch\nUnto the earth surrenders all its spoils;') },
];

const D = v(-60, -39, -374.4), V = v(-58.6, -39, -375.6);
const swoon: Shot[] = [
  { dur: 9, from: v(-56, -36.8, -367), to: v(-57, -37, -368.5), look: v(-60, -32, -384), fov: 52, line: L('Virgil', 94, 96, 'Vex thee not, Charon;\nIt is so willed there where is power to do\nThat which is willed; and farther question not.'), cast: [{ who: 'dante', p: D, yaw: 0 }, { who: 'virgil', p: V, yaw: 0.2, pose: 'point' }] },
  { dur: 7, from: v(-60, -29, -362), to: v(-60, -28, -358), look: v(-60, -28, -384), fov: 44, line: L('Dante', 97, 99, 'Thereat were quieted the fleecy cheeks\nOf him the ferryman of the livid fen,\nWho round about his eyes had wheels of flame.') },
  // From here the camera stands off the port side; the dressing reads that and lets the light in.
  { dur: 6, from: v(-92, -44, -340), to: v(-95, -43, -338), look: v(-60, -42, -366), fov: 54, line: L('Dante', 130, 131, 'This being finished, all the dusk champaign\nTrembled so violently,') },
  { dur: 8, from: v(-104, -47, -330), to: v(-112, -40, -318), look: v(-56, -38, -384), fov: 56, line: L('Dante', 133, 134, 'The land of tears gave forth a blast of wind,\nAnd fulminated a vermilion light,'), cast: [{ who: 'dante', p: D, yaw: 0 }, { who: 'virgil', p: V, yaw: 0 }] },
  { dur: 7, from: v(-62, -35, -370.6), to: v(-61, -30, -370), look: v(-60, -39, -374.6), fov: 44, line: L('Dante', 136, 136, 'And as a man whom sleep hath seized I fell.'), cast: [{ who: 'dante', p: D, yaw: 0, pose: 'fallen' }] },
];

const scenes: Scene[] = [
  { id: 'gate.inscription', canto: 'Canto III, 1–21', teach: { point: 'The Gate says who made it: justice, power, wisdom and love. Hell has no hope in it because hope is what orders a life towards God.', source: LUKEWARM }, shots: inscription },
  { id: 'gate.neutrals', canto: 'Canto III, 22–57', teach: { point: 'They would not choose, so neither Heaven nor Hell will have them, and now they can never stop running after a sign that means nothing.', source: LUKEWARM }, shots: neutrals },
  { id: 'gate.refusal', canto: 'Canto III, 58–64', teach: { point: 'Refusing to choose is a choice. The poem leaves him unnamed, so we do too.', source: 'Inferno 3.58–64' }, shots: refusal },
  { id: 'gate.charon', canto: 'Canto III, 71–117', teach: { point: 'The damned press to cross: “their fear is turned into desire” (3.126). Dante is told he does not belong among them.', source: 'Inferno 3.82–129' }, shots: charon },
  { id: 'gate.swoon', canto: 'Canto III, 94–136', teach: { point: 'Charon is not beaten; he is told whose will it is. Dante does not walk into Hell by his own strength.', source: 'Inferno 3.94–136' }, shots: swoon },
];
export default scenes;
