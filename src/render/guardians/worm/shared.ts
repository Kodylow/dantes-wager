import { Color, Matrix4, Vector3, Vector4 } from 'three/webgpu';
import * as TSL from 'three/tsl';
import { HEADS } from '../../../sim/guardians/worm/plan.ts';
import { piece, type Piece } from '../minos/body-bind.ts';
type N = any; const T = TSL as unknown as Record<keyof typeof TSL, N>;

/** What every part of the picture of him has to know. All in his own frame, see `sim/guardians/worm/plan.ts`. */
export const WORM = { time: T.uniform(0) as N, since: T.uniform(0) as N, /** 0 he is a hill, 1 he stands. */ up: T.uniform(0) as N, /** The field: 1 whole, 0 torn away. */ ground: T.uniform(1) as N, buck: T.uniform(0) as N, shake: T.uniform(0) as N, flash: T.uniform(0) as N, hero: T.uniform(new Vector3()) as N, /** 1 while the storm carries hail, 0 when he sleeps. */ hail: T.uniform(1) as N };
export const V = (x = 0, y = 0, z = 0) => new Vector3(x, y, z), cl = (x: number, a = 0, b = 1) => x < a ? a : x > b ? b : x, sm = (u: number) => { u = cl(u); return u * u * (3 - 2 * u); }, rgb = (h: number) => T.uniform(new Color(h)) as N;
/** Where each head is this frame, as the picture has it: heavier than the rules. `neck`: where the neck joins the skull, and the way it comes in. */
export interface Skull { m: Matrix4; neck: Vector3; way: Vector3; jaw: number }
export const skulls = (): Skull[] => HEADS.map(() => ({ m: new Matrix4(), neck: V(), way: V(0, 1, 0), jaw: 0 }));
/** His sculpture leaves the skull by this way, in the skull's own frame, and is cut here. */
export const NAPE = V(0, -0.55, -0.83).normalize(), CUT = 3.9;
export interface Parts { head: Piece; body: Piece }
let asked: Promise<Parts> | undefined, got: Parts | undefined;
export const fetchWorm = (): Promise<Parts> => asked ??= Promise.all([piece('worm-head'), piece('worm-body')]).then(([head, body]) => got = { head, body });
export const worm = (): Parts => got!;
export { Vector4 };
