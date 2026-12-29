import { ARTS, type ArtId } from '../warrior/arts.ts';
import type { WeaponId } from '../arsenal/types.ts';
/** What the lines he has written buy. A gift adds something he can do or a choice he has to make; none of them only makes a number larger. */
export type Lady = 'gentle' | 'lucia' | 'beatrice';
export type BoonId = 'before' | 'mercy' | 'broken' | 'eyes' | 'third' | 'cruel' | 'moved' | 'ardour' | 'swift';
export interface Boon { id: BoonId; from: Lady; name: string; says: string; line: string; ref: [number, number, number] }
/** The three Ladies who care for him in the court of Heaven (2.124). Each gives hers in order, so there are never more than three to choose between. That they give them to be fought with is ours. */
export const LADIES: Record<Lady, { name: string; line: string; ref: [number, number, number] }> = {
  gentle: { name: 'The gentle Lady', line: 'A gentle Lady is in Heaven, who grieves', ref: [2, 94, 94] },
  lucia: { name: 'Lucia', line: 'Lucia, foe of all that cruel is,', ref: [2, 100, 100] },
  beatrice: { name: 'Beatrice', line: 'Beatrice am I, who do bid thee go;', ref: [2, 70, 70] },
};
export const BOONS: readonly Boon[] = [
  { id: 'before', from: 'gentle', name: 'Grace before blood', says: 'While you could call the wrath of God, grace takes a quarter of every wound, and wears away.', line: 'Of thee, and unto thee I recommend him.', ref: [2, 99, 99] },
  { id: 'mercy', from: 'gentle', name: 'The open hand', says: 'To let a kneeling foe go takes a third of the time and makes you whole.', line: 'O she compassionate, who succoured me,', ref: [2, 133, 133] },
  { id: 'broken', from: 'gentle', name: 'Judgment broken', says: 'The blow that should have killed you throws everyone back, and fills your grace.', line: 'So that stern judgment there above is broken.', ref: [2, 96, 96] },
  { id: 'eyes', from: 'lucia', name: 'Too bright to look on', says: 'A dodge at the last moment blinds everyone near.', line: 'Her eyes where shining brighter than the Star;', ref: [2, 55, 55] },
  { id: 'cruel', from: 'lucia', name: 'Foe of the cruel', says: 'A parry opens everyone who is striking at you, not only the one you met.', line: 'Lucia, foe of all that cruel is,', ref: [2, 100, 100] },
  { id: 'third', from: 'lucia', name: 'The third time', says: 'Every third parry without a wound between them brings down her light, unasked.', line: 'Seeing that three such Ladies benedight', ref: [2, 124, 124] },
  { id: 'moved', from: 'beatrice', name: 'Moved by love', says: 'A dodge or a dash goes through them, and throws aside whoever it passes.', line: 'Love moved me, which compelleth me to speak.', ref: [2, 72, 72] },
  { id: 'ardour', from: 'beatrice', name: 'Daring and hardihood', says: 'A finisher throws down all who stand near. Not oftener than once in nine seconds.', line: 'Daring and hardihood why hast thou not,', ref: [2, 123, 123] },
  { id: 'swift', from: 'beatrice', name: 'Swifter in the coming', says: 'Every twenty-seventh death without a pause fills your grace.', line: 'Whereby she made me swifter in my coming;', ref: [2, 117, 117] },
];
/** How many he wears at once. */
export const WORN = 3;
/** The first thing he buys costs 27 lines, the second 54, and so on. With nine gifts and nine skills of the three weapons, eighteen things, all of it comes to 4,617 of the 4,720 lines there are. */
export const cost = (n: number) => 27 * (n + 1);
export const paid = (n: number) => 27 * n * (n + 1) / 2;
/** Techniques, three to a weapon, in the order they are taught (src/sim/warrior/arts.ts): each weapon has one to teach at a time, and only once he has won it. What he has learned is always his: only the gifts have to be worn. */
export const TAUGHT: Record<WeaponId, readonly ArtId[]> = { blade: ['style', 'upright', 'answer'], spear: ['boon', 'homeward', 'nailed'], chain: ['reach', 'unquiet', 'serpent'] };
export const art = (id: string) => ARTS.find(a => a.id === id);
export type Bought = BoonId | ArtId;
export const boon = (id: string) => BOONS.find(b => b.id === id);
