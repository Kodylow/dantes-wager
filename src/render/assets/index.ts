import type { Level } from '../../sim/types.ts';
import { fetchPlace } from '../arena/place.ts';
import { loadScans } from '../skins/scans.ts';

/** Everything downloaded for the picture comes through here: models, clips and textures from `public/assets`.
 *  `prepare` runs behind the loading screen before a level is built, so that whatever builds it can ask for what it needs without waiting.
 *  Keep what two levels share; let go of the rest. If a file cannot be had, say so in the console and leave the code-made version standing. */
export async function prepare(level: Level, progress: (share: number) => void): Promise<void> {
  const place = level.id === 'arena'; await loadScans(k => progress(place ? k * 0.3 : k)); if (place) await fetchPlace(k => progress(0.3 + k * 0.7)); progress(1);
}
