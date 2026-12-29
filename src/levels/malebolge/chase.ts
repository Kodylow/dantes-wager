import { at, zone } from '../kit.ts';
import { dikeTop, dikeZ, ditch } from './layout.ts';
import type { Build } from './parts.ts';

const HOOKS: [string, number, number][] = [['hooks1', -79, 22], ['hooks2', -173, 18], ['hooks3', -207, 20], ['hooks4', -282, 24]];
/** Ditch 5 and the Malebranche: the bridge, the false escort, the chase left along the broken dike, the slide. */
export function chase(k: Build) {
  const t = ditch(5), y = dikeTop(5), z = dikeZ(5), low = ditch(6).floor;
  // One bridge stands whole, which ought to worry you.
  k.go('run', -6, -16, -179);
  for (let i = 0; i < 5; i++) k.slab(-6, -16 + 0.4 * (i + 1), t.za - 0.8 - i * 1.6, 6, 1.6, 2.6);
  k.slab(-6, -14, t.za - 11, 6, 6, 2.6);
  for (let i = 0; i < 15; i++) k.slab(-6, -14.4 - 0.4 * i, t.za - 14.55 - i * 1.1, 6, 1.1, 2.6);
  k.slab(-6, -17, t.za - 11, 4, 4, 20);
  k.go('run', -6, -14, -193); k.go('run', -6, y, -216);
  // Dike 5 is whole only as far as the lie holds.
  k.dike(5, z, -66, 46);
  k.wall(-3, y, -223.5, 5, 2, 2.4); k.slab(12, y + 5, -221, 6, 8, 6, { climb: true, skin: 'masonry' });
  k.go('run', -24, y, z); k.wall(-34, y, z, 0.7, 14, 0.9); k.go('run', -44, y, z);
  k.triggers.push(
    { id: 'escort', after: 'malebolge-malacoda', actions: [{ do: 'objective', text: 'Go with the Ten to the bridge they promise' }] },
    // A false prompt: the sixth arch lies shattered, here as everywhere (21.125-126, 23.139-141).
    { id: 'betrayed', zone: zone(-60, y + 1.5, z, 12, 5, 14), interact: 'Cross by the unbroken arch', actions: [{ do: 'cutscene', id: 'malebolge-sport' }] },
    { id: 'hunt', after: 'malebolge-sport', actions: [{ do: 'checkpoint' }, { do: 'objective', text: 'There is no bridge. RUN' }, { do: 'hint', text: 'Do not stop. Do not look back.' }, ...HOOKS.map(([id]) => ({ do: 'strikes', id, on: true } as const))] },
  );
  k.go('interact', -60, y, z);
  // NEEDS: the Malebranche as a chase guardian. Until then their hooks fall where you are about to be.
  // They fall only on broad stone, never where a blow would mean the drop.
  for (const [id, x, w] of HOOKS) k.strikes.push({ id, every: 1.3, warn: 0.8, radius: 1.5, damage: 16, zone: zone(x, y + 3, z, w, 14, 14) });
  // Stretch one: the broken dike.
  k.slab(-79, y, z, 24, 12, 26); k.wall(-73, y, z, 0.7, 12, 1); k.wall(-81, y, z, 0.7, 12, 0.8); k.go('run', -88, y, z);
  k.slab(-99, y - 0.6, z + 1, 9, 9, 26); k.go('run', -101, y - 0.6, z + 1);
  k.step(-110, y, z + 3, 4, 4, 26); k.step(-117, y + 0.6, z + 7, 4, 4, 26);
  // Stretch two: out over the pitch on the ribs of old hulls, as in the Arsenal (21.7-15).
  k.step(-124, y - 0.4, z + 11, 5, 3, 1.2); k.step(-131, y + 0.2, z + 13, 5, 3, 1.2);
  k.slab(-137, y, z + 12, 3, 5, 22); k.go('run', -137, y, z + 12);
  k.up(-142, y + 7, z + 11, 5, 7, 27);
  k.step(-150, y + 6.6, z + 9, 4, 4, 1.4); k.step(-157, y + 5.6, z + 6, 4, 4, 1.4);
  // Stretch three: the high gallery.
  k.slab(-173, y + 5, z + 4, 22, 5, 1.6, { skin: 'masonry' }); k.wall(-168, y + 5, z + 4, 0.7, 5, 0.9); k.wall(-177, y + 5, z + 4, 0.7, 5, 0.9); k.go('run', -182, y + 5, z + 4);
  k.step(-190, y + 3.4, z + 1, 4, 4, 1.4);
  k.slab(-207, y, z, 22, 12, 26); k.slab(-205, y + 1, z, 3, 12, 1.4); k.wall(-212, y, z, 0.7, 12, 1); k.go('run', -216, y, z);
  // Stretch four: teeth.
  k.step(-223, y + 0.4, z - 3, 3, 3, 26); k.step(-229, y, z + 2, 3, 3, 26); k.step(-235, y + 0.6, z - 2, 3, 3, 26);
  k.up(-242, y + 4.6, z, 5, 9, 26);
  k.slab(-252, y + 4, z, 7, 5, 1.6, { skin: 'masonry' }); k.go('run', -253.5, y + 4, z);
  k.slab(-263, y + 3.4, z, 5, 5, 1.6, { skin: 'masonry' }); k.go('run', -263, y + 3.4, z);
  k.slab(-286, y, z, 34, 14, 26); k.go('run', -274, y, z); k.wall(-279, y, z, 0.7, 14, 1);
  // The pendent rock (23.43-51).
  k.slab(-290, y + 0.4, z - 8.4, 6, 3.4, 1.4); k.go('run', -290, y + 0.4, z - 8.6);
  k.leaps.push({ zone: zone(-290, y + 2, z - 8, 10, 5, 7), to: at(-290, low, -240) }); k.go('leap', -290, low, -240);
  k.slab(-307, y + 9, z, 6, 14, 35);
  k.triggers.push(
    { id: 'cpA', zone: zone(-172, y + 6.5, z + 4, 14, 4, 6), after: 'malebolge-sport', actions: [{ do: 'checkpoint' }] },
    { id: 'cpB', zone: zone(-252, y + 5.5, z, 7, 4, 5), after: 'malebolge-sport', actions: [{ do: 'checkpoint' }] },
    { id: 'edge', zone: zone(-286, y + 1.5, z, 20, 5, 14), actions: [{ do: 'hint', text: 'Down the rock. Leap!' }] },
    { id: 'safe', zone: zone(-290, low + 1, -240, 20, 4, 14), actions: [...HOOKS.map(([id]) => ({ do: 'strikes', id, on: false } as const)), { do: 'cutscene', id: 'malebolge-slide' }] },
    { id: 'safe2', after: 'malebolge-slide', actions: [{ do: 'checkpoint' }, { do: 'heal' }, { do: 'objective', text: 'Walk with the gilded people' }] },
  );
}
