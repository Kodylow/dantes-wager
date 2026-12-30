import type { V3 } from '../sim/types.ts';
import { face, over, toward } from './frame.ts';
import type { Cast, Line, Scene, Shot } from './types.ts';
import '../levels/lust.ts';
import { ISLES, on, type Isle } from '../levels/lust/gale.ts';
import { SECRET } from '../levels/lust/rim.ts';
import { AXIS, MINOS } from '../levels/lust/plan.ts';
import { book, francesca } from './lust/summit.ts';
const V = (x: number, y: number, z: number): V3 => ({ x, y, z });
const say = (who: string, a: number, b: number, text: string): Line => ({ who, text, ref: [5, a, b] });
/** A lamp beyond the lens, for eyes that would lie in the dark: the fire of the court, or the cold of the storm. */
const lit = (p: V3, colour = 0xcdd8ff, power = 4) => ({ at: 0, glow: { p, colour, power, radius: 6, secs: 40 } });
const brow = (p: V3): V3 => V(p.x, p.y + 1.62, p.z);
/** His face, or Virgil's, as he looks at `to`. `side`: how far round the lens stands from that. */
const looks = (who: 'dante' | 'virgil', p: V3, yaw: number, to: V3, side: number, dur: number, o: { h?: number; colour?: number; power?: number; push?: number } = {}): Shot => {
  const az = toward(p, to) + side, a = az * Math.PI / 180, e = brow(p); return { dur, ...face(e, az, { h: o.h ?? 0.32, fov: 19, push: o.push ?? 0.08 }), cast: [{ who, p, yaw, eyes: to }], film: { focus: who, beats: [lit(V(e.x + Math.sin(a) * 2.6 + 0.5, e.y + 0.7, e.z + Math.cos(a) * 2.6), o.colour, o.power)] } };
};
const PREVIEW = 'https://www.theascent.io/p/the-saddest-story-in-hell (free preview)';

