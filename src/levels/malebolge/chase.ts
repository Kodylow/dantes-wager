import { at, zone } from '../kit.ts';
import { dikeTop, dikeZ, ditch, GAFFS } from './layout.ts';
import type { MalebrancheSpec } from '../../sim/guardians/types.ts';
import type { Build } from './parts.ts';

export const MALEBRANCHE: MalebrancheSpec = {
  kind: 'malebranche', id: 'malebranche', wake: 'malebolge-malacoda', betray: 5,
  path: [[-8, 0, 0], [-18, 0, 0], [-29, 0, 0], [-39, 0, 0], [-49, 0, 0], [-59, 0, 0], [-71, 0, 0], [-85, 0, 0], [-99, -0.6, 1], [-110, 0, 3], [-117, 0.6, 7], [-124, -0.4, 11], [-131, 0.2, 13], [-137.5, 1.1, 12], [-144, 2.1, 11], [-150.5, 3.1, 9], [-157, 4.1, 6], [-166, 5, 4], [-180, 5, 4], [-190, 3.4, 1], [-200, 0, 0], [-214, 0, 0], [-223, 0.7, -3], [-229.4, 1.6, 1], [-235.6, 2.5, -2], [-242.4, 3.4, 0], [-252, 4, 0], [-263, 3.4, 0], [-274, 0, 0], [-288, 0, -3]].map(([x, h, z]) => at(x, dikeTop(5) + h, dikeZ(5) + z)),
  ledge: zone(-290, dikeTop(5) + 1.5, dikeZ(5) - 6.6, 7, 5, 7), foot: at(-290, ditch(6).floor, -240),
};
/** 22.140-141, checked against the poem in tests/levels/malebolge.test.ts. */
export const GRAPPLED = '“And both of them fell in the middle of the boiling pond.”';
/** "A black devil, running along upon the crag" (21.30). Before any of them talks of a truce, those on the wing try him: a fight round the crown of the bridge, on what is left of an older one,
 *  with the pitch under every edge. One with a bow keeps to the top, so that somebody has to go up. Their hooks bar the way down until they are done with. */
