/** What they are called and what they say. All of it is ours, and none of it is in the poem, except what a `Verse` in forms.ts quotes. */
import type { Rival } from './record.ts';
export const OURS = true;
/** Given names of Dante's Florence, all common in its streets. None of them is meant for anybody. */
export const NAMES = ['Lapo', 'Neri', 'Baldo', 'Cione', 'Duccio', 'Feo', 'Guccio', 'Nuto', 'Vieri', 'Betto', 'Tano', 'Naldo', 'Berto', 'Maso', 'Puccio', 'Ghino', 'Dino', 'Bindo', 'Chele', 'Rinuccio', 'Lotto', 'Simone', 'Tura', 'Zanobi'] as const;
export type Why = 'head' | 'armL' | 'armR' | 'leg' | 'half' | 'whole' | 'fire' | 'ice' | 'water' | 'earth' | 'wind' | 'won' | 'foretold' | 'unforeseen' | 'denied' | 'blind' | 'found' | 'fell' | 'last' | 'saves' | 'slew';
const SAY: Record<Why, readonly string[]> = {
  head: ['You took it off. I kept it.', 'Look at me. No, lower.', 'It sees better from here.'],
  armL: ['You left me something to hit you with.', 'Here is my hand. Take it.'], armR: ['You left me something to hit you with.', 'Here is my hand. Take it.'],
  leg: ['You should have taken both.', 'I do not need to walk to you.'],
  half: ['Try that stroke again. There is nothing there.', 'Half of me came for you. Then the other half.'],
  whole: ['It closes, you know. Every time.', 'I went down. I came back up. That is all there is here.', 'Did you think it was finished?'],
  fire: ['You lit me. I have not gone out.', 'Come and be warm.'], ice: ['I am still cold.', 'I can hear you crack.'], water: ['I had a long time to think, down there.'], earth: ['It was a good wall. I brought some of it.'], wind: ['It is a long way down. I counted.'],
  won: ['You die like the rest of us.', 'You were easier the last time.', 'I have already killed you once. It was nothing.'],
  foretold: ['I saw that one coming from a year away.', 'That is what you always do.', 'Again? No.'],
  unforeseen: ['That was not in it.', 'You never did that.'],
  denied: ['Not twice.', 'Not that way again.'],
  blind: ['Where are you? Where am I?', 'Put it back in my hand!'], found: ['There you are.'],
  fell: ['I will be back round.', 'It closes again. You will see.', 'Remember my name.'],
  last: ['Let it be finished, then.', 'Enough. Enough.'],
  saves: ['You let me go. Get up.', 'That is what I owed you. We are done.'],
  slew: ['And you were to go home again.', 'Lie there a while. I know the place.'],
};
/** The next thing he has to say about it that he has not said yet. */
export function say(r: Rival, why: Why): string { const L = SAY[why], fresh = L.filter(l => !r.said.includes(l)), l = (fresh.length ? fresh : L)[(r.seed + r.said.length) % (fresh.length || L.length)]!; r.said.push(l); if (r.said.length > 20) r.said.shift(); return l; }
/** Names for the player's blows, as he would say them. */
export const BLOWS: Record<string, string> = { light1: 'first cut', light2: 'second cut', light3: 'third cut', light4: 'fourth cut', heavy: 'great stroke', gathered: 'held stroke', rise: 'rising cut', wheel: 'round stroke', drive: 'long thrust', dash: 'running cut', turn: 'cut out of a dodge', plunge: 'blow from above', riposte: 'riposte', finish: 'finishing blow', cast: 'prayer', burn: 'fire', slam: 'wall', ledge: 'fall', lash1: 'first lash', lash2: 'second lash', haul: 'haul', sling: 'sling', pierce1: 'first thrust', pierce2: 'second thrust', pelian: 'cast of the spear', haft: 'haft' };
export const nameOf = (r: Rival) => NAMES[r.name % NAMES.length]!;
