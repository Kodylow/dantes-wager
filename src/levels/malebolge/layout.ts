/** The shape of Malebolge, shared by the level, its scenes and its set dressing.
 *  Ten ditches lie across the player's way (-Z) and every dike is 4 m lower than the last, "all inclining" to the well (24.37-40).
 *  Ditches 1-5 are crossed near x = 0. The chase runs left along dike 5, and ditches 6-10 are crossed near x = -300. */
export interface Ditch { n: number; za: number; zb: number; outer: number; inner: number; floor: number; x0: number; x1: number }
export const DITCH = 30, DIKE = 14, FALL = 4, DEPTH = 20, FIRST = -6, WEST = -300;
export const dikeTop = (n: number) => -FALL * n;
/** Crossings alternate from side to side, so every dike has to be travelled along as well as over. */
export const SHIFT: Record<number, number> = { 1: 0, 2: 22, 3: 0, 4: 44, 5: 0, 6: 0, 7: 28, 8: 0, 9: -28, 10: 30 };
/** Middle of the dike on the inner side of ditch n. */
export const dikeZ = (n: number) => FIRST - n * (DITCH + DIKE) + DIKE / 2;
export const ditch = (n: number): Ditch => {
  const za = FIRST - (n - 1) * (DITCH + DIKE);
  return { n, za, zb: za - DITCH, outer: dikeTop(n - 1), inner: dikeTop(n), floor: dikeTop(n - 1) - DEPTH, x0: n < 5 ? -58 : -358, x1: n <= 5 ? 58 : WEST + 74 };
};
export const DITCHES = Array.from({ length: 10 }, (_, i) => ditch(i + 1));
/** Surfaces you sink through: there is no solid under them, only the fall. */
export const PITCH_Y = ditch(5).floor + 4, FILTH_Y = ditch(2).floor + 4;
/** How high the breath of the second ditch stands, stage by stage. It waits before stage REEK_REST until the balcony is won. */
export const REEK = [-2, 0.4, 2.6, 4.6, 6.4, 8.8, 11, 13.2, 15.4, 17.4], REEK_REST = 5;
/** False stone: drawn by set dressing, solid for a breath. Its solid's id is lieId(x, z). Always [x, top, z, width, depth]. The tell: too fair, too even, and it throws no rubble. */
export const lieId = (x: number, z: number) => `lie:${x}:${z}`;
export const LIES: [number, number, number, number, number][] = [];
/** Stones the thieves move. Where a pair stands, a true stone and a plain lie share one place and one face; only one of the two is present. Always [true stone's id, x, top, z, width, depth]. */
export const STOLEN: [string, number, number, number, number, number][] = [];
/** Scenes that need their own stage are built far outside the level, where fog hides them. */
export const SETS = { thieves: { x: 600, y: 0, z: 0 }, sea: { x: 600, y: 0, z: -600 }, whirl: { x: 1200, y: 0, z: -600 }, bertran: { x: 600, y: 0, z: 600 } };

/** Fires that say where people have been driven: [x, y of the bowl's rim, z, width]. The first three stand on the arcade, out of reach; the rest on pedestals beside the road, one to a dike, so that the next is always in sight. */
export const BEACONS: [number, number, number, number][] = [[-22.3, 13.3, -80.6, 0.95], [4.5, 12.5, -80.6, 0.95], [31.2, 14.1, -80.6, 0.95],
  ...([[1, 42, 5], [2, 10, 5], [3, -33, -5], [4, 40, 5.2], [6, -322, -5], [7, -325, -5], [8, -281, -5], [9, -334, 5], [10, -308, 5]] as const).map(([n, x, o]): [number, number, number, number] => [x, dikeTop(n) + 2.3, FIRST - n * 44 + 7 + o, 0.7])];

/** The ship of Ulysses, that can be sailed on over the eighth ditch: the id of her deck, and its size in metres. She lies along x, bow to the east. */
export const SHIP = { id: 'mad-ship', long: 15, wide: 7.8 };

/** The hooks that bar the bridge over the pitch while the Claws are about: the id of the solid. */
export const GAFFS = 'gaffs';
