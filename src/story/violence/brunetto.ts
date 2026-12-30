import type { V3 } from '../../sim/types.ts';
import type { Act, Cast, Line, Mood, Pose, Shot } from '../types.ts';
import type { Beat } from '../../render/cine/beats.ts';
import { v } from '../../sim/math.ts';
import { Y } from '../../levels/violence/places.ts';
import { face, over } from '../frame.ts';

/** Ser Brunetto (15.13-124). Nobody in it stands still once he has said why he may not: they walk, Dante on the dike with his head bowed, "as one who goeth
 *  reverently" (15.43-45), and his teacher under him in the fire, his head no higher than the feet of his pupil. No face but Dante's is shown near: his is a burnt back, a hand, a shape against the flames. */
export type Band = Shot & { /** Where the first of his company is, along the dike, as the shot begins and ends; and whether they walk, stare or run. */ band?: { from: number; to: number; go: 'plod' | 'gaze' | 'run' } };
const D = Y.dike, S = Y.sand, XD = -20.15, XB = -21.45, PACE = 0.52, START = -489.6, /** Where they have to stop, both come to the very edge. */ XE = -20.4, XW = -21.06, HEM = v(-20.72, D + 0.06, START + 0.08);
const say = (who: string, text: string, a: number, b = a): Line => ({ who, text, ref: [15, a, b] });
const dante = (z: number, o: Partial<Cast> = {}): Cast => ({ who: 'dante', p: v(XD, D, z), yaw: 0, ...o }), him = (z: number, o: Partial<Cast> = {}): Cast => ({ who: 'brunetto', p: v(XB, S, z), yaw: 0, ...o }), virgil = (z: number, o: Partial<Cast> = {}): Cast => ({ who: 'virgil', p: v(-18.7, D, z - 3), yaw: 0, ...o });
const eyes = (z: number): V3 => v(XD, D + 1.6, z), step = (n: number, z: number, to: number): Beat[] => Array.from({ length: n }, (_, i) => { const u = (i + 0.5) / n, p = v(XB, S, z + (to - z) * u); return { at: u, sound: { name: 'step_sand', p, db: i % 2 ? -5 : -4, rate: i % 2 ? 0.86 : 0.9 } }; });

const across = (l: Line, ...shots: Band[]) => over(l, ...shots) as Band[];
let z = START;
/** A picture of the walk: everybody goes on for as long as it lasts. */
const walk = (dur: number, view: (a: number, b: number) => Pick<Shot, 'from' | 'to' | 'look' | 'lookTo' | 'fov'>, o: { d?: Partial<Cast>; b?: Partial<Cast>; film?: Shot['film']; line?: Line } = {}): Band => {
  const a = z, b = z = a - dur * PACE;
  return { dur, ...view(a, b), line: o.line, band: { from: a - 22, to: b - 22, go: 'plod' }, film: { path: 'line', exact: true, ...o.film, beats: [...step(Math.round(dur * 1.5), a, b), glow((a + b) / 2, dur), ...o.film?.beats ?? []] },
    cast: [dante(a, { to: v(XD, D, b), eyes: 'brunetto', mood: 'tender', ...o.d }), him(a, { to: v(XB, S, b), eyes: 'dante', ...o.b }), virgil(a, { to: v(-18.7, D, b - 3) })] };
};
/** The embers under him are what light his face. Each fades through the picture after its own: they would else pile up, and only four are lit at once. */
const glow = (z: number, dur = 4, power = 46): Beat => ({ at: 0, glow: { p: v(XD - 2.1, D + 0.95, z - 1.2), colour: 0xff9a5c, power, radius: 14, secs: dur * 2 } });
const turn = (at: number, o: Omit<Act, 'at'>): Act => ({ at, ...o }), mood = (m: Mood, pose?: Pose): Partial<Cast> => ({ mood: m, ...(pose ? { pose } : {}) });
const near = (az: number, o: Parameters<typeof face>[2] = {}) => (a: number, b: number) => face(eyes(a), az, { h: 0.27, fov: 20, to: eyes(b), ...o });
const W = Math.PI / 2, there = { dante: (o: Partial<Cast> = {}) => dante(START, { p: v(XE, D, START), yaw: W, eyes: 'brunetto', ...o }), him: (o: Partial<Cast> = {}) => him(START + 0.1, { p: v(XW, S, START + 0.1), yaw: -W, eyes: 'dante', hand: HEM, ...o }), virgil: () => virgil(START, { yaw: 2.4, eyes: 'brunetto' }) };

