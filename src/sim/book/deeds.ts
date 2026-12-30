import type { Best, Met, Sum } from './count.ts';

/** The three who write the book: Dante who fights, Dante who meets them and puts it into verse, Dante who understands and hands it on. */
export type Hand = 'warrior' | 'poet' | 'teacher';
export const HANDS: readonly Hand[] = ['warrior', 'poet', 'teacher'];
/** One thing to do in a canto. `of`: how much of it is the whole; part of it pays its share. */
export interface Deed { id: string; hand: Hand; says: string; of: number; by: Sum | Best | Met; /** For what is met: which scenes, which hidden things. */ ids?: readonly string[] }

/** Which cantos each level is worth. Every canto once, so that the levels together are the whole poem. */
export const CANTOS: Record<string, readonly number[]> = {
  wood: [1, 2], gate: [3], limbo: [4], lust: [5], gluttony: [6], avarice: [7], styx: [8, 9], heresy: [10, 11],
  violence: [12, 13, 14, 15, 16, 17], malebolge: [18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30], cocytus: [31, 32, 33], dis: [34],
};
/** Lines in each canto, from the first. A test holds this to the text. */
export const LINES = [136, 142, 136, 151, 142, 115, 130, 130, 133, 136, 115, 139, 151, 142, 124, 136, 136, 136, 133, 130, 139, 151, 148, 151, 151, 142, 136, 142, 139, 148, 145, 139, 157, 139] as const;
export const WHOLE = LINES.reduce((a, b) => a + b, 0);
/** How many lines a level is worth. */
export const pool = (level: string) => (CANTOS[level] ?? []).reduce((n, c) => n + LINES[c - 1]!, 0);
/** Which line of the poem is the `k`th that this level writes, from 0. */
export function lineAt(level: string, k: number): { canto: number; line: number } | null {
  for (const canto of CANTOS[level] ?? []) { const n = LINES[canto - 1]!; if (k < n) return k < 0 ? null : { canto, line: k + 1 }; k -= n; } return null;
}

