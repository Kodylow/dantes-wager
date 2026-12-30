import type { Cast, Line, Scene } from '../types.ts';
import type { V3 } from '../../sim/types.ts';
import { brow, cutIn } from '../frame.ts';
import { at, FLAME } from './faces.ts';
import { dikeTop, dikeZ, ditch } from '../../levels/malebolge/layout.ts';

/** Four great moments that the road used to pass by: Jason (18), Cacus (25), Mosca (28), Schicchi and Myrrha (30).
 *  They are played where the player stands. Whoever is not in the cast is moved by render/props/malebolge/moments.ts: keep shot order in step there. */
const D = 'dante', V = 'virgil', S = Math.PI;
const on = (o: V3) => (x: number, y: number, z: number): V3 => ({ x: o.x + x, y: o.y + y, z: o.z + z });
const q = (who: string, c: number, a: number, b: number, text: string, plain: string): Line => ({ who, text, ref: [c, a, b], plain });
const who = (n: string, p: V3, yaw: number, pose?: Cast['pose'], more: Partial<Cast> = {}): Cast => ({ who: n, p, yaw, pose, ...more });

/** The edge of the first dike, over the files. Jason walks below it, going the way the near file goes (-X). */
export const KING: V3 = { x: -29, y: dikeTop(1), z: dikeZ(1) + 5.4 };
const j = on(KING), low = ditch(1).floor - KING.y, pair = [who(D, j(0, 0, 0), S + 0.25), who(V, j(1.5, 0, -0.2), S + 0.35, 'point')];
const jason: Scene = {
  id: 'malebolge-jason', canto: 'Canto XVIII',
  teach: { point: 'Jason keeps the bearing of a king under the whip, and Virgil admires it for one line. Then he says what the man did: he won a girl with fine words and left her pregnant and alone. In this ditch the charm was the crime.', source: 'Inferno 18.83-96; the last sentence is ours' },
  shots: cutIn([
    { dur: 5, from: j(-4.4, 1.5, 2.6), to: j(-3.8, 1.5, 2.3), look: j(0.6, 1.35, -0.1), fov: 38, cast: pair, line: q(V, 18, 83, 83, 'See that tall one who is coming,', 'Look at that great one who is coming.'), film: { focus: V } },
    { dur: 7, from: j(-10.5, low + 0.7, 10.6), to: j(-11.5, low + 0.75, 10.2), look: j(-4, low + 1.5, 7.3), fov: 32, cast: [], line: q(V, 18, 84, 85, 'And for his pain seems not to shed a tear;\nStill what a royal aspect he retains!', 'He is in pain, and seems to shed no tear for it. How royal he still looks!'), film: { focus: j(-5, low + 1.3, 7.0), path: 'line', beats: [
      { at: 0.3, shake: 0.12, secs: 0.3, sound: { name: 'w_crack', p: j(-4, low + 1.5, 7.0), db: 5 }, burst: { p: j(-4.4, low + 1.4, 7.4), what: 'dust', size: 0.7, n: 8 } }, { at: 0.72, shake: 0.12, secs: 0.3, sound: { name: 'w_crack', p: j(-6, low + 1.5, 7.0), db: 5 } } ] } },
    { dur: 7, from: j(-1.2, low + 1.75, 8.6), to: j(-3.4, low + 1.7, 8.4), look: j(-9, low + 1.35, 7.0), fov: 34, cast: [], line: q(V, 18, 91, 92, 'There with his tokens and with ornate words\nDid he deceive Hypsipyle, the maiden', 'That is Jason. With signs of love and with beautiful words he deceived Hypsipyle, who was only a girl.'), film: { focus: j(-6.4, low + 1.3, 7.0), path: 'line' } },
    { dur: 7.5, from: j(2.9, 2.1, -2.6), to: j(2.5, 2, -2.3), look: j(-1.6, 0.4, 2.6), fov: 40, cast: [who(D, j(0, 0, 0), S + 0.25, undefined, { then: [{ at: 0.45, eyes: V }] }), who(V, j(1.5, 0, -0.2), S + 0.35)], line: q(V, 18, 94, 95, 'There did he leave her pregnant and forlorn;\nSuch sin unto such punishment condemns him,', 'He left her there, pregnant and alone. That guilt condemns him to this pain.'), film: { focus: D } },
  ], {
    0: { first: [at('virgil', j(1.5, 0, -0.2), j(-5, 0, 8), 28, 2.8)], own: { dur: 2.6 } },
    3: { own: { dur: 4 }, then: [at('dante', j(0, 0, 0), brow(j(1.5, 0, -0.2)), 32, 3.4, { h: 0.35 })] },
  }),
};

