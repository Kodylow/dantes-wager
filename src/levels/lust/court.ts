import { at, zone } from '../kit.ts';
import { COILS, coilY, PILLAR, type Plan } from './plan.ts';
/** 2. The court of Minos. The queue is far below; the way is over it, up his tail and past his back. */
export function court(p: Plan) {
  const { k, enemies, triggers } = p;
  k.slab(0, -34, -94, 14, 12, 12); p.check('cp-court', 0, -34, -93, 10, 8, [{ do: 'cutscene', id: 'lust-minos' }, { do: 'objective', text: 'Cross above the judgement, unseen' }]);
  k.slab(8, -34, -105.5, 3.4, 3.4, 26, { skin: 'masonry' }); k.go('run', 8, -34, -105.5);
  k.slab(15, -33.6, -109, 3.4, 3.4, 26, { skin: 'masonry' }); k.go('run', 15, -33.6, -109);
  k.slab(22, -34, -121, 1.8, 22, 1, { skin: 'masonry' }); k.go('run', 22, -34, -112); k.go('run', 22, -34, -130);
  k.slab(26, -38.4, -121, 6, 22, 1.4, { skin: 'masonry' });
  enemies.push({ id: 'watch1', kind: 'umbra', p: at(24.4, -38.4, -115), yaw: Math.PI, group: 'watch1', patrol: [at(24.4, -38.4, -127), at(24.4, -38.4, -114)] });
  triggers.push({ id: 'above-hint', zone: zone(22, -33, -114, 4, 3, 6), actions: [{ do: 'hint', text: 'Attack from above, before it sees you' }] });
  k.slab(26, -34, -134.5, 9, 5, 14, { climb: true, skin: 'masonry' }); k.go('run', 24, -34, -134.5);
  k.slab(20.5, -34, -142.5, 6, 6, 10); k.go('run', 20.5, -34, -141.5);
  k.slab(PILLAR.x, -22.5, PILLAR.z, 5.6, 5.6, 38, { id: 'pillar', skin: 'masonry' }); k.slab(PILLAR.x, -22.5, PILLAR.z, 5.6, 5.6, 38, { id: 'pillar2', skin: 'masonry', yaw: Math.PI / 4 });
  // His tail goes round once for each circle a soul must fall. The player counts two.
  const n = COILS.per * COILS.turns;
  for (let i = 0; i < n; i++) {
    if (COILS.slack.includes(i)) continue; const a = COILS.from + i * 2 * Math.PI / COILS.per, x = PILLAR.x + Math.sin(a) * COILS.r, z = PILLAR.z + Math.cos(a) * COILS.r, y = coilY(i);
    k.slab(x, y, z, 3.4, 3, 2, { id: `tail${i}`, skin: 'flesh', yaw: a + Math.PI / 2 }); if (i % 2 || i === n - 1 || COILS.slack.includes(i + 1) || COILS.slack.includes(i - 1)) k.go('run', x, y, z, 1.2);
  }
  // `yaw` above turns the box's long side along the coil.
  k.slab(PILLAR.x, -21.5, PILLAR.z, 11.6, 11.6, 1, { id: 'capital', skin: 'masonry' }); k.go('run', PILLAR.x, -21.5, PILLAR.z, 1.5); p.check('cp-capital', PILLAR.x, -21.5, PILLAR.z, 6, 6);
  k.slab(10, -22, -163, 4, 8, 16, { skin: 'masonry' }); k.go('run', 10, -22, -164.5);
  k.slab(-4, -22.5, -170.5, 18, 1.8, 1.2, { skin: 'masonry' }); k.go('run', 3.5, -22.5, -170.5); k.go('run', -11.5, -22.5, -170.5);
  k.slab(-6, -26.8, -174.7, 16, 6.6, 1.6, { skin: 'masonry' });
  enemies.push({ id: 'watch2', kind: 'umbra', p: at(-10, -26.8, -173), yaw: Math.PI / 2, group: 'watch2', patrol: [at(0, -26.8, -173), at(-12, -26.8, -173)] });
  k.slab(-18, -22.8, -176, 4, 5, 20, { skin: 'masonry' }); k.go('run', -18, -22.8, -176);
  k.slab(-4, -23, -184, 17, 12, 14, { climb: true, skin: 'masonry' }); k.go('run', -5, -23, -184);
  for (const s of [-1, 1]) k.slab(-4 + s * 24, 24, -194, 36, 8, 90, { id: `portal${s}` });
  k.slab(-4, 24, -194, 12.2, 8, 21, { id: 'lintel' });
  k.slab(-4, -23, -196, 11, 14, 14); k.go('run', -4, -23, -198); p.check('cp-portal', -4, -23, -196, 9, 6);
}
