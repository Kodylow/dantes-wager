import { at, zone } from '../kit.ts';
import { SUMMIT, type Plan } from './plan.ts';
/** 5 and 6. No wind reaches the summit. Then he falls, and the storm takes him down. */
export function silence(p: Plan) {
  const { k, triggers, leaps } = p, { x, y, z } = SUMMIT, /* Clear of Helen's stone, so that he can see from the brink where he will come down. */ land = at(-80, -48, -262);
  k.go('run', x, y, z); k.go('run', x - 4, y, z);
  triggers.push(
    { id: 'hush', zone: zone(x + 3, y + 1, z + 3, 3.6, 3, 5), actions: [{ do: 'checkpoint' }, { do: 'objective', text: 'The wind is silent' }] },
    { id: 'francesca', zone: zone(x - 1, y + 2, z, 5.5, 6, 20), actions: [{ do: 'cutscene', id: 'lust-francesca' }] },
    { id: 'book', after: 'lust-francesca', actions: [{ do: 'cutscene', id: 'lust-book' }] },
    { id: 'wake', after: 'lust-book', actions: [{ do: 'checkpoint' }, { do: 'objective', text: 'Let the storm take you' }, { do: 'hint', text: 'Hold sense, and look again. Then go to the open edge' }] },
    // Time enough to read what is cut in the floor. Whoever lingers is taken, as he was.
    { id: 'linger', after: 'wake', delay: 16, actions: [{ do: 'hint', text: 'The storm has come for you' }] },
    { id: 'taken', after: 'linger', delay: 2, zone: zone(x - 2, y + 3, z, 15, 8, 19), actions: [{ do: 'dive', to: land }] },
  );
  k.slab(x - 1.4, y + 0.42, z - 4.6, 1.3, 0.9, 0.6, { id: 'lectern', skin: 'masonry' });
  // Looking again: her three lines are cut in the floor about the book, and show only while sense is held (props/lust/place.ts).
  // The fall stays the player's own act: a trigger cannot start a dive.
  leaps.push({ zone: zone(x - 8, y + 1, z, 5, 3, 12), to: land });
  k.slab(land.x, land.y, land.z, 16, 14, 10); k.go('leap', land.x, land.y, land.z);
  p.check('cp-land', land.x, land.y, land.z, 8, 8, [{ do: 'objective', text: 'Go on into the rain' }]);
  k.slab(land.x - 13, land.y - 0.4, land.z - 4, 12, 9, 10); k.go('run', land.x - 12, land.y - 0.4, land.z - 4); k.slab(land.x - 27.5, land.y - 1.4, land.z - 6, 12, 12, 10); k.go('interact', land.x - 28, land.y - 1.4, land.z - 6);
  triggers.push({ id: 'exit', zone: zone(land.x - 28, land.y, land.z - 6, 8, 4, 8), interact: 'Descend', actions: [{ do: 'next', level: 'gluttony' }] });
}
