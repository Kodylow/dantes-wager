import { ASHEN, at, Kit, level, zone } from './kit.ts';
/** Traversal and combat test course: one example of every verb. Also the reference for level authors. */
const k = new Kit();
k.slab(0, 0, 0, 12, 24, 2);
k.wall(0, 0, -4, 8, 0.6, 1); k.go('run', 0, 0, -8);                 // vault
k.slab(0, 1.1, -14, 8, 4, 3); k.go('run', 0, 1.1, -14);             // hop up after a gap-free edge
k.slab(0, 1.1, -21, 4, 3, 3); k.go('run', 0, 1.1, -21);             // freerun leap
k.slab(2, 0.2, -27, 3, 3, 3); k.go('run', 2, 0.2, -27);             // leap down and aside
k.tower(2, -3, -34, 6, 4, 13); k.go('climb', 2, 10, -34);           // leap to a face, climb 10 m
k.slab(2, 10, -41.6, 5, 5, 1, { skin: 'masonry' }); k.go('run', 2, 10, -41.6);
k.slab(2, -8, -70, 40, 34, 2); k.go('leap', 2, -8, -56);            // leap of faith
k.go('fight', 2, -8, -68); k.go('interact', 2, -8, -82);
export default level(k, {
  id: 'gym', title: 'The Training Ground', canto: '', mood: ASHEN, spawn: at(0, 0, 6), yaw: 0, killY: -30,
  leaps: [{ zone: zone(2, 11, -43, 6, 3, 3), to: at(2, -8, -56) }],
  enemies: [
    { id: 'e1', kind: 'umbra', p: at(-1, -8, -72), yaw: 0, group: 'a' }, { id: 'e2', kind: 'umbra', p: at(4, -8, -73), yaw: 0, group: 'a' },
    { id: 'b1', kind: 'brute', p: at(2, -8, -78), yaw: 0, group: 'b', dormant: true },
  ],
  triggers: [
    { id: 'start', actions: [{ do: 'objective', text: 'Cross the course' }] },
    { id: 'cp', zone: zone(2, -7, -56, 10, 4, 8), actions: [{ do: 'checkpoint' }] },
    { id: 'wave2', cleared: 'a', actions: [{ do: 'spawn', group: 'b' }] },
    { id: 'exit', zone: zone(2, -7, -82, 6, 4, 6), cleared: 'b', interact: 'Finish', actions: [{ do: 'next', level: 'wood' }] },
  ],
});
