import { ASHEN, at, Kit, level, zone } from './kit.ts';
const k = new Kit();
k.slab(0, 0, 0, 14, 40, 2); k.go('run', 0, 0, 0); k.go('interact', 0, 0, -16);
export default level(k, {
  id: 'violence', title: 'Blood, Thorn and Fire', canto: 'Cantos XII–XVII', mood: ASHEN, spawn: at(0, 0, 14), yaw: 0,
  triggers: [{ id: 'exit', zone: zone(0, 1, -16, 8, 4, 5), interact: 'Descend', actions: [{ do: 'next', level: 'malebolge' }] }],
});
