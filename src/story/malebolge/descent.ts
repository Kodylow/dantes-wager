import type { Line, Scene, Shot } from '../types.ts';
import { v } from '../../sim/math.ts';
import { brow, cutIn } from '../frame.ts';
import { at, FLAME } from './faces.ts';
import { dikeTop, ditch, SHIFT } from '../../levels/malebolge/layout.ts';

/** Scenes on the road: arrival, the rebuke, the Malebranche, the friars, the lonely flame, the shame. */
const V = 'virgil', D = 'dante', N = D;                             // he tells it himself, as everywhere else
const q = (who: string, c: number, a: number, b: number, text: string): Line => ({ who, text, ref: [c, a, b] });
const S = Math.PI;                                                   // facing +Z, back the way they came
const y5 = dikeTop(5), y6 = ditch(6).floor;

const arrival: Shot[] = cutIn([
  { dur: 7, from: v(-14, 44, 38), to: v(-6, 30, 24), look: v(0, -20, -120), lookTo: v(0, -14, -90), fov: 50, line: q(N, 18, 1, 3, 'There is a place in Hell called Malebolge, wholly of stone and of an iron colour,') },
  { dur: 6.5, from: v(16, 9, 10), to: v(8, 5, 6), look: v(0, -12, -80), fov: 40, line: q(N, 18, 4, 5, 'Right in the middle of the field malign there yawns a well exceeding wide and deep') },
  { dur: 6.5, from: v(5, 1.1, 38), to: v(4, 1.6, 36.5), look: v(-0.5, 1.7, 26), fov: 36, line: q(N, 18, 19, 21, 'Within this place, down shaken from the back of Geryon, we found us'), cast: [{ who: V, p: v(-1.4, 0, 28), yaw: 0, to: v(-1.6, 0, 25) }, { who: D, p: v(0.4, 0, 31.5), yaw: 0, to: v(0.2, 0, 29) }] },
], {
    0: { own: { dur: 6 } },
    1: { own: { dur: 5 } },
    2: { own: { dur: 4 }, then: [at('dante', v(0.2, 0, 29), v(-1, -3, -40), 28, 3.2, { h: 0.35 })] },
  });

const px = -20 + SHIFT[4], py = -12, pz = -147.6;                    // the smooth slab in the fourth ditch: "a peak of the hard crag"
const pity: Shot[] = cutIn([
  { dur: 7, from: v(px + 9, py - 8, pz - 4), to: v(px + 6, py - 9.5, pz - 7), look: v(px + 22, ditch(4).floor + 1, pz - 8), fov: 38, line: q(N, 20, 7, 9, 'And people saw I through the circular valley, silent and weeping') },
  { dur: 6.5, from: v(px + 4.4, py + 1.5, pz + 5.4), to: v(px + 3.4, py + 1.4, pz + 4.6), look: v(px + 0.9, py + 1.1, pz + 1), fov: 34, line: q(D, 20, 25, 26, 'Truly I wept, leaning upon a peak of the hard crag'), cast: [{ who: D, p: v(px + 0.9, py, pz + 0.95), yaw: 0, pose: 'weep' }, { who: V, p: v(px - 2.2, py - 0.4, pz + 3.4), yaw: -0.8 }] },
  { dur: 5, from: v(px - 1.2, py + 2.1, pz + 6.2), to: v(px - 0.9, py + 2, pz + 5.6), look: v(px + 0.3, py + 1.5, pz + 1.5), fov: 38, line: q(V, 20, 27, 27, 'Art thou, too, of the other fools?'), cast: [{ who: D, p: v(px + 0.9, py, pz + 0.95), yaw: 0, pose: 'weep' }, { who: V, p: v(px - 0.8, py - 0.4, pz + 3.1), yaw: -0.7 }] },
  { dur: 8, from: v(px + 4.8, py + 1, pz + 6.4), to: v(px + 4.2, py + 1, pz + 5.8), look: v(px, py + 1.1, pz + 2), fov: 38, line: q(V, 20, 28, 28, 'Here pity lives when it is wholly dead'), cast: [{ who: D, p: v(px + 0.9, py, pz + 0.95), yaw: S, pose: 'stand' }, { who: V, p: v(px - 0.8, py - 0.4, pz + 3.1), yaw: -0.7, pose: 'point' }] },
  { dur: 4, from: v(px + 1.6, py + 1.9, pz + 4.6), look: v(px + 20, ditch(4).floor + 1, pz - 9), lookTo: v(px + 24, ditch(4).floor + 5, pz - 8), fov: 40, line: q(V, 20, 31, 31, 'Lift up, lift up thy head') },
], {
    0: { own: { dur: 5 } },
    1: { own: { dur: 5 } },
    2: { first: [at('virgil', v(px - 0.8, py - 0.4, pz + 3.1), brow(v(px + 0.9, py, pz + 0.95)), -32, 2.8, { power: 20 })], own: { dur: 2.8 } },
    3: { first: [at('virgil', v(px - 0.8, py - 0.4, pz + 3.1), brow(v(px + 0.9, py, pz + 0.95)), -28, 3, { h: 0.36, push: 0.14, power: 20 })], own: { dur: 2.6 }, then: [at('dante', v(px + 0.9, py, pz + 0.95), brow(v(px - 0.8, py - 0.4, pz + 3.1)), 32, 3)] },
    4: { first: [at('dante', v(px + 0.9, py, pz + 0.95), v(px + 12, py + 1.4, pz - 6), -28, 2.8, { h: 0.35 })] },
  });

