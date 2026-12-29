/** What they are called and what they say. All of it is ours, and none of it is in the poem, except what a `Verse` in forms.ts quotes. */
import type { Kind, Rival } from './record.ts';
export const OURS = true;
/** Given names of Dante's Florence, all common in its streets. None of them is meant for anybody. */
export const NAMES = ['Lapo', 'Neri', 'Baldo', 'Cione', 'Duccio', 'Feo', 'Guccio', 'Nuto', 'Vieri', 'Betto', 'Tano', 'Naldo', 'Berto', 'Maso', 'Puccio', 'Ghino', 'Dino', 'Bindo', 'Chele', 'Rinuccio', 'Lotto', 'Simone', 'Tura', 'Zanobi'] as const;
/** What people called the dogs. */
export const DOGS = ['Nera', 'Zanna', 'Ombra', 'Furia', 'Brina', 'Morsa', 'Cenere', 'Lupa'] as const;
export type Why = 'bowl' | 'caught' | 'head' | 'armL' | 'armR' | 'leg' | 'half' | 'whole' | 'fire' | 'ice' | 'water' | 'earth' | 'wind' | 'won' | 'foretold' | 'unforeseen' | 'denied' | 'blind' | 'found' | 'fell' | 'last' | 'saves' | 'slew';
const SAY: Record<Why, readonly string[]> = {
  bowl: ['Catch.', 'Mind your feet.'], caught: ['I know that one. It was mine.'],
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
/** Where a giant or an archer has something else to say about it than a fiend has. */
const THEIRS: Partial<Record<Kind, Partial<Record<Why, readonly string[]>>>> = {
  brute: { head: ['It is heavier than yours.', 'You had to climb for it. I will send it down to you.'], armL: ['You could not lift this.', 'Look how long it is.'], whole: ['Small man. I am still here.', 'Feel that? That is me walking.'], blind: ['Where did it roll?'], fell: ['I fall slowly. I rise again.', 'Remember how long it took.'] },
  archer: { armL: ['I have teeth.', 'One hand is enough to hold it.'], whole: ['I have three more for you.', 'You sent it back. I kept it.'] },
};
/** The next thing he has to say about it that he has not said yet. */
export function say(r: Rival, why: Why): string { if (r.kind === 'hound') return ''; /* Dogs do not talk. */ const L = THEIRS[r.kind]?.[why] ?? SAY[why], fresh = L.filter(l => !r.said.includes(l)), l = (fresh.length ? fresh : L)[(r.seed + r.said.length) % (fresh.length || L.length)]!; r.said.push(l); if (r.said.length > 20) r.said.shift(); return l; }
/** Names for the player's blows, as he would say them. */
export const BLOWS: Record<string, string> = { light1: 'first cut', light2: 'second cut', light3: 'third cut', light4: 'fourth cut', heavy: 'great stroke', gathered: 'held stroke', rise: 'rising cut', wheel: 'round stroke', drive: 'long thrust', dash: 'running cut', turn: 'cut out of a dodge', plunge: 'blow from above', riposte: 'riposte', sky1: 'cut in the air', sky2: 'second cut in the air', sky3: 'round cut in the air', smash: 'blow that drove me down', finish: 'finishing blow', arrow: 'returned arrow', cast: 'prayer', burn: 'fire', slam: 'wall', ledge: 'fall', ring1: 'first ring', ring2: 'second ring', ring3: 'whole ring', peel: 'falling chain', noose: 'noose', mill: 'three circles', crash: 'chain that fell from the air', hook: 'hook', hurl: 'thrown spear', recall: 'spear coming home', pierce1: 'first thrust', pierce2: 'second thrust', pelian: 'long thrust of the spear', haft: 'haft', vault: 'vault', skewer1: 'thrust in the air', skewer2: 'long thrust in the air', pin: 'spear from above', heave: 'heave of the chain', airring1: 'ring in the air', airring2: 'second ring in the air', airring3: 'whole ring in the air', aircrash: 'chain from above' };
export const nameOf = (r: Rival) => r.kind === 'hound' ? DOGS[r.name % DOGS.length]! : NAMES[r.name % NAMES.length]!;
