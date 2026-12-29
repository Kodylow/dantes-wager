import type { Enemy } from '../../sim/sim.ts';
import { FOES } from '../../sim/arsenal/foes.ts';

/** Until each move of the arsenal has a clip of its own, the nearest one that exists plays in its place, bent to the same moment of contact. */
export const HERO_LIKE: Record<string, string> = { ring1: 'light1', ring2: 'light2', ring3: 'wheel', peel: 'heavy', noose: 'drive', mill: 'wheel', hook: 'riposte', hurl: 'riposte', recall: 'light2', pierce1: 'riposte', pierce2: 'light3', pelian: 'drive', haft: 'light2', vault: 'rise', skewer1: 'sky1', skewer2: 'sky2', pin: 'smash', heave: 'rise', airring1: 'sky1', airring2: 'sky2', airring3: 'sky3', aircrash: 'smash' };
const FOE_LIKE: Record<string, string> = { turn: 'high', brand: 'high', flakes: 'high', shake: 'cut', crack: 'high', twice: 'pair', reel: 'sweep', butt: 'lunge', premise: 'cut', syllogism: 'pair', shadow: 'lunge', plumes: 'sweep', therefore: 'lunge', windborne: 'sweep', drenched: 'high', gilded: 'high', mired: 'high', frozen: 'sweep', lantern: 'sweep', cry: 'high', club: 'pair', hurl: 'high', stoop: 'high', sunder: 'cut' };
const BRUTE_LIKE: Record<string, string> = { heave: 'slam', therefore: 'stamp' }, ARCHER_LIKE: Record<string, string> = { therefore: 'kick' }, HOUND_LIKE: Record<string, string> = { therefore: 'snap' };
/** What only those who come back do. Their clips are drawn in tools/assets/rivals.py; these are the poses beneath them, and what is seen if the file does not come. */
export const OWN: Record<string, string> = { 'brute/bowl': 'brute/slam', 'brute/thrash': 'brute/swipes', 'brute/quake': 'brute/stamp', 'brute/grope': 'brute/flinch/front', 'brute/lift': 'brute/flinch/front', 'archer/fan': 'archer/shot', 'archer/volley': 'archer/shot', 'archer/catch': 'archer/flinch/front', 'umbra/grope': 'umbra/flinch/front', 'umbra/lift': 'umbra/flinch/front' };
/** Whose clips a foe borrows, and which. */
export const bodyOf = (e: Enemy) => e.spawn.kind in FOES ? 'umbra' as const : e.spawn.kind as 'umbra' | 'brute' | 'archer' | 'hound';
export const clipOf = (id: string, who = 'umbra') => (who === 'brute' ? BRUTE_LIKE : who === 'archer' ? ARCHER_LIKE : who === 'hound' ? HOUND_LIKE : FOE_LIKE)[id] ?? id;