const FELL = 'Strike down', NUM = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'], num = (n: number) => NUM[n] ?? String(n);
const SAYS: Partial<Record<Sum | Best, (n: number) => string>> = {
  felled: n => `${FELL} ${num(n)} of the great ones`, many: n => `${FELL} ${num(n)} of the many`, finish: n => `End ${num(n)} with a finisher`, parry: n => `Turn ${num(n)} blows`, unhurt: n => `${FELL} ${num(n)} running without a wound`,
  unfallen: n => `Reach ${num(n)} resting places without a death`, ways: n => `Kill in ${num(n)} different ways`, place: n => `Kill ${num(n)} with the place itself: fire, stone, water, an edge`, streak: n => `Kill ${num(n)} without a pause`,
  wrath: n => `Call down the wrath of God ${num(n)} times`, dive: n => `Throw yourself from the heights ${num(n)} times`, returned: n => `End ${num(n)} who came back for you`, spare: n => `Let ${num(n)} go who kneel`,
};
/** What the Warrior is asked in each canto. The first can be had by anyone who walks through; the others ask for a good fight, or for another visit. */
const FIGHT: Record<string, [Sum | Best, number][]> = {
  wood: [['felled', 12], ['finish', 9], ['unhurt', 9]],
  gate: [['felled', 18], ['ways', 6], ['unhurt', 12]],
  limbo: [['dive', 3], ['unfallen', 18], ['unfallen', 36]],
  lust: [['felled', 18], ['parry', 18], ['place', 3]],
  gluttony: [['many', 333], ['wrath', 9], ['streak', 243]],
  avarice: [['felled', 24], ['returned', 3], ['unhurt', 15]],
  styx: [['many', 666], ['ways', 18], ['streak', 243]],
  heresy: [['felled', 18], ['ways', 9], ['unhurt', 18]],
  violence: [['many', 333], ['place', 243], ['streak', 162]],
  malebolge: [['felled', 33], ['parry', 33], ['unhurt', 15]],
  cocytus: [['felled', 12], ['parry', 18], ['unhurt', 12]],
  dis: [['unfallen', 9], ['unfallen', 18], ['unfallen', 27]],
};
/** Whom the road brings him to, and whom he has to look for. Answers that shut each other out are left alone. */
const MET: Record<string, { road: string[]; hidden: string[] }> = {
  wood: { road: ['wood.waking', 'wood.leopard', 'wood.lion', 'wood.wolf', 'wood.ahead', 'wood.virgil', 'wood.road', 'wood.refusal'], hidden: ['wood.star', 'wood.hound'] },
  gate: { road: ['gate.inscription', 'gate.neutrals', 'gate.charon', 'gate.swoon'], hidden: ['gate.choir', 'gate.refusal'] },
  limbo: { road: ['limbo.wake', 'limbo.sighs', 'limbo.poets', 'limbo.summit', 'limbo.heroes', 'limbo.others', 'limbo.makers', 'limbo.family', 'limbo.lofty', 'limbo.small', 'limbo.leave'], hidden: ['limbo.apart', 'limbo.orpheus'] },
  lust: { road: ['lust-minos', 'lust-storm', 'lust-dido', 'lust-cleopatra', 'lust-helen', 'lust-francesca'], hidden: ['lust-judged', 'lust-semiramis', 'lust-achilles', 'lust-book'] },
  gluttony: { road: ['gluttony-wake', 'gluttony-rends', 'gluttony-cerberus', 'gluttony-earth', 'gluttony-quiet', 'gluttony-ciacco', 'gluttony-science', 'gluttony-descent'], hidden: ['gluttony-table', 'gluttony-shelter', 'gluttony-wakes-no-more', 'gluttony-like-sin'] },
  avarice: { road: ['avarice-plutus', 'avarice-plutus-falls', 'avarice-dance', 'avarice-clash', 'avarice-fortune'], hidden: ['avarice-clerks', 'avarice-secret'] },
  styx: { road: ['styx.fen', 'styx.sullen', 'styx.phlegyas', 'styx.argenti', 'styx.refused', 'styx.furies', 'styx.messenger', 'styx.opened'], hidden: ['styx.kings', 'styx.hymn'] },
  heresy: { road: ['heresy.plain', 'heresy.farinata', 'heresy.cavalcante', 'heresy.finger', 'heresy.frederick', 'heresy.nameless', 'heresy.cardinal', 'heresy.order'], hidden: ['heresy.guido', 'heresy.epicurus'] },
  violence: { road: ['violence.minotaur', 'violence.chiron', 'violence.pier', 'violence.hounds', 'violence.leaves', 'violence.crete', 'violence.brunetto', 'violence.wheel', 'violence.cord', 'violence.usurers', 'violence.mount', 'violence.flight', 'violence.landed'], hidden: ['violence.guy', 'violence.capaneus'] },
  malebolge: { road: ['malebolge-arrival', 'malebolge-nicholas', 'malebolge-malacoda', 'malebolge-grafter', 'malebolge-rim', 'malebolge-friars', 'malebolge-rise', 'malebolge-thieves', 'malebolge-ashes', 'malebolge-fucci', 'malebolge-ulysses', 'malebolge-logician', 'malebolge-bertran', 'malebolge-geri'], hidden: ['malebolge-guido', 'malebolge-capocchio'] },
  cocytus: { road: ['cocytus-towers', 'cocytus-nimrod', 'cocytus-antaeus', 'cocytus-mast', 'cocytus-brothers', 'cocytus-ugolino', 'cocytus-fangs', 'cocytus-alberigo'], hidden: ['cocytus-briareus', 'cocytus-bocca', 'cocytus-branca'] },
  dis: { road: ['dis-mill', 'dis-behold', 'dis-mouths', 'dis-turn', 'dis-legs', 'dis-stars'], hidden: ['dis-hand', 'dis-straws', 'dis-fall'] },
};
/** The nine deeds of each canto, three for each hand. The Teacher hears them all out, answers what each canto asks (src/teach), and lets the beaten go. */
export const DEEDS: Record<string, readonly Deed[]> = Object.fromEntries(Object.keys(CANTOS).map(level => {
  const m = MET[level]!, fights = FIGHT[level]!.some(f => f[0] === 'felled' || f[0] === 'many');
  const rows: Deed[] = [
    ...FIGHT[level]!.map(([by, of], i): Deed => ({ id: `w${i + 1}`, hand: 'warrior', by, of, says: SAYS[by]!(of) })),
    { id: 'p1', hand: 'poet', by: 'end', of: 1, says: 'Go down to the end of it' },
    { id: 'p2', hand: 'poet', by: 'scene', of: m.road.length, ids: m.road, says: 'Meet everyone on the road' },
    { id: 'p3', hand: 'poet', by: 'scene', of: m.hidden.length, ids: m.hidden, says: 'Find those who are off the road' },
    { id: 't1', hand: 'teacher', by: 'heard', of: m.road.length, ids: m.road, says: 'Be there for every scene on the road' },
    { id: 't2', hand: 'teacher', by: 'learn', of: CANTOS[level]!.length, ids: CANTOS[level]!.map(String), says: CANTOS[level]!.length > 1 ? 'Answer what each canto asks' : 'Answer what the canto asks' },
    fights ? { id: 't3', hand: 'teacher', by: 'spare', of: 3, says: SAYS.spare!(3) } : { id: 't3', hand: 'teacher', by: 'heard', of: m.hidden.length, ids: m.hidden, says: 'Be there for every scene off the road' },
  ];
  return [level, rows];
}));
/** Lines that the `i`th deed of a level is worth: a ninth each, and the odd ones spread so that none is lost. */
export const worth = (level: string, i: number) => { const n = DEEDS[level]!.length, p = pool(level); return Math.floor(p * (i + 1) / n) - Math.floor(p * i / n); };
