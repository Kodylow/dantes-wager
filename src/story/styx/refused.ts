import { SEA, WEST } from '../../levels/styx.ts';
import type { V3 } from '../../sim/types.ts';
import { brow, cutIn, looks } from '../frame.ts';
import type { Act, Cast, Line, Shot } from '../types.ts';

/** Laid out as the gate was first drawn, then moved to where it stands. */
const p = (x: number, y: number, z: number): V3 => ({ x: x - WEST, y, z: z - SEA });
const D = 'Dante', V = 'Virgil', F = 'the fallen', N = 0, S = Math.PI;
const say = (who: string, a: number, b: number, text: string, plain: string): Line => ({ who, text, ref: [8, a, b], plain });
type At = [number, number];
const son = (q: At, yaw: number, o: Partial<Cast> = {}): Cast => ({ who: 'dante', p: p(q[0], 3, q[1]), yaw, ...o }), sage = (q: At, yaw: number, o: Partial<Cast> = {}): Cast => ({ who: 'virgil', p: p(q[0], 3, q[1]), yaw, ...o });
const go = (at: number, by: number, q: At, yaw?: number): Act => ({ at, by, to: p(q[0], 3, q[1]), yaw });
const glow = (x: number, y: number, z: number, power = 4, colour = 0xffc49a) => ({ at: 0, glow: { p: p(x, y, z), colour, power, radius: 6, secs: 40 } });
/** The two before the gate; where he takes him by the sleeve; where Virgil speaks with them, and where he stops when he has come back. */
const D0: At = [-85.3, -297], V0: At = [-83.5, -297.6], HELD: At = [-84.3, -299], V1: At = [-83.55, -299.4], DOOR: At = [-84, -322.6], BACK: At = [-84.1, -302.2];
const SLEEVE = p(-83.86, 4.16, -299.36), WALL = p(-84, 26, -321), EAST = -1.35, THEM = p(-84, 5.6, -321), FLOOR = p(-84.4, 3, -304);

