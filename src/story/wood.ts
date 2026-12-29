import type { Scene } from './types.ts';
const S = (id: string): Scene => ({ id, canto: '1', teach: { point: '', source: '' }, shots: [{ dur: 1, from: { x: 0, y: 2, z: 5 }, look: { x: 0, y: 1, z: 0 } }] });
const scenes: Scene[] = ['waking', 'leopard', 'star', 'lion', 'wolf', 'virgil', 'refusal', 'answer'].map(x => S('wood.' + x));
export default scenes;
