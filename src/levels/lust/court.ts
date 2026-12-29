import { at, zone } from '../kit.ts';
import { BANDS, COILS, coilA, coilY, FLUNG, MINOS, PILLAR, PLATES, TIP_PATH, type Plan } from './plan.ts';
/** 2. The court of Minos. The queue is far below; the way is over it, up his tail and past his back. */
export function court(p: Plan) {
  const { k, enemies, triggers } = p;
  k.slab(0, -34, -94, 14, 12, 12); p.check('cp-court', 0, -34, -93, 10, 8, [{ do: 'cutscene', id: 'lust-minos' }, { do: 'objective', text: 'Cross above the judgement, unseen' }]);
  const eye = at(MINOS.x, MINOS.y + 36.2, MINOS.z + 9.5);
  // He looks the other way along the gallery from the way you go, so no runner keeps ahead of him.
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
    if (i < 4) { const a = x + 2.1, b = lee[i + 1] - 2.1; k.gaze(zone((a + b) / 2, B + 1.6, bz, b - a, 5, 4.4), eye, { id: `gaze${i}`, rest: 2.9, warn: 1, on: 1.6, phase: i * 1.15, dps: 120 }); }
  });
  p.check('cp-gallery', -17.5, B, -112, 5, 5, [{ do: 'hint', text: 'Do not let him see you. Cross behind his glance, from stone to stone' }]);
  // The slow road: under the lip of the gallery, where the watch walks.
  k.slab(-3, -41.6, bz + 5.6, 42, 5.4, 1.4, { id: 'under', skin: 'masonry' });
  for (const [n, x, a, b] of [[1, -12, -20, -5]] as const) enemies.push({ id: `watch${n}`, kind: 'umbra', p: at(x, -41.6, bz + 3.9), yaw: Math.PI / 2, group: `watch${n}`, patrol: [at(a, -41.6, bz + 3.9), at(b, -41.6, bz + 3.9)] });
  // One who does not walk: he keeps the only way back up. Beside him, whoever took the slow road can hear the judged.
  enemies.push({ id: 'watch3', kind: 'umbra', p: at(13.4, -41.6, bz + 5), yaw: Math.PI / 2, group: 'watch3' });
  triggers.push({ id: 'listen', zone: zone(6, -40.6, bz + 7, 5, 3, 3.4), interact: 'Listen to the judged', actions: [{ do: 'checkpoint' }, { do: 'heal' }, { do: 'cutscene', id: 'lust-judged' }] });
  triggers.push({ id: 'above-hint', zone: zone(-11.5, B + 1, bz, 4, 3, 4), actions: [{ do: 'hint', text: 'Attack from above, before it sees you' }] });
  k.slab(20, B, bz + 5, 4, 6.4, 8, { id: 'under-climb', climb: true, skin: 'masonry' });
  k.slab(22.4, B, -126.4, 5.6, 7.6, 26, { skin: 'masonry' }); k.go('run', 23, B, -126.5); p.check('cp-gallery2', 23, B, -127, 4, 4);
  k.slab(26, -34, -134.5, 9, 5, 14, { climb: true, skin: 'masonry' }); k.go('climb', 24.5, -34, -134);
  k.slab(20.5, -34, -142.5, 6, 6, 10); k.go('run', 20.5, -34, -141.5);
  k.slab(PILLAR.x, -22.5, PILLAR.z, 5.6, 5.6, 38, { id: 'pillar', skin: 'masonry' }); k.slab(PILLAR.x, -22.5, PILLAR.z, 5.6, 5.6, 38, { id: 'pillar2', skin: 'masonry', yaw: Math.PI / 4 });
  // His tail goes round once for each circle a soul must fall. The player counts two.
  const n = COILS.per * COILS.turns;
  for (let i = 0; i < n; i++) {
    // Once round: a bracket of the old hall holds the slack of the tail, and one of the watch.
    if (i === 15) { const g = coilA(15.6), c = at(PILLAR.x + Math.sin(g) * 11.2, coilY(14) + 0.2, PILLAR.z + Math.cos(g) * 11.2); k.slab(c.x, c.y, c.z, 9.4, 8, 1.3, { id: 'bracket', skin: 'masonry', yaw: g }); k.go('run', c.x - 0.8, c.y, c.z - 0.6, 1.4); k.go('fight', c.x, c.y, c.z);
      const f = at(PILLAR.x + Math.sin(g) * 14.6, c.y, PILLAR.z + Math.cos(g) * 14.6); k.slab(f.x, f.y + 1.1, f.z, 9.4, 0.8, 1.2, { id: 'bracket-wall', skin: 'masonry', yaw: g });
      enemies.push({ id: 'watch4', kind: 'umbra', p: at(PILLAR.x + Math.sin(g) * 12.4, c.y, PILLAR.z + Math.cos(g) * 12.4), yaw: g, group: 'watch4' }); p.check('cp-once', c.x, c.y, c.z, 6, 6, [{ do: 'hint', text: 'Once about the pillar: the first circle' }]); }
    if (COILS.slack.includes(i)) continue; const a = COILS.from + i * 2 * Math.PI / COILS.per, x = PILLAR.x + Math.sin(a) * COILS.r, z = PILLAR.z + Math.cos(a) * COILS.r, y = coilY(i);
    k.slab(x, y, z, 3.4, 3, 2, { id: `tail${i}`, skin: 'flesh', yaw: a + Math.PI / 2 }); if (i % 2 || i === n - 1 || COILS.slack.includes(i + 1) || COILS.slack.includes(i - 1)) k.go('run', x, y, z, 1.2);
  }
  // `yaw` above turns the box's long side along the coil.
  // The leaps on the slack tail are on the side that faces him.
  for (const [i, y] of [[0, coilY(10)], [1, coilY(22)]] as const) k.gaze(zone(PILLAR.x - 7.6, y + 0.9, PILLAR.z + (i ? 2.6 : 0.6), 5, 3.6, 7), eye, { id: `gaze-coil${i}`, rest: 2.6, warn: 1, on: 1.9, phase: i * 2, dps: 120 });
  k.slab(PILLAR.x, -21.5, PILLAR.z, 11.6, 11.6, 1, { id: 'capital', skin: 'masonry' }); k.go('run', PILLAR.x, -21.5, PILLAR.z, 1.5); p.check('cp-capital', PILLAR.x, -21.5, PILLAR.z, 6, 6, [{ do: 'hint', text: 'Twice: the second circle, and those whom love has carried off' }]);
  // "And then are downward hurled" (5.15). They fall past the coils, two to a shaft, and anyone on the outside of the tail is struck.
  FLUNG.forEach((deg, j) => { const g = deg * Math.PI / 180, x = PILLAR.x + Math.sin(g) * 8.3, z = PILLAR.z + Math.cos(g) * 8.3; for (let n = 0; n < 2; n++) k.mover(k.slab(x, -2, z, 1.2, 1.2, 0.8, { id: `flung${j}${n}`, skin: 'flesh', yaw: g }), [at(0, 0, 0), at(0, -57, 0)], { id: `fall${j}${n}`, mode: 'reset', speed: 13, phase: j * 1.1 + n * 2.2, hit: { damage: 30, knock: 3 } }); });
  // The end of his tail is loose, and restless. It carries whoever stands on it out past his face, to the arm that sends them down.
  const M = MINOS, tip = k.mover(k.slab(10, -21.8, -138.6, 3.8, 3.8, 1.2, { id: 'tail-tip', skin: 'flesh' }), TIP_PATH, { id: 'tail-ride', speed: 6.5, pause: 0.7, off: true });
  k.go('run', 11.4, -21.5, -145.6, 1.2); k.ride(tip, TIP_PATH.length - 1);
  triggers.push({ id: 'tail-wakes', zone: zone(10, -20.4, -138.6, 3.4, 3, 3.4), actions: [{ do: 'switch', id: 'tail-ride', on: true }, { do: 'switch', id: 'gaze-coil0', on: false }, { do: 'switch', id: 'gaze-coil1', on: false }] },
    { id: 'tail-hint', zone: zone(12, -20.5, -145.6, 7, 3, 3), actions: [{ do: 'hint', text: 'Step onto the end of his tail' }] },
    { id: 'noticed', zone: zone(-8, -29, -130, 14, 8, 10), actions: [{ do: 'objective', text: 'He has seen you. Go up over his shoulders' }] });
  // Up the judge's own arm, under his eye: wait on the first band while he looks, and run when he blinks.
  BANDS.forEach(([x, y, z, d], i) => { k.slab(M.x + x, M.y + y, M.z + z, 4.2, d, 1.6, { id: `band${i}`, skin: 'masonry' }); k.go('run', M.x + x, M.y + y, M.z + z, 1.2); });
  p.check('cp-arm', M.x + BANDS[0][0], M.y + BANDS[0][1], M.z + BANDS[0][2], 4, 4, [{ do: 'hint', text: 'Wait until he blinks' }]);
  k.gaze(zone(M.x + BANDS[1][0], M.y + BANDS[1][1] + 1.4, M.z + BANDS[1][2], 5, 4.6, 4.4), eye, { id: 'gaze-arm', rest: 2.6, warn: 1, on: 1.8, phase: 1, dps: 120 });
  k.slab(M.x - 12.8, M.y + 33.4, M.z + 3.4, 4.4, 4, 9, { id: 'pauldron', climb: true, skin: 'masonry' }); k.go('climb', M.x - 12.8, M.y + 33.4, M.z + 3.4);
  // Over the judge himself: the plates of his mantle. He feels something there.
  PLATES.forEach(([x, y, z], i) => { k.slab(M.x + x, M.y + y, M.z + z, 5.4, 5.4, 2.4, { id: `plate${i}`, skin: 'masonry' }); k.go('run', M.x + x, M.y + y, M.z + z, 1.3); });
  [1, 3].forEach((n, i) => { const [x, y, z] = PLATES[n]; k.gaze(zone(M.x + x, M.y + y + 1.2, M.z + z, 3.6, 3.4, 5.6), undefined, { id: `lash${i}`, rest: 2.7, warn: 1.2, on: 0.4, phase: 4.2 - i * 2.2, dps: 110 }); });
  p.check('cp-shoulder1', M.x + PLATES[0][0], M.y + PLATES[0][1], M.z + PLATES[0][2], 3, 4, [{ do: 'hint', text: 'His tail comes down where he feels you. Behind the neck he cannot reach' }]);
  k.slab(-10, -28.4, -174, 16, 8, 1.6, { id: 'behind', skin: 'masonry' }); k.slab(-5.4, -28.4, -167.2, 6.6, 6.6, 2.2, { id: 'behind-step', skin: 'masonry' }); k.go('run', -5.4, -28.4, -167); k.go('run', -7, -28.4, -172); p.check('cp-behind', -5.4, -28.4, -167, 5, 5);
  enemies.push({ id: 'watch2', kind: 'umbra', p: at(-14, -28.4, -174), yaw: -Math.PI / 2, group: 'watch2', patrol: [at(-12.5, -28.4, -174.5), at(-16.4, -28.4, -174.5)] });
  k.slab(-19.8, -22.8, -175, 4, 6, 20, { climb: true, skin: 'masonry' }); k.go('climb', -19.6, -22.8, -175);
  k.slab(-4, -23, -184, 17, 12, 14, { climb: true, skin: 'masonry' }); k.go('run', -5, -23, -184);
  for (const s of [-1, 1]) k.slab(-4 + s * 24, 24, -194, 36, 8, 90, { id: `portal${s}` });
  k.slab(-4, 24, -194, 12.2, 8, 21, { id: 'lintel' });
  k.slab(-4, -23, -196, 11, 14, 14); k.go('run', -4, -23, -198); p.check('cp-portal', -4, -23, -196, 9, 6);
}
