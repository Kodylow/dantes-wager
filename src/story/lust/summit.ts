import { SUMMIT } from '../../levels/lust/plan.ts';
import type { V3 } from '../../sim/types.ts';
import { face, over, toward } from '../frame.ts';
import type { Act, Cast, Line, Scene, Shot } from '../types.ts';

const PREVIEW = 'https://www.theascent.io/p/the-saddest-story-in-hell (free preview)';
const D = 'Dante', V = 'Virgil', F = 'Francesca', S = SUMMIT, s = (x: number, y: number, z: number): V3 => ({ x: S.x + x, y: S.y + y, z: S.z + z });
const say = (who: string, a: number, b: number, text: string, plain: string): Line => ({ who, text, ref: [5, a, b], plain });
/** The silence. Dante stands at S, and the two come down to HERE, a little above the stone. He goes nearer to her twice: from where he stood, to CALLS, to ASKS. */
const HERE: P = [-4, 0.9, -3], CALLS: P = [-0.7, 0, -0.54], ASKS: P = [-1.5, 0, -1.15], NW = 0.92;
type P = [number, number, number];
const eyes = (p: P = HERE) => s(p[0], p[1] + 1.35, p[2]), down = (p: P) => s(p[0] - 0.75, 0, p[2] - 0.58);
const son = (p: P, o: Partial<Cast> = {}): Cast => ({ who: 'dante', p: s(...p), yaw: NW, eyes: eyes(), ...o }), sage = (p: P, o: Partial<Cast> = {}): Cast => ({ who: 'virgil', p: s(...p), yaw: NW, eyes: 'dante', ...o });
const go = (at: number, by: number, p: P): Act => ({ at, by, to: s(...p), yaw: NW });
/** The two are one figure, and she turns to whoever listens: to Dante, wherever we are. */
const two = (p: P = HERE, to: P = p, listens: P = CALLS): Cast[] => { const yaw = Math.atan2(listens[0] - to[0], listens[2] - to[2]) + 0.12, up = (q: P, x: number, y: number) => s(q[0] + x, q[1] + y, q[2] + x); return [{ who: 'francesca', p: up(p, 0, 0), to: up(to, 0.1, 0.12), yaw, pose: 'embrace' }, { who: 'paolo', p: up(p, -0.4, 0.12), to: up(to, -0.3, 0.24), yaw: yaw - 0.5, pose: 'weep' }]; };
const BY: P = [0.8, 0, -1.0], NEAR: P = [-0.15, 0, -1.3], ASIDE: P = [-0.6, 0, -2.35], FLOCK: P = [-11, 4.4, -8.4], WEEPS = s(-4.3, 2, -3.2);
/** Cold light enough to see a hood by. */
const pale = (p: V3, power = 3) => ({ at: 0, glow: { p, colour: 0xcdd8ff, power, radius: 6, secs: 40 } });

/** A face as it looks at `to`, the lens `side` degrees round from that: always the same side of the line between him and her. */
const near = (who: 'dante' | 'virgil', p: P, to: P, side: number, dur: number, o: { h?: number; push?: number; power?: number; cast?: Partial<Cast> } = {}): Shot => {
  const az = toward(s(...p), s(...to)) + side, a = az * Math.PI / 180, e: P = [p[0], p[1] + 1.62, p[2]]; return { dur, ...face(s(...e), az, { h: o.h ?? 0.33, fov: 19, push: o.push ?? 0.08 }), cast: [who === 'dante' ? son(p, { eyes: eyes(to), ...o.cast }) : sage(p, { eyes: eyes(to), ...o.cast })], film: { focus: who, hand: 0.4, beats: [pale(s(e[0] + Math.sin(a) * 2.5 + 0.4, e[1] + 0.7, e[2] + Math.cos(a) * 2.5), o.power ?? 4)] } };
};
/** Her hood, close, and his against it. */
const hood = (dur: number, listens: P, from: P, o: Partial<Shot> = {}): Shot => ({ dur, from: s(...from), to: s(from[0] - 0.12, from[1] - 0.02, from[2] - 0.12), look: s(-3.95, 2.12, -2.95), fov: 23, cast: two(HERE, HERE, listens), film: { focus: 'francesca', soft: 0.6, hand: 0.4, exact: true, beats: [pale(s(-2.4, 2.4, -0.6), 4)] }, ...o });
const cue = (a: number, b: number, q: Shot): Shot => ({ ...q, cue: [a, b] });
const WAY: P = [-7.6, 2.7, -5.8];

