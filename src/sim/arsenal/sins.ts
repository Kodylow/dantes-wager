import type { Answer } from '../combat/fight.ts';
import type { EnemySpawn } from '../types.ts';
import type { GuiseId } from './guises.ts';
import type { Element, FoeId, Source } from './types.ts';

/** What a foe is guilty of, and what opens it. Dante does not match strength with sin: he meets it with the virtue it lacks, by a way of standing or by an element rightly used.
 *  `need`: right answers before it is open. `by`: what counts as one. 'return' is its own element given back to it. */
export interface Sin { id: SinId; name: string; virtue: string; by: readonly (Answer | Element)[]; need: number; source: Source; /** What the player is asked to notice. */ reads: string }
export type SinId = GuiseId | FoeId;
export const SINS: Record<SinId, Sin> = {
  windborne: { id: 'windborne', name: 'Lust', virtue: 'Steadfastness', by: ['endure', 'earth'], need: 2, reads: 'It is all motion. Stand, or set stone in its way.',
    source: { ref: '5.39', line: 'Who reason subjugate to appetite.', ours: 'That standing firm answers it.' } },
  drenched: { id: 'drenched', name: 'Gluttony', virtue: 'Temperance', by: ['earth', 'ice', 'wait'], need: 2, reads: 'Virgil filled the jaws of Cerberus with earth.',
    source: { ref: '6.27', line: 'He threw it into those rapacious gullets.', ours: 'That what stopped the dog stops the shade.' } },
  gilded: { id: 'gilded', name: 'Avarice', virtue: 'Liberality', by: ['return', 'evade'], need: 2, reads: 'It hoards weight. Let it spend a blow on nothing, or give its own stone back.',
    source: { ref: '7.30', line: 'Crying, “Why keepest?” and, “Why squanderest thou?”', ours: 'That giving answers it.' } },
  mired: { id: 'mired', name: 'Wrath', virtue: 'Meekness', by: ['evade', 'wait', 'water'], need: 2, reads: 'It wants to be fought. Do not be where it strikes.',
    source: { ref: '7.116', line: 'The souls of those whom anger overcame;', ours: 'That letting it pass answers it.' } },
  frozen: { id: 'frozen', name: 'Treachery', virtue: 'Fidelity', by: ['fire', 'light'], need: 2, reads: 'There is no warmth in it. Bring some.',
    source: { ref: '34.52', line: 'Thereby Cocytus wholly was congealed.', ours: 'That warmth answers it.' } },
  ember: { id: 'ember', name: 'False counsel', virtue: 'Truth', by: ['water', 'return', 'catch'], need: 2, reads: 'It hides in its own flame. Quench it, or hand the flame back.',
    source: { ref: '26.48', line: 'Each swathes himself with that wherewith he burns.”', ours: 'That what hides it can be taken off it.' } },
  scourger: { id: 'scourger', name: 'Cruelty', virtue: 'Courage', by: ['parry', 'earth'], need: 3, reads: 'Safe at the end of its lash, and nowhere else. Go in.',
    source: { ref: '18.36', line: 'Who cruelly were beating them behind.', ours: 'That it fears whoever comes close.' } },
  cherub: { id: 'cherub', name: 'Despair', virtue: 'Hope', by: ['light', 'return'], need: 2, reads: 'Its argument is dark. Bring light to it.',
    source: { ref: '27.123', line: 'Thou didst not think that I was a logician!’', ours: 'That light is the refutation.' } },
};
/** A plain umbra is Dante's own disorder and has no one answer: it is met with every virtue there is, which is to say, well fought. */
export const sinOf = (s: Pick<EnemySpawn, 'kind' | 'guise'>): Sin | null => (s.guise ? SINS[s.guise] : (SINS as Record<string, Sin>)[s.kind]) ?? null;

/** What it shies from in his hand, and what it presses in to have. A shade is afraid of the fire it is meant for (3.110-111); a brute is afraid of nothing. */
export function moved(s: Pick<EnemySpawn, 'kind' | 'guise'>): { fears: readonly Element[]; wants: readonly Element[] } {
  if (s.guise) return MOVED[s.guise]; return (MOVED as Record<string, typeof MOVED.ember>)[s.kind] ?? { fears: s.kind === 'brute' ? [] : ['fire'], wants: [] };
}
const MOVED: Record<SinId, { fears: readonly Element[]; wants: readonly Element[] }> = {
  windborne: { fears: ['earth'], wants: [] }, drenched: { fears: ['ice'], wants: ['earth'] }, gilded: { fears: [], wants: ['earth'] }, mired: { fears: ['light'], wants: ['fire'] }, frozen: { fears: ['fire'], wants: ['ice'] },
  ember: { fears: ['water'], wants: ['fire'] }, scourger: { fears: ['earth'], wants: [] }, cherub: { fears: ['light'], wants: ['dark'] },
};
