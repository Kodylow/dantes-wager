import type { Object3D } from 'three/webgpu';
/** `rand` is seeded per prop. Return `userData.tick = (time, dt) => void` for animated props. Merge geometry; share materials. */
export type PropSet = Record<string, (rand: () => number) => Object3D>;