/** The seventh dike, where Vanni Fucci has just been bound. Cacus comes along it out of the west and goes on into the east. */
export const RIDGE: V3 = { x: -311, y: dikeTop(7), z: dikeZ(7) };
const r = on(RIDGE), back = [who(D, r(3.2, 0, -4.2), 0.9), who(V, r(4.6, 0, -4.9), 1.0)];
const cacus: Scene = {
  id: 'malebolge-cacus', canto: 'Canto XXV',
  teach: { point: 'The other centaurs guard the river of blood. Cacus stole cattle by a trick, dragging them backward so that their tracks lied, and so he is down here with the thieves: force is one ditch, fraud another. He hunts the man who cursed God.', source: 'Inferno 25.16-33; the tracks are from Aeneid 8.209-212' },
  shots: cutIn([
    { dur: 5, from: r(8.6, 0.8, 1.6), to: r(9.4, 0.8, 1.9), look: r(0, 1.3, 0), fov: 44, cast: [], line: q(D, 25, 16, 16, 'He fled away, and spake no further word;', 'He ran, and did not say another word.'), film: { focus: r(3, 1.1, 0.4), beats: [
      { at: 0.35, shake: 0.25, secs: 1.6, sound: [{ name: 'g_earth', p: r(-24, 1, 0), db: 3 }], glow: { p: r(-20, 4, 0), colour: 0xff6a20, power: 160, radius: 34, secs: 5 } } ] } },
    { dur: 5.5, from: r(1.4, 1.1, 2.9), to: r(1.1, 1.2, 2.6), look: r(-18, 2.5, 0.6), fov: 34, cast: [], line: q('cacus', 25, 18, 18, 'Where is, where is the scoffer?', 'Where is he? Where is the one who mocks?'), film: { focus: r(-22, 2, 0), path: 'line', beats: [
      { at: 0.05, shake: 0.3, secs: 1.5, sound: { name: 'g_roar', p: r(-26, 3, 0), db: 6 } }, { at: 0.5, shake: 0.5, secs: 2, sound: { name: 'g_earth', p: r(-14, 0, 0), db: 5 } } ] } },
    { dur: 6, from: r(-7.8, 2.9, 6), to: r(-6, 3, 5.7), look: r(-10.5, 2.6, 0), lookTo: r(-3, 2.6, 0), fov: 46, cast: [], line: q(D, 25, 19, 20, 'I do not think Maremma has so many\nSerpents as he had all along his back,', 'I don’t believe the marshes of Maremma have as many snakes as he had all along his back.'), film: { path: 'line', focus: r(-7, 2, 0), beats: [
      { at: 0.1, slow: [0.45, 2.4], sound: { name: 'g_snuffle', p: r(-8, 2, 0), db: 3 } } ] } },
    { dur: 6.5, from: r(5.6, 0.7, -1.2), to: r(5.2, 0.8, -1), look: r(-2, 3, 0), fov: 48, cast: [], line: q(D, 25, 23, 24, 'With wings wide open was a dragon lying,\nAnd he sets fire to all that he encounters.', 'On his shoulders lay a dragon with its wings spread. It sets fire to everything it meets.'), film: { focus: r(-1, 2.6, 0), beats: [
      { at: 0.38, shake: 0.7, secs: 1.4, sound: [{ name: 'burn', p: r(0, 3, 0), db: 7 }, { name: 'g_growl', p: r(0, 3, 0), db: 5 }], glow: { p: r(1, 3.6, 2.6), colour: 0xff7a24, power: 260, radius: 26, secs: 3 },
        fire: { p: r(-1, 0, 5), wide: 13, deep: 1.6, size: 0.7, n: 14, rise: 0.5, secs: 16, power: 1.4 }, burst: { p: r(1, 3.4, 2), what: 'embers', size: 4, n: 90, wide: 4, deep: 2, up: true } } ] } },
    { dur: 7, from: r(1.6, 1.5, -2.5), to: r(1.9, 1.5, -2.6), look: r(4.1, 1.45, -4.7), fov: 40, cast: [who(D, r(3.2, 0, -4.2), 0.9), who(V, r(4.6, 0, -4.9), 1.0, undefined, { hand: r(3.4, 1.35, -4.4) })], line: q(V, 25, 25, 27, 'That one is Cacus, who\nBeneath the rock upon Mount Aventine\nCreated oftentimes a lake of blood.', 'That is Cacus. Under the rock of the Aventine he often made a lake of blood.'), film: { focus: V } },
    { dur: 7, from: r(-2.5, 4.1, 3.9), to: r(-2.1, 3.9, 3.5), look: r(2.9, 1.5, -4), fov: 42, cast: back, line: q(V, 25, 32, 33, 'The mace of Hercules, who peradventure\nGave him a hundred, and he felt not ten.', 'Hercules ended it with his club. He gave him perhaps a hundred blows, and he did not feel ten.'), film: { focus: D, beats: [{ at: 0.55, sound: { name: 'g_growl', p: r(-1, 2.6, 0), db: 4 } }] } },
    { dur: 4.5, from: r(4.4, 1.9, -7.4), to: r(4.1, 1.8, -7), look: r(4, 1.8, 0), lookTo: r(15, 1.8, 0.4), fov: 46, cast: back, film: { path: 'line', focus: D, beats: [{ at: 0.12, shake: 0.6, secs: 1.6, sound: [{ name: 'g_earth', p: r(4, 0, 0), db: 6 }, { name: 'gust', p: r(4, 2, 0), db: 3 }], burst: { p: r(4, 0.2, 0), what: 'dust', size: 3, n: 26, wide: 6, deep: 2 } }] } },
  ], {
    4: { first: [at('virgil', r(4.6, 0, -4.9), r(-1, 2.4, 0), -28, 3)], own: { dur: 4.4 } },
    5: { then: [at('dante', r(3.2, 0, -4.2), r(-1, 3, 0), 28, 2.8, { ...FLAME })] },
  }),
};