/** What the gate and those on it do in these shots is moved by src/render/props/styx/host.ts and dis.ts. `COME`: they stand in the gate. `PARLEY`: he speaks with them. `FROM`: the shots taken from up among them. `SHUT`: the shot in which it is slammed, and how many seconds into it. */
export const COME = 2, PARLEY = 9, FROM = [1, 14], SHUT = { shot: 10, at: 0.9 };
const whole: Shot[] = [
  { dur: 8, from: p(-81.6, 4.2, -285.4), to: p(-82.2, 4.4, -288.4), look: p(-84, 8.4, -322), fov: 58, cast: [son([-85.3, -291], N, { eyes: WALL, then: [go(0, 0.85, D0, N)] }), sage([-83.5, -291.8], N, { eyes: WALL, then: [go(0, 0.82, V0, N), { at: 0.5, eyes: 'dante' }, { at: 0.86, eyes: WALL }] })], line: say(V, 67, 68, 'Even now, my Son,\nThe city draweth near whose name is Dis,', 'Now, my son, we are close to the city whose name is Dis.'), film: { hand: 1.2 } },
  // More than a thousand, rained down out of Heaven. From up there the two of them are nothing.
  { dur: 7, from: p(-62, 27, -317.4), to: p(-63.4, 26.6, -317.2), look: p(-84, 10, -309), fov: 47, cast: [son(D0, N, { eyes: WALL }), sage(V0, N, { eyes: WALL })], line: say(F, 84, 85, 'Who is this that without death\nGoes through the kingdom of the people dead?', 'Who is this? Who walks through the kingdom of the dead without dying?'), film: { focus: p(-73, 23.6, -320.4), soft: 0.3, exact: true, beats: [{ at: 0.05, sound: { name: 'g_growl', p: p(-80, 33, -321), db: 0, rate: 0.7 } }] } },
  { dur: 7, from: p(-87.4, 4.9, -293.4), to: p(-87, 4.9, -294.4), look: p(-84, 5.6, -322), fov: 40, cast: [son(D0, N, { eyes: THEM }), sage(V0, N, { eyes: THEM })], line: say(F, 89, 90, 'Come thou alone, and he begone\nWho has so boldly entered these dominions.', 'You, come. Alone. Let him go away, who was so bold to walk in here.'), film: { focus: THEM, soft: 0.4, beats: [{ at: 0.08, shake: 0.3, secs: 0.8, sound: { name: 'g_step', p: THEM, db: 2 } }, { at: 0.2, sound: { name: 'g_step', p: THEM, db: 0 } }] } },
  // It takes Dante a moment. Then he looks at Virgil, and Virgil is looking at the gate.
  { dur: 7, from: p(-84.5, 4.6, -301.8), to: p(-84.45, 4.6, -301.5), look: p(-84.45, 4.45, -297.4), fov: 29, cast: [son(D0, N, { eyes: THEM, then: [{ at: 0.56, eyes: 'virgil' }] }), sage(V0, N, { eyes: THEM })], line: say(F, 91, 92, 'Let him return alone by his mad road;\nTry, if he can;', 'Let him find his own way back along his mad road, if he can. You stay here.'), film: { focus: 'dante', hand: 0.6, beats: [glow(-84.4, 5.4, -300.6)] } },
  { dur: 7.5, from: p(-85.3, 4.55, -302.6), to: p(-85.1, 4.55, -302.2), look: p(-84.1, 4.4, -299.2), fov: 27, cast: [son([-85, -297.8], EAST, { eyes: 'virgil', then: [go(0, 0.22, HELD, EAST), { at: 0.14, hand: SLEEVE }] }), sage([-83.5, -298.4], N, { eyes: THEM, then: [go(0, 0.2, V1, N), { at: 0.42, eyes: 'dante' }] })], line: say(D, 97, 98, 'O my dear Guide, who more than seven times\nHast rendered me security,', 'My dear guide! More than seven times you have made me safe.'), film: { focus: 'dante', hand: 0.8, beats: [glow(-85, 5.3, -301.4), { at: 0.2, sound: { name: 'cloak', p: SLEEVE, db: 4 } }] } },
  { dur: 7.5, from: p(-83.15, 4.7, -301.5), to: p(-83.2, 4.68, -301.3), look: p(-84.2, 4.38, -299), fov: 32, cast: [son(HELD, EAST, { eyes: 'virgil', hand: SLEEVE }), sage(V1, N, { eyes: 'dante' })], line: say(D, 100, 102, 'thus undone;\nAnd if the going farther be denied us,\nLet us retrace our steps together swiftly.', 'Do not leave me like this. If we may not go on, let us go back. Together. Quickly.'), film: { focus: 'dante', hand: 0.8, beats: [glow(-83, 5.3, -301)] } },
  // He undoes the fingers. He is gentle, and he does it.
  { dur: 8, from: p(-84.7, 4.78, -297), to: p(-84.65, 4.75, -297.2), look: p(-83.75, 4.36, -299.3), fov: 34, cast: [son(HELD, EAST, { eyes: 'virgil', hand: SLEEVE, then: [{ at: 0.7, hand: null }] }), sage(V1, N, { eyes: 'dante', then: [{ at: 0.04, yaw: 0.9 }, { at: 0.36, hand: p(-83.93, 4.2, -299.3) }, { at: 0.76, hand: null }] })], line: say(V, 104, 105, 'Fear not; because our passage\nNone can take from us, it by Such is given.', 'Do not be afraid. No one can take this road from us. Think who gave it.'), film: { focus: 'virgil', hand: 0.5, beats: [glow(-84.6, 5.2, -300.8)] } },
  { dur: 8.5, from: p(-84.9, 4.6, -302.6), to: p(-84.8, 4.6, -302.3), look: p(-84, 4.45, -299), fov: 28, cast: [son(HELD, EAST, { eyes: 'virgil' }), sage(V1, 0.9, { eyes: 'dante', then: [{ at: 0.66, eyes: THEM }, go(0.7, 1, [-83, -301.4], N)] })], line: say(V, 106, 108, 'But here await me, and thy weary spirit\nComfort and nourish with a better hope;\nFor in this nether world I will not leave thee.', 'Wait for me here. Feed your tired spirit with good hope. I will not leave you in this low world.'), film: { focus: 'dante', hand: 0.5, beats: [glow(-84.6, 5.3, -301.4)] } },
  { dur: 9, from: p(-85.9, 5, -295.2), to: p(-86.2, 5.5, -293.4), look: p(-83.9, 5.2, -314), fov: 44, cast: [son(HELD, N, { eyes: 'virgil' }), sage([-83.3, -302.4], N, { eyes: THEM, then: [go(0, 1, [-84, -314.4], N)] })], line: say(D, 109, 110, 'So onward goes and there abandons me\nMy Father sweet, and I remain in doubt,', 'So he goes, my sweet father, and leaves me there. And yes and no fight in my head.'), film: { focus: 'virgil', soft: 0.3, hand: 0.6 } },
  // We see him speak. We cannot hear it, and nor can he.
  { dur: 6.5, from: p(-85.6, 4.7, -300.6), to: p(-85.5, 4.7, -301), look: p(-84, 5.1, -322), fov: 19, cast: [sage([-84, -319], N, { eyes: THEM, then: [{ at: 0.12, pose: 'offer' }, { at: 0.5, pose: 'reach' }] })], film: { focus: THEM, soft: 0.2, hand: 1.4 } },
  { dur: 6.5, from: p(-78.4, 4.2, -314.6), to: p(-78.9, 4.2, -315.2), look: p(-84, 4.7, -322.6), fov: 50, cast: [sage([-84, -321], N, { eyes: THEM, pose: 'reach', then: [go(0.06, 0.13, DOOR, N), { at: 0.15, pose: 'stand' }, go(0.15, 0.26, [-83.9, -321], N), { at: 0.62, eyes: p(-84, 3, -321.8) }] })], film: { hand: 1.6, beats: [
    { at: 0.03, sound: [{ name: 'gust', p: p(-84, 6, -324), db: 6, rate: 1.2 }, { name: 'g_snarl', p: p(-84, 6, -326), db: 2 }] },
    { at: SHUT.at / 6.5, shake: 2.4, secs: 1.4, burst: [{ p: p(-84, 8, -323.6), what: 'dust', size: 6, n: 34, wide: 5, deep: 1 }, { p: p(-84, 7, -323.8), what: 'sparks', size: 9, n: 90, wide: 1, deep: 0.4 }, { p: p(-84, 3.2, -322), what: 'dust', size: 7, n: 24, wide: 9, deep: 2 }], sound: [{ name: 'g_slam', p: p(-84, 6, -324), db: 9, rate: 0.7 }, { name: 'land_crush', p: p(-84, 6, -324), db: 5, rate: 0.6 }, { name: 'collapse', p: p(-84, 10, -324), db: 0, after: 0.12 }] },
  ] } },
  // He comes back slowly, and his eyes are on the ground. Nobody has seen him walk like that.
  { dur: 8, from: p(-85.6, 4.4, -299.6), to: p(-85.5, 4.35, -300), look: p(-84.1, 4.2, -312), fov: 26, cast: [sage([-84, -313.4], S, { eyes: p(-84, 3, -311.4), then: [go(0, 1, [-84.1, -307.4], S), { at: 0.01, eyes: p(-84.1, 3, -303) }] })], film: { focus: 'virgil', hand: 0.5, beats: [0.12, 0.32, 0.52, 0.72, 0.9].map(at => ({ at, sound: { name: 'step_rock', p: p(-84, 3, -309), db: 2, rate: 0.8 } })) } },
  { dur: 6, from: p(-82.9, 4.45, -299.6), to: p(-83, 4.42, -299.9), look: p(-84.05, 4.5, -302.1), fov: 24, cast: [sage([-84.1, -303.4], S, { eyes: FLOOR, then: [go(0, 0.3, BACK, S), { at: 0.1, eyes: p(-84.1, 3, -300.4) }] })], line: say(V, 120, 120, 'Who has denied to me the dolesome houses?', 'Who has forbidden me the houses of pain?'), film: { focus: 'virgil', hand: 0.4, beats: [glow(-83.2, 5.3, -300.6)] } },
  { dur: 7.5, from: p(-86.4, 4.7, -299.2), to: p(-86.2, 4.68, -299.4), look: p(-84.15, 4.35, -301.5), fov: 34, cast: [son([-84.9, -300.3], -0.5, { eyes: 'virgil' }), sage(BACK, S, { eyes: p(-84.1, 3, -300.4), then: [{ at: 0.18, eyes: 'dante' }, { at: 0.7, eyes: THEM }] })], line: say(V, 121, 122, 'Thou, because I am angry,\nFear not, for I will conquer in the trial,', 'Do not be afraid because I am angry. I shall win this.'), film: { focus: 'virgil', hand: 0.5, beats: [glow(-85.4, 5.3, -302.4)] } },
  // A thousand of them, and two men on a stone.
  { dur: 7.5, from: p(-106, 27.5, -317.4), to: p(-107, 28.6, -317), look: p(-84, 8.2, -308), fov: 47, cast: [son([-84.9, -300.3], -0.5, { eyes: 'virgil' }), sage(BACK, 0.4, { eyes: WALL })], line: say(V, 128, 129, 'this side of it descends the steep,\nPassing across the circles without escort,', 'Already someone is on his way down, past every circle, with no guide,'), film: { exact: true, soft: 0.3, focus: p(-85, 5, -301) } },
  // He hopes that this is so.
  { dur: 6.5, from: p(-83.1, 4.5, -299.7), to: p(-83.2, 4.48, -299.9), look: p(-84.2, 4.5, -301.9), fov: 27, cast: [son([-84.9, -300.3], -0.5, { eyes: 'virgil' }), sage(BACK, S - 0.4, { eyes: p(-104, 9, -240), then: [{ at: 0.62, eyes: p(-84.6, 3, -300.8) }] })], line: say(V, 130, 130, 'One by whose means the city shall be opened.', 'who will open this city to us.'), film: { focus: 'virgil', hand: 0.4, beats: [glow(-83.5, 5.3, -300.6)] } },
];