/** The company, for the ear. */
const TEN = v(-6, y5 + 1.5, -219);
const malacoda: Shot[] = cutIn([
  { dur: 5, from: v(-3.2, -11.7, -197), to: v(-3.4, -12.2, -198), look: v(-6.2, -18, -210.5), fov: 40, line: q(V, 21, 23, 23, 'Beware, beware!'), cast: [{ who: V, p: v(-6, y5, -213.6), yaw: 0 }, { who: D, p: v(-7.2, -17.6, -205.4), yaw: 0, pose: 'kneel' }] },
  { dur: 5.5, from: v(-4.4, y5 + 2, -209.6), to: v(-4.8, y5 + 1.7, -211), look: v(-6.4, y5 + 2.6, -219), fov: 54, line: q(N, 21, 70, 71, 'They issued from beneath the little bridge, and turned against him all their grappling-irons'), cast: [{ who: V, p: v(-6, y5, -214), yaw: 0 }], film: { hand: 2, focus: TEN, beats: [
    // Up from under the arch in ones and twos, and then every hook at once (props/malebolge/east-flock.ts).
    { at: 0.03, shake: 0.5, secs: 0.8, burst: [{ p: v(-6, y5 - 1.5, -221.5), what: 'smoke', size: 7, n: 16, wide: 14, deep: 1, up: true }, { p: v(-6, y5 - 1.5, -221.5), what: 'embers', size: 9, n: 90, wide: 15, deep: 2 }], sound: [{ name: 'wing', p: TEN, db: 5 }, { name: 'g_jeer', p: TEN, db: 4 }] },
    ...[0.26, 0.34, 0.42, 0.5].map((at, i) => ({ at, shake: 0.55, secs: 0.6, burst: { p: v(-13 + i * 4.6, y5, -219), what: 'dust' as const, size: 2.6, n: 12, wide: 3, deep: 1 }, sound: [{ name: 'land_crush', p: TEN, db: 0 }, { name: 'wing', p: TEN, db: 1 }] })),
    { at: 0.62, shake: 1.2, secs: 1.2, slow: [0.3, 0.6], burst: { p: v(-6, y5 + 1.6, -216.6), what: 'sparks', size: 3, n: 70, wide: 4, deep: 0.6 }, sound: [{ name: 'g_steel', p: TEN, db: 6 }, { name: 'clang', p: TEN, db: 4, after: 0.06 }, { name: 'g_roar', p: TEN, db: 3 }] },
  ] } },
  { dur: 5, from: v(-3.6, y5 + 1.7, -211.6), to: v(-4, y5 + 1.7, -212.2), look: v(-6.6, y5 + 1.9, -219), fov: 36, line: q(V, 21, 72, 72, 'Be none of you malignant!'), cast: [{ who: V, p: v(-6, y5, -214.4), yaw: 0, pose: 'point' }] },
  { dur: 7, from: v(-11, y5 + 1.4, -214.5), to: v(-10.4, y5 + 1.4, -215), look: v(-6.2, y5 + 2, -219.4), fov: 38, line: q('malacoda', 21, 106, 108, 'You can no farther go forward upon this crag, because is lying all shattered, at the bottom, the sixth arch.'), cast: [{ who: V, p: v(-6, y5, -214.4), yaw: 0 }] },
  { dur: 6, from: v(4, y5 + 3.6, -211), to: v(2, y5 + 3.2, -212), look: v(-14, y5 + 1.2, -220), fov: 42, line: q('malacoda', 21, 125, 126, 'Let these be safe as far as the next crag, that all unbroken passes o’er the dens.'), cast: [{ who: V, p: v(-6, y5, -214.4), yaw: 0 }, { who: D, p: v(-5, y5, -213.2), yaw: 0 }] },
  { dur: 6, from: v(-5.8, y5 + 1.9, -211.4), to: v(-5.6, y5 + 1.8, -212), look: v(-8.5, y5 + 1.9, -219.4), fov: 32, line: q(D, 21, 131, 132, 'Dost thou not see that they do gnash their teeth, and with their brows are threatening woe to us?'), cast: [{ who: V, p: v(-6.8, y5, -214.4), yaw: 0 }, { who: D, p: v(-5.2, y5, -213.6), yaw: 0 }] },
  { dur: 4.5, from: v(-14, y5 + 1.4, -214.5), look: v(-24, y5 + 1.4, -219), lookTo: v(-40, y5 + 1.4, -219), fov: 40, line: q(V, 21, 133, 134, 'I will not have thee fear; let them gnash on') },
], {
    0: { own: { dur: 4 } },
    2: { first: [at('virgil', v(-6, y5, -214.4), v(-6.4, y5 + 2.6, -219), 28, 2.6)], own: { dur: 3 } },
    4: { own: { dur: 4 }, then: [at('dante', v(-5, y5, -213.2), v(-9, y5 + 2.4, -219), 28, 3)] },
    5: { first: [at('dante', v(-5.2, y5, -213.6), v(-9, y5 + 2.4, -219), -28, 3.2, { h: 0.36 })], own: { dur: 4 } },
    6: { first: [at('virgil', v(-6.8, y5, -214.4), brow(v(-5.2, y5, -213.6)), 32, 2.6, { power: 40 })], own: { dur: 3 } },
  });