export const francesca: Scene = {
  id: 'lust-francesca', canto: 'Canto V', teach: { point: 'She tells it beautifully, and in each of her three great lines it is Love that acts.', source: `Inferno 5.100–106; ${PREVIEW}` },
  shots: [
    cue(0, 0.99, { dur: 4.4, from: s(9, 9, 15), to: s(6.6, 5.6, 11), look: s(-3, 0.5, -5), fov: 56, cast: [son([3.2, 0, 2.5], { eyes: eyes(FLOCK), then: [go(0, 0.8, [0, 0, 0])] }), sage([4.6, 0, 2.3], { eyes: undefined, then: [go(0.05, 1, BY)] })], film: { hand: 1.4 } }),
    // He has heard their names all his life. He is a love poet, and these are his people.
    ...over(say(D, 73, 75, 'O Poet, willingly\nSpeak would I to those two, who go together,\nAnd seem upon the wind to be so light.', 'Poet, I want to speak to those two, who go together, and seem so light upon the wind.'),
      cue(1, 1.4, near('dante', [0, 0, 0], FLOCK, 20, 3.2)),
      cue(1.4, 1.99, { dur: 4.8, from: s(1.5, 1.3, 2.7), to: s(1.2, 1.3, 2.3), look: s(-9, 4.7, -7), lookTo: s(-9, 4.4, -7), fov: 46, cast: [son([0, 0, 0], { eyes: eyes(FLOCK), then: [{ at: 0.1, eyes: 'virgil' }, { at: 0.42, eyes: eyes(FLOCK) }] }), sage(BY, { then: [{ at: 0.5, eyes: eyes(FLOCK) }, { at: 0.8, eyes: 'dante' }] }), ...two(FLOCK, [-10.2, 4.2, -7.8], [0, 0, 0])], film: { focus: eyes(FLOCK), hand: 1.2, soft: 0.5 } })),
    ...over(say(D, 80, 81, 'O ye weary souls!\nCome speak to us, if no one interdicts it.', 'Tired souls! Come and speak to us, if no one forbids it.'),
      cue(2, 2.6, { dur: 3.6, from: s(-3.3, 1.5, -1.3), to: s(-3.1, 1.5, -1.5), look: s(-0.5, 1.55, -0.45), fov: 40, cast: [son([0, 0, 0], { eyes: eyes(FLOCK), then: [go(0.04, 0.4, CALLS), { at: 0.44, pose: 'reach' }] }), sage(BY)], film: { focus: 'dante', beats: [pale(s(-2.4, 2, -1.2), 4)] } }),
      cue(2.6, 2.99, near('dante', CALLS, FLOCK, 20, 2.6, { h: 0.35 }))),
    // The wind lets go of them, and then it falls.
    ...over(say(D, 82, 84, 'As turtle-doves, called onward by desire,\nWith open and steady wings to the sweet nest\nFly through the air by their volition borne,', 'As doves come when desire calls them, wings wide and steady, down through the air to their sweet nest,'),
      cue(3, 3.4, { dur: 4.4, from: s(1.5, 2.1, 1.7), to: s(0.9, 1.9, 1.1), look: s(-9, 4.2, -7), lookTo: s(-6.6, 3.2, -5), fov: 48, cast: [son(CALLS, { pose: 'reach', eyes: 'francesca', then: [] }), sage(BY, { eyes: 'francesca' }), ...two(FLOCK, WAY)], film: { focus: 'francesca', soft: 0.5, beats: [{ at: 0.02, sound: { name: 'gust', p: eyes(FLOCK), db: 2, rate: 0.6 } }] } }),
      cue(3.4, 3.6, near('dante', CALLS, WAY, 20, 2.4)),
      cue(3.6, 3.99, { dur: 4.4, from: s(0.6, 1.8, 0.8), to: s(0.4, 1.78, 0.6), look: s(-5.6, 2.7, -4.4), lookTo: s(-4, 1.9, -3), fov: 40, cast: [...two(WAY, HERE)], film: { focus: 'francesca', soft: 0.5, beats: [{ at: 0.6, sound: { name: 'cloak', p: eyes(), db: 8, rate: 0.6 } }] } })),
    ...over(say(F, 88, 90, 'O living creature gracious and benignant,\nWho visiting goest through the purple air\nUs, who have stained the world incarnadine,', 'Living creature, so gracious and so kind, who come through this dark air to visit us:'),
      cue(4, 4.4, { dur: 4, from: s(-6, 2.4, -1.75), to: s(-5.75, 2.35, -1.75), look: s(-0.7, 1.45, -1.0), fov: 38, cast: [son(CALLS, { eyes: 'francesca' }), sage([1.0, 0, -1.3], { eyes: 'francesca' })], film: { focus: 'dante', beats: [pale(s(-2.6, 2.2, -0.6), 4)] } }),
      cue(4.4, 4.7, hood(3.4, CALLS, [-0.35, 1.9, 0.95])),
      cue(4.7, 4.99, near('dante', CALLS, HERE, 34, 3, { h: 0.42 }))),
    ...over(say(F, 91, 92, 'If were the King of the Universe our friend,\nWe would pray unto him to give thee peace,', 'if the King of the universe were our friend, we would pray to him for your peace.'),
      cue(5, 5.5, { dur: 4, from: s(-1.4, 1.75, 2.9), to: s(-1.55, 1.72, 2.5), look: s(-2.5, 1.6, -1.9), fov: 42, cast: [son(CALLS, { eyes: 'francesca' }), ...two()], film: { focus: 'francesca', beats: [pale(s(-2.4, 2.1, 0.4), 4)] } }),
      cue(5.5, 5.99, near('dante', CALLS, HERE, 48, 3.2, { h: 0.34 }))),
    ...over(say(F, 100, 102, 'Love, that on gentle heart doth swiftly seize,\nSeized this man for the person beautiful\nThat was ta’en from me, and still the mode offends me.', 'Love, so quick to take hold of a gentle heart, took this man, with the lovely body that was torn from me.'),
      cue(6, 6.4, { dur: 4.2, from: s(-0.35, 1.8, 0.95), to: s(-0.5, 1.78, 0.75), look: s(-4, 2.0, -3), fov: 38, cast: [son(CALLS, { eyes: 'francesca' }), ...two()], film: { focus: 'francesca', soft: 0.5 } }),
      cue(6.4, 6.7, near('dante', CALLS, HERE, 16, 3, { h: 0.52, push: 0.05 })),
      cue(6.7, 6.99, hood(3.8, CALLS, [-0.35, 1.9, 0.95]))),
    ...over(say(F, 103, 105, 'Love, that exempts no one beloved from loving,\nSeized me with pleasure of this man so strongly,\nThat, as thou seest, it doth not yet desert me;', 'Love, that lets no one who is loved not love in return, took me so strongly that, as you see, it has not left me yet.'),
      cue(7, 7.4, { dur: 4.8, from: s(-3.0, 1.6, -1.55), to: s(-2.6, 1.58, -1.35), look: s(-0.7, 1.52, -0.6), fov: 34, cast: [son(CALLS, { eyes: 'francesca', then: [{ at: 0.4, hand: s(-0.86, 1.28, -0.74) }, { at: 0.82, eyes: down(CALLS) }] }), sage(BY, { then: [{ at: 0.5, eyes: 'dante' }], eyes: 'francesca' })], film: { focus: 'dante', beats: [pale(s(-2, 2.1, -1.6), 4)] } }),
      cue(7.4, 7.7, hood(4.4, CALLS, [-1.6, 1.95, -0.2])),
      cue(7.7, 7.99, near('dante', CALLS, HERE, 20, 4.2, { h: 0.36, cast: { hand: s(-0.86, 1.28, -0.74), then: [{ at: 0.6, eyes: down(CALLS) }] } }))),
    cue(8, 8.99, { dur: 5.6, from: s(-3.6, 6.4, 7.6), to: s(-3.6, 7.8, 8.6), look: s(-2.2, 0.8, -1.8), fov: 38, cast: [son(CALLS, { eyes: down(CALLS), then: [{ at: 0.6, hand: null }] }), sage(BY, { eyes: 'francesca' }), ...two()], line: say(F, 106, 106, 'Love has conducted us unto one death;', 'Love led us to one death.'), film: { hand: 0.4 } }),
    // He bows his face, and so long holds it down.
    cue(9, 9.99, { dur: 4.4, from: s(-2.2, 1.0, -1.9), to: s(-2.05, 1.0, -1.75), look: s(-0.6, 1.42, -0.6), fov: 36, cast: [son(CALLS, { eyes: down(CALLS) }), sage(BY, { then: [{ at: 0.15, by: 0.75, to: s(...NEAR), yaw: NW + 0.9 }] })], film: { focus: 'dante', hand: 0.3, beats: [pale(s(-1.9, 1.6, -1.9), 4), { at: 0.3, sound: { name: 'sigh', p: WEEPS, db: 2, rate: 1.1 } }] } }),
    cue(10, 10.99, { ...near('virgil', NEAR, CALLS, -26, 3.8, { cast: { yaw: NW + 0.9, eyes: 'dante' } }), line: say(V, 111, 111, 'What thinkest?', 'What are you thinking?') }),
  ],
  // Ours. None is wrong, and none is explained. `malebolge` recalls the answer when pity is rebuked (20.28).
  choice: { prompt: 'What are you thinking?', options: [
    { id: 'same', text: 'That I would have done as they did.', ire: 25, note: 'He sees himself in her.' },
    { id: 'weep', text: 'That no one should weep like this.', ire: 25, note: 'He feels her sorrow.' },
    { id: 'more', text: 'I do not know. Let her go on.', ire: 25, note: 'He wants the rest of the story.' },
  ] },
};

