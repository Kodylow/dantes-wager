import type { Solid, Zone } from '../sim/types.ts';
import type { Spring } from '../sim/elements/matter.ts';

/** What Dante's hand finds to take in each circle. The rules, the picture and the solids under the bowls all read this one list. */
const fire = (id: string, x: number, floor: number, z: number, o: Partial<Spring> = {}): Spring => ({ id, kind: 'fire', full: 5, p: { x, y: floor + RIM, z }, ...o });
const heap = (id: string, kind: 'earth' | 'ice', x: number, floor: number, z: number): Spring => ({ id, kind, full: 6, p: { x, y: floor, z } });
const flat = (id: string, kind: 'water' | 'ice', x0: number, x1: number, z0: number, z1: number, top: number): Spring => { const zone: Zone = { c: { x: (x0 + x1) / 2, y: top - 0.3, z: (z0 + z1) / 2 }, h: { x: (x1 - x0) / 2, y: 0.3, z: (z1 - z0) / 2 } }; return { id, kind, full: 9, zone }; };
/** Height of a brazier's rim, and half the width of what bars your way under it. */
export const RIM = 1.25, STEM = 0.34;

export const HERE = {
  // The tombs stand open and burn (9.127-129); the lids lie about, and break.
  heresy: [fire('house-fire', -17, 2.5, -150), heap('house-stones', 'earth', 4, 2.5, -152), fire('court-1', -22.5, 2, -271), fire('court-2', 2.5, 2, -271), fire('court-3', -27, 2, -300), fire('court-4', 7, 2, -297), heap('court-lid-1', 'earth', -17, 2, -281), heap('court-lid-2', 'earth', -3, 2, -279), fire('thousand-fire', -106, 26, -349)],
  // The rain of fire has fallen on the dike and burns there still (14.28-39). The fallen rock of the slope is loose underfoot (12.28-30).
  violence: [heap('bank-stones-1', 'earth', 8, -46, -182), heap('bank-stones-2', 'earth', -8, -46, -190), heap('isle-stones', 'earth', 14, -46, -243), fire('pier-1', 4, -44, -471), fire('pier-2', 22, -44, -453), heap('pier-stones', 'earth', 21, -44, -466)],
  // Everything here is ice.
  cocytus: [flat('court-ice', 'ice', -16, 16, 110, 136, 0), flat('bastion-ice', 'ice', -84, -68, 89, 105, 0), flat('pack-ice', 'ice', -164, -132, 6, 40, 0), flat('mirror-ice', 'ice', -43, -25, -100, -72, -34), flat('lake-ice', 'ice', -58, 58, -58, 58, -34), heap('bastion-stones', 'earth', -78, 0, 98)],
  // Under the wall of Dis the iron is still hot (8.70-75).
  styx: [flat('marsh-water', 'water', 16, 44, -163, -139, 0.2), flat('wreck-water', 'water', 64, 90, -179, -161, -0.4), heap('foundry-stones', 'earth', -64, 11, -427), fire('forge-1', -192, 3, -411), fire('yard-1', -199, 3, -441), fire('yard-2', -169, 3, -441), fire('yard-3', -199, 3, -469), fire('yard-4', -169, 3, -469), heap('yard-stones', 'earth', -191, 3, -456)],
  // "Huge hail, and water sombre-hued, and snow" (6.10).
  gluttony: [flat('yard-water', 'water', -36, 36, -141, -104, 0.3), heap('yard-hail-1', 'ice', -13, 0.5, -110), heap('yard-hail-2', 'ice', -5, 0.5, -131), heap('sluice-hail', 'ice', -8, -5, -466), heap('lip-hail', 'ice', 9, -9, -584)],
} satisfies Record<string, Spring[]>;
export type Furnished = keyof typeof HERE;
export const braziers = (id: Furnished): Spring[] => HERE[id].filter((s: Spring) => s.kind === 'fire' && s.p);
/** A brazier cannot be walked through. */
export const stands = (id: Furnished): Solid[] => braziers(id).map(s => ({ id: `stand-${s.id}`, c: { x: s.p!.x, y: s.p!.y - RIM / 2, z: s.p!.z }, h: { x: STEM, y: RIM / 2, z: STEM }, yaw: 0, skin: 'iron', hidden: true }));