const rim: Shot[] = cutIn([
  { dur: 6, from: v(-293.4, y6 + 1.9, -237.6), to: v(-292.8, y6 + 1.6, -237.2), look: v(-290, y6 + 1.7, -234.6), fov: 38, line: q(N, 23, 37, 40, 'My Leader on a sudden seized me up, even as a mother'), cast: [{ who: V, p: v(-290, y6, -234.4), yaw: 0, pose: 'embrace' }, { who: D, p: v(-290.1, y6 - 0.1, -234.95), yaw: S, pose: 'embrace' }] },
  { dur: 6, from: v(-287.6, y6 + 3.4, -238), to: v(-287.8, y6 + 2.8, -237.6), look: v(-290, y6 + 1, -234.7), fov: 42, line: q(N, 23, 50, 51, 'Bearing me with him on his breast away, as his own son, and not as a companion.'), cast: [{ who: V, p: v(-290, y6, -234.4), yaw: 0, pose: 'embrace' }, { who: D, p: v(-290.1, y6 - 0.1, -234.95), yaw: S, pose: 'kneel' }] },
  { dur: 6.5, from: v(-288, y6 + 0.7, -243), to: v(-288, y6 + 0.7, -244), look: v(-291, y5 + 1.5, -226), fov: 40, line: q(N, 23, 57, 57, 'The power of thence departing took from all.') },
], {
    0: { own: { dur: 5 } },
    1: { own: { dur: 5 } },
    2: { own: { dur: 5 } },
  });