// The court. Dante and Virgil stand on the first ledge, small against the hall.
const court: Cast[] = [{ who: 'dante', p: V(0.6, -34, -98), yaw: 0.1 }, { who: 'virgil', p: V(-0.9, -34, -97.4), yaw: 0.1, pose: 'stand' }];
const M = MINOS;
/** His tail about the pillar: when each of its two turns begins and when it cracks home. Two turns, for the second circle; props/lust/minos.ts winds it. */
export const TURNS = [[0.12, 0.36], [0.52, 0.76]] as const;
const ROUND = V(14, -30, -150);
const minos: Scene = {
  id: 'lust-minos', canto: 'Canto V', teach: { point: 'Judgement here is exact: the soul tells everything, and the tail counts the circles.', source: 'Inferno 5.4–12; https://www.theascent.io/p/the-spiritual-harm-of-lust (free preview)' },
  shots: [
    ...over(say('dante', 4, 5, 'There standeth Minos horribly, and snarls; Examines the transgressions at the entrance;'),
      { dur: 4.6, cue: [0, 0.6], from: V(9, -24, -84), to: V(6, -27, -90), look: V(-6, -36, -140), lookTo: V(M.x, -27, M.z), fov: 54, cast: court },
      { ...looks('dante', court[0].p, 0.1, V(M.x, -28, M.z), -24, 3, { colour: 0xff9a50, power: 5 }), cue: [0.6, 0.99] }),
    { dur: 5.2, cue: [1, 1.99], from: V(2, -56, -105), to: V(1.5, -55.6, -108), look: V(M.x + 1, -42, M.z), lookTo: V(M.x, -38, M.z), fov: 62, line: say('dante', 13, 14, 'Always before him many of them stand; They go by turns each one unto the judgment;') },
    { dur: 9, cue: [2, 2.99], from: V(0.5, -29.5, -115), to: V(0, -28, -119.5), look: V(5, -29.5, -150), lookTo: V(6, -27.5, -150), fov: 54, line: say('dante', 11, 12, 'Girds himself with his tail as many times As grades he wishes it should be thrust down.'), film: { hand: 1.6, path: 'line', focus: ROUND, beats: [
      { at: 0.04, sound: { name: 'g_growl', p: M, db: 6, rate: 0.7 } },
      ...TURNS.flatMap(([a, b], i) => [{ at: a, sound: { name: 'gust', p: ROUND, db: 6, rate: 0.7 } },
        { at: a + (b - a) * 0.6, shake: 0.7, secs: 0.8, burst: [{ p: V(21, -33.4 + i * 6, -146), what: 'dust' as const, size: 4, n: 14, wide: 2, deep: 3 }], sound: { name: 'g_slide', p: ROUND, db: 4 } },
        { at: b, shake: 1.7 + i * 0.7, secs: 1.5, ...(i ? { slow: [0.35, 0.5] as [number, number] } : {}), burst: [{ p: V(17, -32 + i * 5, -143.5), what: 'dust' as const, size: 8, n: 30, wide: 8, deep: 3 }], rubble: { p: V(17, -32 + i * 5, -143.4), n: 36 + i * 20, size: 0.9, speed: 6, wide: 9, deep: 1.5, dir: V(0.3, 0.3, 1), floor: -60 }, sound: [{ name: 'crack', p: ROUND, db: 8 }, { name: 'g_slam', p: ROUND, db: 4 }, { name: 'crumble', p: ROUND, db: 3, after: 0.15 }] }]),
    ] } },
    // What the count did to him.
    { ...looks('dante', court[0].p, 0.1, V(M.x, -28, M.z), -20, 2.2, { h: 0.36, colour: 0xff9a50, power: 5 }), cue: [3, 3.2] },
    ...over(say('minos', 19, 20, 'Look how thou enterest, and in whom thou trustest; Let not the portal’s amplitude deceive thee.'),
      { dur: 4.8, cue: [3.2, 3.6], from: V(2.6, -33.3, -93), to: V(2.1, -33.3, -94), look: V(-2, -26.5, -140), fov: 46, cast: court },
      { ...looks('dante', court[0].p, 0.1, V(M.x, -28, M.z), -24, 2.8, { colour: 0xff9a50, power: 5 }), cue: [3.6, 3.99] }),
    ...over(say('virgil', 21, 22, 'Why criest thou too? Do not impede his journey fate-ordained;'),
      { ...looks('virgil', court[1].p, 0.1, V(M.x, -28, M.z), 24, 3, { colour: 0xff9a50, power: 5 }), cue: [4, 4.4] },
      { dur: 3, cue: [4.4, 4.99], from: V(3.2, -31.9, -94.2), to: V(2.6, -32.1, -94.8), look: V(-5.4, -30.4, -118), fov: 54, cast: court }),
    ...over(say('virgil', 23, 24, 'It is so willed there where is power to do That which is willed; and ask no further question.'),
      { dur: 3.6, cue: [5, 5.5], from: V(M.x + 5, -31, -116), to: V(M.x + 4.6, -30.6, -118), look: V(M.x, -28, M.z), fov: 40, film: { focus: V(M.x, -27, M.z) } },
      { ...looks('virgil', court[1].p, 0.1, V(M.x, -28, M.z), 18, 3.4, { h: 0.35, colour: 0xff9a50, power: 5 }), cue: [5.5, 5.99] }),
  ],
};

/** Words with no picture: said over play. */
const heard = (...l: Line[]): Shot[] => l.map(line => ({ dur: 1, from: V(0, 0, 0), look: V(0, 0, -1), line }));
// The slow road, under the lip of the gallery: near enough to the queue to hear it, and it goes on while he listens.
const judged: Scene = {
  id: 'lust-judged', canto: 'Canto V', talk: true, teach: { point: 'Nobody accuses them. Each soul says the whole of it aloud, and that is the trial.', source: 'Inferno 5.7–15' },
  shots: heard(say('dante', 7, 8, 'I say, that when the spirit evil-born Cometh before him, wholly it confesses;'), say('dante', 15, 15, 'They speak, and hear, and then are downward hurled.')),
};
const malefactors: Scene = {
  id: 'lust-malefactors', canto: 'Canto V', talk: true, teach: { point: 'Who put reason under appetite: the whole sin of this circle, in one line.', source: 'Inferno 5.37–39' },
  shots: heard(say('dante', 37, 39, 'I understood that unto such a torment The carnal malefactors were condemned, Who reason subjugate to appetite.')),
};

