/** Everything Dante knows of getting about: some minutes of a person starting, stopping, turning, leaping and climbing, and a quick way to ask which moment of it is most like this one.
 *  Made by tools/assets/moveset.py. No three.js here, so that a test can read it. */
export type Kit = 'u' | 'a' | 'g';
/** One take. `set`: empty hands, a sword in the right hand, or on guard. `free`: the seconds in which the search may come into it. The other marks belong to moves with a beginning and an end: `from` and `to` is the part the sim's own move is laid along. */
export interface Take { id: string; kind: string; set: Kit; at: number; n: number; free?: [number, number]; from?: number; to?: number; way?: number; /** Whole strides at one pace, joined end to start: the pictures in one round. */ loop?: number; /** When a dodge has him back on his feet. */ out?: number; /** From when to when, of the move, his left, right or both hands are on what he goes over. */ grip?: [number, number, 'l' | 'r' | 'b'] }
export interface Book { joints: string[]; frames: number; clips: Take[]; /** Six to a picture: the drawn path's x, z and heading, then the hips off it in its own frame. */ path: Float32Array; toes: Float32Array; turn: Int16Array; /** What bears weight: 1 and 2 the feet, and on a wall 4 and 8 the hands. */ feet: Uint8Array }
/** How many numbers a moment is compared by: each toe and how fast it goes, how fast the hips go, and where the path is and which way he faces a third of a second on, two thirds, and one. */
export const WIDTH = 27;
const AHEAD = [10, 20, 30] as const, WEIGHT = [0.8, 0.8, 1.0, 1.0, 1.0, 0.9, 1.1] as const;
export const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/** Seven kinds of number and where each lies: left toe, right toe, their speeds, the speed of the hips, the path to come, the way he will face. */
const PARTS: readonly (readonly [number, number])[] = [[0, 3], [3, 6], [6, 9], [9, 12], [12, 15], [15, 21], [21, 27]];
export class Search {
  readonly book: Book; readonly look: Float32Array; readonly size = new Float32Array(WIDTH); readonly of: Int16Array; private open: Record<Kit, Int32Array>;
  constructor(b: Book) {
    this.book = b; const N = b.frames, F = this.look = new Float32Array(N * WIDTH); this.of = new Int16Array(N); const open: Record<Kit, number[]> = { u: [], a: [], g: [] };
    b.clips.forEach((c, k) => { for (let i = 0; i < c.n; i++) { this.of[c.at + i] = k; this.read(c, i, F, (c.at + i) * WIDTH); if (c.free && i >= c.free[0] * 30 && i <= Math.min(c.n - 9, c.free[1] * 30)) open[c.set].push(c.at + i); } });
    // One measure for all the numbers of a kind, so that what hardly changes in any take does not shout.
    PARTS.forEach(([a, z], p) => { let s = 0, n = 0; for (const set of Object.values(open)) for (const f of set) for (let i = a; i < z; i++) { s += F[f * WIDTH + i] ** 2; n++; } let m = 0; for (const set of Object.values(open)) for (const f of set) for (let i = a; i < z; i++) m += F[f * WIDTH + i]; m /= n || 1; const sd = Math.sqrt(Math.max(1e-4, s / (n || 1) - m * m)); for (let i = a; i < z; i++) this.size[i] = WEIGHT[p] / sd; });
    this.open = { u: Int32Array.from(open.u), a: Int32Array.from(open.a), g: Int32Array.from(open.g) }; for (let f = 0; f < N; f++) for (let i = 0; i < WIDTH; i++) F[f * WIDTH + i] *= this.size[i];
  }
  /** Where the path is and its heading, `i` pictures into a take, which may be past either end of it: there he goes on as he was. */
  way(c: Take, i: number, out: [number, number, number]) {
    const P = this.book.path, last = c.n - 1; if (i <= last) { const o = (c.at + Math.max(0, i)) * 6; out[0] = P[o]; out[1] = P[o + 1]; out[2] = P[o + 2]; return out; }
    const o = (c.at + last) * 6, k = Math.min(3, last), q = o - k * 6, over = i - last, w = wrap(P[o + 2] - P[q + 2]) / k, vx = (P[o] - P[q]) / k, vz = (P[o + 1] - P[q + 1]) / k; let x = P[o], z = P[o + 1]; for (let n = 1; n <= over; n++) { const a = w * n, s = Math.sin(a), e = Math.cos(a); x += vx * e + vz * s; z += -vx * s + vz * e; } out[0] = x; out[1] = z; out[2] = P[o + 2] + w * over; return out;
  }
  private a: [number, number, number] = [0, 0, 0];
  private read(c: Take, i: number, F: Float32Array, o: number) {
    const { path: P, toes: T } = this.book, f = c.at + i, p = f * 6, t = f * 6, g = c.at + Math.min(c.n - 1, i + 1), e = c.at + Math.max(0, i - 1), dt = Math.max(1, g - e) / 30, h = P[p + 2], s = Math.sin(h), k = Math.cos(h), hx = P[p + 3], hz = P[p + 5];
    // Speeds are over the ground, in the frame of the path here and now.
    const world = (q: number, x: number, z: number): [number, number] => { const a = P[q * 6 + 2], S = Math.sin(a), C = Math.cos(a); return [P[q * 6] + x * C + z * S, P[q * 6 + 1] - x * S + z * C]; }, speed = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, at: number) => { const [ax, az] = world(e, x0, z0), [bx, bz] = world(g, x1, z1), dx = (bx - ax) / dt, dz = (bz - az) / dt; F[at] = dx * k - dz * s; F[at + 1] = (y1 - y0) / dt; F[at + 2] = dx * s + dz * k; };
    for (let j = 0; j < 2; j++) { const q = t + j * 3; F[o + j * 3] = T[q] - hx; F[o + j * 3 + 1] = T[q + 1]; F[o + j * 3 + 2] = T[q + 2] - hz; const a = e * 6 + j * 3, b = g * 6 + j * 3; speed(T[a], T[a + 1], T[a + 2], T[b], T[b + 1], T[b + 2], o + 6 + j * 3); }
    speed(P[e * 6 + 3], P[e * 6 + 4], P[e * 6 + 5], P[g * 6 + 3], P[g * 6 + 4], P[g * 6 + 5], o + 12);
    AHEAD.forEach((n, j) => { this.way(c, i + n, this.a); const dx = this.a[0] - P[p], dz = this.a[1] - P[p + 1], d = this.a[2] - h; F[o + 15 + j * 2] = dx * k - dz * s; F[o + 16 + j * 2] = dx * s + dz * k; F[o + 21 + j * 2] = Math.sin(d); F[o + 22 + j * 2] = Math.cos(d); });
  }
  /** The moment most like what is asked. `now`: the picture on show, whose body it should be like. `to`: the path wanted, as `ask` lays it out. Staying where he is counts for a little: `keep`. */
  best(set: Kit, now: number, to: Float32Array, keep: number, bias: (f: number) => number = () => 0): { f: number; cost: number; stay: number } {
    const F = this.look, q = Q; for (let i = 0; i < 15; i++) q[i] = F[now * WIDTH + i]; for (let i = 0; i < 12; i++) q[15 + i] = to[i] * this.size[15 + i]; const price = (f: number, most: number) => { let c = 0; const o = f * WIDTH; for (let i = WIDTH - 1; i >= 0; i--) { const d = F[o + i] - q[i]; c += d * d; if (c > most) return c; } return c; };
    const stay = price(now, 1e9) - keep; let f = now, cost = stay; for (const g of this.open[set]) { if (g >= now - 4 && g <= now + 6) continue; const b = bias(g), c = price(g, cost - b) + b; if (c < cost) { cost = c; f = g; } } return { f, cost, stay };
  }
  /** How unlike two moments of the body are, whatever comes after. */
  apart(f: number, g: number) { const F = this.look; let c = 0; for (let i = 0; i < 15; i++) { const d = F[f * WIDTH + i] - F[g * WIDTH + i]; c += d * d; } return c; }
}
const Q = new Float32Array(WIDTH);
/** Lays out the way wanted for `best`: where he would be and how he would face at each look ahead. (`x`, `z`): how far off his place he is now. `v`: how fast he is to go. `w`: how fast that way turns. All in the frame of the path. */
export function ask(x: number, z: number, vx: number, vz: number, face: number, w: number, out: Float32Array) {
  AHEAD.forEach((n, j) => { const t = n / 30, k = Math.min(1, t / 0.4), a = w * t * (1 - t * 0.35), s = Math.sin(a / 2), c = Math.cos(a / 2); out[j * 2] = x * k + (vx * c + vz * s) * t; out[j * 2 + 1] = z * k + (-vx * s + vz * c) * t; out[6 + j * 2] = Math.sin(face + a); out[7 + j * 2] = Math.cos(face + a); }); return out;
}
/** Reads the two files, for a body whose hips stand `tall` metres up: his steps are as long as his legs. */
export interface Pages { joints: string[]; frames: number; clips: Omit<Take, 'kind'>[] }
export function open(json: Pages, bin: ArrayBuffer, tall: number): Book {
  const N = json.frames, J = json.joints.length, path = new Float32Array(bin, 0, N * 6).map((v, i) => i % 6 === 2 ? v : v * tall), toes = new Float32Array(bin, N * 24, N * 6).map(v => v * tall); return { joints: json.joints, frames: N, clips: json.clips.map(c => ({ ...c, kind: c.id.split('/')[0] })), path, toes, turn: new Int16Array(bin, N * 48, N * J * 4), feet: new Uint8Array(bin, N * 48 + N * J * 8, N) };
}
