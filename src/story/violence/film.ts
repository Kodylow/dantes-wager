import type { V3 } from '../../sim/types.ts';
import type { Cast, Line, Pose, Shot } from '../types.ts';
import { v } from '../../sim/math.ts';
import { P, Y } from '../../levels/violence/places.ts';
import { act, brow, looks, over } from '../frame.ts';
import { crete } from './crete.ts';

/** Where Geryon is during a shot. The dressing reads this; the front end ignores it. */
export interface Beast { p: V3; to?: V3; yaw: number; pitch?: number; roll?: number; ease?: boolean }
export type FilmShot = Shot & { geryon?: Beast };
/** What the dressing takes for shot `n`. */
export const filmed = (id: string, n: number): FilmShot | undefined => { const all = SCENES[id] ?? []; return all.find((s, i) => s.geryon && Math.floor(s.cue?.[0] ?? i) === n); };
/** The light of fire, of the grey wood and of the cold deep on a face. */
const FIRE = { colour: 0xffa868, power: 10 }, BLAZE = { colour: 0xffa868, power: 48 }, WOOD = { colour: 0xcfd6d8, power: 13 }, GREY = { ...WOOD, power: 34 }, DEEP = { colour: 0xb4c8e8, power: 6 };
const face = (a: V3, b: V3) => Math.atan2(-(b.x - a.x), -(b.z - a.z));
const say = (who: string, text: string, c: number, a: number, b = a): Line => ({ who, text, ref: [c, a, b] });
const cast = (who: string, p: V3, yaw: number, pose: Pose = 'stand', to?: V3): Cast => ({ who, p, yaw, pose, to });
const off = (p: V3, x: number, y: number, z: number) => v(p.x + x, p.y + y, p.z + z);
/** Dante in front and Virgil midway, "so that the tail may have no power" (17.83-84). */
const riders = (g: Beast): Cast[] => { const seat = (p: V3, z: number) => v(p.x + Math.sin(g.yaw) * z, p.y + 0.62, p.z + Math.cos(g.yaw) * z); return ([['dante', -0.1], ['virgil', 1.3]] as const).map(([w, z]) => cast(w, seat(g.p, z), g.yaw, 'sit', g.to && seat(g.to, z))); };
const ridden = (s: Omit<FilmShot, 'cast'> & { geryon: Beast }): FilmShot => ({ ...s, cast: riders(s.geryon) });

const B = Y.brow, K = Y.bank, V = Y.verge;
const mino = P.minotaur, dBrow = v(2.2, B, -47), vBrow = v(3.6, B, -48.2);
const chi = v(P.chiron.x, K, P.chiron.z - 1.5), dBank = v(-14.4, K, -191), vBank = v(-17.1, K, -193.7);
const tree = v(9.5, K, -332.4), dTree = v(8.1, K, -329.9), vTree = v(6.4, K, -329.3);
const bush = P.bush, dWood = v(-8.4, K, -349), vWood = v(-7.2, K, -347.9);
const dDike = v(-19.6, Y.dike, -497.2), vDike = v(-18.6, Y.dike, -499.6), bru = v(-21.7, Y.sand, -498);
/** Where the two of them stop and speak. */
const DANTE = off(dDike, 0, 0, -5.6), BRU = off(bru, 0, 0, -5.4), HIS = off(BRU, -1.6, 2.6, 0);
const dVerge = v(26, V, -570.2), vVerge = v(27.6, V, -570.8), SHORE = v(27, V - 0.7, -574.2);
const dPurse = v(7.8, V, -567.2), cap = P.capaneus, dCap = v(46.6, cap.y, -453.6), vCap = v(47.8, cap.y, -454.2);
const dMarg = v(-12.7, Y.dike, -408.6), vMarg = v(-11.5, Y.dike, -406.3);
const wheelers = [cast('dante', off(P.wheel, 0.4, 0, 0.2), 2.4), cast('virgil', off(P.wheel, -1, 0, -0.6), -1)];
/** A place on the way down: angle about the pit, metres below the brink, and distance from the axis. */
const well = (a: number, down: number, r = 28) => v(P.well.x + Math.sin(a) * r, V - down, P.well.z - Math.cos(a) * r);
const glide = (a: number, b: number, d0: number, d1: number, r = 28, o: Partial<Beast> = {}): Beast => { const p = well(a, d0, r), to = well(b, d1, r); return { p, to, yaw: face(p, to), roll: a < b ? 0.16 : -0.16, pitch: -0.08, ...o }; };
const G2 = glide(1.9, 2.5, 26, 31);
const moor = off(P.mooring, 0, 0.4, 0);

