import { at, zone } from '../kit.ts';
import { COILS, coilY, MINOS, PILLAR, PLATES, TIP_PATH, type Plan } from './plan.ts';
/** 2. The court of Minos. The queue is far below; the way is over it, up his tail and past his back. */
export function court(p: Plan) {
  const { k, enemies, triggers } = p;
  k.slab(0, -34, -94, 14, 12, 12); p.check('cp-court', 0, -34, -93, 10, 8, [{ do: 'cutscene', id: 'lust-minos' }, { do: 'objective', text: 'Cross above the judgement, unseen' }]);
  // Before his face. Shadow to shadow along a broken gallery while his eyes sweep it; or drop to the ledge below, out of his sight and into the watch's.
  const B = -37, bz = -122;
  k.slab(-9, -35.5, -104.5, 5, 5, 26, { skin: 'masonry' }); k.go('run', -9, -35.5, -104.5);
  k.slab(-17.5, B, -112, 6, 6, 26, { skin: 'masonry' }); k.go('run', -18, B, -112.5);
  k.slab(-11.5, B, bz, 25, 3.6, 3.4, { id: 'gallery', skin: 'masonry' }); k.slab(12.5, B, bz, 15, 3.6, 3.4, { id: 'gallery2', skin: 'masonry' });
  k.go('run', -21.5, B, bz + 0.6);
  const lee = [-21.5, -11.5, -2.4, 7.6, 17.5];
  lee.forEach((x, i) => {
    k.slab(x, B + 4.2, bz - 1.3, 3.4, 0.9, 4.6, { id: `stele${i}`, skin: 'masonry' });
    if (i) k.go('run', x, B, bz + 0.5, 1);
    if (i < 4) { const a = x + 2.1, b = lee[i + 1] - 2.1; k.jet(zone((a + b) / 2, B + 1.6, bz, b - a, 5, 4.4), { id: `gaze${i}`, rest: 3.9, warn: 1, on: 1.3, phase: 6.2 - i * 1.1, dps: 90 }); }
  });
  p.check('cp-gallery', -17.5, B, -112, 5, 5, [{ do: 'hint', text: 'Do not let him see you. Cross behind his glance, from stone to stone' }]);
  // The slow road: under the lip of the gallery, where the watch walks.
  k.slab(-3, -41.6, bz + 5.6, 42, 5.4, 1.4, { id: 'under', skin: 'masonry' });
  for (const [n, x, a, b] of [[1, -12, -20, -6], [3, 8, 2, 15]] as const) enemies.push({ id: `watch${n}`, kind: 'umbra', p: at(x, -41.6, bz + 5.4), yaw: Math.PI / 2, group: `watch${n}`, patrol: [at(a, -41.6, bz + 5.4), at(b, -41.6, bz + 5.4)] });
  triggers.push({ id: 'above-hint', zone: zone(-11.5, B + 1, bz, 4, 3, 4), actions: [{ do: 'hint', text: 'Attack from above, before it sees you' }] });
  k.slab(20, B, bz + 5, 4, 6.4, 8, { id: 'under-climb', climb: true, skin: 'masonry' });
  k.slab(23, B, -127, 5, 6, 26, { skin: 'masonry' }); k.go('run', 23, B, -126.5); p.check('cp-gallery2', 23, B, -127, 4, 4);
  k.slab(26, -34, -134.5, 9, 5, 14, { climb: true, skin: 'masonry' }); k.go('climb', 24.5, -34, -134);
  k.slab(20.5, -34, -142.5, 6, 6, 10); k.go('run', 20.5, -34, -141.5);
  k.slab(PILLAR.x, -22.5, PILLAR.z, 5.6, 5.6, 38, { id: 'pillar', skin: 'masonry' }); k.slab(PILLAR.x, -22.5, PILLAR.z, 5.6, 5.6, 38, { id: 'pillar2', skin: 'masonry', yaw: Math.PI / 4 });
  // His tail goes round once for each circle a soul must fall. The player counts two.
  const n = COILS.per * COILS.turns;
  for (let i = 0; i < n; i++) {
    if (COILS.slack.includes(i)) continue; const a = COILS.from + i * 2 * Math.PI / COILS.per, x = PILLAR.x + Math.sin(a) * COILS.r, z = PILLAR.z + Math.cos(a) * COILS.r, y = coilY(i);
    k.slab(x, y, z, 3.4, 3, 2, { id: `tail${i}`, skin: 'flesh', yaw: a + Math.PI / 2 }); if (i % 2 || i === n - 1 || COILS.slack.includes(i + 1) || COILS.slack.includes(i - 1)) k.go('run', x, y, z, 1.2);
  }
  // `yaw` above turns the box's long side along the coil.
  // The leaps on the slack tail are on the side that faces him.
  for (const [i, y] of [[0, coilY(10)], [1, coilY(22)]] as const) k.jet(zone(PILLAR.x - 7.6, y + 0.9, PILLAR.z + (i ? 2.6 : 0.6), 5, 3.6, 7), { id: `gaze-coil${i}`, rest: 3.4, warn: 1, on: 1.3, phase: i * 2, dps: 90 });
  k.slab(PILLAR.x, -21.5, PILLAR.z, 11.6, 11.6, 1, { id: 'capital', skin: 'masonry' }); k.go('run', PILLAR.x, -21.5, PILLAR.z, 1.5); p.check('cp-capital', PILLAR.x, -21.5, PILLAR.z, 6, 6);
  // The end of his tail is loose, and restless. It carries whoever stands on it out past his face, and round to his shoulder.
  const M = MINOS, tip = k.mover(k.slab(5.4, -21.8, -148, 3.8, 3.8, 1.2, { id: 'tail-tip', skin: 'flesh' }), TIP_PATH, { id: 'tail-ride', speed: 5.5, pause: 1.2, off: true });
  k.go('run', 9.6, -21.5, -148.4, 1.2); k.ride(tip, TIP_PATH.length - 1);
  triggers.push({ id: 'tail-wakes', zone: zone(5.4, -20.4, -148, 3.4, 3, 3.4), actions: [{ do: 'switch', id: 'tail-ride', on: true }] }, { id: 'tail-hint', zone: zone(10, -20.5, -148, 4, 3, 6), actions: [{ do: 'hint', text: 'Step onto the end of his tail, and be still' }] },
    { id: 'noticed', zone: zone(-10, -27, -129, 14, 8, 10), actions: [{ do: 'objective', text: 'He has seen you. Go on over his shoulders' }] });
  // Over the judge himself: the plates of his mantle, from shoulder to shoulder. He feels something there.
  PLATES.forEach(([x, y, z], i) => { k.slab(M.x + x, M.y + y, M.z + z, 4.4, 5, 2.4, { id: `plate${i}`, skin: 'masonry' }); k.go('run', M.x + x, M.y + y, M.z + z, 1.3); });
  [1, 3].forEach((n, i) => { const [x, y, z] = PLATES[n]; k.jet(zone(M.x + x, M.y + y + 1.2, M.z + z, 4.2, 3.4, 5.4), { id: `lash${i}`, rest: 2.9, warn: 1.1, on: 0.4, phase: 4.4 - i * 2.2, dps: 110 }); });
  p.check('cp-shoulder1', M.x + PLATES[0][0], M.y + PLATES[0][1], M.z + PLATES[0][2], 4, 4, [{ do: 'hint', text: 'His tail comes down where he feels you. Behind the neck he cannot reach' }]);
  k.slab(-6, -28.4, -174, 20, 8, 1.6, { id: 'behind', skin: 'masonry' }); k.go('run', -0.4, -28.4, -166); k.go('run', -3, -28.4, -172); p.check('cp-behind', -1, -28.4, -172, 5, 4);
  k.slab(0, -28.4, -166.4, 7, 7.4, 2.2, { id: 'behind-step', skin: 'masonry' });
  enemies.push({ id: 'watch2', kind: 'umbra', p: at(-10, -28.4, -174), yaw: Math.PI / 2, group: 'watch2', patrol: [at(-4, -28.4, -174.5), at(-13, -28.4, -174.5)] });
  k.slab(-18, -22.8, -176, 4.4, 6, 20, { climb: true, skin: 'masonry' }); k.go('climb', -17.6, -22.8, -176);
  k.slab(-4, -23, -184, 17, 12, 14, { climb: true, skin: 'masonry' }); k.go('run', -5, -23, -184);
  for (const s of [-1, 1]) k.slab(-4 + s * 24, 24, -194, 36, 8, 90, { id: `portal${s}` });
  k.slab(-4, 24, -194, 12.2, 8, 21, { id: 'lintel' });
  k.slab(-4, -23, -196, 11, 14, 14); k.go('run', -4, -23, -198); p.check('cp-portal', -4, -23, -196, 9, 6);
}