/** On the western half of the ninth floor, once the round is over. */
export const STUMPS: V3 = { x: -323.5, y: dikeTop(8) - 2, z: -372 };
const m = on(STUMPS), hearers = [who(D, m(1.6, 0, -6), S + 0.25), who(V, m(3.1, 0, -6.6), S + 0.4)];
const mosca: Scene = {
  id: 'malebolge-mosca', canto: 'Canto XXVIII',
  teach: { point: 'Florence was arguing over a broken engagement, and Mosca settled it with a proverb: kill the man, and it is over. It was the beginning of a century of war. Dante asked after him by name in the rain far above, and now answers him with one more wound.', source: 'Inferno 28.103-111 and 6.80; the killing of Buondelmonte in 1215 is from Villani, Chronicle 5.38' },
  shots: cutIn([
    { dur: 7, from: m(-1.1, 0.35, 2.4), to: m(-0.9, 0.3, 2), look: m(0.5, 2, -3.2), fov: 44, cast: hearers, line: q(D, 28, 104, 105, 'The stumps uplifting through the murky air,\nSo that the blood made horrible his face,', 'Both his hands were cut off. He lifted the stumps in the dark air, so that the blood fouled his face.'), film: { focus: m(0, 1.9, 0), beats: [
      { at: 0.4, burst: { p: m(0.25, 2, -0.1), what: 'spray', size: 0.5, n: 12, wide: 0.3, deep: 0.2, tint: 0x5a0806 } }, { at: 0.75, burst: { p: m(-0.25, 2, -0.1), what: 'spray', size: 0.5, n: 10, wide: 0.3, deep: 0.2, tint: 0x5a0806 } } ] } },
    { dur: 7, from: m(-1.9, 1.7, 1.5), to: m(-1.6, 1.65, 1.2), look: m(0.7, 1.55, -4), fov: 36, cast: hearers, line: q('mosca', 28, 106, 107, 'Thou shalt remember Mosca also,\nWho said, alas! ‘A thing done has an end!’', 'You will remember Mosca too. I am the one who said, alas: “What is done is done.”'), film: { focus: D } },
    { dur: 5, from: m(0.6, 1.5, -3), to: m(0.8, 1.52, -3.3), look: m(1.8, 1.5, -6.1), fov: 34, cast: [who(D, m(1.6, 0, -6), S + 0.25), who(V, m(3.1, 0, -6.6), S + 0.4, undefined, { eyes: D })], line: q(D, 28, 109, 109, 'And death unto thy race,', 'And it was the death of your own family.'), film: { focus: D } },
    { dur: 6.5, from: m(3.9, 2.1, -8.2), to: m(3.5, 2, -7.8), look: m(-1.2, 1.2, 1), fov: 42, cast: [who(D, m(1.6, 0, -6), S + 0.25), who(V, m(3.1, 0, -6.6), S + 0.4, undefined, { eyes: D })], line: q(D, 28, 110, 111, 'Whence he, accumulating woe on woe,\nDeparted, like a person sad and crazed.', 'So he went, grief piled on grief, like a man out of his mind.'), film: { focus: m(-1, 1.2, 1.5) } },
  ], {
    1: { own: { dur: 4.6 }, then: [at('dante', m(1.6, 0, -6), m(0, 1.8, 0), 28, 2.6)] },
    2: { own: { dur: 2.6 }, then: [at('dante', m(1.6, 0, -6), m(0, 1.8, 0), -28, 3, { h: 0.38, push: 0.14 })] },
  }),
};

