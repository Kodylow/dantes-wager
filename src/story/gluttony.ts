import { v } from '../sim/math.ts';
import type { V3 } from '../sim/types.ts';
import { G } from '../levels/gluttony/plan.ts';
import type { Cast, Scene } from './types.ts';

const by = (o: V3, x: number, y: number, z: number) => v(o.x + x, o.y + y, o.z + z);
const who = (name: string, p: V3, yaw: number, pose: Cast['pose'] = 'stand', to?: V3): Cast => ({ who: name, p, yaw, pose, to });
const W = G.wake, T = G.hall.high, C = G.ciacco, N = G.nave, K = G.crown, H = v(G.chimney.x, 26, G.chimney.z), P = G.trumpet, E = v(0, G.descent.y, G.descent.z), S = G.clinging;
const Pi = Math.PI, preview = 'https://www.theascent.io/p/the-spiritual-harm-of-gluttony (free preview)';
/** Dante and Virgil stand to one side of Ciacco, seen from behind; he faces them. */
const danteC = who('dante', by(C, -2.6, 0, 1.6), -1.02), virgilC = who('virgil', by(C, -3.6, 0, 2.7), -1), sits = who('ciacco', C, 1.02 + Pi / 2, 'sit');

/** Cerberus, for the ear; and the mud each head throws as it comes up, `x` metres across the picture. */
const B = by(N, 0, 2, -5), MUD = 0x1d1712, mud = (x: number, size: number) => [{ p: by(N, x, 0.1, -3), what: 'spray' as const, size, n: 80, wide: 1.4, deep: 1.4, tint: MUD }, { p: by(N, x, 0.1, -3), what: 'dust' as const, size: size * 0.6, n: 8, wide: 1.4, deep: 1.4, tint: 0x3a3a36 }], clods = (x: number, n: number) => ({ p: by(N, x, 0.2, -3), n, size: 0.45, speed: 6, wide: 1.4, deep: 1.4, floor: N.y, tone: 'earth' as const });

