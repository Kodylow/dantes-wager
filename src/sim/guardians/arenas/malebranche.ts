import { ASHEN, at, Kit, level } from '../../../levels/kit.ts';
const k = new Kit(); k.slab(0, 0, 0, 40, 40, 2);
export default level(k, { id: 'arena-malebranche', title: 'Malebranche', canto: '', mood: ASHEN, spawn: at(0, 0, 15), yaw: 0 });