const friars: Shot[] = cutIn([
  { dur: 6, from: v(-307, y6 + 1.1, -237), to: v(-308.5, y6 + 1.3, -238), look: v(-318, y6 + 1.6, -247), fov: 40, line: q(N, 23, 58, 60, 'A painted people there below we found, who went about with footsteps very slow') },
  { dur: 6, from: v(-311, y6 + 0.6, -245.6), to: v(-311.4, y6 + 0.7, -245), look: v(-315, y6 + 1.6, -240), fov: 38, line: q('catalano', 23, 100, 102, 'These orange cloaks are made of lead so heavy, that the weights cause in this way their balances to creak.') },
  { dur: 6, from: v(-318, y6 + 1.6, -238.6), look: v(-326, y6 + 3, -246), lookTo: v(-331, y6 + 9, -252), fov: 44, line: q('catalano', 23, 137, 138, 'You will be able to mount up the ruin, that sidelong slopes and at the bottom rises.') },
  { dur: 6, from: v(-310.5, y6 + 1.6, -237.6), to: v(-311, y6 + 1.6, -238), look: v(-314, y6 + 1.5, -241.6), fov: 34, line: q(V, 23, 140, 141, 'The business badly he recounted who grapples with his hook the sinners yonder.'), cast: [{ who: V, p: v(-313.6, y6, -241), yaw: 0.9 }, { who: D, p: v(-312, y6, -241.6), yaw: 0.6 }] },
  { dur: 6, from: v(-310.2, y6 + 0.8, -245.4), to: v(-310.6, y6 + 0.85, -244.9), look: v(-316, y6 + 1.6, -240.4), fov: 30, line: q('catalano', 23, 142, 144, 'Many of the Devil’s vices once heard I at Bologna, and among them, that he’s a liar and the father of lies.') },
], {
    1: { own: { dur: 5 } },
    3: { first: [at('virgil', v(-313.6, y6, -241), v(-311, y6 + 1.7, -242.6), 30, 3, { power: 24 })], own: { dur: 3.4 } },
    4: { own: { dur: 5 }, then: [at('dante', v(-312, y6, -241.6), v(-316, y6 + 1.7, -240), 28, 4)] },
  });

const gx = -329.4, gy = dikeTop(7) + 24, gz = -329;
const guido: Shot[] = cutIn([
  { dur: 6, from: v(gx + 9, gy + 3, gz + 8), to: v(gx + 7, gy + 2.4, gz + 6), look: v(gx, gy + 1.4, gz), fov: 40, line: q('guido', 27, 61, 63, 'If I believed that my reply were made to one who to the world would e’er return'), cast: [{ who: D, p: v(gx - 1.3, gy, gz + 2), yaw: -0.55, pose: 'stand' }] },
  { dur: 7, from: v(gx + 3.4, gy + 0.6, gz + 4), to: v(gx + 3, gy + 0.7, gz + 3.4), look: v(gx, gy + 1.5, gz), fov: 34, line: q('guido', 27, 64, 66, 'never from this depth did any one return, if I hear true'), cast: [{ who: D, p: v(gx - 1.3, gy, gz + 2), yaw: -0.55, pose: 'stand' }] },
  { dur: 6.5, from: v(gx + 12, gy + 5, gz + 15), to: v(gx + 16, gy + 8, gz + 20), look: v(gx, gy + 1, gz), fov: 46, film: { focus: v(gx, gy + 1.4, gz) }, line: { who: N, text: 'He told me, because he was sure that I would never get out.', ours: true } },
], {
    0: { own: { dur: 4 }, then: [at('dante', v(gx - 1.3, gy, gz + 2), v(gx, gy + 1.5, gz), 28, 3, { ...FLAME, power: 36 })] },
    1: { own: { dur: 6 } },
    2: { first: [at('dante', v(gx - 1.3, gy, gz + 2), v(gx, gy + 1.5, gz), -28, 3.2, { ...FLAME, h: 0.36, power: 36 })], own: { dur: 3.4 } },
  });

