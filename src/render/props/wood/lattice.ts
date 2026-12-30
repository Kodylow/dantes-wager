/** The way to the sun, by place. In the first woods it is just clear of the hill's left shoulder, seen through the trees. */
export const LOW = [-0.36, 0.25, -0.93] as const;
/** Low from the left, along the face of the rock he climbs, so that every ledge of it casts. */
export const RAKE = [-0.8, 0.36, 0.42] as const;
/** The way home, with the wolf behind him: he runs into a red sun going down, and everything before him is black against it. */
export const DUSK = [0.3, 0.2, 0.93] as const;
/** Down in the ravine: steep, through the one gap overhead, and gold on moss. */
export const DEEP = [-0.5, 0.62, -0.6] as const;
type P3 = readonly [number, number, number];
/** How many points each way, in every place alike: they share one picture. */
export const N = [30, 12, 88] as const;
export interface Place { lo: P3; hi: P3; sun: P3; /** The sun's own light there, red, green and blue. */ light: P3; /** Where he stands, and whether the wolf is behind him, when its sky is photographed. */ from: P3; fled: boolean }
/** Where light thrown from thing to thing is known. `node tools/places/bounce.mjs` works each of them out into bounce-<name>.bin, and bounce.ts lays the one he is in over the place. Change one, and run the tool again. */
export const PLACES = {
  /** From where he wakes to the top of the leopard's steps. */
  woods: { lo: [-44, -4, -232], hi: [44, 29, 32], sun: LOW, light: [8.25, 4.77, 2.3], from: [0, 0, 2], fled: false },
  /** The ravine under the leopard's ledges, and the cleft that leads up out of it. */
  ravine: { lo: [36, -14, -412], hi: [126, 40, -192], sun: DEEP, light: [8.6, 6.6, 3.3], from: [84, -8, -258], fled: false },
  /** The cliffs of the lion, up to the last shelf under the summit. */
  climb: { lo: [-26, 4, -500], hi: [100, 76, -402], sun: RAKE, light: [8.6, 6, 3.4], from: [66, 20, -421], fled: false },
  /** Down again with the wolf behind him, to the edge of the first clearing. */
  chase: { lo: [-104, -2, -486], hi: [-30, 64, -24], sun: DUSK, light: [6.4, 2.1, 0.72], from: [-62, 7, -99], fled: true },
  /** The clearing again, and the lane that leads out of it. */
  home: { lo: [-44, -14, -92], hi: [44, 22, 124], sun: DUSK, light: [6.4, 2.1, 0.72], from: [-18, 0, 11], fled: true },
} as const satisfies Record<string, Place>;
export type PlaceId = keyof typeof PLACES;