const hem = (z: number) => v(HEM.x, HEM.y, z + 0.08), last: Partial<Cast> = { yaw: W, eyes: 'brunetto', pose: 'kneel' };

export const brunetto: Band[] = [
  // "Every one gazed at us, as at evening we are wont to eye each other under a new moon" (15.17-19). They come by below, and one of them stops.
  { dur: 4, from: v(-27.6, S + 1.55, START + 7.4), to: v(-27, S + 1.55, START + 6), look: v(-22.4, D + 0.1, START - 1), lookTo: v(-22, D + 0.2, START - 1), fov: 36, band: { from: START + 1, to: START - 3.4, go: 'gaze' }, film: { path: 'line', focus: 'dante' }, cast: [dante(START + 2.4, { to: v(XD, D, START), eyes: v(-25, S + 1.6, START - 3) }), virgil(START + 2.4, { to: v(-18.7, D, START - 3) })] },
  ...across(say('dante', 'By some one I was recognised, who seized My garment’s hem, and cried out, “What a marvel!”', 23, 24),
    { dur: 2.9, from: v(-21.9, D + 0.34, START + 1.7), to: v(-21.8, D + 0.34, START + 1.5), look: v(-20.66, D + 0.12, START), fov: 34, band: { from: START - 5, to: START - 7, go: 'plod' }, film: { path: 'line', exact: true, focus: HEM, beats: [glow(START), { at: 0.3, sound: { name: 'cloth', p: HEM, db: 2 } }] }, cast: [dante(START, { p: v(XE, D, START), eyes: v(-19, D + 1.6, START - 8), then: [turn(0.42, { yaw: W, eyes: 'brunetto' })] }), him(START + 0.1, { p: v(XW, S, START + 0.1), yaw: -W, eyes: 'dante', then: [turn(0.05, { by: 0.3, hand: HEM })] }), virgil(START)] },
    { dur: 3.6, ...face(eyes(START), -128, { h: 0.25, fov: 20, up: -0.55, x: 0.12, push: 0.1 }), band: { from: START - 7, to: START - 9, go: 'plod' }, film: { exact: true, focus: 'dante', beats: [glow(START)] }, cast: [there.dante({ mood: 'awe' }), there.him()] }),
  // "Bowing down my face unto his own": he goes down to him.
  { dur: 4.4, from: v(-23.4, S + 1.75, START + 2.5), to: v(-23.1, S + 1.8, START + 2.1), look: v(-20.6, D + 0.55, START - 0.1), fov: 34, line: say('dante', 'Are you here, Ser Brunetto?', 30), band: { from: START - 9, to: START - 11, go: 'plod' }, film: { exact: true, focus: 'dante', beats: [glow(START)] }, cast: [there.dante({ mood: 'sorrow', then: [turn(0.08, { pose: 'kneel' })] }), there.him(), there.virgil()] },
  { dur: 2.6, ...face(v(XE - 0.2, D + 1.02, START), -118, { h: 0.3, fov: 20, up: -0.3, y: 0.02, push: 0.12 }), band: { from: START - 11, to: START - 12, go: 'plod' }, film: { exact: true, focus: 'dante', hand: 0.7, beats: [glow(START)] }, cast: [there.dante({ pose: 'kneel', mood: 'grief' }), there.him()] },
  ...across(say('brunetto', 'whoever of this herd A moment stops, lies then a hundred years, Nor fans himself when smiteth him the fire.', 37, 39),
    walk(2.6, (a, b) => ({ from: v(-24.2, S + 0.3, a - 2.6), to: v(-24.1, S + 0.3, b - 2.2), look: v(XB, S + 0.28, a - 0.2), lookTo: v(XB, S + 0.28, b - 0.2), fov: 32 }), { film: { focus: v(XB, S + 0.2, z - 0.7) } }),
    walk(3.6, (a, b) => ({ from: v(-27.4, S + 1.1, a - 5.4), to: v(-27.4, S + 1.2, b - 5.4), look: v(-20.9, D + 0.1, a - 0.3), lookTo: v(-20.9, D + 0.1, b - 0.3), fov: 34 }), { film: { focus: 'brunetto' } }),
    walk(2.6, near(-146, { up: -0.35, x: 0.18 }), { d: mood('fear') })),
  ...across(say('brunetto', 'If thou thy star do follow, Thou canst not fail thee of a glorious port,', 55, 56),
    walk(2.9, (a, b) => ({ from: v(-22.9, S + 1.4, a + 2.8), to: v(-22.8, S + 1.45, b + 2.6), look: v(-20.7, D + 0.75, a - 0.6), lookTo: v(-20.7, D + 0.85, b - 0.6), fov: 38 }), { film: { focus: 'dante' } }),
    walk(2.6, near(-130, { up: -0.5, h: 0.3, push: 0.12 }), { d: { mood: 'tender', then: [turn(0.35, { eyes: v(-19, D + 30, z - 60) })] } })),
  // What Farinata began, his teacher finishes: Florence will drive him out (10.79-81, 15.61-64).
  ...across(say('brunetto', 'That ungrateful and malignant people, Which of old time from Fesole descended,', 61, 62),
    walk(3, (a, b) => ({ from: v(-19.3, D + 2.15, a + 1.7), to: v(-19.35, D + 2.1, b + 1.55), look: v(-21.4, S + 1.5, a - 0.5), lookTo: v(-21.4, S + 1.5, b - 0.5), fov: 36 }), { b: { pose: 'point' }, film: { focus: 'brunetto' } }),
    walk(2.4, near(-108, { up: -0.2, h: 0.24, x: -0.15 }), { d: mood('calm') })),
  walk(3.4, (a, b) => ({ from: v(-33, S + 0.7, a + 1), to: v(-33, S + 0.8, b + 0.4), look: v(-20.8, D - 0.15, a - 0.6), lookTo: v(-20.8, D - 0.15, b - 0.6), fov: 24 }), { line: say('brunetto', 'Will make itself, for thy good deeds, thy foe;', 64), d: mood('calm'), film: { focus: 'brunetto', key: 0.5 } }),
  ...across(say('dante', 'For in my mind is fixed, and touches now My heart the dear and good paternal image', 82, 83),
    walk(3.2, near(-150, { up: -0.25, h: 0.3, push: 0.1 }), { d: mood('grief') }),
    walk(2.6, (a, b) => ({ from: v(-19.5, D + 1.75, a - 1.9), to: v(-19.6, D + 1.7, b - 1.8), look: v(-21.4, S + 1.45, a), lookTo: v(-21.4, S + 1.45, b), fov: 32 }), { film: { focus: 'brunetto' } })),
  ...across(say('dante', 'Of you, when in the world from hour to hour You taught me how a man becomes eternal;', 84, 85),
    walk(3.4, (a, b) => ({ from: v(-25.4, S + 1.5, a - 6.4), to: v(-25.2, S + 1.5, b - 5.8), look: v(-20.8, D + 0.25, a), lookTo: v(-20.8, D + 0.25, b), fov: 28 }), { film: { focus: 'dante' } }),
    walk(3.2, near(-124, { up: -0.45, h: 0.34, push: 0.1 }), { d: mood('love') })),
  walk(5.8, (a, b) => ({ from: v(-22.6, D - 0.35, a - 3), to: v(-22, D - 0.1, b - 2.6), look: v(XD, D + 1.12, a), lookTo: v(XD, D + 1.3, b), fov: 32 }), { line: say('dante', 'Provided that my conscience do not chide me, For whatsoever Fortune I am ready.', 92, 93), d: { mood: 'calm', then: [turn(0.3, { eyes: v(XD, D + 1.9, z - 40) })] }, film: { focus: 'dante' } }),
  // "New smoke uprising yonder from the sand" (15.117).
  ...across(say('brunetto', 'A people comes with whom I may not be; Commended unto thee be my Tesoro, In which I still live, and no more I ask.', 118, 120),
    { dur: 2.9, from: v(-20.6, S + 2.3, z + 2.4), to: v(-20.75, S + 2.3, z + 2.1), look: v(-25, S + 1.3, z - 12), fov: 36, band: { from: z - 9, to: z - 12, go: 'run' }, film: { exact: true, focus: v(-27, S + 1, z - 26), beats: [0, 0.25, 0.5, 0.75].map((at, i) => ({ at, burst: { p: v(-34 + i * 5, S, z - 30), what: 'smoke' as const, size: 6, n: 9, up: true, wide: 9 } })) }, cast: [him(z, { yaw: 0.35, eyes: v(-28, S + 1, z - 30) })] },
    { dur: 3, from: v(-22.4, D + 0.5, z + 2.2), to: v(-22.3, D + 0.5, z + 2), look: v(-20.7, D + 0.42, z), fov: 40, film: { exact: true, focus: hem(z), beats: [glow(z)] }, cast: [dante(z, { ...last, p: v(XE, D, z), mood: 'grief' }), him(z + 0.1, { p: v(XW, S, z + 0.1), yaw: -W, eyes: 'dante', hand: hem(z), then: [turn(0.62, { by: 0.95, hand: v(-20.98, D - 0.45, z + 0.2) })] })] },
    { dur: 3.6, ...face(v(XE - 0.2, D + 1.02, z), -122, { h: 0.31, fov: 20, up: -0.25, y: 0.02, push: 0.1 }), film: { exact: true, focus: 'dante', hand: 0.7, beats: [glow(z)] }, cast: [dante(z, { ...last, p: v(XE, D, z), mood: 'grief' }), him(z + 0.1, { p: v(XW, S, z + 0.1), yaw: -W, eyes: 'dante' })] }),
  { dur: 2.8, from: v(-19, D + 2.6, z + 4.6), to: v(-19, D + 2.7, z + 4.4), look: v(-22.6, S + 1, z - 8), fov: 40, line: say('dante', 'Then he turned round,', 121), band: { from: z - 14, to: z - 21, go: 'run' }, film: { focus: 'brunetto' }, cast: [dante(z, { yaw: 0.35, eyes: 'brunetto', mood: 'sorrow' }), him(z - 0.5, { yaw: 0.5, to: v(-24.4, S, z - 9.4) })] },
  // "And seemed to be among them the one who wins, and not the one who loses."
  ...across(say('dante', 'and seemed to be among them The one who wins, and not the one who loses.', 123, 124),
    { dur: 4.4, from: v(-31.4, S + 0.55, -512), to: v(-31.4, S + 0.6, -526.6), look: v(-26, S + 1, -508.8), lookTo: v(-26, S + 1, -523.6), fov: 36, band: { from: -505.5, to: -521.6, go: 'run' }, film: { exact: true, path: 'line', focus: 'brunetto', hand: 1.8 }, cast: [him(-506, { p: v(-26, S, -506), to: v(-26, S, -524.4) })] },
    { dur: 4.2, ...face(eyes(z), -150, { h: 0.3, fov: 20, up: -0.2, push: -0.25 }), film: { exact: true, focus: 'dante', beats: [glow(z)] }, cast: [dante(z, { yaw: 0.35, eyes: v(-26, S + 1.4, z - 40), mood: 'love' })] }),
];