const porch: Cast[] = [{ who: 'dante', p: V(-3.2, -23.4, -212.4), yaw: 0 }, { who: 'virgil', p: V(-5, -23.4, -211.6), yaw: -0.15 }];
const T = V(AXIS.x, 2, AXIS.z);
const storm: Scene = {
  id: 'lust-storm', canto: 'Canto V', teach: { point: 'The storm is desire with nothing in it that holds still: “who reason subjugate to appetite”.', source: `Inferno 5.39; ${PREVIEW}` },
  shots: [
    ...over(say('dante', 28, 29, 'I came into a place mute of all light, Which bellows as the sea does in a tempest,'),
      looks('dante', porch[0].p, 0, V(-4, -12, -272), -24, 3),
      { dur: 4.6, from: V(-6.5, -20.6, -203), to: V(-5, -20.8, -205.5), look: V(-4, -22.5, -240), lookTo: V(-4, -18.5, -272), fov: 62, cast: porch }),
    { dur: 5.6, from: V(52, 8, -226), to: V(46, 14, -218), look: T, lookTo: V(-20, 8, -280), fov: 52, line: say('dante', 31, 32, 'The infernal hurricane that never rests Hurtles the spirits onward in its rapine;') },
    ...over(say('dante', 40, 42, 'And as the wings of starlings bear them on In the cold season in large band and full, So doth that blast the spirits maledict;'),
      { dur: 5.4, from: V(-50, 26, -230), to: V(-48, 29, -227.5), look: V(-4, 20, -272), lookTo: V(20, 24, -300), fov: 48 },
      looks('dante', porch[0].p, 0, V(-4, 6, -262), 22, 3.2),
      { dur: 3.4, from: V(20, 6, -222), to: V(17.5, 8, -219), look: V(-4, 24, -272), lookTo: V(-14, 30, -290), fov: 40 }),
  ],
};

const E = SECRET.at, ex = E.x - AXIS.x, ez = E.z - AXIS.z, el = Math.hypot(ex, ez), O = V(ex / el, 0, ez / el), out = (d: number, y: number, side = 0) => V(E.x + O.x * d - O.z * side, E.y + y, E.z + O.z * d + O.x * side);
const faceOut = Math.atan2(-O.x, -O.z), empressAt: Cast = { who: 'semiramis', p: out(3, 2.4, -7), to: out(4, 3, -7.6), yaw: faceOut - 1.2, pose: 'reach' };
const onSpire: Cast[] = [{ who: 'dante', p: out(0.6, 0, 0.5), yaw: faceOut }, { who: 'virgil', p: out(0, 0, -0.9), yaw: faceOut }];
const semiramis: Scene = {
  id: 'lust-semiramis', canto: 'Canto V', teach: { point: 'She did not master her desire. She rewrote the law until it was no longer a fault.', source: 'Inferno 5.52–60' },
  shots: [
    { dur: 4.6, from: out(-1, 3, 6.5), to: out(-0.8, 2.9, 5.8), look: out(2, 2.2, -6), fov: 48, cast: [...onSpire, empressAt], line: say('virgil', 52, 53, 'The first of those, of whom intelligence Thou fain wouldst have,') },
    { dur: 3.8, from: out(0.4, 1.5, 3.2), to: out(0.5, 1.6, 2.6), look: out(3.4, 3.2, -7.2), fov: 27, cast: [...onSpire, empressAt], line: say('virgil', 54, 54, 'The empress was of many languages.') },
    ...over(say('virgil', 55, 57, 'To sensual vices she was so abandoned, That lustful she made licit in her law, To remove the blame to which she had been led.'),
      { dur: 5, from: out(1.4, 1.7, -2.4), to: out(1.7, 1.9, -3), look: out(3.5, 3.6, -7.3), fov: 42, cast: [empressAt] },
      looks('dante', onSpire[0].p, faceOut - 0.6, out(3.5, 3.6, -7.3), 26, 3)),
    { dur: 4.6, from: out(-4, 4, 8), to: out(-5, 5, 9.5), look: out(2, 1.8, -5), fov: 50, cast: [...onSpire, { ...empressAt, p: out(4, 3, -7.6), to: out(14, 8, -26) }], line: say('virgil', 58, 58, 'She is Semiramis, of whom we read') },
  ],
};

