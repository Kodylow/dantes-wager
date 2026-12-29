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
  pier: v(9.5, Y.bank, -331),
  chase: v(-9, Y.bank, -350),
  bush: v(-13, Y.bank, -361),
  brook: -16,
  brunetto: v(-21.6, Y.sand, -498),
  capaneus: v(43, -29, -456),
  cord: v(27, Y.verge, -567),
  mooring: v(40, Y.ledge - 2, -601.5),
  well: v(30, Y.floor, -628),
  land: v(36, Y.floor, -636),
} as const;
/** Colossal kings sunk in the blood, each less deep than the last (12.103, 12.116, 12.122): x, z, half-width of the crown, crown height, metres of stone above the blood. */
export const KINGS: [x: number, z: number, half: number, top: number][] = [[-18, -207.5, 3, -45.5], [-12, -217, 2.6, -45], [-8, -226.5, 3.5, -37], [12, -270, 2.6, -45.6], [5, -279, 2.6, -44.8]];
/** How far over he carries you: a step from the bank of the wood. */
export const FORD = -290;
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
