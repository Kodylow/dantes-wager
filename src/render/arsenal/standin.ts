import type { Enemy } from '../../sim/sim.ts';
import { FOES } from '../../sim/arsenal/foes.ts';

/** Until each move of the arsenal has a clip of its own, the nearest one that exists plays in its place, bent to the same moment of contact. */
export const HERO_LIKE: Record<string, string> = { lash1: 'light1', lash2: 'light2', haul: 'drive', sling: 'wheel', pierce1: 'riposte', pierce2: 'light3', pelian: 'drive', haft: 'light2' };
const FOE_LIKE: Record<string, string> = { turn: 'high', brand: 'high', flakes: 'high', shake: 'cut', crack: 'high', twice: 'pair', reel: 'sweep', butt: 'lunge', premise: 'cut', syllogism: 'pair', shadow: 'lunge', plumes: 'sweep', therefore: 'lunge', windborne: 'sweep', drenched: 'high', gilded: 'high', mired: 'high', frozen: 'sweep', lantern: 'sweep', cry: 'high', club: 'pair', hurl: 'high', stoop: 'high', sunder: 'cut' };
/** Whose clips a foe borrows, and which. */
export const bodyOf = (e: Enemy) => e.spawn.kind in FOES ? 'umbra' as const : e.spawn.kind as 'umbra' | 'brute' | 'archer' | 'hound';
export const clipOf = (id: string) => FOE_LIKE[id] ?? id;