const ax = -286 + SHIFT[10], ay = ditch(10).floor, az = -414;
const shame: Shot[] = cutIn([
  { dur: 7, from: v(ax + 4.9, ay + 1.5, az + 2.7), to: v(ax + 4.4, ay + 1.4, az + 2.1), look: v(ax + 0.2, ay + 0.8, az - 0.4), fov: 38, film: { focus: v(ax + 0.2, ay + 0.8, az - 0.4) }, line: q('adam', 30, 60, 63, 'Behold, and be attentive unto the misery of Master Adam; I had while living much of what I wished, and now, alas! a drop of water crave.'), cast: [{ who: D, p: v(ax + 2.4, ay, az + 1.6), yaw: 0.95 }] },
  { dur: 7, from: v(ax + 2.2, ay + 1, az - 3), to: v(ax + 1.7, ay + 1.3, az - 2.4), look: v(ax, ay + 1, az - 0.3), fov: 36, film: { focus: v(ax, ay + 1, az - 0.3) }, line: q('adam', 30, 64, 67, 'The rivulets, that from the verdant hills of Cassentin descend down into Arno, making their channels to be cold and moist, ever before me stand') },
  { dur: 5, from: v(ax + 4.7, ay + 1.85, az + 1.7), to: v(ax + 4.4, ay + 1.8, az + 1.5), look: v(ax + 0.2, ay + 0.75, az - 0.5), fov: 38, line: q('adam', 30, 118, 118, 'Remember, perjurer, about the horse'), cast: [{ who: D, p: v(ax + 2.4, ay, az + 1.6), yaw: 0.95 }] },
  { dur: 5, from: v(ax + 5, ay + 1.3, az - 2), look: v(ax + 0.4, ay + 1, az - 0.4), fov: 36, line: q('sinon', 30, 121, 122, 'Rueful to thee the thirst be wherewith cracks thy tongue'), cast: [{ who: D, p: v(ax + 2.4, ay, az + 1.6), yaw: 0.95 }] },
  { dur: 5, from: v(ax + 0.8, ay + 1.5, az + 1), look: v(ax + 5, ay + 1.7, az + 3.4), fov: 36, line: q(V, 30, 131, 132, 'Now just look, for little wants it that I quarrel with thee.'), cast: [{ who: D, p: v(ax + 2.8, ay, az + 2.6), yaw: S + 0.9, pose: 'weep' }, { who: V, p: v(ax + 5, ay, az + 3.6), yaw: 0.9 }] },
  { dur: 6, from: v(ax + 2.2, ay + 1.9, az + 9), to: v(ax + 2.4, ay + 2.4, az + 11), look: v(ax + 2.4, ay + 1.2, az + 1.5), fov: 38, line: q(V, 30, 148, 148, 'For a base wish it is to wish to hear it.'), cast: [{ who: D, p: v(ax + 2.8, ay, az + 2.6), yaw: S + 0.9, pose: 'weep' }, { who: V, p: v(ax + 5, ay, az + 3.6), yaw: 0.9 }] },
], {
    0: { own: { dur: 6 }, then: [at('dante', v(ax + 2.4, ay, az + 1.6), v(ax, ay + 1.35, az - 0.4), -28, 3.6), { dur: 5, from: v(ax + 2.9, ay + 0.8, az - 2.4), to: v(ax + 2.4, ay + 0.9, az - 2), look: v(ax, ay + 0.9, az - 0.3), fov: 34 }] },
    1: { own: { dur: 7 }, then: [at('dante', v(ax + 2.4, ay, az + 1.6), v(ax, ay + 1.35, az - 0.4), 28, 3.6, { h: 0.36 })] },
    4: { first: [at('virgil', v(ax + 5, ay, az + 3.6), brow(v(ax + 2.8, ay, az + 2.6)), 30, 3)], own: { dur: 2.6 } },
    5: { first: [at('virgil', v(ax + 5, ay, az + 3.6), brow(v(ax + 2.8, ay, az + 2.6)), -28, 3, { h: 0.36, push: 0.14 })], own: { dur: 3 } },
  });

// The hard secret, under the false coins. He is seen only from behind, against the light of the well.
const kx = -279, ky = ditch(10).floor - 9.5, kz = -405.4, seated: Shot['cast'] = [{ who: 'capocchio', p: v(kx, ky, kz), yaw: S - 0.3, pose: 'weep' }, { who: D, p: v(kx + 1.6, ky, kz - 2.6), yaw: S - 0.5 }];
const capocchio: Shot[] = cutIn([
  { dur: 6, from: v(kx - 3.4, ky + 1.5, kz - 4.4), to: v(kx - 2.6, ky + 1.4, kz - 4), look: v(kx + 0.6, ky + 1, kz - 0.6), fov: 40, line: q('capocchio', 29, 133, 135, 'make sharp thine eye tow’rds me, so that my face well answer thee'), cast: seated },
  { dur: 7, from: v(kx + 1.2, ky + 1.7, kz + 1.6), to: v(kx + 0.9, ky + 1.8, kz + 1.9), look: v(kx - 0.2, ky + 0.8, kz - 4), fov: 38, line: q('capocchio', 29, 136, 137, 'And thou shalt see I am Capocchio’s shade, who metals falsified by alchemy;'), cast: seated },
  { dur: 6.5, from: v(kx - 2.4, ky + 0.9, kz - 5), to: v(kx - 2.8, ky + 1.2, kz - 5.4), look: v(kx + 0.7, ky + 1.1, kz - 0.6), fov: 38, film: { focus: 'capocchio' }, line: { who: N, text: 'I let a false thing take me, and it brought me to a man who admits what he is.', ours: true }, cast: seated },
], {
    0: { own: { dur: 4 }, then: [at('dante', v(kx + 1.6, ky, kz - 2.6), v(kx, ky + 1.35, kz), -28, 3)] },
    1: { own: { dur: 5.6 } },
    2: { first: [at('dante', v(kx + 1.6, ky, kz - 2.6), v(kx, ky + 1.35, kz), 28, 3.2, { h: 0.36 })], own: { dur: 3.6 } },
  });

