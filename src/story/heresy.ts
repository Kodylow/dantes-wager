import type { Scene } from './types.ts';
const stub = (id: string): Scene => ({ id, canto: 'X', teach: { point: '', source: '' }, shots: [] });
const scenes: Scene[] = ['plain', 'farinata', 'cavalcante', 'guido', 'order'].map(x => stub('heresy.' + x));
export default scenes;