// The stones in the storm. Each soul stands at the outer end of her own, turned from us, and the storm goes by behind.
const at = (q: Isle) => (out: number, side: number, up = 0): V3 => on(q, out, side, up), outward = (q: Isle) => q.deg * Math.PI / 180 + Math.PI;
/** Dante where he landed, Virgil at his side, and the one who was carried here. */
const met = (q: Isle, who: string, p: V3, pose?: Cast['pose']): Cast[] => { const f = at(q), y = outward(q); return [{ who: 'dante', p: f(2.6, -0.7), yaw: y }, { who: 'virgil', p: f(2.2, 1), yaw: y, pose: 'point' }, { who, p, yaw: y + 0.5, pose }]; };
const dd = at(ISLES.dido), cl = at(ISLES.cleopatra), he = at(ISLES.helen), ac = at(ISLES.achilles);
const dido: Scene = {
  id: 'lust-dido', canto: 'Canto V', teach: { point: 'A promise to the dead is still a promise. Dante names the broken faith beside the love.', source: 'Inferno 5.61–62' },
  shots: [
    { dur: 4.4, from: dd(-3, -6, 5), to: dd(-2, -5, 4), look: dd(7, 1, 0.6), fov: 52, cast: met(ISLES.dido, 'dido', dd(8.2, 2.3), 'hands'), line: say('virgil', 61, 61, 'The next is she who killed herself for love,') },
    ...over(say('virgil', 62, 62, 'And broke faith with the ashes of Sichaeus;'),
      { dur: 3.2, from: dd(4.4, 0.6, 1.5), to: dd(5, 0.9, 1.4), look: dd(8.3, 2, 0.9), fov: 42, cast: met(ISLES.dido, 'dido', dd(8.2, 2.3), 'hands') },
      looks('dante', dd(2.6, -0.7), outward(ISLES.dido), dd(8.2, 2.3, 1.4), 26, 2.6)),
  ],
};
const cleopatra: Scene = {
  id: 'lust-cleopatra', canto: 'Canto V', teach: { point: 'One line, and no story. A queen of Egypt is given less room than the wind.', source: 'Inferno 5.63' },
  shots: [
    { dur: 2.6, from: cl(-7, 9, 6), to: cl(-5.4, 7.4, 5.4), look: cl(7, 0, 0.9), fov: 56, cast: met(ISLES.cleopatra, 'cleopatra', cl(13.6, 0, 2.4)) },
    { dur: 3.8, from: cl(4.4, -2.6, 1.2), to: cl(5.4, -2, 1.4), look: cl(13.6, 0, 3.7), fov: 36, cast: met(ISLES.cleopatra, 'cleopatra', cl(13.6, 0, 2.4)), line: say('virgil', 63, 63, 'Then Cleopatra the voluptuous.') },
  ],
};
const helen: Scene = {
  id: 'lust-helen', canto: 'Canto V', teach: { point: 'The seasons are ruthless, not she. The line lets the reader ask who was to blame.', source: 'Inferno 5.64–65' },
  shots: [
    ...over(say('dante', 64, 65, 'Helen I saw, for whom so many ruthless Seasons revolved; and saw the great Achilles,'),
      { dur: 4.6, from: he(-7, -9, 2), to: he(-6, -7, 4), look: he(6, 0, 6), lookTo: he(7, 0, 8), fov: 56, cast: met(ISLES.helen, 'helen', he(5.2, -1, 9)) },
      looks('dante', he(2.6, -0.7), outward(ISLES.helen), he(5.2, -1, 10.4), 26, 2.6)),
    { dur: 3.2, from: he(1, 2, 10.6), to: he(1.6, 1.4, 10.8), look: he(5.4, -1, 10.1), fov: 40, cast: met(ISLES.helen, 'helen', he(5.2, -1, 9)) },
  ],
};
const achilles: Scene = {
  id: 'lust-achilles', canto: 'Canto V', teach: { point: 'The strongest of the Greeks is here too. Strength of arm was no defence.', source: 'Inferno 5.65–66' },
  shots: [
    { dur: 2.8, from: ac(-4, -8, 5), to: ac(-3, -6, 4), look: ac(9, 0, 0.8), fov: 52, cast: met(ISLES.achilles, 'achilles', ac(12.8, 1.6)) },
    { dur: 4.2, from: ac(7, -3, 1.2), to: ac(8, -2.4, 1.2), look: ac(12.8, 1.6, 1.2), fov: 38, cast: met(ISLES.achilles, 'achilles', ac(12.8, 1.6)), line: say('dante', 66, 66, 'Who at the last hour combated with Love.') },
  ],
};

/** Subtitles and bars cover the foot of the frame, so every spoken shot is aimed a little low: its subject then sits clear above them. */
const settle = (c: Scene): Scene => ({ ...c, shots: c.shots.map(q => {
  if (!q.line || q.film?.exact || (q.fov ?? 42) < 24) return q; /* a face has its place already */ const low = (l: V3, f: V3) => ({ ...l, y: l.y - 0.17 * Math.tan((q.fov ?? 42) * Math.PI / 360) * Math.hypot(l.x - f.x, l.y - f.y, l.z - f.z) });
  return { ...q, look: low(q.look, q.from), lookTo: low(q.lookTo ?? q.look, q.to ?? q.from) };
}) });
const scenes: Scene[] = [minos, judged, storm, malefactors, semiramis, dido, cleopatra, helen, achilles, francesca, book].map(settle);
export default scenes;