/** One rebuke, four ways in: it remembers what the player told Francesca (lust-francesca), or that nobody asked. */
const echo: Shot = { dur: 6, from: v(px + 2.6, py + 1.9, pz + 3.4), to: v(px + 2, py + 1.8, pz + 2.6), look: v(px + 0.9, py + 1.2, pz + 0.6), fov: 32, line: q(D, 5, 116, 117, 'Thine agonies, Francesca, sad and compassionate to weeping make me.'), cast: [{ who: D, p: v(px + 0.9, py, pz + 0.95), yaw: 0, pose: 'weep' }] };
const pities: Scene[] = ([['', 'Will you weep for them?'], ['-same', 'You told Francesca you would have done as they did. And here?'], ['-weep', 'You told Francesca that no one should weep like this. Will you weep for these?'], ['-more', 'You asked Francesca to go on. Would you hear all of these out too?']] as const).map(([id, prompt]) => ({
  id: 'malebolge-pity' + id, canto: 'XX', shots: id ? [pity[0], echo, ...pity.slice(1)] : pity,
  teach: { point: 'Virgil rebukes the tears that earlier circles drew from Dante. Pity for the damned can set the will against justice, and here it is refused.', source: 'Inferno 20.25-30; 5.116-117. Reading of the arc from pity to sight: docs/research/ascend-sin-essays.md, on Francesca' },
  choice: { prompt, options: [
    { id: 'lift', text: 'Lift up your head', ire: 45, note: 'You look at what you had been weeping over, and you see it plainly.' },
    { id: 'weep', text: 'Weep still', ire: 10, note: 'He does not ask again. He waits until you have finished.' } ] },
}));

export const descent: Scene[] = [
  { id: 'malebolge-arrival', canto: 'XVIII', teach: { point: 'Fraud has a whole city built for it: ten ditches, each for a different way of using a mind against another.', source: 'Inferno 18.1-18; 11.52-60' }, shots: arrival },
  ...pities,
  { id: 'malebolge-malacoda', canto: 'XXI', teach: { point: 'The best lie is mostly true. The sixth arch is broken, just as Malacoda says; there is no other whole one, and that he leaves out.', source: 'Inferno 21.106-126, exposed at 23.133-141' }, shots: malacoda },
  { id: 'malebolge-rim', canto: 'XXIII', teach: { point: 'Reason has argued and commanded until now. Here it simply loves: Virgil carries Dante as a mother carries her child out of a fire.', source: 'Inferno 23.37-57' }, shots: rim },
  { id: 'malebolge-friars', canto: 'XXIII', teach: { point: 'Hypocrisy is gold outside and lead within. It takes a hypocrite to explain to Virgil that devils lie.', source: 'Inferno 23.58-67, 23.139-144' }, shots: friars },
  { id: 'malebolge-capocchio', canto: 'XXIX', teach: { point: 'The alchemist copied nature well enough to deceive. He asks to be looked at closely, which is the one thing a counterfeit cannot survive.', source: 'Inferno 29.133-139' }, shots: capocchio },
  { id: 'malebolge-guido', canto: 'XXVII', teach: { point: 'Guido tells the truth only because he thinks it can never cost him anything.', source: 'Inferno 27.61-66' }, shots: guido },
  { id: 'malebolge-shame', canto: 'XXX', teach: { point: 'Watching the wicked insult each other is a pleasure too, and a low one. Virgil is angrier here than anywhere.', source: 'Inferno 30.130-148. "Angrier than anywhere" is our reading' }, shots: shame },
];
