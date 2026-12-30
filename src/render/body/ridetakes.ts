import type { Timed } from './cue.ts';
import { TAKES } from './ridetakes.data.ts';
import { P, type Pose, type Skel } from './skel.ts';
import type { Stance } from './anim.ts';

/** Dante on Lucifer as a man would move: motion generated round the poses that were drawn, told in the numbers his body is posed with, so that hands, boots and blade are bound to the hide exactly as before. Where a beat waits for a button the clip goes on into a part that goes round. */
export class Take implements Timed {
  readonly dur: number; readonly deep: boolean; private n: number; private loop: number; private on: number[]; private still: [number, number][]; private v: Int16Array;
  constructor(id: string, deep = false) {
    const [n, loop, on, still, s] = TAKES[id]; this.n = n; this.loop = loop; this.on = on; this.still = still; this.deep = deep; const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < u.length; i++) u[i] = b.charCodeAt(i); this.v = new Int16Array(u.buffer); this.dur = loop < 0 ? (n - 1) / 30 : 1e6;
  }
  /** Writes the whole body in body space. */
  sample(t: number, o: Pose, _k: Skel) {
    let f = Math.max(0, t * 30); const end = this.n - 1; if (this.loop >= 0 && f > end) f = this.loop + (f - end) % (end - this.loop); f = Math.min(f, end); const i = Math.min(end - 1, Math.floor(f)), u = f - i, w = this.on.length, v = this.v, at = (k: number, c: number) => v[Math.max(0, Math.min(end, k)) * w + c];
    o.fill(0, 0, P.N); for (const [c, x] of this.still) o[c] = x;
    for (let c = 0; c < w; c++) { const a = at(i - 1, c), b = at(i, c), d = at(i + 1, c), e = at(i + 2, c); o[this.on[c]] = (b + 0.5 * u * (d - a + u * (2 * a - 5 * b + 4 * d - e + u * (3 * (b - d) + e - a)))) / 1000; } return o;
  }
  free(_t: number) { return true; }
  stance(_t: number, or: Stance): Stance { return or; }
}
/** The clips there are takes for. */
export const taken = Object.keys(TAKES);
