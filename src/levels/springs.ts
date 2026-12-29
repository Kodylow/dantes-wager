import type { Solid, Zone } from '../sim/types.ts';
import type { Spring } from '../sim/elements/matter.ts';
import type { Brook } from '../sim/elements/flow.ts';

/** What Dante's hand finds to take in each circle. The rules, the picture and the solids under the bowls all read this one list. */
const fire = (id: string, x: number, floor: number, z: number, o: Partial<Spring> = {}): Spring => ({ id, kind: 'fire', full: 5, p: { x, y: floor + RIM, z }, ...o });
const heap = (id: string, kind: 'earth' | 'ice', x: number, floor: number, z: number): Spring => ({ id, kind, full: 6, p: { x, y: floor, z } });
const flat = (id: string, kind: 'water' | 'ice', x0: number, x1: number, z0: number, z1: number, top: number): Spring => { const zone: Zone = { c: { x: (x0 + x1) / 2, y: top - 0.3, z: (z0 + z1) / 2 }, h: { x: (x1 - x0) / 2, y: 0.3, z: (z1 - z0) / 2 } }; return { id, kind, full: 9, zone }; };
/** Height of a brazier's rim, and half the width of what bars your way under it. */
export const RIM = 1.25, STEM = 0.34;

export const HERE = {
  // The tombs stand open and burn (9.127-129); the lids lie about, and break.
  heresy: [fire('house-fire', -17, 2.5, -150), heap('house-stones', 'earth', 4, 2.5, -152), fire('court-1', -22.5, 2, -271), fire('court-2', 2.5, 2, -271), fire('court-3', -27, 2, -300), fire('court-4', 7, 2, -297), heap('court-lid-1', 'earth', -17, 2, -281), heap('court-lid-2', 'earth', -3, 2, -279), fire('thousand-fire', -106, 26, -349)],
  // The centaurs keep watch-fires on the bank. The rain of fire has fallen on the dike and burns there still (14.28-39). The fallen rock of the slope is loose underfoot (12.28-30).
  violence: [fire('bank-fire-1', -12, -46, -176), fire('bank-fire-2', 11, -46, -190), heap('bank-stones-1', 'earth', 8, -46, -182), heap('bank-stones-2', 'earth', -8, -46, -190), heap('isle-stones', 'earth', 14, -46, -243), fire('pier-1', 4, -44, -471), fire('pier-2', 22, -44, -453), heap('pier-stones', 'earth', 21, -44, -466)],
  // Everything here is ice.
  cocytus: [flat('court-ice', 'ice', -16, 16, 110, 136, 0), flat('bastion-ice', 'ice', -84, -68, 89, 105, 0), flat('pack-ice', 'ice', -164, -132, 6, 40, 0), flat('mirror-ice', 'ice', -43, -25, -100, -72, -34), flat('lake-ice', 'ice', -58, 58, -58, 58, -34), heap('bastion-stones', 'earth', -78, 0, 98)],
  // Under the wall of Dis the iron is still hot (8.70-75).
  styx: [flat('marsh-water', 'water', 16, 44, -163, -139, 0.2), flat('wreck-water', 'water', 64, 90, -179, -161, -0.4), heap('foundry-stones', 'earth', -64, 11, -427), fire('forge-1', -192, 3, -411), fire('yard-1', -199, 3, -441), fire('yard-2', -169, 3, -441), fire('yard-3', -199, 3, -469), fire('yard-4', -169, 3, -469), heap('yard-stones', 'earth', -191, 3, -456)],
  // "Huge hail, and water sombre-hued, and snow" (6.10).
  gluttony: [flat('yard-water', 'water', -36, 36, -141, -104, 0.3), heap('yard-hail-1', 'ice', -13, 0.5, -110), heap('yard-hail-2', 'ice', -5, 0.5, -131), heap('sluice-hail', 'ice', -8, -5, -466), heap('lip-hail', 'ice', 9, -9, -584)],
  // Dido's pyre, for one who "broke faith with the ashes of Sichaeus" (5.62); the fire of Troy on Helen's tower (5.64); and what the storm has torn down, "the ruin" (5.34).
  // The circle is mute of light, so outside the hall of Minos the fires are few and small.
  lust: [fire('watch-fire-1', -20.6, -41.6, -116), fire('watch-fire-2', -16.6, -28.4, -171.4), heap('rim-stones', 'earth', 26.8, -20.6, -316), heap('watch-stones', 'earth', -19.9, -2.6, -310.8), heap('crown-stones-1', 'earth', 4, 4, -262), heap('crown-stones-2', 'earth', -14, 4, -262), fire('crown-fire', 6.5, 4, -273, { full: 4 }),
    fire('dido-pyre', 37, 14.8, -278.6, { full: 3 }), heap('nile-stones-1', 'earth', -4.1, 18.6, -228.3), heap('nile-stones-2', 'earth', -16, 18.6, -230), heap('helen-stones', 'earth', -41.9, 14.3, -284.2), fire('troy', -48, 23.3, -292.4, { full: 3 }), heap('pelides-stones', 'earth', -47.4, 37, -250.8)],
  // The lake "had the semblance of glass, and not of water" (32.24). There is nobody to throw it at: he stands behind it when the wings beat.
  dis: [flat('lake-ice', 'ice', -38, 38, 306, 383, 0)],
} satisfies Record<string, Spring[]>;
/** Water that runs, by the circle it runs in. The rain of the storm pours down the keep and over the crown of the tower, and what is set in it turns it. */
export const RUNS = {
  lust: [{ id: 'crown-rain', zone: { c: { x: -4, y: 4.4, z: -267 }, h: { x: 13, y: 1.2, z: 8 } }, from: [{ p: { x: -11, y: 4, z: -273.5 }, rate: 8, r: 1.2 }], settled: 40, wakes: 10 }],
} satisfies Record<string, Brook[]>;
export type Furnished = keyof typeof HERE;
export const braziers = (id: Furnished): Spring[] => HERE[id].filter((s: Spring) => s.kind === 'fire' && s.p);
/** A brazier cannot be walked through. */
export const stands = (id: Furnished): Solid[] => braziers(id).map(s => ({ id: `stand-${s.id}`, c: { x: s.p!.x, y: s.p!.y - RIM / 2, z: s.p!.z }, h: { x: STEM, y: RIM / 2, z: STEM }, yaw: 0, skin: 'iron', hidden: true }));