/** Where they stand, their yaw, and the city's red on them. Before the gate the lens stays north of the two; when he has come back it stays east. */
const at = (q: At) => p(q[0], 3, q[1]), RED = { colour: 0xffc49a, power: 6 }, HIGH = p(-84, 13, -321), LOST: At = [-84.9, -300.3];
export const refused = cutIn(whole, {
  0: { own: { dur: 4.6 }, then: [looks('dante', at(D0), N, HIGH, 28, 2.6, { ...RED, h: 0.35 })] },
  1: { own: { dur: 3.6 }, then: [looks('virgil', at(V0), N, HIGH, -28, 2.6, RED)] },
  2: { own: { dur: 4.2 }, then: [looks('dante', at(D0), N, THEM, 26, 2.6, { ...RED, h: 0.38, push: 0.14 })] },
  3: { own: { dur: 3.8 }, then: [looks('virgil', at(V0), N, THEM, -30, 2.4, RED)] },
  4: { own: { dur: 4 }, then: [looks('virgil', at(V1), 0.9, brow(at(HELD)), -30, 2.4, RED)] },
  5: { own: { dur: 4.4 }, then: [looks('dante', at(HELD), EAST, brow(at(V1)), 30, 4, { ...RED, h: 0.38, push: 0.14 })] },
  6: { own: { dur: 5 }, then: [looks('dante', at(HELD), EAST, brow(at(V1)), 30, 2.6, RED)] },
  7: { first: [looks('virgil', at(V1), 0.9, brow(at(HELD)), -30, 4.2, { ...RED, h: 0.36 })], own: { dur: 5.2 } },
  8: { own: { dur: 5, cast: [son(HELD, N, { eyes: 'virgil' }), sage([-83.3, -302.4], N, { eyes: THEM, then: [go(0, 1, [-83.7, -309.6], N)] })] }, then: [looks('dante', at(HELD), N, p(-83.8, 4.6, -312), 28, 3, { ...RED, h: 0.36 })] },
  9: { own: { dur: 4.4 }, then: [looks('dante', at(HELD), N, THEM, 26, 2.2, { ...RED, h: 0.4 })] },
  11: { own: { dur: 5, cast: [sage([-84, -311.4], S, { eyes: p(-84, 3, -309.4), then: [go(0, 1, [-84.1, -307.4], S), { at: 0.01, eyes: p(-84.1, 3, -303) }] })] }, then: [looks('dante', at(HELD), N, p(-84, 4.4, -306), 28, 2.6, RED)] },
  12: { own: { dur: 4 } },
  13: { own: { ...looks('virgil', at(BACK), S, brow(at(LOST)), 30, 3.4, { ...RED, h: 0.36 }) }, then: [looks('dante', at(LOST), -0.5, brow(at(BACK)), -30, 2.8, RED)] },
  14: { own: { dur: 4.2 }, then: [looks('dante', at(LOST), -0.5, brow(at(BACK)), -28, 2.4, { ...RED, h: 0.38 })] },
  15: { own: { dur: 5 } },
});
