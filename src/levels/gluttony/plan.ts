import { v } from '../../sim/math.ts';
/** Where things are in the third circle. The level, its scenes and its set dressing all read these, so nothing drifts apart. */
export const G = {
  /** Shelter under the cliff where Dante wakes. */
  wake: v(0, 12, 9),
  /** The drowned hall: mire at y 0 between the foot of the cliff and the granary. */
  field: { near: -38, far: -284, half: 36 },
  yard: v(-6, 0.5, -127),
  chimney: v(25, 0, -126),
  /** The larder's upper floor, where the carver waits. */
  larder: v(-4, 8, -173),
  granary: v(0, 0, -266),
  /** Cerberus's basilica: centre of the floor. */
  nave: v(0, -6, -309),
  /** The field of shades. */
  shades: { y: 0.4, near: -339, far: -412, half: 34 },
  ciacco: v(3.4, 0.4, -369),
  trumpet: v(-2, 0.4, -394),
  /** The torrent out of the circle. */
  torrent: -412,
  lip: v(0, -9, -536),
  descent: v(0, -44, -562),
} as const;
