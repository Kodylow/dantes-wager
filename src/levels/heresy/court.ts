import type { V3 } from '../../sim/types.ts';

/** The emperor's court: "Within here is the second Frederick" (10.119). Sunk in the middle of the field, so that it is fought on four floors: the pit among the open tombs,
 *  the rim round it, the roofs over the rim, and the tower he leaps from. Beyond the outer edge there is only fire. */
export const PIT = { x: -74, z: -258, w: 26, d: 18, floor: -1, rim: 3 } as const;
/** An open tomb whose lid can be shut. The solid of the same id is the chest, 1.1 m high. The lid hangs at the head, and while it is up it leans on the wall behind and stands as high as the rim. */
export interface Crypt { id: string; /** Middle of the chest, on the floor it stands on. */ c: V3; /** From the head to the foot. */ yaw: number; /** Where a man stands who has climbed out over the foot. */ out: V3; /** Where to stand above the lid, to come down on it. */ rim: V3 | null }
export const CHEST = { w: 2.6, l: 4.4, h: 1.1 } as const;
const crypt = (n: number, x: number, y: number, z: number, dx: number, dz: number, up = 3): Crypt => ({
  id: `crypt${n}`, c: { x, y, z }, yaw: Math.atan2(-dx, -dz), out: { x: x + dx * 3.2, y, z: z + dz * 3.2 }, rim: { x: x - dx * 3.2, y: up, z: z - dz * 3.2 },
});
export const CRYPTS: Crypt[] = [
  crypt(0, -82, -1, -251.4, 0, -1), crypt(1, -66, -1, -251.4, 0, -1), crypt(2, -82, -1, -264.6, 0, 1), crypt(3, -66, -1, -264.6, 0, 1), crypt(4, -84.6, -1, -258, 1, 0), crypt(5, -63.4, -1, -258, -1, 0),
  crypt(6, -93, 3, -266.1, 0, 1, 7.5), crypt(7, -55, 3, -266.1, 0, 1, 7.5),
];
