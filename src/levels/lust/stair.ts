import { at, zone } from '../kit.ts';
import type { Plan } from './plan.ts';
/** 1. The broken stair. Still air, no enemies: run, vault, leap, climb, dive. */
export function stair({ k, leaps, triggers }: Plan) {
  k.slab(-22, 14, -36, 26, 100, 90, { id: 'cliff' });
  k.slab(0, 0, -2, 9, 24, 5); k.wall(0, 0, -7, 9, 0.6, 1); k.go('run', 0, 0, -11);
  k.slab(0, -0.6, -20.5, 6, 6, 7); k.go('run', 0, -0.6, -21);
  k.slab(1.5, -1.6, -30, 5, 5, 9); k.go('run', 1.5, -1.6, -30);
  k.slab(-1, -5, -38.5, 6, 6, 8); k.go('run', -1, -5, -39);
  k.stairs(-1, -8.2, -46.3, 'z', 8, 5); k.slab(-1, -8.2, -51.4, 7, 10.2, 5); k.go('run', -1, -8.2, -50);
  k.tower(-1, -8.2, -58.5, 6, 4, 7, { id: 'fallen' }); k.go('climb', -1, -1.2, -58.5);
  k.slab(2, -5, -68, 6, 7, 10); k.go('run', 2, -5, -66);
  leaps.push({ zone: zone(2, -4, -70.4, 7, 3, 2.8), to: at(0, -34, -92) }); k.go('leap', 0, -34, -92);
  triggers.push(
    { id: 'start', actions: [{ do: 'objective', text: 'Go down out of the first circle' }, { do: 'hint', text: 'Hold sprint: Dante vaults and leaps for himself' }] },
    { id: 'climb-hint', zone: zone(-1, -7, -52, 6, 3, 5), actions: [{ do: 'checkpoint' }, { do: 'hint', text: 'Run at the pale stone and keep pushing to climb' }] },
    { id: 'dive-hint', zone: zone(2, -4, -68, 5, 3, 5), actions: [{ do: 'checkpoint' }, { do: 'hint', text: 'Jump from the broken edge to dive' }] },
  );
}