/** The bottom of the tenth ditch, by the bed of the two alchemists. */
export const SICKBED: V3 = { x: -250.4, y: ditch(10).floor, z: -407.4 };
const b = on(SICKBED), listeners = [who(D, b(-5.4, 0, -5.4), S - 0.6), who(V, b(-6.9, 0, -4.8), S - 0.7)];
const biters: Scene = {
  id: 'malebolge-biters', canto: 'Canto XXX',
  teach: { point: 'Schicchi lay down in a dead man’s bed, spoke in his voice and signed himself his best mare. Myrrha took another’s name to lie with her father. They passed for other people, and now there is nobody left in them: only something that runs and bites.', source: 'Inferno 30.22-45; the last sentence is ours' },
  shots: cutIn([
    { dur: 7, from: b(-2.6, 0.95, 1.9), to: b(-2.1, 0.9, 1.5), look: b(0.25, 0.6, -1), fov: 38, cast: [], line: q('capocchio', 29, 136, 137, 'And thou shalt see I am Capocchio’s shade,\nWho metals falsified by alchemy;', 'Look at me closely, and you will see the shade of Capocchio, who faked metals by alchemy.'), film: { focus: b(0, 0.7, -1), beats: [{ at: 0, glow: { p: b(-1.6, 2.6, 1.6), colour: 0xd8cf9a, power: 60, radius: 12, secs: 14 } }] } },
    { dur: 8, from: b(1.5, 0.5, 0.1), to: b(1.3, 0.5, 0), look: b(-7, 0.7, -1), fov: 40, cast: [], line: q(D, 30, 25, 27, 'As I beheld two shadows pale and naked,\nWho, biting, in the manner ran along\nThat a boar does, when from the sty turned loose.', 'I saw two pale, naked shades run and bite, like a pig let out of the sty.'), film: { path: 'line', hand: 2, focus: b(-6, 0.6, -1), beats: [{ at: 0.2, sound: { name: 'g_snuffle', p: b(-7, 0.5, -1), db: 5 } }] } },
    { dur: 5.5, from: b(-2.4, 0.6, 2.5), to: b(-3.4, 0.6, 3.3), look: b(-0.2, 0.45, -0.9), lookTo: b(-4.6, 0.4, 0.2), fov: 44, cast: [], line: q(D, 30, 29, 30, 'Seized with its teeth his neck, so that in dragging\nIt made his belly grate the solid bottom.', 'One sank its teeth in the nape of his neck, and dragged him belly down over the stone.'), film: { hand: 2, path: 'line', focus: b(-1.4, 0.5, -0.7), beats: [{ at: 0, glow: { p: b(-2.4, 2.8, 2), colour: 0xd8cf9a, power: 80, radius: 14, secs: 14 } },
      { at: 0.16, shake: 0.5, secs: 0.6, slow: [0.4, 0.6], sound: [{ name: 'g_growl', p: b(0, 0.6, 0), db: 6 }], burst: { p: b(-0.1, 0.8, -0.9), what: 'spray', size: 0.8, n: 18, wide: 0.3, deep: 0.3, tint: 0x5a0806 } }, { at: 0.4, burst: { p: b(-1.6, 0.1, -0.5), what: 'dust', size: 1.4, n: 14, wide: 2, deep: 0.6 }, sound: { name: 'crumble', p: b(-2, 0, 0.6), db: 3 } } ] } },
    { dur: 6.5, from: b(3.2, 1, 1.3), to: b(2.9, 0.95, 1.1), look: b(0.7, 0.6, -0.9), fov: 40, cast: [], line: q('griffolino', 30, 32, 33, 'That mad sprite is Gianni Schicchi,\nAnd raving goes thus harrying other people.', 'That mad thing is Gianni Schicchi. He runs like that, and tears the rest of us.'), film: { hand: 1.6, focus: b(0.9, 0.7, -0.9), beats: [{ at: 0, glow: { p: b(1.4, 2.6, 1.8), colour: 0xd8cf9a, power: 60, radius: 12, secs: 14 } }] } },
    { dur: 10, from: b(-2.7, 1.4, -7), to: b(-3.1, 1.4, -6.7), look: b(-7.6, 0.9, 0.4), fov: 38, cast: listeners, line: q('griffolino', 30, 37, 41, 'That is the ancient ghost\nOf the nefarious Myrrha, who became\nBeyond all rightful love her father’s lover.\nShe came to sin with him after this manner,\nBy counterfeiting of another’s form;', 'And that is the ancient soul of wicked Myrrha. She passed for another woman, for a love that was a crime.'), film: { hand: 1.5, focus: b(-8, 0.9, 0.4), beats: [{ at: 0, glow: { p: b(-6.2, 3, -1.6), colour: 0xd8cf9a, power: 90, radius: 14, secs: 20 } }, { at: 0.6, sound: { name: 'g_snuffle', p: b(-8, 0.8, 3), db: 3 } }] } },
    { dur: 3, from: b(-4, 1.75, -7.9), to: b(-3.9, 1.7, -8.2), look: b(-5.2, 0.9, 0), fov: 50, cast: [who(D, b(-5.4, 0, -5.4), S - 0.2, 'level')], film: { path: 'line', hand: 2.5, focus: b(-4.6, 0.7, -2), beats: [{ at: 0, glow: { p: b(-3.4, 3, -2), colour: 0xd8cf9a, power: 80, radius: 14, secs: 12 } }, { at: 0.1, sound: { name: 'g_roar', p: b(-7, 1, 3), db: 3 } }] } },
  ], {
    1: { own: { dur: 5 }, then: [at('dante', b(-5.4, 0, -5.4), b(-3, 1.2, 0), 28, 3)] },
    4: { own: { dur: 7.4 }, then: [at('dante', b(-5.4, 0, -5.4), b(-7.6, 1.2, 0.4), -28, 4, { h: 0.36 })] },
  }),
};
export const moments: Scene[] = [jason, cacus, mosca, biters];