const scenes: Scene[] = [
  { id: 'gluttony-wake', canto: 'Inferno 6.1–12',
    teach: { point: 'Pity felled him at the end of the last circle. He wakes already in the next: he did not walk here, he was carried.', source: 'Inferno 5.139–142 and 6.1–6' },
    shots: [
      { dur: 6.5, from: by(W, 3.4, 0.5, -4.5), to: by(W, 2.8, 0.7, -4), look: by(W, 0, 0.4, 0), fov: 36, line: { who: 'Dante', text: 'At the return of consciousness, that closed\nBefore the pity of those two relations', ref: [6, 1, 2] }, cast: [who('dante', W, 0.4, 'fallen'), who('virgil', by(W, -1.6, 0, 2), -0.6)] },
      { dur: 6, from: by(W, 1.2, 1.9, 3.4), to: by(W, 1, 1.9, 2.6), look: by(W, 0, 1.2, -8), fov: 46, line: { who: 'Dante', text: 'New torments I behold, and new tormented\nAround me, whichsoever way I move', ref: [6, 4, 5] }, cast: [who('dante', by(W, 0, 0, -1), 0, 'kneel'), who('virgil', by(W, -1.7, 0, -1.6), -0.3)] },
      { dur: 8, from: v(2, 15.5, -8), to: v(0, 13, -20), look: v(0, 0, -72), lookTo: v(0, 1, -90), fov: 52, line: { who: 'Dante', text: 'In the third circle am I of the rain\nEternal, maledict, and cold, and heavy', ref: [6, 7, 8] } },
      { dur: 7, from: v(-7.5, 2.6, -62), to: v(-7.5, 2.4, -70), look: v(0, 1, -84), lookTo: v(0, 1.4, -96), fov: 44, line: { who: 'Dante', text: 'Huge hail, and water sombre-hued, and snow,\nAthwart the tenebrous air pour down amain', ref: [6, 10, 11] } },
    ] },
  { id: 'gluttony-table', canto: 'Inferno 6.12',
    teach: { point: 'Appetite is not the fault. Letting it go on without a reason is. Nothing here will ever be enough, and it is still laid.', source: 'Inferno 6.12; cf. 6.53' },
    shots: [
      { dur: 7, from: by(T, -4.2, 1.9, 5), to: by(T, -3.6, 1.6, 4.2), look: by(T, 0.2, 0.3, -1.5), fov: 40, line: { who: 'Dante', text: 'Noisome the earth is, that receiveth this.', ref: [6, 12, 12] }, cast: [who('dante', by(T, 0, 0, 2.6), 0)] },
    ],
    choice: { prompt: 'It is laid for you. It has been laid a long time.', options: [
      { id: 'eat', text: 'Sit, and eat.', ire: 12, note: 'You are whole again, and you are heavy.' },
      { id: 'leave', text: 'Leave it.', ire: 24, note: 'You go on hungry, and light.' },
    ] } },
  { id: 'gluttony-rends', canto: 'Inferno 6.13–18',
    teach: { point: 'They came for the smell of it, and it was not for them. Here the hungry are what is eaten.', source: 'Inferno 6.13–18' },
    shots: [
      { dur: 6.5, from: v(6.6, 7.5, -137), to: v(7, 8.1, -138), look: v(-7, 0.4, -121), fov: 52, line: { who: 'Dante', text: 'With his three gullets like a dog is barking\nOver the people that are there submerged.', ref: [6, 14, 15] }, cast: [who('dante', by(G.flue, -0.8, 0, 0.6), 0.75), who('shade', v(-9, 0.5, -127), 0.4, 'fallen'), who('shade', v(-6, 0.5, -124.6), 2.1, 'fallen'), who('shade', v(-11.6, 0.5, -124), 1.1, 'fallen'), who('shade', v(-3.4, 0.5, -128.6), -0.6, 'fallen'), who('shade', v(-7.4, 0.5, -130.6), 0.2, 'kneel')] },
      { dur: 6.5, from: v(1.2, 1.7, -118.5), to: v(0.4, 1.6, -120), look: v(-7, 3.4, -140), fov: 46, line: { who: 'Dante', text: 'He rends the spirits, flays, and quarters them.', ref: [6, 18, 18] }, cast: [who('dante', v(-2.2, 0.5, -125), 0.3), who('shade', v(-7.4, 0.5, -130.6), 0.2, 'kneel'), who('shade', v(-3.4, 0.5, -128.6), -0.6, 'fallen')] },
    ] },
  { id: 'gluttony-shelter', canto: 'Inferno 6.19–21',
    teach: { point: 'The only kindness in the circle: each body is a roof for another. It changes nothing, and it is still a kindness.', source: 'Inferno 6.20' },
    shots: [
      { dur: 6, from: by(H, 7, 3.4, 8), to: by(H, 5.4, 2.6, 6.6), look: by(H, 0, 0.8, -1), fov: 40, line: { who: 'Dante', text: 'Howl the rain maketh them like unto dogs', ref: [6, 19, 19] }, cast: [who('shade', by(H, -0.25, 0, -1.4), -1.5, 'embrace'), who('shade beneath', by(H, 0.3, 0, -1.4), 1.5, 'kneel'), who('dante', by(H, 0.8, 0, 1.6), 0.2)] },
      { dur: 7, from: by(H, -1.6, 1.5, 2.9), to: by(H, -1.2, 1.5, 2.5), look: by(H, 0.1, 0.95, -1.4), fov: 36, line: { who: 'Dante', text: 'One side they make a shelter for the other', ref: [6, 20, 20] }, cast: [who('shade', by(H, -0.25, 0, -1.4), -1.5, 'embrace'), who('shade beneath', by(H, 0.3, 0, -1.4), 1.5, 'kneel')] },
      { dur: 6, from: by(H, 0.4, 2.4, 4.4), to: by(H, 0.4, 4.4, 6.4), look: v(0, 4, -190), fov: 50, line: { who: 'Dante', text: 'Oft turn themselves the wretched reprobates', ref: [6, 21, 21] }, cast: [who('dante', by(H, 0.8, 0, 1.6), 0.6)] },
    ] },
  { id: 'gluttony-cerberus', canto: 'Inferno 6.13–17',
    teach: { point: 'The guardian is the lesson. Three mouths and one belly: a rational soul fallen into the bestial.', source: preview },
    shots: [
      { dur: 6.5, from: v(3, 27.6, K.z + 2.5), to: v(2.7, 27.2, K.z + 0.6), look: v(1, 17, K.z - 34), fov: 54, line: { who: 'Dante', text: 'Cerberus, monster cruel and uncouth,\nWith his three gullets like a dog is barking', ref: [6, 13, 14] }, cast: [who('dante', v(1.7, 25, K.z - 2.9), 0), who('virgil', v(3.5, 25, K.z - 2.6), 0.2)] },
      { dur: 6.5, from: v(-5, 4, N.z + 24), to: v(-3.4, 0, N.z + 12), look: by(N, 0, 1, -6), fov: 42, line: { who: 'Dante', text: 'Red eyes he has, and unctuous beard and black,\nAnd belly large, and armed with claws his hands', ref: [6, 16, 17] } },
    ] },
  { id: 'gluttony-earth', canto: 'Inferno 6.22–27',
    teach: { point: 'Virgil does not fight him. He bends down, and takes up what is lying there.', source: 'Inferno 6.25–27' },
    shots: [
      // One take, low, between the two of them. He wakes a head at a time: nose, ears, eyes (render/cine/acts/cerberus.ts keeps the same time).
      { dur: 9.5, from: by(N, 0.2, 1.5, 8.6), to: by(N, 0, 0.6, 3.2), look: by(N, 0, 1.5, -4), lookTo: by(N, 0, 3, -2), fov: 60, line: { who: 'Dante', text: 'When Cerberus perceived us, the great worm!\nHis mouths he opened, and displayed his tusks', ref: [6, 22, 23] },
        cast: [who('dante', by(N, 2, 0, 4.4), 0.25, 'stand', by(N, 2.5, 0, 5)), who('virgil', by(N, -2.3, 0, 4.8), -0.2)], film: { path: 'line', hand: 1.8, exact: true, focus: B, beats: [
          { at: 0.05, sound: { name: 'g_snuffle', p: B } },
          { at: 0.17, shake: 0.7, secs: 0.8, burst: mud(0, 6), rubble: clods(0, 12), sound: [{ name: 'growl', p: B, db: 2 }, { name: 'land_crush', p: B, db: -4 }] },
          { at: 0.34, shake: 0.8, secs: 0.8, burst: mud(-2.4, 6), rubble: clods(-2.4, 12), sound: { name: 'land_crush', p: B, db: -3 } },
          { at: 0.26, shake: 0.6, secs: 0.8, burst: mud(2.4, 6), rubble: clods(2.4, 12), sound: [{ name: 'g_growl', p: B }, { name: 'land_crush', p: B, db: -4 }] },
          { at: 0.41, shake: 0.5, secs: 1, burst: { p: by(N, 0, 0, -6), what: 'dust', size: 6, n: 14, wide: 5, deep: 6, tint: 0x3a3a36 }, sound: { name: 'g_earth', p: B, db: -2 } },
          { at: 0.54, shake: 2.4, secs: 2, slow: [0.28, 0.9], burst: [{ p: by(N, 0, 0, -3), what: 'spray', size: 12, n: 160, wide: 7, deep: 3, tint: MUD }, { p: by(N, 0, 0, -3), what: 'dust', size: 9, n: 22, wide: 6, deep: 3, tint: 0x3a3a36 }, ...[-1.7, 0, 1.8].map(x => ({ p: by(N, x, 3.4, -0.2), what: 'spray' as const, size: 2.2, n: 26, wide: 0.6, deep: 0.4, tint: 0x7d8a8c }))], rubble: { ...clods(0, 40), speed: 8, wide: 7, p: by(N, 0, 0.3, -3) }, sound: [{ name: 'g_slam', p: B, db: 3 }, { name: 'g_roar', p: B, db: 5, after: 0.05 }, { name: 'roar', p: B, db: 2, rate: 0.7, after: 0.12 }] },
        ] } },
      { dur: 7, from: by(N, -4.4, 1, 22.6), to: by(N, -4.8, 1.3, 21.6), look: by(N, -8, 0.9, 18), fov: 40, line: { who: 'Dante', text: 'And my Conductor, with his spans extended,\nTook of the earth, and with his fists well filled', ref: [6, 25, 26] }, cast: [who('virgil', by(N, -6.4, 0, 19.4), 1.2, 'kneel'), who('dante', by(N, -4.2, 0, 17.6), 1.2)] },
      { dur: 6.5, from: by(N, -6.9, 1.4, 10), to: by(N, -6.1, 1.3, 8.8), look: by(N, -2.6, 2.3, -1), lookTo: by(N, -2.3, 2, 0.6), fov: 50, line: { who: 'Dante', text: 'He threw it into those rapacious gullets', ref: [6, 27, 27] }, cast: [who('virgil', by(N, -4.3, 0, 7.4), -0.4, 'reach')],
        film: { hand: 1.8, exact: true, focus: by(N, -2.4, 2, 1), beats: [
          { at: 0.12, sound: { name: 'g_growl', p: B, db: 2 } }, { at: 0.3, shake: 0.6, secs: 0.8, burst: { p: by(N, -1, 0, -4), what: 'spray', size: 6, n: 40, wide: 5, deep: 2, tint: MUD }, sound: { name: 'g_roar', p: B, db: 3 } },
          { at: 0.37, slow: [0.25, 0.7], sound: { name: 'gust', p: by(N, -4, 1.5, 7), db: 2 } },
          { at: 0.48, shake: 1.3, secs: 1, burst: { p: by(N, -2.4, 2.4, 2.6), what: 'spray', size: 4, n: 90, wide: 4, deep: 1, tint: MUD }, rubble: { p: by(N, -2.4, 2.4, 2.6), n: 34, size: 0.22, speed: 3.5, wide: 4, deep: 0.8, dir: v(-0.2, 0.7, 0.5), floor: N.y, tone: 'earth' }, sound: [{ name: 'land_crush', p: B, db: 2 }, { name: 'g_bite', p: B, db: 3 }] },
          { at: 0.88, shake: 0.4, sound: { name: 'g_growl', p: B, db: 3 } },
        ] } },
    ] },
  { id: 'gluttony-quiet', canto: 'Inferno 6.28–33',
    teach: { point: 'Appetite does not care what it is given. Dirt will do, and he is quiet.', source: 'Inferno 6.25–33' },
    shots: [
      { dur: 8.5, from: by(N, -7.4, 17.4, -31), to: by(N, -6.6, 16.6, -30), look: by(N, -0.6, 0.4, -14), fov: 62, line: { who: 'Dante', text: 'And quiet grows soon as his food he gnaws,\nFor to devour it he but thinks and struggles', ref: [6, 29, 30] }, cast: [who('virgil', by(N, -2.6, 12, -28.3), Pi), who('dante', by(N, -4.2, 12, -28.5), Pi)] },
    ] },
  { id: 'gluttony-ciacco', canto: 'Inferno 6.34–90',
    teach: { point: 'Dante pities again, and now he also asks. Pity is turning into a wish to understand; and he learns that being “worthy” on earth was not enough.', source: 'Inferno 6.58–63 and 6.79–87' },
    shots: [
      { dur: 7.5, from: by(C, 5, 5.2, 17), to: by(C, 3.4, 3.8, 12), look: by(C, -3, 0.4, 2), fov: 44, line: { who: 'Dante', text: 'and we placed our feet\nUpon their vanity that person seems', ref: [6, 35, 36] }, cast: [who('dante', by(C, -3, 0, 10), 0, 'stand', by(C, -3, 0, 6)), who('virgil', by(C, -4.4, 0, 9), 0, 'stand', by(C, -4.4, 0, 5))] },
      { dur: 6.5, from: by(C, -4.4, 1.9, 5), to: by(C, -4.1, 1.8, 4.5), look: by(C, 0, 0.6, 0), fov: 38, line: { who: 'Ciacco', text: 'recall me, if thou canst;\nThyself wast made before I was unmade.', ref: [6, 41, 42] }, cast: [danteC, sits] },
      { dur: 6.5, from: by(C, 1.4, 1.1, -1.9), to: by(C, 1.5, 1.2, -2.2), look: by(C, -2.8, 1.1, 1.8), fov: 40, line: { who: 'Dante', text: 'The anguish which thou hast\nPerhaps doth draw thee out of my remembrance', ref: [6, 43, 44] }, cast: [danteC, virgilC, sits] },
      { dur: 7.5, from: by(C, -2.4, 1.2, -3.8), to: by(C, -2.1, 1.1, -3.4), look: by(C, -0.3, 0.7, 0), fov: 36, line: { who: 'Ciacco', text: 'You citizens were wont to call me Ciacco;\nFor the pernicious sin of gluttony\nI, as thou seest, am battered by this rain', ref: [6, 52, 54] }, cast: [sits, danteC] },
      { dur: 7, from: by(C, -3.3, 1.5, 5.4), to: by(C, -3.1, 1.5, 5), look: by(C, -1.3, 0.95, 0.6), fov: 38, line: { who: 'Dante', text: 'Ciacco, thy wretchedness\nWeighs on me so that it to weep invites me', ref: [6, 58, 59] }, cast: [danteC, sits] },
      // The first word of his own ruin: Dante's party will be driven out of Florence, and Dante with it.
      { dur: 6.5, from: by(C, -2.2, 1.5, 3.8), to: by(C, -1.9, 1.5, 3.4), look: by(C, 0.9, 1.1, 0.4), fov: 38, line: { who: 'Dante', text: 'But tell me, if thou knowest, to what shall come\nThe citizens of the divided city;', ref: [6, 60, 61] }, cast: [sits, danteC, virgilC] },
      { dur: 7.5, from: by(C, 2.7, 1, 3.7), to: by(C, 2.4, 1, 3.2), look: by(C, -0.3, 0.9, 0.1), fov: 38, line: { who: 'Ciacco', text: 'They, after long contention,\nWill come to bloodshed; and the rustic party\nWill drive the other out with much offence.', ref: [6, 64, 66] }, cast: [sits, danteC, virgilC] },
      { dur: 7.5, from: by(C, 3.4, 0.6, 3.6), to: by(C, 3, 0.6, 3.3), look: by(C, -0.2, 0.8, 0), fov: 34, line: { who: 'Ciacco', text: 'Envy and Arrogance and Avarice\nAre the three sparks that have all hearts enkindled', ref: [6, 74, 75] }, cast: [sits, danteC, virgilC] },
      { dur: 6.5, from: by(C, -0.4, 5.5, 6), to: by(C, -0.4, 6.5, 7), look: by(C, -0.6, 0, -1), fov: 42, line: { who: 'Ciacco', text: 'They are among the blacker souls;\nA different sin downweighs them to the bottom', ref: [6, 85, 86] }, cast: [sits, danteC, virgilC] },
      { dur: 7, from: by(C, 2.3, 1.2, -4.6), to: by(C, 2, 1.1, -4), look: by(C, -0.9, 0.8, 0.8), fov: 36, line: { who: 'Ciacco', text: 'But when thou art again in the sweet world,\nI pray thee to the mind of others bring me', ref: [6, 88, 89] }, cast: [sits, danteC] },
    ],
    choice: { prompt: 'He asks only to be remembered.', options: [
      { id: 'promise', text: 'I will say your name.', ire: 16, note: 'Mercy, freely given. He does not hear the end of it.' },
      { id: 'ask', text: 'What brought you to this?', ire: 24, note: 'The better question. He has already answered it.' },
      { id: 'silence', text: 'Say nothing.', ire: 30, note: 'You keep your silence, and he keeps his.' },
    ] } },
  { id: 'gluttony-wakes-no-more', canto: 'Inferno 6.91–99',
    teach: { point: 'The mind goes out of him between one word and the next. What is lost here is not food or comfort but the self that could speak.', source: 'Inferno 6.91–99' },
    shots: [
      { dur: 7.5, from: by(C, -4.6, 1.8, 4.6), to: by(C, -4.8, 2.1, 5.2), look: by(C, 0, 0.5, 0), fov: 38, line: { who: 'Dante', text: 'Eyed me a little, and then bowed his head;\nHe fell therewith prone like the other blind', ref: [6, 92, 93] }, cast: [who('ciacco', C, 1.02 + Pi / 2, 'weep'), danteC] },
      { dur: 7.5, from: by(C, 2.9, 1, 2.9), to: by(C, 3.3, 1.2, 3.1), look: by(C, -2, 0.8, 1), fov: 46, line: { who: 'Virgil', text: 'He wakes no more\nThis side the sound of the angelic trumpet', ref: [6, 94, 95] }, cast: [who('ciacco', C, 1.02 + Pi / 2, 'fallen'), danteC, virgilC] },
      { dur: 8, from: by(C, -3, 3, 8), to: by(C, -3, 13, 17), look: by(C, -1, 0, -4), fov: 48, line: { who: 'Virgil', text: 'Shall reassume his flesh and his own figure,\nShall hear what through eternity re-echoes', ref: [6, 98, 99] }, cast: [who('ciacco', C, 1.02 + Pi / 2, 'fallen'), danteC, virgilC] },
    ] },
  { id: 'gluttony-science', canto: 'Inferno 6.100–108',
    teach: { point: 'The more whole a thing is, the more it can feel, joy and pain alike. To be numb is not to be spared.', source: 'Inferno 6.106–108; Aristotle is the “science”' },
    shots: [
      { dur: 7, from: by(P, 3.4, 1, -7), to: by(P, 3, 1.1, -5.4), look: by(P, 0, 1.2, 4), fov: 38, line: { who: 'Dante', text: 'Master, these torments here,\nWill they increase after the mighty sentence', ref: [6, 103, 104] }, cast: [who('dante', by(P, 0.7, 0, 5), 0, 'stand', by(P, 0.7, 0, 2)), who('virgil', by(P, -0.8, 0, 4.4), 0, 'stand', by(P, -0.8, 0, 1.4))] },
      { dur: 8.5, from: by(P, -3.6, 2, 6), to: by(P, -3, 1.9, 4.4), look: by(P, 0, 1.4, -8), fov: 44, line: { who: 'Virgil', text: 'Return unto thy science,\nWhich wills, that as the thing more perfect is,\nThe more it feels of pleasure and of pain', ref: [6, 106, 108] }, cast: [who('dante', by(P, 0.7, 0, 2), 0, 'stand', by(P, 0.7, 0, -0.4)), who('virgil', by(P, -0.8, 0, 1.4), 0, 'stand', by(P, -0.8, 0, -1))] },
    ] },
  { id: 'gluttony-like-sin', canto: 'Inferno 6.55–57',
    teach: { point: 'He never asked for company in it, and there is no company in it: thousands with the one fault, and each of them alone.', source: 'Inferno 6.55–57' },
    shots: [
      { dur: 6, from: by(S, 6, 2.6, 5), to: by(S, 4.6, 2, 3.8), look: by(S, -1, 0.7, 0), fov: 42, line: { who: 'Ciacco', text: 'And I, sad soul, am not the only one,', ref: [6, 55, 55] }, cast: [who('shade', by(S, -1.4, 0, -0.6), 1.5, 'weep'), who('dante', by(S, 1.2, 0, 1), 0.9)] },
      { dur: 7, from: by(S, 1.6, 1.3, 1.9), to: by(S, 1.3, 1.2, 1.5), look: by(S, -1.4, 0.6, -0.6), fov: 36, line: { who: 'Ciacco', text: 'For all these suffer the like penalty\nFor the like sin', ref: [6, 56, 57] }, cast: [who('shade', by(S, -1.4, 0, -0.6), 1.5, 'fallen')] },
    ] },
  { id: 'gluttony-descent', canto: 'Inferno 6.112–115',
    teach: { point: 'Appetite for food gives way to appetite for things. The next guardian is the god of wealth.', source: 'Inferno 6.115 and 7.1–15' },
    shots: [
      { dur: 6, from: by(E, 7, 6, 9), to: by(E, 5, 4.4, 7), look: by(E, 0, 1, -4), fov: 46, line: { who: 'Dante', text: 'We came unto the point where the descent is', ref: [6, 114, 114] }, cast: [who('dante', by(E, 0.4, 0, -1), 0, 'stand', by(E, 0.4, 0, -4)), who('virgil', by(E, -1.2, 0, -2), 0, 'stand', by(E, -1.2, 0, -5))] },
      { dur: 6.5, from: by(E, 2.2, 3.6, -15), to: by(E, 1.6, 5.4, -16.6), look: by(E, 0, -9, -44), fov: 44, line: { who: 'Dante', text: 'There we found Plutus the great enemy', ref: [6, 115, 115] }, cast: [who('dante', by(E, 0.4, 0, -21), 0), who('virgil', by(E, -1.2, 0, -21.4), 0)] },
    ] },
];
export default scenes;