function claws(k: Build) {
  const y = -14; k.go('run', -6, y, -193);
  k.slab(-14.6, y, -191.5, 4, 4, 22, { climb: true, skin: 'masonry' }); k.slab(-14.6, y + 3.5, -197.5, 4, 4, 25, { climb: true, skin: 'masonry' });
  k.slab(-0.2, y + 1.7, -191.5, 1.6, 2.4, 1.8, { skin: 'masonry' }); k.slab(2.9, y + 3.5, -191.5, 4.4, 4.4, 25, { climb: true, skin: 'masonry' });
  k.slab(2.9, y + 5.2, -188.2, 2.4, 1.5, 1.8, { skin: 'masonry' }); k.slab(2.9, y + 7, -185, 4.4, 4.4, 29, { climb: true, skin: 'masonry' });
  k.slab(-6, y + 5.5, -196.7, 8, 0.4, 5.5, { id: GAFFS, skin: 'none', hidden: true, off: true }); k.prop('malebolge:gaffs', -6, y, -196.7);
  // They wait in pairs on what is left of two old piers, one at each side of the way down.
  for (const x of [-12.5, 3.5]) k.slab(x, y + 6, -204, 3, 3, 27, { skin: 'masonry' });
  for (let i = 0; i < 4; i++) k.enemies.push({ id: `claw${i}`, kind: 'umbra', breed: 'claw', p: at((i < 2 ? -12.5 : 3.5) + (i % 2 ? 0.7 : -0.7), y + 6, -204), yaw: Math.PI, group: 'claws', dormant: true });
  k.foe('claw-bow', 'archer', 2.9, y + 7, -185, 'claw-bow', { dormant: true, yaw: Math.PI / 2 });
  k.triggers.push({ id: 'claws', zone: zone(-6, y + 1.5, -193, 5, 4, 4), actions: [{ do: 'checkpoint' }, { do: 'switch', id: GAFFS, on: true }, { do: 'spawn', group: 'claws' }] },
    { id: 'claw-bow', after: 'claws', delay: 9, actions: [{ do: 'spawn', group: 'claw-bow' }] }, { id: 'claws-down', after: 'claw-bow', cleared: 'claws', actions: [] },
    { id: 'claws-won', after: 'claws-down', cleared: 'claw-bow', actions: [{ do: 'heal' }, { do: 'switch', id: GAFFS, on: false }] }, { id: 'cp4c', zone: zone(-6, y + 1.5, -193, 7, 4, 5), after: 'claws-won', actions: [{ do: 'checkpoint' }] });
  k.go('fight', -6, y, -193); k.wait(-6, y, -193, 'claws-down'); k.go('run', -0.2, y + 1.7, -191.5); k.go('run', 2.9, y + 3.5, -191.5); k.go('run', 2.9, y + 5.2, -188.2); k.go('fight', 2.9, y + 7, -185.6);
  k.go('run', 2.9, y + 3.5, -191.5); k.go('run', -5, y, -193); k.wait(-6, y, -193.5, 'claws-won');
}
/** Ditch 5 and the Malebranche: the bridge, the false escort, the chase left along the broken dike, the slide. */
export function chase(k: Build) {
  const t = ditch(5), y = dikeTop(5), z = dikeZ(5), low = ditch(6).floor;
  // One bridge stands whole, which ought to worry you.
  k.go('run', -6, -16, -179);
  for (let i = 0; i < 5; i++) k.slab(-6, -16 + 0.4 * (i + 1), t.za - 0.8 - i * 1.6, 6, 1.6, 2.6);
  k.slab(-6, -14, t.za - 11, 8, 6, 2.6);
  for (let i = 0; i < 15; i++) k.slab(-6, -14.4 - 0.4 * i, t.za - 14.55 - i * 1.1, 6, 1.1, 2.6);
  k.slab(-6, -17, t.za - 11, 4, 4, 20);
  claws(k); k.go('run', -6, y, -216);
  k.rest('cp4b', -6, -14, -193, undefined, 6, 6);                                                                   // so that whoever the Ten catch need not walk here again
  k.scene('malebolge-malacoda', -6, y, z, 104, 14);
  // Dike 5 is whole only as far as the lie holds.
  k.dike(5, z, -66, 58);
  k.wall(-3, y, -223.5, 5, 2, 2.4); k.slab(12, y + 5, -221, 6, 8, 6, { climb: true, skin: 'masonry' });
  k.go('run', -24, y, z); k.go('run', -44, y, z); k.scene('malebolge-grafter', -46, y, z, 3, 14, { after: 'malebolge-malacoda' });
  k.triggers.push(
    { id: 'escort', after: 'malebolge-malacoda', actions: [{ do: 'objective', text: 'Go with the Ten to the bridge they promise' }] },
    // They promised an unbroken arch: the sixth arch lies shattered, here as everywhere (21.125-126, 23.139-141).
    { id: 'hunt', after: 'malebranche.betrayed', actions: [{ do: 'checkpoint' }, { do: 'objective', text: 'There is no bridge. RUN' }] },
    { id: 'fell', after: 'malebranche.grappled', actions: [{ do: 'hint', text: GRAPPLED }] },
  );
  k.go('run', -60, y, z);
  // The ground follows docs/GUARDIANS.md: no climbs, gaps to 5 m, 3 m wide or more.
  // The sixth arch, as it is: two stumps and the dark between.
  k.slab(-60, y, z - 9.5, 5, 5, 2.4, { skin: 'masonry' }); k.slab(-60, y - 2.4, z - 32, 5, 8, 2.4, { skin: 'masonry' }); k.slab(-60, y - 5, z - 33, 4, 4, 20);
  // Stretch one: the broken dike.
  k.slab(-79, y, z, 24, 12, 26); k.wall(-73, y, z, 0.7, 12, 1); k.wall(-81, y, z, 0.7, 12, 0.8); k.go('run', -88, y, z);
  k.slab(-99, y - 0.6, z + 1, 9, 9, 26); k.go('run', -101, y - 0.6, z + 1);
  k.step(-110, y, z + 3, 4, 4, 26); k.step(-117, y + 0.6, z + 7, 4, 4, 26);
  // Stretch two: out over the pitch on the ribs of old hulls, as in the Arsenal (21.7-15).
  k.step(-124, y - 0.4, z + 11, 5, 3, 1.2); k.step(-131, y + 0.2, z + 13, 5, 3, 1.2);
  k.step(-137.5, y + 1.1, z + 12, 4, 3, 22); k.step(-144, y + 2.1, z + 11, 4, 3.4, 1.4); k.step(-150.5, y + 3.1, z + 9, 4, 4, 23); k.step(-157, y + 4.1, z + 6, 4, 4, 1.4);
  // Stretch three: the high gallery.
  k.slab(-173, y + 5, z + 4, 22, 5, 1.6, { skin: 'masonry' }); k.wall(-168, y + 5, z + 4, 0.7, 5, 0.9); k.wall(-177, y + 5, z + 4, 0.7, 5, 0.9); k.go('run', -182, y + 5, z + 4);
  k.step(-190, y + 3.4, z + 1, 4, 4, 1.4);
  k.slab(-207, y, z, 22, 12, 26); k.slab(-205, y + 1, z, 3, 12, 1.4); k.wall(-212, y, z, 0.7, 12, 1); k.go('run', -216, y, z);
  // Stretch four: teeth.
  k.step(-223, y + 0.7, z - 3, 3.2, 3.2, 26); k.step(-229.4, y + 1.6, z + 1, 3.2, 3.2, 26); k.step(-235.6, y + 2.5, z - 2, 3.2, 3.2, 26); k.step(-242.4, y + 3.4, z, 4, 5, 26);
  k.slab(-252, y + 4, z, 7, 5, 1.6, { skin: 'masonry' }); k.go('run', -253.5, y + 4, z);
  k.slab(-263, y + 3.4, z, 5, 5, 1.6, { skin: 'masonry' }); k.go('run', -263, y + 3.4, z);
  k.slab(-286, y, z, 34, 14, 26); k.go('run', -274, y, z); k.wall(-279, y, z, 0.7, 14, 1);
  // The pendent rock (23.43-51).
  k.slab(-290, y + 0.4, z - 8.4, 6, 3.4, 1.4); k.go('run', -290, y + 0.4, z - 8.6);
  // "the pendent rock": it slopes only part of the way, high over the gilded people's road, so nobody climbs back.
  for (let i = 0; i < 10; i++) { const u = (i + 0.5) / 20; k.slab(-290 + (i % 3 - 1) * 0.4, y - 0.7 - u * 19.4, z - 10 - u * 11, 6.4 - i * 0.12 + (i * 7 % 3) * 0.5, 0.95, 3 + i % 3); }
  k.go('run', -290, low, -240);
  k.slab(-307, y + 9, z, 6, 14, 35);
  k.triggers.push(
    { id: 'cpA', zone: zone(-172, y + 6.5, z + 4, 14, 4, 6), after: 'malebranche.betrayed', actions: [{ do: 'checkpoint' }] },
    { id: 'cpB', zone: zone(-252, y + 5.5, z, 7, 4, 5), after: 'malebranche.betrayed', actions: [{ do: 'checkpoint' }] },
    { id: 'edge', after: 'malebranche.bank', actions: [{ do: 'checkpoint' }, { do: 'objective', text: 'Let him take you' }] },
    { id: 'safe', after: 'malebranche.won', actions: [{ do: 'cutscene', id: 'malebolge-rim' }, { do: 'checkpoint' }] },
    { id: 'safe2', after: 'malebolge-rim', actions: [{ do: 'checkpoint' }, { do: 'heal' }, { do: 'objective', text: 'Walk with the gilded people' }] },
  );
}
