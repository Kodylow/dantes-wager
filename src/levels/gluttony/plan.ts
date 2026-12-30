import { v } from '../../sim/math.ts';
/** Where things are in the third circle. The level, its scenes and its set dressing all read these, so nothing drifts apart. */
export const G = {
  /** Shelter under the cliff where Dante wakes. */
  wake: v(0, 12, 9),
  /** The drowned hall: mire at y 0 between the foot of the cliff and the granary. */
  field: { near: -38, far: -279, half: 36 },
  /** The hall's three roads, the table still laid, and the blocks that make a stair: x and top of each. */
  hall: {
    high: v(2.6, 2.2, -91), pan: v(8.4, 1.1, -96), spout: v(7.8, 1.6, -90),
    race: [20, 35], loft: v(15, 9, -90), rings: [[7.6, -90], [0.6, -88], [-6.4, -90]], ringer: v(-13.4, 9, -92),
    wheel: v(-27, 7.4, -76), radius: 4.6, blocks: [[-24, 3.2], [-28, 6.4], [-32, 9.6]],
    levers: { race: v(27.5, 2.6, -95), rings: v(-13.4, 9, -92), wheel: v(-27, 12, -82) },
  },
  damper: v(-17, 4.6, -127), /** The other oven's: the one that sticks. */ flue: v(4.6, 4.6, -132.6), yard: v(-6, 0.5, -127),
  chimney: v(25, 0, -126),
  /** The larder's upper floor, where the carver waits. */
  larder: v(-4, 8, -173),
  granary: v(0, 0, -266),
  /** Inside it: the round the millstone goes, the silo with its four levels of grain, and the three gates that let the grain in. */
  mill: { x: -9, z: -266.5, r: 4.6 },
  silo: { x: 8.2, z: -263.9, levels: [8, 13, 18, 24.6], gates: [v(7.2, 13, -273.4), v(17.4, 18, -261.5), v(-1.8, 24.6, -259.7)] },
  /** The top of it, over the nave. */
  crown: v(0, 25, -271),
  /** Cerberus's basilica: centre of the floor. */
  nave: v(0, -6, -309),
  /** His kennel, built out from the apse over the way down: its middle, its size, and how wide each foot of it stands. */
  kennel: { x: -3, z: -330.9, wide: 11, high: 7.6, deep: 3, foot: 3.2 },
  /** Where Cerberus lies asleep, along the nave from its centre. */
  beast: -7,
  /** Mounds of earth, and pillar stubs at least 8 m apart, as offsets from the nave's centre. */
  earth: [[-8, 19], [8, 19], [7, -21], [-15, -21], [17, -20]],
  stubs: [[2.8, 13], [-10, 6], [10, 4], [-10, -9], [10, -13]],
  /** The field of shades. */
  shades: { y: 1, near: -339, far: -412, half: 34 },
  ciacco: v(3.4, 1, -369),
  trumpet: v(-2, 1, -394),
  /** The torrent out of the circle. */
  torrent: -412,
  /** A ledge in the torrent's wall that only the second table passes. */
  clinging: v(-11, -6.2, -556),
  /** Two tables afloat: where each lies at rest (top), and where its run ends. */
  rafts: { a: v(1.5, -5.6, -491), b: v(-4.6, -6.2, -521) },
  lip: v(0, -9, -606),
  descent: v(0, -44, -632),
} as const;
