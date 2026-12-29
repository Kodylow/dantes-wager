import { at, zone } from '../kit.ts';
import { SUMMIT, type Plan } from './plan.ts';
/** 5 and 6. No wind reaches the summit. Then he falls, and the storm takes him down. */
export function silence(p: Plan) {
  const { k, triggers, leaps } = p, { x, y, z } = SUMMIT, land = at(-80, -48, -296);
  k.go('run', x, y, z); k.go('run', x - 4, y, z);
  triggers.push(
    { id: 'hush', zone: zone(x + 1.5, y + 1, z + 5.5, 6, 3, 4), actions: [{ do: 'checkpoint' }, { do: 'objective', text: 'The wind is silent' }] },
    { id: 'francesca', zone: zone(x, y + 1, z, 5, 3, 5), actions: [{ do: 'cutscene', id: 'lust-francesca' }] },
    { id: 'book', after: 'lust-francesca', actions: [{ do: 'cutscene', id: 'lust-book' }] },
    { id: 'wake', after: 'lust-book', actions: [{ do: 'checkpoint' }, { do: 'objective', text: 'The way down is open' }] },
    // Looking again: the same words, with nothing added. NEEDS: a second viewing held in sense, after the level is finished.
    { id: 'again', zone: zone(x + 1, y + 1, z - 5, 4, 3, 4), after: 'lust-book', interact: 'Look again', actions: [{ do: 'cutscene', id: 'lust-again' }] },
  );
  k.slab(x - 1.4, y + 0.42, z - 4.6, 1.3, 0.9, 0.6, { id: 'lectern', skin: 'masonry' });
  // NEEDS: triggered wind. The storm should return here, at his back.
  leaps.push({ zone: zone(x - 8, y + 1, z, 5, 3, 12), to: land });
  k.slab(land.x, land.y, land.z, 16, 14, 10); k.go('leap', land.x, land.y, land.z);
  p.check('cp-land', land.x, land.y, land.z, 8, 8, [{ do: 'objective', text: 'Go on into the rain' }]);
  k.slab(land.x - 13, land.y - 0.4, land.z - 4, 12, 9, 10); k.go('run', land.x - 12, land.y - 0.4, land.z - 4); k.slab(land.x - 27.5, land.y - 1.4, land.z - 6, 12, 12, 10); k.go('interact', land.x - 28, land.y - 1.4, land.z - 6);
  triggers.push({ id: 'exit', zone: zone(land.x - 28, land.y, land.z - 6, 8, 4, 8), interact: 'Descend', actions: [{ do: 'next', level: 'gluttony' }] });
}
