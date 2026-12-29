import { at, zone } from '../kit.ts';
import { dikeTop, dikeZ, ditch, SHIFT } from './layout.ts';
import type { Build } from './parts.ts';

/** 18.52, checked against the poem in tests/levels/malebolge.test.ts. */
export const VENEDICO = '“Unwillingly I tell it.”';
/** Arrival and ditches 1 to 4, near x = 0. */
export function east(k: Build) {
  // --- Arrival: Geryon shakes them down at the foot of the wall (18.19-21) ---
  k.slab(0, 0, 17, 92, 46, 26, { climb: true }); k.slab(0, 70, 46, 160, 12, 96, { skin: 'rock' });
  for (const [x, z, w, d, h, a] of [[-9, 24, 6, 4, 3.4, 0.4], [8, 27, 5, 6, 5, -0.3], [13, 14, 4, 3, 2.2, 0.8], [-14, 11, 5, 5, 4.2, 0.2]]) k.slab(x, h, z, w, d, h + 1, { yaw: a });
  k.wall(0, 0, 14, 9, 0.7, 1); k.wall(1, 0, 6, 8, 0.7, 0.9);
  k.scene('malebolge-arrival', 0, 0, 32, 20, 12); k.go('run', 0, 0, 20); k.go('run', 0, 0, 0);

  // --- 1. Panders and seducers: two files driven by the lash. Keep moving. ---
  const a = ditch(1); k.bed(a, [54, -20]);
  for (let i = 0; i < 4; i++) k.slab(0, 0.4 * (i + 1), a.za - 1.25 - i * 2.5, 5, 2.5, i < 2 ? 21 : 3.5, { climb: i < 2 });
  // Two roads. High: stones over their heads, quick, and straight into the men with the scourges. Low: into the files themselves,
  // "even as the Romans" on the bridge (18.28-33): one side runs left to right, the other back. Go with them. Whoever lags is whipped.
  for (const [x, t, z] of [[-4, 0.8, -21.5], [-8, -0.4, -27], [-4, -2, -32]]) k.slab(x, t, z, 3, 3, 14);
  k.slab(-6.4, 1.2, -10.7, 5.4, 2.6, 21.2, { climb: true }); k.go('run', 0, 1.2, -11.2); k.go('run', -6, 1.2, -10.9);
  k.leaps.push({ zone: zone(-7.4, 2.7, -10.9, 3.6, 4, 3.4), to: at(-10, a.floor, -14.5) }); k.go('leap', -10, a.floor, -14.5);
  k.slab(-15.5, a.floor + 4.4, -21, 85, 3, 6); k.slab(45.5, a.floor + 4.4, -21, 25, 3, 6);                                // the stony middle, with one gate
  k.slab(-15.5, a.floor + 4.4, -22.7, 85, 0.6, 5, { climb: true });                                                       // whoever falls beyond it can get back
  k.river(zone(0, a.floor + 1, -14.5, 116, 3.4, 8), at(3.2, 0, 0), { id: 'file-out' }); k.river(zone(0, a.floor + 1, -28, 116, 3.4, 8), at(-3.2, 0, 0), { id: 'file-back' });
  k.strikes.push({ id: 'scourge', every: 1.9, warn: 0.85, radius: 1.5, damage: 9, zone: zone(0, a.floor + 1.5, -21.5, 116, 5, 21) });
  for (const x of [-3, 4, 11, 19]) k.go('run', x, a.floor, -15); k.go('run', 27, a.floor, -15); k.go('run', 30, a.floor, -21); k.go('run', 28, a.floor, -27); for (const x of [18, 8, -2, -12, -23]) k.go('run', x, a.floor, -28); k.go('run', -33, a.floor, -28);
  k.up(-35, a.floor + 7, -33, 5, 4, 7, 'rock'); k.up(-35, -4, -35.6, 5, 1.2, 16);
  k.slab(4.5, -1, -21, 2.6, 2.6, 14); k.slab(8, -2.4, -26.5, 2.6, 2.6, 14); k.slab(6, -3.4, -32, 2.6, 2.6, 14);      // the other way over
  k.dike(1, dikeZ(1), -58, 58);
  // Out of the file and up behind the drivers: a roof, a beam, and one of them walking underneath.
  k.go('run', -35, -4, -41); k.slab(-30, 1.2, -43, 5, 6, 6, { climb: true, skin: 'masonry' }); k.go('climb', -30, 1.2, -43);
  k.slab(-21.5, 0.6, -43, 12, 1.2, 0.8, { skin: 'masonry' }); k.slab(-21.5, 0.6, -43, 1.6, 1.8, 5, { climb: true, skin: 'masonry' }); k.go('run', -21.5, 0.6, -43); k.go('run', -13, -0.8, -43); k.go('run', -8, -4, -43);
  k.triggers.push({ id: 'in-file', zone: zone(0, a.floor + 1.5, -21, 116, 4, 30), delay: 1.5, actions: [{ do: 'strikes', id: 'scourge', on: true }, { do: 'objective', text: 'Go with the files. Do not stand still' }] },
    { id: 'file-cp', zone: zone(6, a.floor + 1.5, -15, 6, 4, 9), actions: [{ do: 'checkpoint' }] },
    { id: 'out-of-file', after: 'in-file', zone: zone(0, -2.5, -43, 116, 5, 13), actions: [{ do: 'strikes', id: 'scourge', on: false }] },
    { id: 'venedico', zone: zone(44, a.floor + 1.5, -30, 7, 4, 7), interact: 'Look at the one who hides his face', actions: [{ do: 'hint', text: VENEDICO }] });
  k.foe('lash1', 'umbra', 3, -4, -45, 'lash', { patrol: [at(3, -4, -45), at(-9, -4, -45)] }); k.foe('lash2', 'umbra', 24, -4, -41, 'lash2');
  k.hint('h-parry', -10, -3, -42, 'They turn a blade that comes from in front. Wait for the blow, and parry it.');
  k.wall(8, -4, -43, 0.7, 12, 1); k.wall(-13, -4, -43, 5, 5, 3.2, { climb: true });
  k.go('fight', 4, -4, -43); k.go('run', 13, -4, -43);
  k.parapet(1, 0, 12, true, false); k.parapet(1, -38, 12, false, true); k.street(1, 13, 1, 'a', 'way'); k.dx = SHIFT[2]; k.go('run', 14, -4, -46);

  // --- 2. Flatterers: the first lie, told where it is safe. The fair ledge is not there. ---
  const b = ditch(2); k.low = b.floor;
  k.step(14, -4.4, -55.5); k.up(14, 3.6, -62.5, 6, 4, 20);
  k.falseStone(14, 2.8, -69.6, 3.4, 3.4);
  k.slab(14, -1.5, -69.5, 5, 5, 14);                                                                                // whoever trusts it lands here
  k.step(8.4, 2.2, -67.4); k.step(9.6, -2.6, -74.2); k.slab(15, -5, -75.8, 2.6, 2.6, 12);
  k.dx = 0; k.dike(2, dikeZ(2), -58, 58);
  k.slab(22, -4.6, -56, 3, 3, 14); k.slab(27, -5.5, -62, 3, 3, 14); k.slab(29, -6.6, -68, 3, 3, 14); k.falseStone(29, -6.8, -74.2);  // a second road that flatters, and then does not arrive
  void b; k.dx = 0;
  k.go('run', 30, -8, -84); k.street(2, 28, -1, 'hw', 'way');

  // --- 3. Simonists: down among the burning feet. ---
  const c = ditch(3); k.bed(c, [-16, -26]);
  k.go('run', -10, -8, -88);
  k.slab(-10, -7.6, -96, 2.4, 5, 20.4, { climb: true }); k.go('run', -10, -7.6, -97);
  k.leaps.push({ zone: zone(-10, -6, -97, 4, 4, 5), to: at(-10, c.floor, -107) }); k.go('leap', -10, c.floor, -107);
  for (const [x, z] of [[-20, -103], [-3, -112], [-16, -114], [4, -104], [10, -115], [-30, -112]]) k.slab(x, c.floor + 0.9, z, 2.6, 2.6, 1.4, { skin: 'marble' });    // font rims
  k.foe('simony1', 'umbra', -18, c.floor, -110, 'simony'); k.foe('simony2', 'umbra', -30, c.floor, -106, 'simony2', { dormant: true });  k.triggers.push({ id: 'simony2', cleared: 'simony', actions: [{ do: 'checkpoint' }, { do: 'heal' }, { do: 'spawn', group: 'simony2' }] });
  k.go('fight', -22, c.floor, -109);
  // Fire from the round holes, on a rhythm. It stands beside the way, never across a fight.
  for (const [i, x, z] of [[1, -3, -112], [2, 4, -104], [3, -36, -108], [4, -30, -118]]) k.jet(zone(x, c.floor + 2.5, z, 2.4, 5, 2.4), { rest: 1.8, warn: 0.9, on: 1.1, phase: i * 0.9, id: `soles${i}` });
  k.up(-26, c.floor + 8, -121.5, 6, 3, 8, 'rock'); k.up(-26, -12, -123.5, 6, 1, 16);
  k.dike(3, dikeZ(3), -58, 58);
  k.go('run', -26, -12, -129); k.parapet(3, -9, 10); k.street(3, -26, 1, 'bw', 'way');

  // --- 4. Diviners: they look behind them, and so must you. ---
  const d = ditch(4); k.dx = SHIFT[4]; k.bed({ ...d, x0: d.x0 - k.dx, x1: d.x1 - k.dx }, [-29, -60]);
  k.go('run', -22, -12, -135);
  k.step(-22, -12.4, -142.6, 4, 4); k.slab(-20, -12, -151, 12, 9, 14); k.go('run', -16.4, -12, -148);
  k.slab(-20, -3, -147.6, 5, 0.6, 9, { skin: 'marble' }); k.tower(-20, -12, -149.2, 5, 2.6, 9);                     // smooth to those who come, a ladder to those who turn
  k.go('run', -16, -12, -153.4); k.go('run', -20, -12, -153.4); k.go('climb', -20, -3, -149);
  k.step(-13, -3.4, -151); k.step(-10, -4.4, -157); k.step(-12, -8.6, -162.4, 3, 3);
  k.scene('malebolge-pity', -20, -12, -150, 16, 14, { chose: { scene: 'lust-francesca', option: null } });
  for (const option of ['same', 'weep', 'more']) k.scene('malebolge-pity-' + option, -20, -12, -150, 16, 14, { chose: { scene: 'lust-francesca', option } });
  k.falseStone(-20, -12.4, -160.6, 3.4, 3.4);
  k.dx = 0; k.dike(4, dikeZ(4), -58, 58, [[19, 24]]);
  k.go('run', 33, -16, -172); k.street(4, 32, -1, 'p', 'way');

  k.rest('cp1', 0, dikeTop(1), dikeZ(1), 'Go down from ditch to ditch, toward the well', 116);
  k.rest('cp2', 0, dikeTop(2), dikeZ(2), undefined, 116); k.rest('cp3b', -10, c.floor, -107, 'Climb out of the third ditch', 16, 14);
  k.rest('cp3', 0, dikeTop(3), dikeZ(3), 'Cross the valley of the diviners', 116); k.rest('cp4', 0, dikeTop(4), dikeZ(4), 'Cross the black ditch', 116);
  k.hint('h-lie', 36, -4, -46, 'Some of this stone is not there. Hold Q: sense shows what is so.');
  k.hint('h-font', -10, -8, -90, 'Leap for the font');
  k.hint('h-back', 24, -12, -152, 'Nothing lies ahead. Look behind you.', 12, 6);
}