export const SCENES: Record<string, FilmShot[]> = {
  // "Who is that mighty one who seems to heed not the fire?" From the margin of the stream he is only a shape on a black rock, with the whole fire behind him, and he has heard.
  'violence.capaneus': [
    ...act(0, ...over<FilmShot>(say('dante', 'Who is that mighty one who seems to heed not The fire, and lieth lowering and disdainful, So that the rain seems not to ripen him?', 14, 46, 48),
      { dur: 5, from: v(-18.6, V + 0.45, -401.5), to: v(-17.8, V + 0.55, -402.2), look: off(cap, 0, -2.4, -2), lookTo: off(cap, 0, -1.2, -2), fov: 16, film: { focus: off(cap, 0, 1, -2) }, cast: [cast('dante', dMarg, face(dMarg, cap)), cast('virgil', vMarg, face(vMarg, cap))] },
      looks('dante', dMarg, face(dMarg, off(cap, 0, 1, -2)), off(cap, 0, 1, -2), -28, 4, { ...BLAZE, h: 0.35 }))),
    ...act(1, { dur: 4.6, from: off(cap, -15, -4, 15), to: off(cap, -11, 2.6, 11), look: off(cap, -1, 1.4, -2), fov: 42 }),
    ...act(2, ...over<FilmShot>(say('capaneus', 'Such as I was living, am I, dead.', 14, 51),
      { dur: 5, from: off(cap, -1.8, 1.4, 6.6), to: off(cap, -2.6, 1.9, 5.2), look: off(cap, -3.6, 3, -2.6), fov: 46 })),
    ...act(3, ...over<FilmShot>(say('capaneus', 'And shot his bolts at me with all his might, He would not have thereby a joyous vengeance.', 14, 59, 60),
      { dur: 6.5, from: off(cap, -9.4, 3.1, 0.6), to: off(cap, -8.2, 2.5, 0.2), look: off(cap, 1.4, 3.4, -2.6), fov: 60 })),
    ...act(4, ...over<FilmShot>(say('virgil', 'O Capaneus, in that is not extinguished Thine arrogance, thou punished art the more;', 14, 63, 64),
      looks('virgil', vMarg, face(vMarg, off(cap, 0, 1, -2)), off(cap, 0, 1, -2), 28, 4, { ...BLAZE, h: 0.32 }),
      { dur: 2.6, from: off(vMarg, 2.9, 0.8, 3.1), to: off(vMarg, 2.3, 0.95, 2.7), look: off(vMarg, 0.3, 1.75, 0), fov: 42, cast: [cast('virgil', vMarg, face(vMarg, cap), 'point'), cast('dante', off(dMarg, 0.8, 0, -2.4), face(dMarg, cap))] })),
    ...act(5, ...over<FilmShot>(say('virgil', 'Not any torment, saving thine own rage, Would be unto thy fury pain complete.', 14, 65, 66),
      { dur: 6.5, from: off(cap, 9.6, 6.6, -9.6), to: off(cap, 11.4, 9, -12.4), look: off(cap, -8, -1, 8), lookTo: off(cap, -10, -2.2, 10), fov: 44, cast: [cast('virgil', vMarg, face(vMarg, cap), 'point'), cast('dante', dMarg, face(dMarg, cap))] })),
  ],
  // For whoever climbs to him.
  'violence.thebes': [
    ...act(0, ...over<FilmShot>(say('virgil', 'One of the Seven Kings was he Who Thebes besieged, and held, and seems to hold God in disdain, and little seems to prize him;', 14, 68, 70),
      { dur: 4.6, from: off(cap, 1.9, 0.8, 7.4), to: off(cap, 1.6, 1.1, 6.5), look: off(cap, 0.2, 2.7, -2.6), fov: 54, cast: [cast('dante', dCap, face(dCap, off(cap, -1, 0, -3))), cast('virgil', vCap, face(vCap, off(cap, -1, 0, -3)), 'point')] },
      looks('virgil', vCap, face(vCap, brow(dCap)), brow(dCap), 32, 3.8, { ...FIRE }))),
    ...act(1, ...over<FilmShot>(say('virgil', 'But, as I said to him, his own despites Are for his breast the fittest ornaments.', 14, 71, 72),
      { dur: 4, from: off(cap, 7, 7.5, 11), to: off(cap, 9, 10, 15), look: off(cap, 0, 0.8, -1.6), fov: 44, cast: [cast('virgil', vCap, face(vCap, off(cap, -1, 0, -3))), cast('dante', dCap, face(dCap, vCap))] },
      looks('dante', dCap, face(dCap, off(cap, -1, 2.6, -3)), off(cap, -1, 2.6, -3), -28, 3, { ...FIRE }))),
  ],
  'violence.crete': crete,
  'violence.minotaur': [
    ...act(0, ...over<FilmShot>(say('dante', 'On the border of the broken chasm The infamy of Crete was stretched along,', 12, 11, 12),
      { dur: 3.6, from: v(-6, B + 4.4, -40), to: v(-3.2, B + 3.2, -43), look: v(5, B + 1.4, -61), fov: 40, cast: [cast('dante', dBrow, face(dBrow, mino)), cast('virgil', vBrow, face(vBrow, mino))] },
      looks('dante', dBrow, face(dBrow, off(mino, 0, 2.2, 0)), off(mino, 0, 2.2, 0), 28, 2.8, { ...FIRE }))),
    ...act(1, ...over<FilmShot>(say('dante', 'And when he us beheld, he bit himself, Even as one whom anger racks within.', 12, 14, 15),
      { dur: 4.6, from: off(mino, 6.2, 1.1, 5), to: off(mino, 5, 1.5, 4.2), look: off(mino, 1.2, 1.5, 0), fov: 28 })),
    ...act(2, ...over<FilmShot>(say('virgil', 'Get thee gone, beast, for this one cometh not Instructed by thy sister, but he comes In order to behold your punishments.', 12, 19, 21),
      looks('virgil', vBrow, face(vBrow, off(mino, 0, 2.2, 0)), off(mino, 0, 2.2, 0), -30, 3.2, { ...FIRE }),
      { dur: 3, from: off(vBrow, 2.6, 2.1, 3.2), to: off(vBrow, 1.9, 1.9, 3), look: off(mino, 0, 1.6, 0), fov: 38, film: { focus: off(mino, 0, 1.6, 0) }, cast: [cast('virgil', vBrow, face(vBrow, mino), 'point'), cast('dante', dBrow, face(dBrow, mino))] },
      { dur: 2.8, from: off(mino, -2.6, 1.5, 5), to: off(mino, -2.3, 1.6, 4.4), look: off(mino, 0.2, 2, 0), fov: 30 })),
    ...act(3, ...over<FilmShot>(say('virgil', 'Run to the passage; While he wroth, ’tis well thou shouldst descend.', 12, 26, 27),
      looks('virgil', vBrow, face(vBrow, brow(dBrow)), brow(dBrow), -34, 2.6, { ...FIRE }),
      { dur: 3.4, from: v(-2.4, B + 1.5, -51), to: v(-0.6, B + 1.3, -53.4), look: v(5.2, B + 2.3, -64), fov: 46, cast: [cast('virgil', vBrow, face(vBrow, mino), 'point'), cast('dante', dBrow, face(dBrow, mino))] })),
  ],
  'violence.chiron': [
    ...act(0, ...over<FilmShot>(say('nessus', 'Unto what torment Come ye, who down the hillside are descending? Tell us from there; if not, I draw the bow.', 12, 61, 63),
      { dur: 4.2, from: off(chi, 9.5, 1.3, 7.5), to: off(chi, 8, 1.7, 7), look: off(chi, 0, 2.4, 0.4), fov: 40, cast: [cast('dante', dBank, face(dBank, chi)), cast('virgil', vBank, face(vBank, chi))] },
      looks('dante', dBank, face(dBank, off(chi, 0, 2.6, 0)), off(chi, 0, 2.6, 0), 28, 3.2, { ...FIRE }))),
    ...act(1, ...over<FilmShot>(say('virgil', 'Our answer will we make To Chiron, near you there', 12, 64, 65),
      looks('virgil', vBank, face(vBank, off(chi, 0, 2.6, 0)), off(chi, 0, 2.6, 0), -30, 3, { ...FIRE }),
      { dur: 2.6, from: off(vBank, 3.9, 1.45, 2.2), to: off(vBank, 3.3, 1.45, 1.9), look: off(chi, 0, 1.75, 0), fov: 40, cast: [cast('virgil', vBank, face(vBank, chi), 'point'), cast('dante', dBank, face(dBank, chi))] })),
    ...act(2, ...over<FilmShot>(say('chiron', 'Are you ware That he behind moveth whate’er he touches? Thus are not wont to do the feet of dead men.', 12, 80, 82),
      { dur: 4.4, from: off(chi, 5.6, 0.45, 0.2), to: off(chi, 5, 0.6, 1.4), look: off(chi, 0, 2.2, 0), fov: 34 },
      looks('dante', dBank, face(dBank, off(chi, 0, 2.6, 0)), off(chi, 0, 2.6, 0), 30, 3.2, { ...FIRE, h: 0.36, then: [{ at: 0.5, eyes: off(chi, 2.4, 0.9, 1) }] }))),
    ...act(3, ...over<FilmShot>(say('virgil', 'Indeed he lives, and thus alone Me it behoves to show him the dark valley; Necessity, and not delight, impels us.', 12, 85, 87),
      { dur: 3.4, from: off(dBank, 3.8, 0.5, 3.6), to: off(dBank, 3.2, 0.5, 3.9), look: off(dBank, -1.2, 1.3, -1), fov: 42, cast: [cast('dante', dBank, face(dBank, chi)), cast('virgil', vBank, face(vBank, chi))] },
      looks('virgil', vBank, face(vBank, off(chi, 0, 2.6, 0)), off(chi, 0, 2.6, 0), -28, 4.2, { ...FIRE, h: 0.35 }))),
    ...act(4, ...over<FilmShot>(say('virgil', 'Give us some one of thine, to be with us, And who may show us where to pass the ford, And who may carry this one on his back;', 12, 93, 95),
      { dur: 3.4, from: off(vBank, 3.2, 1.6, 2.6), to: off(vBank, 2.7, 1.7, 2.3), look: off(chi, 0, 2.2, 0), fov: 40, cast: [cast('virgil', vBank, face(vBank, chi), 'point'), cast('dante', dBank, face(dBank, chi))] },
      looks('virgil', vBank, face(vBank, brow(dBank)), brow(dBank), 34, 3.2, { ...FIRE }))),
    ...act(5, ...over<FilmShot>(say('nessus', 'Tyrants are these, Who dealt in bloodshed and in pillaging.', 12, 104, 105),
      { dur: 6, from: v(-24, K + 4.6, -194), to: v(-22, K + 6, -199), look: v(-12, K - 1, -219), fov: 46 })),
    ...act(6, ...over<FilmShot>(say('dante', 'O blind cupidity, O wrath insane, That spurs us onward so in our short life, And in the eternal then so badly steeps us!', 12, 49, 51),
      looks('dante', dBank, face(dBank, v(-15, K - 1, -212)), v(-15, K - 1, -212), 28, 3.6, { ...FIRE, h: 0.36 }),
      { dur: 4, from: v(-13, K + 3.4, -203), to: v(-14, K + 1.2, -201.6), look: v(-18, K - 0.6, -210), fov: 42 })),
  ],
  'violence.guy': [
    ...act(0, ...over<FilmShot>(say('dante', 'A shade he showed us on one side alone,', 12, 118),
      { dur: 3, from: off(P.guy, -3.6, -2, 2.4), to: off(P.guy, -4, -2.4, 1.4), look: off(P.guy, -6, -4.6, -5), fov: 42, cast: [cast('dante', off(P.guy, 0.6, 0, 0.8), face(P.guy, off(P.guy, -5, 0, -5)))] },
      looks('dante', off(P.guy, 0.6, 0, 0.8), face(off(P.guy, 0.6, 0, 0.8), off(P.guy, -6, -3, -5)), off(P.guy, -6, -0.6, -5), 28, 2.8, { ...FIRE }))),
    ...act(1, ...over<FilmShot>(say('nessus', 'He cleft asunder in God’s bosom The heart that still upon the Thames is honoured.', 12, 119, 120),
      { dur: 6, from: off(P.guy, -2.4, -4.1, -1.2), to: off(P.guy, -3, -4.2, -1.9), look: off(P.guy, -6, -4.6, -5), fov: 28 })),
  ],
  'violence.pier': [
    ...act(0, ...over<FilmShot>(say('dante', 'I heard on all sides lamentations uttered, And person none beheld I who might make them,', 13, 22, 23),
      { dur: 3.6, from: v(4, K + 1.3, -322.6), to: v(5, K + 1.6, -324.6), look: off(tree, -0.6, 2, 0), fov: 44, cast: [cast('dante', dTree, face(dTree, tree)), cast('virgil', vTree, face(vTree, tree))] },
      looks('dante', dTree, face(dTree, v(2, K + 2.4, -338)), v(2, K + 2.4, -338), -28, 3.4, { ...WOOD, then: [{ at: 0.55, eyes: v(12, K + 2.6, -340) }] }))),
    ...act(1, ...over<FilmShot>(say('dante', 'Then stretched I forth my hand a little forward, And plucked a branchlet off from a great thorn;', 13, 31, 32),
      { dur: 6, from: off(dTree, -1.8, 1.75, 1.3), to: off(dTree, -1.5, 1.7, 0.9), look: off(tree, -0.3, 1.6, 0.4), fov: 36, cast: [cast('dante', dTree, face(dTree, tree), 'reach'), cast('virgil', vTree, face(vTree, tree))] })),
    ...act(2, ...over<FilmShot>(say('pier', 'Why dost thou rend me? Hast thou no spirit of pity whatsoever? Men once we were, and now are changed to trees;', 13, 35, 37),
      { dur: 4, from: off(tree, 3.4, 1.2, 2.8), to: off(tree, 2.7, 1.35, 2.3), look: off(tree, 0, 1.9, 0.2), fov: 32 },
      looks('dante', dTree, face(dTree, off(tree, 0, 1.9, 0)), off(tree, 0, 1.9, 0), 30, 3.4, { ...GREY, h: 0.36, push: 0.14 }))),
    ...act(3, ...over<FilmShot>(say('virgil', 'But tell him who thou wast, so that by way Of some amends thy fame he may refresh', 13, 52, 53),
      looks('virgil', vTree, face(vTree, off(tree, 0, 1.9, 0)), off(tree, 0, 1.9, 0), -28, 3.4, { ...GREY }),
      { dur: 3.2, from: off(dTree, 1.9, 1.35, 2.6), to: off(dTree, 1.3, 1.5, 2.9), look: off(tree, -0.6, 1.2, 0.8), fov: 40, cast: [cast('dante', dTree, face(dTree, tree)), cast('virgil', vTree, face(vTree, tree))] })),
    ...act(4, ...over<FilmShot>(say('pier', 'I am the one who both keys had in keeping Of Frederick’s heart, and turned them to and fro So softly in unlocking and in locking,', 13, 58, 60),
      { dur: 4.6, from: off(tree, -3.6, 0.7, 2.4), to: off(tree, -3.2, 1.1, 2.9), look: off(tree, 0, 2.6, 0), fov: 40 },
      looks('dante', dTree, face(dTree, off(tree, 0, 1.9, 0)), off(tree, 0, 1.9, 0), -30, 3.4, { ...GREY, h: 0.35 }))),
    ...act(5, ...over<FilmShot>(say('pier', 'My spirit, in disdainful exultation, Thinking by dying to escape disdain, Made me unjust against myself, the just.', 13, 70, 72),
      { dur: 7.5, from: off(tree, -1.4, 1.3, 4.4), to: off(tree, -0.9, 1.35, 3.6), look: off(tree, 0, 2.1, 0), fov: 28 })),
    ...act(6, ...over<FilmShot>(say('pier', 'And to the world if one of you return, Let him my memory comfort, which is lying Still prostrate', 13, 76, 78),
      { dur: 4, from: off(tree, 3.8, 2.2, 4.8), to: off(tree, 4.4, 2.6, 5.8), look: off(tree, -0.6, 1.3, 1), fov: 40, cast: [cast('dante', dTree, face(dTree, tree)), cast('virgil', vTree, face(vTree, tree))] },
      looks('dante', dTree, face(dTree, off(tree, 0, 1.9, 0)), off(tree, 0, 1.9, 0), 30, 3.6, { ...GREY, h: 0.36, then: [{ at: 0.6, eyes: off(tree, 0, 0.8, 0.6) }] }))),
    ...act(7, ...over<FilmShot>(say('dante', 'Do thou again inquire Concerning what thou thinks’t will satisfy me; For I cannot, such pity is in my heart.', 13, 82, 84),
      looks('virgil', vTree, face(vTree, brow(dTree)), brow(dTree), 30, 2.6, { ...GREY }),
      looks('dante', dTree, face(dTree, brow(vTree)), brow(vTree), -32, 4, { ...WOOD, h: 0.37, push: 0.12, then: [{ at: 0.45, eyes: off(vTree, 0.2, 1.15, 0.4) }] }))),
  ],
  'violence.hounds': [
    ...act(0, ...over<FilmShot>(say('dante', 'When by a tumult we were overtaken,', 13, 111),
      { dur: 4, from: v(-5.4, K + 1.5, -345.4), to: v(-5.8, K + 1.45, -345.8), look: v(-14, K + 0.9, -353), fov: 46, cast: [cast('dante', dWood, face(dWood, v(-14, K, -354))), cast('virgil', vWood, face(vWood, v(-14, K, -354)))] })),
    ...act(1, ...over<FilmShot>(say('one who runs', 'Now help, Death, help!', 13, 118),
      { dur: 4, from: v(1, K + 0.55, -349.5), to: v(1.6, K + 0.6, -349.3), look: v(-8, K + 0.8, -354), fov: 46 })),
    ...act(2, ...over<FilmShot>(say('dante', 'Thereat my Escort took me by the hand,', 13, 130),
      { dur: 4.6, from: v(-9.6, K + 1.9, -345.9), to: v(-9.9, K + 1.7, -346), look: v(-6.8, K + 0.8, -350.6), fov: 38, cast: [cast('dante', dWood, face(dWood, v(6, K, -356)), 'weep'), cast('virgil', vWood, face(vWood, v(6, K, -356)), 'embrace')] })),
    ...act(3, ...over<FilmShot>(say('dante', 'And led me to the bush, that all in vain Was weeping from its bloody lacerations.', 13, 131, 132),
      { dur: 5, from: off(bush, 5.6, 1.5, 4.6), to: off(bush, 4.6, 1.2, 3.8), look: off(bush, 0, 0.7, 0), fov: 38 })),
    ...act(4, ...over<FilmShot>(say('the bush', 'O souls, that hither come To look upon the shameful massacre That has so rent away from me my leaves, Gather them up beneath the dismal bush;', 13, 139, 142),
      { dur: 4.4, from: off(bush, 2.6, 0.6, 2.4), to: off(bush, 2, 0.6, 2.1), look: off(bush, 0, 0.75, 0), fov: 34 },
      looks('dante', dWood, face(dWood, off(bush, 0, 0.8, 0)), off(bush, 0, 0.8, 0), 28, 4, { ...WOOD, h: 0.35 }))),
  ],
  'violence.leaves': [
    ...act(0, ...over<FilmShot>(say('dante', 'Because the charity of my native place Constrained me, gathered I the scattered leaves, And gave them back to him, who now was hoarse.', 14, 1, 3),
      { dur: 4.6, from: off(bush, 3.6, 1.6, 3.6), to: off(bush, 4.6, 2.1, 4.8), look: off(bush, 0.6, 0.6, 0.4), fov: 38, cast: [cast('dante', off(bush, 1.35, 0, 1.1), face(off(bush, 1.35, 0, 1.1), bush), 'kneel'), cast('virgil', off(bush, 3.1, 0, 0.6), face(off(bush, 3.1, 0, 0.6), bush))] },
      looks('dante', off(bush, 1.35, 0, 1.1), face(off(bush, 1.35, 0, 1.1), off(bush, 0, 0.7, 0)), off(bush, 0, 0.7, 0), 30, 4, { ...WOOD, h: 0.35 }))),
  ],
  'violence.brunetto': [
    ...act(0, ...over<FilmShot>(say('dante', 'By some one I was recognised, who seized My garment’s hem, and cried out, “What a marvel!”', 15, 23, 24),
      { dur: 4.4, from: v(-25.6, Y.sand + 2.3, -492.4), to: v(-25, Y.sand + 2.1, -493.2), look: v(-20.7, Y.sand + 1.7, -498.2), fov: 42, cast: [cast('dante', dDike, face(dDike, v(-22, 0, -502))), cast('virgil', vDike, 0), cast('brunetto', bru, face(bru, dDike), 'reach')] },
      looks('dante', dDike, face(dDike, brow(bru)), off(bru, -1.6, 2.6, 0), 30, 2.6, { ...FIRE }))),
    ...act(1, ...over<FilmShot>(say('dante', 'Are you here, Ser Brunetto?', 15, 30),
      { dur: 2.6, from: off(bru, -1.3, 1.6, 2.1), to: off(bru, -1, 1.55, 1.9), look: off(dDike, 0, 0.9, 0), fov: 40, cast: [cast('dante', dDike, face(dDike, bru), 'kneel'), cast('brunetto', bru, face(bru, dDike), 'reach'), cast('virgil', vDike, 0)] },
      looks('dante', dDike, face(dDike, brow(bru)), off(bru, -1.6, 2.6, 0), -30, 2.8, { ...BLAZE, h: 0.37, push: 0.12 }))),
    ...act(2, ...over<FilmShot>(say('brunetto', 'whoever of this herd A moment stops, lies then a hundred years, Nor fans himself when smiteth him the fire.', 15, 37, 39),
      { dur: 6.5, from: v(-27.4, Y.sand + 1, -508), to: v(-27.4, Y.sand + 1.1, -511), look: v(-20.8, Y.sand + 1.9, -500), lookTo: v(-20.8, Y.sand + 1.9, -503), fov: 42, cast: [cast('dante', off(dDike, 0, 0, -1), 0, 'stand', off(dDike, 0, 0, -4)), cast('brunetto', off(bru, 0, 0, -1), 0, 'stand', off(bru, 0, 0, -4)), cast('virgil', off(vDike, 0.6, 0, -1), 0, 'stand', off(vDike, 0.6, 0, -4))] })),
    ...act(3, ...over<FilmShot>(say('brunetto', 'If thou thy star do follow, Thou canst not fail thee of a glorious port,', 15, 55, 56),
      { dur: 3.6, from: v(-24.8, Y.sand + 2.4, -495.5), to: v(-24.8, Y.sand + 2.3, -497), look: v(-20.4, Y.sand + 1.9, -503), fov: 32, cast: [cast('dante', off(dDike, 0, 0, -4), 0, 'stand', off(dDike, 0, 0, -5.5)), cast('brunetto', off(bru, 0, 0, -4), -0.7, 'stand', off(bru, 0, 0, -5.5))] },
      looks('dante', DANTE, face(DANTE, brow(BRU)), HIS, 30, 3, { ...FIRE }))),
    // What Farinata began, his teacher finishes: Florence will drive him out (10.79-81, 15.61-64). He is shown taking it standing up.
    ...act(4, ...over<FilmShot>(say('brunetto', 'That ungrateful and malignant people, Which of old time from Fesole descended,', 15, 61, 62),
      { dur: 3.4, from: v(-25.6, Y.sand + 1.2, -506.6), to: v(-25.2, Y.sand + 1.3, -506), look: v(-20.6, Y.sand + 1.9, -503.2), fov: 34, cast: [cast('dante', off(dDike, 0, 0, -5.6), face(dDike, bru)), cast('brunetto', off(bru, 0, 0, -5.4), face(bru, dDike), 'point')] },
      looks('dante', DANTE, face(DANTE, brow(BRU)), HIS, -28, 3.4, { ...BLAZE, h: 0.35 }))),
    ...act(5, ...over<FilmShot>(say('brunetto', 'Will make itself, for thy good deeds, thy foe;', 15, 64),
      { dur: 4.4, from: v(-17.2, V + 1.7, -500.2), to: v(-17.5, V + 1.7, -500.6), look: v(-20.8, V + 0.4, -503), fov: 34, cast: [cast('dante', off(dDike, 0, 0, -5.6), face(dDike, bru)), cast('brunetto', off(bru, 0, 0, -5.4), face(bru, dDike))] })),
    ...act(6, ...over<FilmShot>(say('dante', 'Provided that my conscience do not chide me, For whatsoever Fortune I am ready.', 15, 92, 93),
      looks('dante', DANTE, face(DANTE, brow(BRU)), HIS, 30, 5.4, { ...FIRE, h: 0.38, push: 0.14 }))),
    ...act(7, ...over<FilmShot>(say('dante', 'For in my mind is fixed, and touches now My heart the dear and good paternal image', 15, 82, 83),
      { dur: 2.8, from: v(-25.8, Y.sand + 1.5, -507.4), to: v(-25.3, Y.sand + 1.5, -506.8), look: v(-20.2, Y.sand + 1.1, -502.6), fov: 46, cast: [cast('dante', off(dDike, 0, 0, -5.6), face(dDike, bru), 'kneel'), cast('brunetto', off(bru, 0, 0, -5.4), face(bru, dDike))] },
      looks('dante', DANTE, face(DANTE, brow(BRU)), HIS, -28, 3.2, { ...BLAZE, h: 0.36 }))),
    ...act(7, ...over<FilmShot>(say('dante', 'Of you, when in the world from hour to hour You taught me how a man becomes eternal;', 15, 84, 85),
      { dur: 5, from: v(-17.4, V + 2.1, -505.6), to: v(-17.7, V + 2, -505.2), look: v(-21, V - 0.7, -502.9), fov: 44, cast: [cast('dante', off(dDike, 0, 0, -5.6), face(dDike, bru), 'kneel'), cast('brunetto', off(bru, 0, 0, -5.4), face(bru, dDike))] })),
    ...act(7, ...over<FilmShot>(say('brunetto', 'A people comes with whom I may not be; Commended unto thee be my Tesoro, In which I still live, and no more I ask.', 15, 118, 120),
      { dur: 3.6, from: v(-24.5, Y.sand + 1.7, -500.5), to: v(-24.2, Y.sand + 1.7, -500.9), look: v(-20.5, Y.sand + 2.3, -503.6), fov: 32, cast: [cast('dante', off(dDike, 0, 0, -5.6), face(dDike, bru), 'kneel'), cast('brunetto', off(bru, 0, 0, -5.4), face(bru, dDike), 'reach')] },
      looks('dante', DANTE, face(DANTE, brow(BRU)), HIS, 30, 3.4, { ...FIRE, h: 0.36 }))),
    ...act(8, ...over<FilmShot>(say('dante', 'Then he turned round,', 15, 121),
      { dur: 4, from: v(-19, V + 3, -492), to: v(-19, V + 3.1, -492.6), look: v(-24, Y.sand + 1, -520), fov: 44, cast: [cast('dante', off(dDike, 0, 0, -5.6), 0), cast('brunetto', off(bru, -1, 0, -5.4), 0, 'stand', off(bru, -2.4, 0, -8))] })),
    ...act(9, ...over<FilmShot>(say('dante', 'and seemed to be among them The one who wins, and not the one who loses.', 15, 123, 124),
      { dur: 7.5, from: v(-30.5, Y.sand + 1, -497), to: v(-31, Y.sand + 1.3, -520), look: v(-25.5, Y.sand + 0.8, -501), lookTo: v(-25.5, Y.sand + 0.8, -523), fov: 54 })),
  ],
  'violence.wheel': [
    ...act(0, ...over<FilmShot>(say('dante', 'Formed of themselves a wheel, all three of them.', 16, 21),
      { dur: 4.6, from: off(P.wheel, -3, 7.5, 17), to: off(P.wheel, 2, 6.5, 16), look: off(P.wheel, 0, 0.8, 0), fov: 44, cast: wheelers })),
    ...act(1, ...over<FilmShot>(say('one of the three', 'Let the renown of us thy mind incline To tell us who thou art, who thus securely Thy living feet dost move along through Hell.', 16, 31, 33),
      { dur: 4.4, from: off(P.wheel, 1.5, 0.9, 2.2), to: off(P.wheel, 1.8, 0.95, 2.4), look: off(P.wheel, -8, 1, 1), lookTo: off(P.wheel, -6, 1, -6), fov: 46 },
      looks('dante', off(P.wheel, 0.4, 0, 0.2), face(off(P.wheel, 0.4, 0, 0.2), off(P.wheel, 6, 1.4, 5.4)), off(P.wheel, 6, 1.4, 5.4), 28, 3, { ...FIRE }))),
    ...act(2, ...over<FilmShot>(say('dante', 'I of your city am; and evermore Your labours and your honourable names I with affection have retraced and heard.', 16, 58, 60),
      looks('dante', off(P.wheel, 0.4, 0, 0.2), face(off(P.wheel, 0.4, 0, 0.2), off(P.wheel, 6, 1.4, 5.4)), off(P.wheel, 6, 1.4, 5.4), -28, 4, { ...FIRE, h: 0.37 }),
      { dur: 3.6, from: off(P.wheel, 3.6, 1.3, 3.4), to: off(P.wheel, 3.1, 1.4, 3.7), look: off(P.wheel, -0.2, 1.3, 0), fov: 34, cast: wheelers })),
  ],
  'violence.cord': [
    ...act(0, ...over<FilmShot>(say('dante', 'Now was I where was heard the reverberation Of water falling into the next round,', 16, 1, 2),
      { dur: 3.8, from: v(14, V + 7, -588), to: v(16, V + 5, -585.5), look: v(26.5, V + 0.6, -570), fov: 44, cast: [cast('dante', dVerge, 0), cast('virgil', vVerge, 0)] },
      looks('dante', dVerge, face(dVerge, v(27, V - 6, -590)), v(27, V - 6, -590), 28, 3, { ...DEEP }))),
    ...act(1, ...over<FilmShot>(say('dante', 'I had a cord around about me girt, And therewithal I whilom had designed To take the panther with the painted skin.', 16, 106, 108),
      { dur: 3.6, from: off(dVerge, -1.9, 1.5, 2.5), to: off(dVerge, -1.6, 1.45, 2.2), look: off(vVerge, -0.7, 1.1, 0), fov: 30, cast: [cast('dante', dVerge, face(dVerge, vVerge), 'reach'), cast('virgil', vVerge, face(vVerge, dVerge), 'reach')] },
      looks('dante', dVerge, face(dVerge, brow(vVerge)), brow(vVerge), 32, 3.4, { ...DEEP }))),
    ...act(2, ...over<FilmShot>(say('dante', 'And at a little distance from the verge, He cast it down into that deep abyss.', 16, 113, 114),
      { dur: 5, from: v(29.4, V + 3.4, -570.6), to: v(28.8, V + 3, -571.8), look: v(27, V - 0.5, -573.6), lookTo: v(27, V - 34, -580), fov: 48 })),
    ...act(3, ...over<FilmShot>(say('virgil', 'Soon there will upward come What I await; and what thy thought is dreaming Must soon reveal itself unto thy sight.', 16, 121, 123),
      { dur: 2.8, from: off(vVerge, 1.7, 1.75, 2.6), to: off(vVerge, 1.5, 1.65, 2.3), look: v(26.2, V + 0.2, -576), fov: 46, cast: [cast('dante', dVerge, 0), cast('virgil', vVerge, 0)] },
      looks('virgil', vVerge, face(vVerge, v(26.2, V - 3, -590)), v(26.2, V - 3, -590), -28, 3.8, { ...DEEP, power: 16, h: 0.35 }))),
    ...act(4, ...over<FilmShot>(say('dante', 'Athwart that dense and darksome atmosphere I saw a figure swimming upward come, Marvellous unto every steadfast heart,', 16, 130, 132),
      { dur: 5.6, from: v(24.4, V + 1.7, -571.2), to: v(25, V + 1.9, -571.6), look: v(30.4, V - 34, -604), lookTo: v(29, V - 6, -590), fov: 44, geryon: { p: v(31, V - 40, -608), to: v(29, V - 7, -590), yaw: 2.9, pitch: 0.75 } },
      { ...looks('dante', dVerge, face(dVerge, v(29, V - 6, -588)), v(29, V - 6, -588), 28, 2.8, { ...DEEP, h: 0.37, push: 0.14 }), geryon: { p: v(29.6, V - 14, -594), to: v(29, V - 7, -590), yaw: 2.9, pitch: 0.75 } })),
    ...act(5, ...over<FilmShot>(say('virgil', 'Behold the monster with the pointed tail, Who cleaves the hills, and breaketh walls and weapons, Behold him who infecteth all the world.', 17, 1, 3),
      { dur: 7, from: v(16.5, V + 1.2, -571.4), to: v(18, V + 2, -571.2), look: v(27, V - 2.4, -578), lookTo: v(27, V + 0.7, -576), fov: 44, cast: [cast('dante', dVerge, 0), cast('virgil', vVerge, 0, 'point')], geryon: { p: v(27.2, V - 3.4, -577.5), to: SHORE, yaw: Math.PI, pitch: 0.2, ease: true } })),
    ...act(6, ...over<FilmShot>(say('dante', 'The face was as the face of a just man, Its semblance outwardly was so benign,', 17, 10, 11),
      { dur: 5, from: v(29.2, V + 1.9, -567), to: v(28.7, V + 1.8, -567.6), look: v(27.2, V + 1, -571.6), fov: 32, geryon: { p: SHORE, yaw: Math.PI } })),
    ...act(7, ...over<FilmShot>(say('dante', 'And of a serpent all the trunk beside.', 17, 12),
      { dur: 6, from: v(30.4, V + 2.2, -569.4), to: v(34, V + 2.9, -574.5), look: v(27, V + 1, -572.4), lookTo: v(27, V - 0.4, -581), fov: 40, geryon: { p: SHORE, yaw: Math.PI } })),
    ...act(8, ...over<FilmShot>(say('dante', 'His tail was wholly quivering in the void, Contorting upwards the envenomed fork, That in the guise of scorpion armed its point.', 17, 25, 27),
      { dur: 6, from: v(33, V + 1.5, -604), to: v(31, V + 1, -605.4), look: v(22.6, V - 2.4, -595.5), fov: 42, geryon: { p: SHORE, yaw: Math.PI } })),
  ],
  'violence.usurers': [
    ...act(0, ...over<FilmShot>(say('dante', 'Not one of them I knew; but I perceived That from the neck of each there hung a pouch,', 17, 54, 55),
      { dur: 4, from: v(12.6, V + 1.5, -565.2), to: v(11.4, V + 1.4, -565.6), look: v(6.6, V + 0.6, -569.6), fov: 36, cast: [cast('dante', dPurse, face(dPurse, v(6, V, -569.4)))] },
      looks('dante', dPurse, face(dPurse, v(6.3, V + 0.6, -569.6)), v(6.3, V + 0.6, -569.6), 28, 3.2, { ...DEEP }))),
    ...act(1, ...over<FilmShot>(say('the usurer', 'What dost thou in this moat? Now get thee gone;', 17, 66, 67),
      { dur: 4.6, from: v(3.4, V + 0.9, -567.4), to: v(3.9, V + 1, -567.2), look: v(6.6, V + 0.9, -569), fov: 38, cast: [cast('dante', dPurse, face(dPurse, v(6, V, -569.4)))] })),
    ...act(2, ...over<FilmShot>(say('dante', 'Backward I turned me from those weary souls.', 17, 78),
      { dur: 4.6, from: v(9.6, V + 2.2, -563.4), to: v(10.6, V + 2.4, -563), look: v(9, V + 0.9, -568), fov: 42, cast: [cast('dante', dPurse, -1.6, 'stand', v(10.4, V, -566))] })),
  ],
  'violence.mount': [
    ridden({ dur: 6.5, from: off(moor, 8.6, 3, 7.4), to: off(moor, 7.6, 2.8, 7), look: off(moor, 0, 1.2, 1.8), fov: 44, line: say('virgil', 'Mount thou in front, for I will be midway, So that the tail may have no power to harm thee.', 17, 83, 84), geryon: { p: moor, yaw: Math.PI } }),
  ],
  'violence.flight': [
    ridden({ dur: 7.5, from: off(moor, -9, 1.2, -1), to: off(moor, -11, 0.4, -3), look: off(moor, 0, 0.8, -1), lookTo: off(moor, -0.5, 0.4, -9), fov: 44, line: say('virgil', 'Now, Geryon, bestir thyself; The circles large, and the descent be little; Think of the novel burden which thou hast.', 17, 97, 99), geryon: { p: moor, to: off(moor, -0.6, -1, -10), yaw: Math.PI, ease: false } }),
    ridden({ dur: 8, from: off(G2.p, 4.5, 4.2, 2.5), to: off(G2.to!, 4, 3.6, 3), look: off(G2.p, 0, 0, 0), lookTo: off(G2.to!, -1, -1.6, -1), fov: 50, line: say('dante', 'when I perceived myself On all sides in the air, and saw extinguished The sight of everything but of the monster.', 17, 112, 114), geryon: G2 }),
  ],
  'violence.landed': [
    ...act(0, ...over<FilmShot>(say('dante', 'Even thus did Geryon place us on the bottom, Close to the bases of the rough-hewn rock,', 17, 133, 134),
      { dur: 5.4, from: off(P.land, -9, 1.1, 5), to: off(P.land, -8, 1.3, 5), look: off(P.land, 1, 1.4, -0.5), fov: 46, cast: [cast('dante', off(P.land, -2.6, 0, 1), 1.2), cast('virgil', off(P.land, -3.6, 0, 0), 1.2)], geryon: { p: off(P.land, 2.6, 1.3, 0), yaw: 0.5 } })),
    ...act(1, ...over<FilmShot>(say('dante', 'He sped away as arrow from the string.', 17, 136),
      { dur: 5, from: off(P.land, -4.4, 1.5, 3.4), to: off(P.land, -4.2, 1.4, 3.2), look: off(P.land, 1, 6, -6), lookTo: off(P.land, -4, 92, -8), fov: 56, cast: [cast('dante', off(P.land, -2.6, 0, 1), 0.3), cast('virgil', off(P.land, -3.6, 0, 0), 0.3)], geryon: { p: off(P.land, 1, 6, -6), to: off(P.land, -4, 92, -8), yaw: 0.4, pitch: 1.35 } })),
  ],
};
