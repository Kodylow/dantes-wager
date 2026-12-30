import type { NodeMaterial } from 'three/webgpu';
/** Counts the pictures drawn (post/past.ts turns it). What moves its points itself can tell by it whether they have moved since the last one. */
export const DRAWN = { n: 0 };
/** For materials whose vertex code puts points where the processor worked out: how far each has come back to where it stood a picture ago, in the mesh's own frame. Without it, past frames take a swinging cloak for a still one and smear it. */
export const STIRRED = new WeakMap<NodeMaterial, () => unknown>();
