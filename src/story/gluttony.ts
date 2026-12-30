import { v } from '../sim/math.ts';
import type { V3 } from '../sim/types.ts';
import { G } from '../levels/gluttony/plan.ts';
import { brow, face, heard, lit, looks, over, toward } from './frame.ts';
import type { Cast, Line, Scene, Shot } from './types.ts';

const by = (o: V3, x: number, y: number, z: number) => v(o.x + x, o.y + y, o.z + z);
const who = (name: string, p: V3, yaw: number, pose: Cast['pose'] = 'stand', to?: V3): Cast => ({ who: name, p, yaw, pose, to });
const W = G.wake, T = G.hall.high, C = G.ciacco, N = G.nave, K = G.crown, H = v(G.chimney.x, 26, G.chimney.z), E = v(0, G.descent.y, G.descent.z), S = G.clinging;
const say = (who: string, a: number, b: number, text: string): Line => ({ who, text, ref: [6, a, b] });
const Pi = Math.PI, preview = 'https://www.theascent.io/p/the-spiritual-harm-of-gluttony (free preview)';
/** Dante and Virgil stand to one side of Ciacco, seen from behind; he faces them. */
const danteC = who('dante', by(C, -2.6, 0, 1.6), -1.02), virgilC = who('virgil', by(C, -3.6, 0, 2.7), -1), sits = who('ciacco', C, 1.02 + Pi / 2, 'sit');

/** Cerberus, for the ear; and the mud each head throws as it comes up, `x` metres across the picture. */
const B = by(N, 0, 2, -5), MUD = 0x1d1712, mud = (x: number, size: number) => [{ p: by(N, x, 0.1, -3), what: 'spray' as const, size, n: 80, wide: 1.4, deep: 1.4, tint: MUD }, { p: by(N, x, 0.1, -3), what: 'dust' as const, size: size * 0.6, n: 8, wide: 1.4, deep: 1.4, tint: 0x3a3a36 }], clods = (x: number, n: number) => ({ p: by(N, x, 0.2, -3), n, size: 0.45, speed: 6, wide: 1.4, deep: 1.4, floor: N.y, tone: 'earth' as const });

/** What he looks out at: the rain, far down the hall. */
const RAIN = v(0, 3, -72);
/** They came to the smell of the open oven. */
const eaten: Cast[] = [who('shade', v(-9, 0.5, -127), 0.4, 'fallen'), who('shade', v(-6, 0.5, -124.6), 2.1, 'fallen'), who('shade', v(-11.6, 0.5, -124), 1.1, 'fallen'), who('shade', v(-3.4, 0.5, -128.6), -0.6, 'fallen'), who('shade', v(-7.4, 0.5, -130.6), 0.2, 'kneel')];
const roof: Cast[] = [who('shade', by(H, -0.25, 0, -1.4), -1.5, 'embrace'), who('shade beneath', by(H, 0.3, 0, -1.4), 1.5, 'kneel')];
/** Where the two heads are, he on his feet and the other sitting in the mud. Ciacco is seen from behind him or over his shoulder, never in the face. */
const CD = brow(danteC.p), CC = by(C, 0, 0.98, 0), nape = (side: number, dur: number, h = 0.3): Shot => ({ dur, ...face(CC, toward(CD, C) + side, { h, fov: 20, y: 0.05 }), cast: [sits, danteC, virgilC], film: { focus: CC, soft: 0.8, exact: true, beats: [lit(by(C, 2.4, 2.2, -2.2), 0xcdd8ff, 5)] } });
const him = (side: number, dur: number, h = 0.32, o: Parameters<typeof looks>[6] = {}): Shot => looks('dante', danteC.p, danteC.yaw, CC, side, dur, { h, ...o });

