import { V } from './body-rig.ts';

/** Where things are on him: metres on the figure as it was grown (tools/assets/asterion.py), which is 1.9 high with its arms hanging, faces -Z, and has its left at -X. */
export const FIG = {
  /** Where a horn leaves his head: the right one's. */ horn: V(0.17, 1.748, -0.122), eye: V(0.14, 1.602, -0.305), ear: V(0.17, 1.615, -0.13),
  /** Between his jaws; the lip that drips. */ mouth: V(0, 1.32, -0.42), lip: V(0, 1.295, -0.41), nose: V(0.045, 1.455, -0.475),
  /** Under Dante's feet; where the horn goes in; where the sword does; the root of the tail. */ saddle: V(0, 1.5, 0.34), hump: V(0, 1.42, 0.41), sword: V(0.3, 1.45, 0.08), tail: V(0, 0.8, 0.34),
} as const;
/** In the clips he goes on the ball of a man's foot: this far from the ankle. */ export const CANNON = V(0, -0.07, -0.191);
/** From the hock to the sole of his hoof, in the foot's own turn. The script that makes him prints it. */ export const SOLE = V(0.004, -0.094, -0.247);
