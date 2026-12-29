import type { DevilName } from '../../../sim/guardians/malebranche.ts';
import type { Make } from './clay.ts';
/** Ten names, ten outlines. Told apart by crown, muzzle, girth and wing before any detail is seen. */
const of = (o: Partial<Make> & Pick<Make, 'head' | 'horn'>): Make => ({ scale: 1, girth: 1, arm: 1, hunch: 0.12, belly: 0, wing: 1, torn: 0.35, hide: 0x2a211f, skin: 0x3a1712, mane: 1, tail: 1, gaff: 1, hook: 1, ...o });
export const TEN: Record<DevilName, Make> = {
  /** "And Barbariccia, do thou guide the ten." Curled beard, ram's crown. */
  Barbariccia: of({ head: 'goat', horn: 'ram', scale: 1.24, girth: 1.18, wing: 1.12, hide: 0x2b2320, mane: 2, gaff: 1.12, hook: 1.25 }),
  Alichino: of({ head: 'bat', horn: 'lyre', scale: 1.08, girth: 0.78, arm: 1.12, wing: 1.12, torn: 0.2, hide: 0x282224, mane: 0.4, tail: 1.25 }),
  Calcabrina: of({ head: 'goat', horn: 'spear', scale: 1.1, girth: 0.82, arm: 1.05, wing: 1.0, torn: 0.5, hide: 0x2e2620, mane: 0.7 }),
  /** The dog, who lifts his muzzle. */
  Cagnazzo: of({ head: 'hound', horn: 'stub', scale: 0.98, girth: 0.95, hunch: 0.26, arm: 1.12, wing: 0.86, torn: 0.75, hide: 0x25201f, mane: 1.7 }),
  Libicocco: of({ head: 'drake', horn: 'lyre', scale: 1.06, girth: 0.8, wing: 1.15, torn: 0.55, hide: 0x2a2420, skin: 0x45200f, mane: 0.2, tail: 1.2 }),
  Draghignazzo: of({ head: 'drake', horn: 'crown', scale: 1.14, girth: 1.08, hunch: 0.2, wing: 1.0, torn: 0.25, hide: 0x23211e, mane: 0.2, tail: 1.45, hook: 1.15 }),
  /** "Tusked Ciriatto." */
  Ciriatto: of({ head: 'boar', horn: 'stub', scale: 1.06, girth: 1.42, hunch: 0.22, belly: 1.05, arm: 0.95, wing: 0.78, torn: 0.45, hide: 0x2c211d, mane: 1.8, tail: 0.6, hook: 1.3 }),
  /** The scratcher: arms to his knees, the longest hook. */
  Graffiacane: of({ head: 'hound', horn: 'spear', scale: 1.04, girth: 0.8, arm: 1.28, hunch: 0.2, wing: 1.05, torn: 0.4, hide: 0x272122, mane: 0.6, gaff: 1.22, hook: 1.45 }),
  Farfarello: of({ head: 'bat', horn: 'stub', scale: 0.86, girth: 0.78, arm: 1.05, wing: 1.3, torn: 0.08, hide: 0x2a2224, skin: 0x4a1d14, mane: 0.5, tail: 1.1, gaff: 0.95 }),
  /** "Mad Rubicante", the red one. */
  Rubicante: of({ head: 'goat', horn: 'broken', scale: 1.08, girth: 1.02, hunch: 0.16, wing: 1.0, torn: 0.8, hide: 0x4a1c14, skin: 0x5a1a10, mane: 1.7 }),
};
