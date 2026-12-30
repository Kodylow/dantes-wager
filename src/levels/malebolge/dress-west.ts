import { dikeTop, ditch, SHIFT, WEST } from './layout.ts';
import type { Build } from './parts.ts';
/** Set dressing placement: ditches 6-10 and the brink of the well. Offsets are from the middle of each crossing. */
export function dressWest(k: Build) {
  const put = (n: number) => { const t = ditch(n), cx = WEST + SHIFT[n], cz = (t.za + t.zb) / 2; return (kind: string, x = 0, z = 0, y = 0, yaw = 0, s = 1) => k.prop('malebolge:' + kind, cx + x, t.floor + y, cz + z, yaw, s); };
  const six = put(6); six('procession', 15, -1.5); six('staked', -6, 0.2, 0, 0.5, 1.15); six('friar', -10.5, 4.2, 0, 2.2); six('friar', -11.9, 3.4, 0, -1.2, 1.05);
  const seven = put(7); seven('darkness'); seven('serpents'); seven('runners'); seven('phoenix', 6, -5.5); seven('phoenix', 22, 9);
  seven('coil', 12, 6, 5, 1); seven('coil', 16, -7, 7, 2.4); seven('coil', -8, -9, 6, 0.4); seven('coil', 24, 1, 4, 4); seven('coil', -14, 1, 8, 5);
  const eight = put(8); eight('fireflies'); k.prop('malebolge:ship', 0, 0, 0); k.prop('malebolge:whirl', -253, ditch(8).floor, -330.4); eight('horned-flame', 9.4, -10, 31.2, 0, 1.25); eight('flame', -30, 20, 20, 0, 1.1); eight('flame', -37, 16.6, 20, 0, 1); eight('flame', -47, 21, 20, 0, 1.05); eight('phoenix', -14, 22, 20); eight('lonely-flame', -29.4, 0, 44, 0, 1.2);
  const nine = put(9); nine('killing-floor', -8, 0, 18.03); nine('killing-floor', 8, 0, 18.03); nine('divided'); nine('falchion', -14, -9.6, 18, 0.45, 1.35); nine('cask', 13.4, 6.8, 18, 0.7);
  nine('banner', -11, 6, 23, 0.3); nine('banner', 11, -6, 23, -0.4); nine('banner', -13.6, 10.4, 18, 0.5); nine('banner', 14, -10.6, 18, -0.5);
  const ten = put(10); ten('plague'); ten('sick'); ten('adam', 14, 3, 0, -2.16, 1.1); ten('sinon', 14.7, 0.9, 0, -1.9, 1.05); ten('coins', 15.3, 3.9); ten('coins', 9, 3.5); ten('coins', 20, -4); ten('false-gate', 11, -14.6); ten('false-gate', -30, -14.6);
  const y = dikeTop(10); k.prop('malebolge:false-well', WEST, y, -446); k.prop('malebolge:true-well', WEST, y - 1.4, -512); k.prop('malebolge:dusk', WEST, y, -490);
  for (const [x, z, yaw, s] of [[-30, -522, 0.3, 1], [22, -532, -0.2, 1.12], [58, -512, -0.5, 0.95], [-72, -520, 0.6, 1.05], [-4, -566, 0, 1.2], [98, -545, -0.8, 1.1], [-108, -556, 0.9, 1.1]]) k.prop('malebolge:giant', WEST + x, y - 5, z, yaw, s);
}
