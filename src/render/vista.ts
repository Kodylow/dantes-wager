import { Vector3, type PerspectiveCamera } from 'three/webgpu';
import type { V3 } from '../sim/types.ts';
import { clamp } from '../sim/math.ts';

/** Metres, seconds, radians. The lens goes round him from behind his left shoulder, low, and he stands right of the middle, because the words are on the left. */
const V = { far: 3.9, near: 2.7, low: 0.62, high: 1.5, from: 0.55, turn: 0.05, look: 1.25, aside: 0.36, pad: 0.86, rise: 26 };
/** The view behind the title: the player's own Dante where the story left him, seen slowly from all round. When the game is taken up the lens travels from here to his shoulder (Rail.glide), with no cut. */
export class Vista {
  private from: number; /** `face`: begins before him and not behind him. */ constructor(face = false) { this.from = face ? Math.PI - 0.6 : V.from; }
  private t = 0; private r = V.far; private at = new Vector3();
  /** `ray`: the share of the way from one point to another that is clear. */
  frame(cam: PerspectiveCamera, who: V3, yaw: number, dt: number, ray: (a: V3, b: V3) => number) {
    this.t += dt; const a = yaw + this.from - this.t * V.turn, u = 0.5 - 0.5 * Math.cos(this.t / V.rise * Math.PI * 2), y = V.low + (V.high - V.low) * u, d = V.far + (V.near - V.far) * u, eye = { x: who.x, y: who.y + V.look, z: who.z };
    // Behind him is +Z for a yaw of 0. The boom gives way before stone and comes back slowly.
    const end = { x: who.x + Math.sin(a) * d, y: who.y + y, z: who.z + Math.cos(a) * d }, free = d * clamp(ray(eye, end), 0.2, 1) * V.pad; this.r = this.t === dt ? free : free < this.r ? free : this.r + (free - this.r) * Math.min(1, dt * 1.2); const k = this.r / d;
    cam.position.set(who.x + Math.sin(a) * this.r, eye.y + (end.y - eye.y) * k, who.z + Math.cos(a) * this.r); this.at.set(eye.x, eye.y + 0.12, eye.z); cam.lookAt(this.at); cam.rotateY(V.aside);
  }
}
