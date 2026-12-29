/** Nine techniques, three to a weapon, that he may learn. Each changes what a thing he does already does; none is a new button. The book sells and keeps them; `sim.warrior.arts` holds the ones he has. See docs/WARRIOR.md. */
import type { WeaponId } from '../arsenal/types.ts';
export type ArtId = 'style' | 'upright' | 'answer' | 'boon' | 'homeward' | 'nailed' | 'reach' | 'serpent' | 'unquiet';
export interface Art { id: ArtId; weapon: WeaponId; name: string; /** What it does. Ours. */ says: string; /** The lines it comes from. */ ref: string }
export const ARTS: readonly Art[] = [
  { id: 'style', weapon: 'blade', name: 'The Beautiful Style', says: 'A line waits half as long again for its rhyme.', ref: '1.87' },
  { id: 'upright', weapon: 'blade', name: 'Breast and Front', says: 'A wound no longer breaks the verse.', ref: '10.35' },
  { id: 'answer', weapon: 'blade', name: 'The Answering Line', says: 'A parry speaks the line the verse is waiting for.', ref: '1.85' },
  { id: 'boon', weapon: 'spear', name: 'The Gracious Boon', says: 'The spear that wounds heals twice as much when it comes home.', ref: '31.6' },
  { id: 'homeward', weapon: 'spear', name: 'The Father’s Spear', says: 'It comes home as hard as it went, and throws down whoever is in its way.', ref: '31.5' },
  { id: 'nailed', weapon: 'spear', name: 'Nailed', says: 'A great one it stops in goes down with it.', ref: '23.111' },
  { id: 'reach', weapon: 'chain', name: 'The Long Noose', says: 'The hook flies half as far again.', ref: '17.15' },
  { id: 'serpent', weapon: 'chain', name: 'The Serpents Were My Friends', says: 'Whoever the hook brings back is thrown at his feet.', ref: '25.4' },
  { id: 'unquiet', weapon: 'chain', name: 'Cerberus Unfed', says: 'The hook burns whoever it takes.', ref: '6.28' },
];
