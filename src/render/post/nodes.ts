import * as TSL from 'three/tsl';
/** TSL's published types do not follow long swizzle and operator chains, so shader code in this folder uses one loose alias on purpose. */
export type N = any;
export const tsl = TSL as unknown as Record<keyof typeof TSL, N>;
