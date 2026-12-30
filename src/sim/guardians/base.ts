import type { Input, Solid, V3 } from '../types.ts';
import { NO_INPUT } from '../types.ts';
import { hdist, v } from '../math.ts';
import type { CameraHint, Guardian, GuardianSpec, Host } from './types.ts';

/** Shared bones: a named state with a clock. Subclasses hold the behaviour. */
export abstract class Being<S extends GuardianSpec> implements Guardian {
  state = 'rest'; t = 0; won = false; camera: CameraHint | null = null; solids: Solid[] = []; readonly spec: S;
  constructor(spec: S) { this.spec = spec; }
  protected to(state: string) { this.state = state; this.t = 0; }
  /** The picture he goes on taking when he is beaten, if the fight has a last one. */ parting: CameraHint | null = null;
  protected win() { this.won = true; this.to('won'); this.camera = null; }
  abstract tick(h: Host, inp: Input): void;
  abstract reset(h: Host): void;
  /** Unless he says otherwise, a fight half fought begins again. */
  keep(_h: Host): object | null { return this.won ? { won: true } : {}; }
  restore(_h: Host, was: Record<string, unknown>) { if (was.won) { this.win(); this.t = 99; } }
  prompt(_h: Host): string | null { return null; }
  advise(_h: Host, _skill: number, _n: number): Input | null { return null; }
  hash(): number[] { return []; }
}
/** An unseen collision box for part of a body. `top`-free: centre and half extents, like Solid. */
export const part = (id: string, c: V3, hx: number, hy: number, hz: number, yaw = 0, climb = false): Solid => ({ id, c: { ...c }, h: v(hx, hy, hz), yaw, climb, skin: 'none' });
/** World point of a local offset. Local -Z is forward at yaw 0. */
export const local = (p: V3, yaw: number, x: number, y: number, z: number): V3 => { const c = Math.cos(yaw), s = Math.sin(yaw); return { x: p.x + x * c + z * s, y: p.y + y, z: p.z - x * s + z * c }; };
/** Input that walks or runs toward a point. */
export const toward = (from: V3, to: V3, sprint = true): Input => { const d = hdist(from, to) || 1; return { ...NO_INPUT, mx: (to.x - from.x) / d, mz: (to.z - from.z) / d, sprint }; };