const scenes: Scene[] = [
  { id: 'gluttony-wake', canto: 'Inferno 6.1–12',
    teach: { point: 'Pity felled him at the end of the last circle. He wakes already in the next: he did not walk here, he was carried.', source: 'Inferno 5.139–142 and 6.1–6' },
    shots: [
      ...over(say('Dante', 1, 2, 'At the return of consciousness, that closed\nBefore the pity of those two relations'),
        { dur: 4.4, from: by(W, 3.2, 0.32, -3.4), to: by(W, 2.9, 0.38, -3.1), look: by(W, -0.1, 0.45, 0), fov: 27, cast: [who('dante', W, 0.4, 'wake'), who('virgil', by(W, -1.6, 0, 2), -0.6)], film: { black: [0.1, 0.5], exact: true, focus: 'dante' } },
        looks('dante', by(W, 0, 0, -1), 0, RAIN, 24, 3)),
      ...over(say('Dante', 4, 5, 'New torments I behold, and new tormented\nAround me, whichsoever way I move'),
        { dur: 3.6, from: by(W, 1.2, 1.9, 3.4), to: by(W, 1, 1.9, 2.6), look: by(W, 0, 1.2, -8), fov: 40, cast: [who('dante', by(W, 0, 0, -1), 0), who('virgil', by(W, -1.7, 0, -1.6), -0.3)] },
        looks('virgil', by(W, -1.7, 0, -1.6), -0.3, by(W, 0, 1.6, -1), -28, 2.8)),
      ...over(say('Dante', 7, 8, 'In the third circle am I of the rain\nEternal, maledict, and cold, and heavy'),
        { dur: 5, from: v(2, 15.5, -8), to: v(0, 13, -20), look: v(0, 0, -72), lookTo: v(0, 1, -90), fov: 46 },
        { ...looks('dante', by(W, 0, 0, -1), 0, v(-3, 40, -20), -30, 3, { h: 0.36 }) }),
    ] },
  { id: 'gluttony-hail', canto: 'Inferno 6.10–11', talk: true,
    teach: { point: 'The rain never slackens and never changes. They wanted always more, and more of the same is what they have.', source: 'Inferno 6.7–12' },
    shots: heard(say('Dante', 10, 11, 'Huge hail, and water sombre-hued, and snow,\nAthwart the tenebrous air pour down amain')) },
  { id: 'gluttony-table', canto: 'Inferno 6.12',
    teach: { point: 'Appetite is not the fault. Letting it go on without a reason is. Nothing here will ever be enough, and it is still laid.', source: 'Inferno 6.12; cf. 6.53' },
    shots: [
      ...over(say('Dante', 12, 12, 'Noisome the earth is, that receiveth this.'),
        { dur: 4, from: by(T, -4.2, 1.9, 5), to: by(T, -3.6, 1.6, 4.2), look: by(T, 0.2, 0.3, -1.5), fov: 34, cast: [who('dante', by(T, 0, 0, 2.6), 0)] },
        looks('dante', by(T, 0, 0, 2.6), 0, by(T, 0, 0.9, 0), -34, 3.4, { h: 0.36, colour: 0xffb070 })),
    ],
    choice: { prompt: 'It is laid for you. It has been laid a long time.', options: [
      { id: 'eat', text: 'Sit, and eat.', ire: 12, note: 'You are whole again, and you are heavy.' },
      { id: 'leave', text: 'Leave it.', ire: 24, note: 'You go on hungry, and light.' },
    ] } },
  { id: 'gluttony-rends', canto: 'Inferno 6.13–18',
    teach: { point: 'They came for the smell of it, and it was not for them. Here the hungry are what is eaten.', source: 'Inferno 6.13–18' },
    shots: [
      ...over(say('Dante', 14, 15, 'With his three gullets like a dog is barking\nOver the people that are there submerged.'),
        { dur: 4.2, from: v(6.6, 7.5, -137), to: v(7, 8.1, -138), look: v(-7, 0.4, -121), fov: 44, cast: [who('dante', by(G.flue, -0.8, 0, 0.6), 0.75), ...eaten] },
        looks('dante', by(G.flue, -0.8, 0, 0.6), 0.75, v(-7, 0.5, -127), 26, 3, { colour: 0xffa060 })),
      ...over(say('Dante', 18, 18, 'He rends the spirits, flays, and quarters them.'),
        { dur: 3.4, from: v(-5.4, 1.1, -126.6), to: v(-5.7, 1.1, -127.1), look: v(-7.4, 1.0, -130.6), fov: 30, cast: eaten, film: { focus: v(-7.4, 1, -130.6), hand: 1.2, beats: [lit(v(-5, 2.4, -128))] } },
        { ...looks('dante', by(G.flue, -0.8, 0, 0.6), 0.75, v(-7, 0.5, -127), 34, 2.8, { h: 0.38, colour: 0xffa060 }) }),
    ] },
  { id: 'gluttony-shelter', canto: 'Inferno 6.19–21',
    teach: { point: 'The only kindness in the circle: each body is a roof for another. It changes nothing, and it is still a kindness.', source: 'Inferno 6.20' },
    shots: [
      { dur: 4, from: by(H, 7, 3.4, 8), to: by(H, 5.4, 2.6, 6.6), look: by(H, 0, 0.8, -1), fov: 34, line: say('Dante', 19, 19, 'Howl the rain maketh them like unto dogs'), cast: [...roof, who('dante', by(H, 0.8, 0, 1.6), 0.2)] },
      ...over(say('Dante', 20, 20, 'One side they make a shelter for the other'),
        { dur: 3.6, from: by(H, -1.6, 1.5, 2.9), to: by(H, -1.2, 1.5, 2.5), look: by(H, 0.1, 0.95, -1.4), fov: 32, cast: roof },
        looks('dante', by(H, 0.8, 0, 1.6), 0.2, by(H, 0, 1.2, -1.4), -30, 3, { h: 0.35 })),
      { dur: 4.4, from: by(H, 0.4, 2.4, 4.4), to: by(H, 0.4, 3.6, 5.6), look: v(0, 4, -190), fov: 44, line: say('Dante', 21, 21, 'Oft turn themselves the wretched reprobates'), cast: [who('dante', by(H, 0.8, 0, 1.6), 0.6)] },
    ] },
  { id: 'gluttony-cerberus', canto: 'Inferno 6.13–17',
    teach: { point: 'The guardian is the lesson. Three mouths and one belly: a rational soul fallen into the bestial.', source: preview },
    shots: [
      ...over(say('Dante', 13, 14, 'Cerberus, monster cruel and uncouth,\nWith his three gullets like a dog is barking'),
        { dur: 4, cue: [0, 0.99], from: v(3, 27.6, K.z + 2.5), to: v(2.7, 27.2, K.z + 0.6), look: v(1, 17, K.z - 34), fov: 48, cast: [who('dante', v(1.7, 25, K.z - 2.9), 0), who('virgil', v(3.5, 25, K.z - 2.6), 0.2)] },
        { ...looks('dante', v(1.7, 25, K.z - 2.9), 0, by(N, 0, 2, -7), -26, 3), cue: [0.99, 0.999] }),
      { dur: 6.5, cue: [1, 1.99], from: v(-5, 4, N.z + 24), to: v(-3.4, 0, N.z + 12), look: by(N, 0, 1, -6), fov: 42, line: say('Dante', 16, 17, 'Red eyes he has, and unctuous beard and black,\nAnd belly large, and armed with claws his hands') },
    ] },
  { id: 'gluttony-earth', canto: 'Inferno 6.22–27',
    teach: { point: 'Virgil does not fight him. He bends down, and takes up what is lying there.', source: 'Inferno 6.25–27' },
    shots: [
      // One take, low, between the two of them. He wakes a head at a time: nose, ears, eyes (render/cine/acts/cerberus.ts keeps the same time).
      { dur: 9.5, from: by(N, 0.2, 1.5, 8.6), to: by(N, 0, 0.6, 3.2), look: by(N, 0, 1.5, -4), lookTo: by(N, 0, 3, -2), fov: 60, line: { who: 'Dante', text: 'When Cerberus perceived us, the great worm!\nHis mouths he opened, and displayed his tusks', ref: [6, 22, 23] },
        cast: [who('dante', by(N, 2, 0, 4.4), 0.25, 'stand', by(N, 2.5, 0, 5)), who('virgil', by(N, -2.3, 0, 4.8), -0.2)], cue: [0, 0.99], film: { path: 'line', hand: 1.8, exact: true, focus: B, beats: [
          { at: 0.05, sound: { name: 'g_snuffle', p: B } },
          { at: 0.17, shake: 0.7, secs: 0.8, burst: mud(0, 6), rubble: clods(0, 12), sound: [{ name: 'growl', p: B, db: 2 }, { name: 'land_crush', p: B, db: -4 }] },
          { at: 0.34, shake: 0.8, secs: 0.8, burst: mud(-2.4, 6), rubble: clods(-2.4, 12), sound: { name: 'land_crush', p: B, db: -3 } },
          { at: 0.26, shake: 0.6, secs: 0.8, burst: mud(2.4, 6), rubble: clods(2.4, 12), sound: [{ name: 'g_growl', p: B }, { name: 'land_crush', p: B, db: -4 }] },
          { at: 0.41, shake: 0.5, secs: 1, burst: { p: by(N, 0, 0, -6), what: 'dust', size: 6, n: 14, wide: 5, deep: 6, tint: 0x3a3a36 }, sound: { name: 'g_earth', p: B, db: -2 } },
          { at: 0.54, shake: 2.4, secs: 2, slow: [0.28, 0.9], burst: [{ p: by(N, 0, 0, -3), what: 'spray', size: 12, n: 160, wide: 7, deep: 3, tint: MUD }, { p: by(N, 0, 0, -3), what: 'dust', size: 9, n: 22, wide: 6, deep: 3, tint: 0x3a3a36 }, ...[-1.7, 0, 1.8].map(x => ({ p: by(N, x, 3.4, -0.2), what: 'spray' as const, size: 2.2, n: 26, wide: 0.6, deep: 0.4, tint: 0x7d8a8c }))], rubble: { ...clods(0, 40), speed: 8, wide: 7, p: by(N, 0, 0.3, -3) }, sound: [{ name: 'g_slam', p: B, db: 3 }, { name: 'g_roar', p: B, db: 5, after: 0.05 }, { name: 'roar', p: B, db: 2, rate: 0.7, after: 0.12 }] },
        ] } },
      ...over(say('Dante', 25, 26, 'And my Conductor, with his spans extended,\nTook of the earth, and with his fists well filled'),
        { dur: 2.6, cue: [1, 1.3], ...face(by(N, 2.5, 1.62, 5), 154, { h: 0.33, fov: 19, push: 0.1 }), cast: [{ ...who('dante', by(N, 2.5, 0, 5), 0.25), eyes: by(N, 0, 3, -5) }], film: { focus: 'dante', hand: 1.8, beats: [lit(by(N, 4, 2.4, 2.6))] } },
        { dur: 3.6, cue: [1.3, 1.99], from: by(N, -4.4, 1, 22.6), to: by(N, -4.8, 1.3, 21.6), look: by(N, -8, 0.9, 18), fov: 34, cast: [who('virgil', by(N, -6.4, 0, 19.4), 1.2, 'kneel'), who('dante', by(N, -4.2, 0, 17.6), 1.2)] }),
      { dur: 6.5, from: by(N, -6.9, 1.4, 10), to: by(N, -6.1, 1.3, 8.8), look: by(N, -2.6, 2.3, -1), lookTo: by(N, -2.3, 2, 0.6), fov: 50, line: { who: 'Dante', text: 'He threw it into those rapacious gullets', ref: [6, 27, 27] }, cast: [who('virgil', by(N, -4.3, 0, 7.4), -0.4, 'reach')],
        cue: [2, 2.99], film: { hand: 1.8, exact: true, focus: by(N, -2.4, 2, 1), beats: [
          { at: 0.12, sound: { name: 'g_growl', p: B, db: 2 } }, { at: 0.3, shake: 0.6, secs: 0.8, burst: { p: by(N, -1, 0, -4), what: 'spray', size: 6, n: 40, wide: 5, deep: 2, tint: MUD }, sound: { name: 'g_roar', p: B, db: 3 } },
          { at: 0.37, slow: [0.25, 0.7], sound: { name: 'gust', p: by(N, -4, 1.5, 7), db: 2 } },
          { at: 0.48, shake: 1.3, secs: 1, burst: { p: by(N, -2.4, 2.4, 2.6), what: 'spray', size: 4, n: 90, wide: 4, deep: 1, tint: MUD }, rubble: { p: by(N, -2.4, 2.4, 2.6), n: 34, size: 0.22, speed: 3.5, wide: 4, deep: 0.8, dir: v(-0.2, 0.7, 0.5), floor: N.y, tone: 'earth' }, sound: [{ name: 'land_crush', p: B, db: 2 }, { name: 'g_bite', p: B, db: 3 }] },
          { at: 0.88, shake: 0.4, sound: { name: 'g_growl', p: B, db: 3 } },
        ] } },
    ] },
  { id: 'gluttony-quiet', canto: 'Inferno 6.28–33',
    teach: { point: 'Appetite does not care what it is given. Dirt will do, and he is quiet.', source: 'Inferno 6.25–33' },
    shots: [
      ...over(say('Dante', 29, 30, 'And quiet grows soon as his food he gnaws,\nFor to devour it he but thinks and struggles'),
        { dur: 5, from: by(N, -7.4, 17.4, -31), to: by(N, -6.6, 16.6, -30), look: by(N, -0.6, 0.4, -14), fov: 54, cast: [who('virgil', by(N, -2.6, 12, -28.3), Pi), who('dante', by(N, -4.2, 12, -28.5), Pi)] },
        looks('dante', by(N, -4.2, 12, -28.5), Pi, by(N, -0.6, 1, -8), 26, 3.4, { h: 0.35 })),
    ] },
  { id: 'gluttony-ciacco', canto: 'Inferno 6.34–90',
    teach: { point: 'Dante pities again, and now he also asks. Pity is turning into a wish to understand; and he learns that being “worthy” on earth was not enough.', source: 'Inferno 6.58–63 and 6.79–87' },
    shots: [
      ...over(say('Dante', 35, 36, 'and we placed our feet\nUpon their vanity that person seems'),
        { dur: 4, from: by(C, 5, 5.2, 17), to: by(C, 3.4, 3.8, 12), look: by(C, -3, 0.4, 2), fov: 40, cast: [who('dante', by(C, -3, 0, 10), 0, 'stand', by(C, -3, 0, 6)), who('virgil', by(C, -4.4, 0, 9), 0, 'stand', by(C, -4.4, 0, 5))] },
        { dur: 2.8, from: by(C, -0.6, 0.45, 5.2), to: by(C, -0.8, 0.45, 5), look: by(C, -3, 0.5, 5.4), fov: 32, cast: [who('dante', by(C, -3, 0, 7), 0, 'stand', by(C, -3, 0, 4.4))], film: { exact: true, soft: 0.6, focus: by(C, -3, 0.4, 5.4) } }),
      ...over(say('Ciacco', 41, 42, 'recall me, if thou canst;\nThyself wast made before I was unmade.'),
        { dur: 3.4, from: by(C, -4.4, 1.9, 5), to: by(C, -4.1, 1.8, 4.5), look: by(C, 0, 0.6, 0), fov: 34, cast: [danteC, sits] },
        nape(40, 3.2)),
      ...over(say('Dante', 43, 44, 'The anguish which thou hast\nPerhaps doth draw thee out of my remembrance'),
        him(26, 3.4),
        { dur: 3, from: by(C, 1.4, 1.1, -1.9), to: by(C, 1.5, 1.2, -2.2), look: by(C, -2.8, 1.1, 1.8), fov: 36, cast: [danteC, virgilC, sits] }),
      ...over(say('Ciacco', 52, 54, 'You citizens were wont to call me Ciacco;\nFor the pernicious sin of gluttony\nI, as thou seest, am battered by this rain'),
        nape(28, 3.4, 0.36),
        him(36, 3, 0.35),
        { dur: 3.2, from: by(C, 5.2, 0.5, -4), to: by(C, 4.8, 0.5, -3.7), look: by(C, -0.6, 0.9, 0.4), fov: 26, cast: [sits, danteC, virgilC], film: { exact: true, soft: 0.5, focus: CC } }),
      { ...him(20, 4, 0.4, { push: 0.12, then: [{ at: 0.7, eyes: by(C, -1.2, 0, 0.6) }] }), line: say('Dante', 58, 59, 'Ciacco, thy wretchedness\nWeighs on me so that it to weep invites me') },
      // The first word of his own ruin: Dante's party will be driven out of Florence, and Dante with it.
      ...over(say('Dante', 60, 61, 'But tell me, if thou knowest, to what shall come\nThe citizens of the divided city;'),
        { ...him(34, 3.2, 0.33), },
        { ...looks('virgil', virgilC.p, virgilC.yaw, CD, 30, 2.6) }),
      ...over(say('Ciacco', 64, 66, 'They, after long contention,\nWill come to bloodshed; and the rustic party\nWill drive the other out with much offence.'),
        { dur: 3.6, from: by(C, 2.7, 1, 3.7), to: by(C, 2.4, 1, 3.2), look: by(C, -0.3, 0.9, 0.1), fov: 34, cast: [sits, danteC, virgilC] },
        him(24, 3.6, 0.42, { push: 0.14 })),
      ...over(say('Ciacco', 74, 75, 'Envy and Arrogance and Avarice\nAre the three sparks that have all hearts enkindled'),
        nape(48, 3.2, 0.33),
        { dur: 3, from: by(C, 3.4, 0.6, 3.6), to: by(C, 3, 0.6, 3.3), look: by(C, -0.2, 0.8, 0), fov: 30, cast: [sits, danteC, virgilC] }),
      ...over(say('Ciacco', 85, 86, 'They are among the blacker souls;\nA different sin downweighs them to the bottom'),
        him(30, 3, 0.34, { then: [{ at: 0.35, eyes: by(C, -1.6, -2, 0.8) }] }),
        { dur: 3.6, from: by(C, -0.4, 5.5, 6), to: by(C, -0.4, 6.5, 7), look: by(C, -0.6, 0, -1), fov: 38, cast: [sits, danteC, virgilC] }),
      ...over(say('Ciacco', 88, 89, 'But when thou art again in the sweet world,\nI pray thee to the mind of others bring me'),
        nape(22, 3.4, 0.4),
        him(28, 3.4, 0.36)),
    ],
    choice: { prompt: 'He asks only to be remembered.', options: [
      { id: 'promise', text: 'I will say your name.', ire: 16, note: 'Mercy, freely given. He does not hear the end of it.' },
      { id: 'ask', text: 'What brought you to this?', ire: 24, note: 'The better question. He has already answered it.' },
      { id: 'silence', text: 'Say nothing.', ire: 30, note: 'You keep your silence, and he keeps his.' },
    ] } },
  { id: 'gluttony-wakes-no-more', canto: 'Inferno 6.91–99',
    teach: { point: 'The mind goes out of him between one word and the next. What is lost here is not food or comfort but the self that could speak.', source: 'Inferno 6.91–99' },
    shots: [
      ...over(say('Dante', 92, 93, 'Eyed me a little, and then bowed his head;\nHe fell therewith prone like the other blind'),
        { ...nape(34, 2.8, 0.3), cast: [who('ciacco', C, 1.02 + Pi / 2, 'weep'), danteC] },
        { dur: 2.6, from: by(C, 2.6, 0.5, -2.2), to: by(C, 2.5, 0.5, -2.1), look: by(C, -0.6, 0.35, 0.4), fov: 34, cast: [who('ciacco', C, 1.02 + Pi / 2, 'fallen'), danteC], film: { exact: true, focus: by(C, 0, 0.4, 0), beats: [{ at: 0.02, shake: 0.4, secs: 0.5, burst: { p: by(C, -0.4, 0.1, 0.4), what: 'spray', size: 2, n: 50, wide: 1.2, deep: 0.8, tint: MUD }, sound: { name: 'land_crush', p: C, db: -4 } }] } },
        him(24, 2.6, 0.38, { then: [{ at: 0, eyes: by(C, 0, 0.2, 0) }] })),
      ...over(say('Virgil', 94, 95, 'He wakes no more\nThis side the sound of the angelic trumpet'),
        looks('virgil', virgilC.p, virgilC.yaw, CD, 30, 3.4),
        { dur: 4.4, from: by(C, -3, 3, 8), to: by(C, -3, 9, 13), look: by(C, -1, 0, -4), fov: 44, cast: [who('ciacco', C, 1.02 + Pi / 2, 'fallen'), danteC, virgilC] }),
    ] },
  { id: 'gluttony-trumpet', canto: 'Inferno 6.96–99', talk: true,
    teach: { point: 'Every one of them will have his body back, and hear the last sentence in it.', source: 'Inferno 6.96–99' },
    shots: heard(say('Virgil', 98, 99, 'Shall reassume his flesh and his own figure,\nShall hear what through eternity re-echoes')) },
  { id: 'gluttony-science', canto: 'Inferno 6.100–108', talk: true,
    teach: { point: 'The more whole a thing is, the more it can feel, joy and pain alike. To be numb is not to be spared.', source: 'Inferno 6.106–108; Aristotle is the “science”' },
    shots: heard(say('Dante', 103, 104, 'Master, these torments here,\nWill they increase after the mighty sentence'), say('Virgil', 106, 108, 'Return unto thy science,\nWhich wills, that as the thing more perfect is,\nThe more it feels of pleasure and of pain')) },
  { id: 'gluttony-like-sin', canto: 'Inferno 6.55–57',
    teach: { point: 'He never asked for company in it, and there is no company in it: thousands with the one fault, and each of them alone.', source: 'Inferno 6.55–57' },
    shots: [
      ...over(say('Ciacco', 55, 55, 'And I, sad soul, am not the only one,'),
        { dur: 3.4, from: by(S, 1.6, 2.4, 7.4), to: by(S, 1.2, 2.1, 6.4), look: by(S, -0.6, 0.6, 0), fov: 36, cast: [who('shade', by(S, -1.4, 0, -0.6), 1.5, 'kneel'), who('dante', by(S, 1.2, 0, 1), 0.9)] }),
      ...over(say('Ciacco', 56, 57, 'For all these suffer the like penalty\nFor the like sin'),
        looks('dante', by(S, 1.2, 0, 1), 0.9, by(S, -1.4, 0.8, -0.6), -28, 3),
        { dur: 3.4, from: by(S, 1.6, 1.3, 1.9), to: by(S, 1.3, 1.2, 1.5), look: by(S, -1.4, 0.7, -0.6), fov: 32, cast: [who('shade', by(S, -1.4, 0, -0.6), 1.5, 'kneel')] }),
    ] },
  { id: 'gluttony-descent', canto: 'Inferno 6.112–115',
    teach: { point: 'Appetite for food gives way to appetite for things. The next guardian is the god of wealth.', source: 'Inferno 6.115 and 7.1–15' },
    shots: [
      ...over(say('Dante', 114, 114, 'We came unto the point where the descent is'),
        { dur: 3.4, from: by(E, 7, 6, 9), to: by(E, 5, 4.4, 7), look: by(E, 0, 1, -4), fov: 42, cast: [who('dante', by(E, 0.4, 0, -1), 0, 'stand', by(E, 0.4, 0, -4)), who('virgil', by(E, -1.2, 0, -2), 0, 'stand', by(E, -1.2, 0, -5))] },
        looks('dante', by(E, 0.4, 0, -21), 0, by(E, 0, -9, -44), 28, 2.6, { colour: 0xffa850 })),
      { dur: 5, from: by(E, 2.2, 3.6, -15), to: by(E, 1.6, 5.4, -16.6), look: by(E, 0, -9, -44), fov: 40, line: say('Dante', 115, 115, 'There we found Plutus the great enemy'), cast: [who('dante', by(E, 0.4, 0, -21), 0), who('virgil', by(E, -1.2, 0, -21.4), 0)] },
    ] },
];
export default scenes;
