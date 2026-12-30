import type { V3 } from '../../sim/types.ts';
import { at, zone } from '../kit.ts';
import { AXIS, SUMMIT, type Plan } from './plan.ts';
import { storm } from './gale.ts';
import { ruin } from './ruin.ts';
import { after, crown } from './crown.ts';
/** 4. The tower: three setbacks, a fight on the crown, then a throw and a last climb into silence. */
export function tower(p: Plan, end: V3) {
  const { k, winds } = p, X = AXIS.x, Z = AXIS.z, m = { skin: 'masonry' };
  // Setbacks: tops at -8, -2 and 4.
  k.slab(X, -8, Z, 36, 36, 52, { id: 'tierA' }); k.slab(X, -2, Z, 31, 31, 8, { id: 'tierB', ...m }); k.slab(X, 4, Z, 26, 26, 8, { id: 'tierC', ...m });
  const W = X - 18, S = Z + 18;
  // From the rim to the western foot: still air, a breath.
  k.slab(W - 0.5, -14, Z, 7, 24, 6, { id: 'foot', ...m });
  const goal = at(W - 2, -14, Z - 8), dx = goal.x - end.x, dz = goal.z - end.z, l = Math.hypot(dx, dz), n = Math.max(1, Math.round(l / 8.5) - 1);
  for (let i = 1; i <= n; i++) { const u = i / (n + 1), x = end.x + dx * u, z = end.z + dz * u, y = end.y + (goal.y - end.y) * u; k.slab(x, y, z, 3.6, 3.6, 14, { yaw: i }); k.go('run', x, y, z); }
  k.go('run', goal.x, goal.y, goal.z, 1.5); p.check('cp-foot', W - 2, -14, Z - 4, 3, 12, [{ do: 'objective', text: 'Climb out of the wind' }]);
  // First climb, west side.
  k.slab(W - 0.6, -8, Z + 6, 1.6, 5, 7, { id: 'rungs1', climb: true, ...m }); k.go('run', W - 2.6, -14, Z + 6); k.go('climb', W + 1, -8, Z + 6);
  k.wall(W + 1.3, -8, Z + 11, 2.6, 0.6, 1); k.go('run', W + 1.3, -8, Z + 15); k.go('run', W + 1.3, -8, S - 1.3); k.go('run', X - 6, -8, S - 1.3);
  k.slab(X - 1, -6.2, S - 1.3, 3, 2.6, 2.5, { ...m }); k.go('run', X - 1, -6.2, S - 1.3); k.go('run', X + 1.6, -8, S - 0.6); k.go('run', X + 6, -8, S - 0.6);
  // Second climb, south side: the storm presses you to the wall, so climb between breaths.
  k.slab(X + 6, -2, Z + 15.8, 5, 1.6, 7, { id: 'rungs2', climb: true, ...m }); winds.push({ zone: zone(X + 6, -3, S - 1.5, 7, 9, 6), dir: at(1, 0, 0), strength: 8, period: 4.5, on: 1.7, phase: 0 });
  k.go('climb', X + 6, -2, Z + 14.4); k.go('run', X + 14.2, -2, Z + 14.2); k.go('run', X + 14.2, -2, Z + 7);
  // Whoever drops from the eastern ledge can climb straight back to it.
  k.slab(X + 16.2, -2, Z + 7.5, 1.5, 4, 7, { id: 'rungs2b', climb: true, ...m });
  p.check('cp-east', X + 14.2, -2, Z + 11, 2, 3, [{ do: 'hint', text: 'The way is broken. Look outward' }]);
  // The way is walled off: out on the gust to a broken pinnacle, and back on another.
  k.slab(X + 14.4, 4.4, Z + 2.5, 3.4, 2, 12, { id: 'block' }); k.slab(X - 3, 4.4, Z + 14.4, 2, 3.4, 12, { id: 'block2' }); const L = X + 21;
  k.slab(X + 18, -2, Z + 6, 6, 2.6, 1.6, { id: 'stub1', ...m }); k.slab(X + 18, -2, Z - 5.5, 6, 3, 1.6, { id: 'stub2', ...m }); k.slab(X + 33, -2.4, Z, 5, 10, 40, { id: 'pinnacle' });
  p.gust(at(L, -2, Z + 6), at(X + 30.5, -2.4, Z + 4)); k.go('gust', X + 32, -2.4, Z + 3.4); k.go('run', X + 32, -2.4, Z - 3.4);
  p.gust(at(X + 30.5, -2.4, Z - 4), at(L, -2, Z - 5.5), { phase: 2.2 }); k.go('gust', X + 19.5, -2, Z - 5.5); k.go('run', X + 14.4, -2, Z - 5.5);
  k.slab(X + 13.4, 4, Z - 10, 1.6, 5, 7, { id: 'rungs3', climb: true, ...m }); k.go('run', X + 14.8, -2, Z - 10); k.go('climb', X + 12, 4, Z - 10);
  // The crown: 26 m across, and open to the storm above. Three waves, on four storeys.
  p.check('cp-crown', X + 10, 4, Z - 9.5, 4, 5, [{ do: 'heal' }, { do: 'spawn', group: 'crown' }, { do: 'switch', id: 'rise1', on: true }, { do: 'switch', id: 'risen1', on: true }, { do: 'switch', id: 'risen2', on: true }, { do: 'switch', id: 'risen3', on: true }, { do: 'hint', text: 'The carried dive. Cut as they pass, or parry them out of the air' }]);
  crown(p, X, Z);
  // Whoever is thrown from the crown lands on the setback below it. Holds come up there with the fight, one to a side, or he would have the gusts to cross again.
  k.slab(X + 4.5, 4, Z + 13.4, 5, 1.6, 7, { id: 'risen1', climb: true, off: true, ...m }); k.slab(X - 13.4, 4, Z + 4.5, 1.6, 5, 7, { id: 'risen2', climb: true, off: true, ...m }); /* Its west end stands clear of the pulpit, or whoever climbs that side comes up under it. */ k.slab(X + 3.6, 4, Z - 13.4, 3.8, 1.6, 7, { id: 'risen3', climb: true, off: true, ...m });
  for (const [x, z] of [[-12.6, 12.6], [0, 12.6], [12.6, 12.6], [12.6, 2]]) k.slab(X + x, 5.1, Z + z, 1.6, 1.6, 1.1, { ...m });
  k.go('fight', X + 4, 4, Z + 2); k.go('fight', X, 4, Z + 2);
  // The keep stands on the north-west corner of the crown.
  const KX = X - 8, KZ = Z - 8; k.slab(KX, 24, KZ, 10, 10, 20, { id: 'keep', skin: 'ice' });
  k.slab(KX + 6.7, 12, KZ - 1.6, 4, 7, 8, { id: 'pulpit', ...m });
  // No hand can climb the pulpit. When the brute falls, a stair of stone comes up beside it, clear of the keep so that every face of it can be climbed. Its eastern face stands a hand's breadth proud of the pulpit's: behind it, whoever climbed at the corner was pinned.
  k.slab(KX + 7.65, 12, KZ + 3.4, 2.3, 3, 8, { id: 'rungs4', climb: true, off: true, ...m });
  k.go('run', KX + 11, 4, KZ + 4); k.go('climb', KX + 7.5, 12, KZ + 3.4); k.go('run', KX + 6.4, 12, KZ); after(p, 'brute-out', () => p.check('cp-pulpit', KX + 6.7, 12, KZ - 1.4, 2.6, 4, [{ do: 'objective', text: 'Three souls hang in the storm. Ride to each, and strike down their keepers' }, { do: 'hint', text: 'Jump into the wind and it will carry you. Lean to steer. Jump again to leap out' }]));
  // Out into the storm itself, and back only when its keepers are gone.
  storm(p);
  p.check('cp-shoulder', KX + 3.4, 24, KZ, 2, 7, [{ do: 'objective', text: 'Climb to the silence' }]);
  // Out from the keep on the gust to a broken limb of it, up on a second throw, and round the whole storm on a floor that the wind has torn loose.
  k.slab(KX + 2.5, 24, KZ - 7.5, 6, 5, 3, { id: 'sill', ...m }); k.go('run', KX + 3, 24, KZ - 7);
  k.slab(KX + 16.5, 23.4, KZ - 8, 4.2, 6, 60, { id: 'limb' }); k.slab(KX + 20.4, 35.6, KZ - 8, 4, 6, 72, { id: 'limb2', skin: 'ice' });
  // A bold leap out of the rising wind can land here and miss the shoulder: it counts.
  p.check('cp-limb', KX + 16.5, 23.4, KZ - 8, 3, 4, [{ do: 'objective', text: 'Climb to the silence' }]);
  p.gust(at(KX + 5.5, 24, KZ - 7.5), at(KX + 14.4, 23.4, KZ - 8), { phase: 1.3 }); k.go('gust', KX + 15.6, 23.4, KZ - 8);
  winds.push({ zone: zone(KX + 16.6, 28.4, KZ - 8, 4.4, 10.6, 7), dir: at(0, 1, 0), strength: 27, period: 4.5, on: 2.2, phase: 2 }); k.go('run', KX + 17, 23.4, KZ - 8, 0.8); k.go('run', KX + 20.2, 35.6, KZ - 8, 1.3);
  k.slab(KX + 5.4, 35, KZ - 5, 7.6, 6.5, 1.4, { id: 'lip', ...m }); ruin(p, KX, KZ); k.go('run', KX + 5.4, 35, KZ - 6); p.check('cp-lip', KX + 4.2, 35, KZ - 5, 3, 4, [{ do: 'objective', text: 'Climb to the silence' }]);
  // The last climb, in the open.
  k.slab(KX - 1.5, 35, KZ, 7, 10, 11, { id: 'neck', skin: 'ice' }); k.slab(KX - 1.5, 44, KZ, 7, 10, 9, { id: 'head', climb: true, ...m });
  winds.push({ zone: zone(KX + 3.4, 40, KZ - 4, 3, 7, 5), dir: at(0, 0, -1), strength: 6, period: 4.5, on: 1.6, phase: 0 });
  k.go('run', KX + 3.4, 35, KZ - 3.6); k.go('climb', KX, 44, KZ - 3.4);
  k.slab(SUMMIT.x - 2, SUMMIT.y, SUMMIT.z, 14, 18, 2, { id: 'summit', ...m }); k.go('run', SUMMIT.x + 5, SUMMIT.y, SUMMIT.z + 3);
}