/** The first of the three shots set in the afternoon that she remembers; props/lust/memory.ts builds that room at ROOM, and moves its shadows by these shots. */
export const READING = 3, ROOM: V3 = { x: S.x, y: -400, z: S.z };
const m = (x: number, y: number, z: number): V3 => ({ x: ROOM.x + x, y: ROOM.y + y, z: ROOM.z + z });
export const book: Scene = {
  id: 'lust-book', canto: 'Canto V', teach: { point: 'Then it is the book’s fault. She never says that she chose. Dante is carried away too.', source: `Inferno 5.127–142; ${PREVIEW}` },
  shots: [
    ...over(say(D, 112, 114, 'Alas!\nHow many pleasant thoughts, how much desire,\nConducted these unto the dolorous pass!', 'How many sweet thoughts, and how much longing, brought them to this.'),
      cue(0, 0.5, near('dante', CALLS, HERE, 20, 4.6, { cast: { eyes: down(CALLS), then: [{ at: 0.6, eyes: eyes() }] } })),
      cue(0.5, 0.99, near('virgil', NEAR, CALLS, -26, 3.6, { cast: { yaw: NW + 0.9, eyes: 'dante' } }))),
    // The wrong question. He asks for the story, as a poet would.
    ...over(say(D, 118, 120, 'But tell me, at the time of those sweet sighs,\nBy what and in what manner Love conceded,\nThat you should know your dubious desires?', 'But tell me, when you had only sighs: how did love let you know what you both wanted?'),
      cue(1, 1.5, { dur: 5, from: s(-1.6, 1.75, 2.7), to: s(-1.75, 1.72, 2.3), look: s(-2.7, 1.55, -2.1), fov: 42, cast: [son(CALLS, { eyes: 'francesca', then: [go(0.05, 0.4, ASKS)] }), ...two()], film: { focus: 'dante', beats: [pale(s(-2.4, 2.1, 0.4), 5)] } }),
      cue(1.5, 1.99, near('dante', ASKS, HERE, 44, 3.8, { h: 0.36 }))),
    ...over(say(F, 121, 123, 'There is no greater sorrow\nThan to be mindful of the happy time\nIn misery, and that thy Teacher knows.', 'There is no greater pain than to remember a happy time in misery. Your teacher knows that.'),
      cue(2, 2.5, hood(5, ASKS, [-0.9, 1.9, 0.5])),
      cue(2.5, 2.99, near('virgil', ASIDE, HERE, 22, 4, { cast: { then: [{ at: 0.45, eyes: s(-1.6, 0, -3.1) }] } }))),
    // An afternoon. Two shadows on a wall, and a book in a lap.
    cue(3, 3.99, { dur: 8, from: m(0.28, 1.42, 1.95), to: m(0.1, 1.36, 2.65), look: m(0, 0.93, 1.05), lookTo: m(0, 1.3, 0), fov: 46, line: say(F, 127, 129, 'One day we reading were for our delight\nOf Launcelot, how Love did him enthral.\nAlone we were and without any fear.', 'One day we were reading, for pleasure, of Lancelot, and how love bound him. We were alone, and suspected nothing.'), film: { cut: 'dip', soft: 0, hand: 0.4, exact: true } }),
    cue(4, 4.99, { dur: 8, from: m(0.06, 1.38, 2.4), to: m(0, 1.4, 1.95), look: m(0, 1.38, 0), fov: 42, line: say(F, 133, 135, 'When as we read of the much-longed-for smile\nBeing by such a noble lover kissed,\nThis one, who ne’er from me shall be divided,', 'When we read how that longed-for smile was kissed by such a lover, this man, who will never be parted from me,'), film: { soft: 0, hand: 0.4, exact: true } }),
    cue(5, 5.99, { dur: 8, from: m(0, 1.36, 2.3), to: m(0.04, 1.34, 2.6), look: m(0, 1.36, 0), lookTo: m(0.06, 1.02, 0), fov: 46, line: say(F, 136, 136, 'Kissed me upon the mouth all palpitating.', 'kissed me on the mouth, all trembling.'), film: { soft: 0, hand: 0.4, exact: true, beats: [{ at: 0.6, sound: { name: 'cloak', p: m(0.2, 0.8, 1), db: 6, rate: 0.7 } }, { at: 0.78, sound: { name: 'cloak', p: m(0.5, 0, 1), db: -2, rate: 0.7 } }] } }),
    // It is the book’s fault too, and the man’s who wrote it. Dante writes books.
    ...over(say(F, 137, 138, 'Galeotto was the book and he who wrote it.\nThat day no farther did we read therein.', 'The book was our go-between, and so was the man who wrote it. That day we read no more.'),
      cue(6, 6.5, hood(4.6, ASKS, [-1.15, 1.9, 0.35], { film: { cut: 'dip', focus: 'francesca', soft: 0.6, hand: 0.4, exact: true, beats: [pale(s(-2.4, 2.4, -0.6), 4)] } })),
      cue(6.5, 6.99, near('dante', ASKS, HERE, 30, 4, { h: 0.48, push: 0.1 }))),
    cue(7, 7.99, { dur: 4.6, from: s(-3.1, 1.2, -2.5), to: s(-2.9, 1.2, -2.35), look: s(-1.45, 1.38, -1.2), fov: 36, cast: [son(ASKS, { eyes: 'paolo', then: [{ at: 0.24, pose: 'hands', eyes: null }] })], film: { focus: 'dante', hand: 0.3, beats: [pale(s(-2.6, 1.9, -2.3), 4), { at: 0.1, sound: { name: 'sigh', p: WEEPS, db: 4, rate: 1.2 } }, { at: 0.55, sound: { name: 'sigh', p: WEEPS, db: 4, rate: 1 } }] } }),
    cue(8, 8.99, { dur: 5.6, from: s(-3.4, 0.55, 1.2), to: s(-3.3, 0.35, 1.05), look: s(-1.6, 0.85, -1.1), lookTo: s(-1.7, 0.3, -1.2), fov: 52, cast: [son(ASKS, { pose: 'hands', eyes: undefined, then: [{ at: 0.34, pose: 'fallen' }] }), sage(ASIDE, { then: [go(0.42, 0.7, [-0.5, 0, -1.9])] })], line: say(D, 141, 142, 'I swooned away as if I had been dying,\nAnd fell, even as a dead body falls.', 'I fainted, for pity, as if I were dying. And I fell, as a dead body falls.'), film: { focus: 'dante', hand: 0.5, beats: [pale(s(-2.6, 1.6, 0.4), 4), { at: 0.46, shake: 0.35, secs: 0.5, sound: { name: 'land_crush', p: s(-1.8, 0, -1.4), db: -4, rate: 0.8 }, burst: { p: s(-1.8, 0.1, -1.4), what: 'dust', size: 1.2, n: 14, wide: 1.4, deep: 1 } }] } }),
    cue(9, 9.99, { dur: 5.6, from: s(1.6, 3, 2.6), to: s(3, 7.5, 4.4), look: s(-3.2, 0.9, -2.5), lookTo: s(-15, 10.4, -11.8), fov: 54, cast: [son(ASKS, { pose: 'fallen', eyes: undefined }), sage([-0.5, 0, -1.9]), ...two(HERE, [-20, 14, -15.5], ASKS)], film: { beats: [{ at: 0.08, sound: { name: 'gust', p: s(-6, 4, -4), db: 8, rate: 0.7 } }, { at: 0.4, sound: { name: 'gust', p: s(-10, 8, -8), db: 6, rate: 0.9 } }] } }),
  ],
};
