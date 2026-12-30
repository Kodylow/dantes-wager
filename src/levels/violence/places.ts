import { clamp, rng, v } from '../../sim/math.ts';
/** Where things are, shared by the level, its scenes and its dressing. Heights are the surface you stand on. */
export const Y = { rim: 0, brow: 4, bank: -46, blood: -47.6, sand: -46, dike: -44, verge: -44, ledge: -48, floor: -150 } as const;
/** Forward edge of each land along -Z. */
export const Z = { brow: -37, slide: -67, bank: -170, river: -200, wood: -292, sand: -392, verge: -552, well: -572 } as const;
export const P = {
  minotaur: v(5, Y.brow, -60),
  chiron: v(-19, Y.bank, -193.5),
  /** The middle of Nessus's back where he waits beside the ruined isle. */
  nessus: v(-8, -45.7, -265.65),
  horn: v(37.5, -40, -251.5),
  /** One who stands apart in the blood, shown "on one side alone" (12.118). */
  guy: v(-42, -42, -271),
  pier: v(9.5, Y.bank, -331),
  chase: v(-9, Y.bank, -350),
  bush: v(-13, Y.bank, -361),
  brook: -16,
  brunetto: v(-21.6, Y.sand, -498),
  capaneus: v(43, -29, -456),
  /** The three Florentines go round this (16.21). */
  wheel: v(8, Y.sand, -533),
  sluiceW: v(-48, Y.dike, -452),
  sluiceE: v(50, Y.dike, -470),
  cord: v(27, Y.verge, -567),
  mooring: v(40, Y.ledge, -601.4),
  well: v(30, Y.floor, -628),
  land: v(36, Y.floor, -636),
} as const;
/** Colossal kings sunk in the blood, each less deep than the last (12.103, 12.116, 12.122): x, z, half-width of the crown, crown height, metres of stone above the blood. */
export const KINGS: [x: number, z: number, half: number, top: number][] = [[-18, -207.5, 3, -45.5], [-12, -217, 2.6, -45], [-8, -226.5, 3.5, -37], [12, -270, 2.6, -45.6], [5, -279, 2.6, -44.8]];
/** Those who climb out of the blood on the near bank: how many names, how many at first and at most, one more for every `grow` dead; and after how many dead the tyrants come. */
export const BANK = { many: 130, start: 14, most: 40, grow: 3, first: 45, second: 105 } as const;
/** How far over he carries you: a step from the bank of the wood. */
export const FORD = -290;
/** The ruined quay Nessus cannot climb: he goes round by the boiling end, and you go over. Centre z, west end, east end, top. */
export const QUAY = { z: -277, w: -26, e: -2, top: -42.3 } as const;
/** Metres from the middle of the wheel to the ring they tread. */
export const RING = 8;
/** The open field where the fire comes down all at once: x and z limits, and the rocks that lean over a patch of sand (x, z, width, depth of the shelter). */
export const FIELD = { x0: -60, x1: 60, z0: -474, z1: -428 } as const;
export const LEES: [x: number, z: number, w: number, d: number][] = [[-30, -437, 7, 5], [-31, -463, 7, 5], [36, -469, 6, 5], [-13, -462, 7, 5]];
/** Nine seconds: six of thin snow, then three when it all falls. Under the rocks it is the other way about: they kindle as the fall ends (14.37-39). */
export const FALL = { rest: 4.6, warn: 1.6, on: 2.8 } as const;
export const KINDLE = { rest: 6.5, warn: 1, on: 1.5, phase: 7.5 } as const;
/** Where the three usurers sit whose purses can be read (17.58-65): x along the edge. The farthest is the one who speaks. */
export const PURSES = [16.4, 11.6, 7.2] as const;
/** Two standing walls of fire across the plain, one for each sluice: z. Each is deeper than a dodge. */
export const WALLS = [-476.2, -481] as const;
/** Trunks from behind which someone seems to weep (13.22-27): indices into TRUNKS. */
export const WEEPERS = [3, 5, 6] as const;
/** Thorn trunks on the ground a player can reach: hand-placed ones that frame the path, then a scatter that leaves the path open. */
const FRAME: [x: number, z: number, s: number][] = [
  [-7, -300, 1.1], [6, -303, 0.9], [-17, -307, 1.2], [-3, -312, 1], [14, -312, 1.2], [-20, -319, 1], [2, -321, 1.1], [18, -324, 0.9], [-10, -327, 1.3],
  [9.5, -332.4, 1.5], [21, -336, 1.1], [-3, -338, 0.9], [-19, -341, 1.2], [6, -348, 1.1], [15, -350, 1.3], [-1, -353.5, 1], [-22, -355, 1.1], [4, -361, 1.2], [18, -365, 1],
  [-22, -369, 1.2], [-3, -371, 1], [10, -375, 1.3], [-14, -380, 1.1], [20, -381, 1],
];
/** Thorn hedges across the wood, each with one way through: x, z, width. The first leads past Pier, the second to where the chase breaks out. */
export const HEDGES: [x: number, z: number, w: number][] = [[-11.5, -334.6, 30], [18.8, -334.6, 14.6], [-20.2, -352.6, 12], [11, -352.6, 30]];
/** The way through the wood. */
export const WAY: [x: number, z: number][] = [[0, -290], [0, -297], [-12, -313], [-6, -322], [5, -328], [6.6, -331], [6, -337], [0, -343], [-9, -350], [-5, -357.5], [-7.5, -367.5], [-18.5, -365], [-11.6, -359.8], [0, -391]];
const fromWay = (x: number, z: number) => Math.min(...WAY.slice(1).map(([bx, bz], i) => { const [ax, az] = WAY[i], dx = bx - ax, dz = bz - az, u = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz), 0, 1); return Math.hypot(x - ax - dx * u, z - az - dz * u); }));
export const TRUNKS = (() => { const t = [...FRAME], r = rng(13); for (let i = 0; i < 900 && t.length < 66; i++) { const x = r() * 50 - 25, z = -296 - r() * 92; if (fromWay(x, z) > 3 && HEDGES.every(h => Math.abs(h[1] - z) > 2.2) && t.every(o => Math.hypot(o[0] - x, o[1] - z) > 4.6) && Math.abs(z + 343) > 4) t.push([x, z, 0.8 + r() * 0.5]); } return t; })();
/** The centaurs who keep the bank (12.55-60): Chiron and two by him, and three further off. Their feet, and the way they face. */
export const CENTAURS: { x: number; y: number; z: number; yaw: number; near: boolean }[] = [
  { x: P.chiron.x, y: Y.bank, z: P.chiron.z - 1.5, yaw: Math.PI + 0.9, near: true }, { x: P.chiron.x - 3.2, y: Y.bank, z: P.chiron.z + 1.2, yaw: Math.PI + 1.4, near: true }, { x: P.chiron.x + 2.8, y: Y.bank, z: P.chiron.z - 4, yaw: Math.PI + 0.1, near: true },
  { x: 22, y: Y.bank + 2.4, z: -183, yaw: Math.PI + 0.5, near: false }, { x: -26, y: Y.bank + 2, z: -181, yaw: Math.PI - 0.7, near: false }, { x: 27, y: Y.bank, z: -194, yaw: Math.PI + 0.9, near: false },
];
