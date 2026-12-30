/** The dead, worked out beside the game. A worker has the world they fall in (wreck.ts); here is only where each part was when it last wrote, which is a frame ago. One letter is under way at a time, so a slow worker makes the dead late and never the game. */
import type { Solid, V3 } from '../../sim/types.ts';
import { BODY_LONG, Bones, KNOCK_LONG, N, PIECE_LONG, type Fall, type Frame, type Knock, type Laid, type Piece, type Sheet, type Tumbler } from './limp.ts';

/** Something to be done to the world over there: a method of `Wreck`, and what to give it. */
export type Order = [name: 'fall' | 'loose' | 'slow' | 'unpin' | 'clear' | 'drop' | 'shove' | 'mover' | 'stand' | 'unstand' | 'frozen' | 'holes', ...args: unknown[]];
export type ToFar = { open: { solids: Solid[]; frame: Frame; most: number; water?: number } } | { orders: Order[]; dt: number; p: V3; v: V3; sheet: Float32Array<ArrayBuffer> };
export type FromFar = 'ready' | { sheet: Float32Array<ArrayBuffer> } | { failed: string };
/** What it needs of a worker. */
export interface Post { postMessage(m: ToFar, give: Transferable[]): void; onmessage: ((e: MessageEvent<FromFar>) => void) | null; onerror: ((e: ErrorEvent) => void) | null; terminate(): void }

interface Body { handle: number; laid: Laid; now: Float64Array; was: Float64Array; held: boolean; /** Its last place has been asked for. */ told: boolean }
interface Bit { now: Float64Array; v: V3; held: boolean; fresh: boolean }
const AT = [0, 1, 2, 8, 10], PATIENCE = 30000;
export class Afar implements Tumbler {
  knocks: Knock[] = []; readonly him = { p: { x: 0, y: -1e9, z: 0 } as V3, v: { x: 0, y: 0, z: 0 } as V3 };
  private far: Post; private bones: Bones; private most: number; private bodies: (Body | null)[]; private bits = new Map<number, Bit>(); private gen = 0; private ids = 0; private orders: Order[] = []; private due = 0; private sent = 1 / 60; private busy = false; private heard: Knock[] = []; private sheet: Float32Array<ArrayBuffer> = new Float32Array(8192); private seven = new Float64Array(N * 7);
  /** Null when this browser, or the page it is shown in, allows no worker. Then the caller works them out itself. */
  static async open(solids: Solid[], frame: Frame, most: number, make: () => Post = () => new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' }) as unknown as Post, water?: number): Promise<Afar | null> {
    let far: Post | null = null; try {
      const w = far = make(); await new Promise<void>((ok, no) => { const late = setTimeout(() => no(new Error('no answer')), PATIENCE); w.onmessage = e => { clearTimeout(late); if (e.data === 'ready') ok(); else no(new Error(JSON.stringify(e.data))); }; w.onerror = e => { clearTimeout(late); no(new Error(e.message || 'refused')); }; w.postMessage({ open: { solids: solids.map(s => ({ id: s.id, c: { ...s.c }, h: { ...s.h }, yaw: s.yaw, off: s.off, round: s.round }) as Solid), frame, most, water } }, []); });
      return new Afar(w, frame, most);
    } catch (e) { far?.terminate(); console.info('the dead are worked out by the game itself:', (e as Error).message); return null; }
  }
  private constructor(far: Post, frame: Frame, most: number) {
    this.far = far; this.bones = new Bones(frame); this.most = most; this.bodies = Array.from({ length: most }, () => null);
    far.onmessage = e => { const d = e.data; if (d === 'ready') return; if ('failed' in d) { console.error('the dead have stopped:', d.failed); return; } this.read(d.sheet); this.sheet = d.sheet; this.busy = false; if (this.due > 0) this.post(); }; far.onerror = e => console.error('the dead have stopped:', e.message);
  }
  private post(): void { const { p, v } = this.him; this.busy = true; this.sent = this.due; this.far.postMessage({ orders: this.orders, dt: this.due, p: { x: p.x, y: p.y, z: p.z }, v: { x: v.x, y: v.y, z: v.z }, sheet: this.sheet }, [this.sheet.buffer]); this.orders = []; this.due = 0; }
  private read(o: Float32Array): void {
    let i = 3; const D = o[0]!, B = o[1]!, K = o[2]!;
    for (let k = 0; k < D; k++, i += BODY_LONG) { const h = o[i]!, b = this.bodies[h % this.most]; if (!b || b.handle !== h) continue; const w = b.was; b.was = b.now; b.now = w; for (let j = 0; j < N * 7; j++) w[j] = o[i + 2 + j]!; b.held = o[i + 1] === 1; b.told = false; }
    for (let k = 0; k < B; k++, i += PIECE_LONG) { const b = this.bits.get(o[i]!); if (!b) continue; for (let j = 0; j < 7; j++) b.now[j] = o[i + 2 + j]!; b.held = o[i + 1] === 1; b.fresh = true; b.v = { x: o[i + 9]!, y: o[i + 10]!, z: o[i + 11]! }; }
    for (let k = 0; k < K; k++, i += KNOCK_LONG) this.heard.push({ x: o[i]!, y: o[i + 1]!, z: o[i + 2]!, speed: o[i + 3]!, handle: o[i + 4]!, on: (['world', 'body', 'rubble', 'water'] as const)[o[i + 5]!]! });
  }
  update(dt: number): void { this.knocks = this.heard; this.heard = []; this.due = Math.min(this.due + dt, 0.1); if (!this.busy && this.due > 0) this.post(); }
  private body(handle: number): Body | null { const b = this.bodies[handle % this.most]; return b && b.handle === handle ? b : null; }

  fall(f: Fall): number {
    let slot = this.bodies.indexOf(null); if (slot < 0) { slot = 0; this.bodies.forEach((b, i) => { const o = this.bodies[slot]!; if (Number(b!.held) > Number(o.held) || b!.held === o.held && b!.handle < o.handle) slot = i; }); }
    const handle = ++this.gen * this.most + slot, laid = this.bones.lay(f.bones, new Set(f.lost)); this.bodies[slot] = { handle, laid, now: laid.now.slice(), was: laid.now.slice(), held: false, told: false }; this.orders.push(['fall', f, handle]); return handle;
  }
  pose(handle: number, out: Float32Array, at: number): void { const b = this.body(handle); if (!b) return; this.seven.set(b.now); this.bones.draw(b.laid, this.seven, out, at); b.told = true; }
  has(handle: number): boolean { return !!this.body(handle); }
  /** Not before somebody has asked where he came to rest: that news and his last movement come in the same letter. */
  asleep(handle: number): boolean { const b = this.body(handle); return b ? b.held && b.told : true; }
  drop(handle: number): void { if (!this.body(handle)) return; this.bodies[handle % this.most] = null; this.orders.push(['drop', handle]); }
  unpin(handle: number): void { this.orders.push(['unpin', handle]); }
  slow(handle: number, k: number): void { this.orders.push(['slow', handle, k]); }
  moving(f: (c: V3, v: V3, handle: number) => void): void { const s = Math.max(this.sent, 1 / 120); for (const b of this.bodies) if (b && !b.held) for (const k of AT) { const i = k * 7, n = b.now, w = b.was; f({ x: n[i]!, y: n[i + 1]!, z: n[i + 2]! }, { x: (n[i]! - w[i]!) / s, y: (n[i + 1]! - w[i + 1]!) / s, z: (n[i + 2]! - w[i + 2]!) / s }, b.handle); } }
  get awake(): number { let n = 0; for (const b of this.bodies) if (b && !b.held) n++; for (const b of this.bits.values()) if (!b.held) n++; return n; }

  loose(o: Piece): number { const id = this.ids++, P = (v: V3): V3 => ({ x: v.x, y: v.y, z: v.z }), q = { x: o.q.x, y: o.q.y, z: o.q.z, w: o.q.w }; this.bits.set(id, { now: new Float64Array([o.p.x, o.p.y, o.p.z, q.x, q.y, q.z, q.w]), v: P(o.v), held: false, fresh: true }); this.orders.push(['loose', { p: P(o.p), q, v: P(o.v), w: P(o.w), shape: o.shape, h: P(o.h), dense: o.dense }, id]); return id; }
  where(id: number, out: Float64Array): boolean { const b = this.bits.get(id); if (!b) return false; out.set(b.now); const f = b.fresh; b.fresh = false; return f; }
  fallOf(id: number): V3 { return this.bits.get(id)?.v ?? { x: 0, y: 0, z: 0 }; }
  clear(id: number): void { if (this.bits.delete(id)) this.orders.push(['clear', id]); }

  hero(p: V3, vel: V3): void { Object.assign(this.him.p, p); Object.assign(this.him.v, vel); }
  shove(p: V3, r: number, v: V3, lift = 0): void { this.orders.push(['shove', { x: p.x, y: p.y, z: p.z }, r, { x: v.x, y: v.y, z: v.z }, lift]); }
  mover(id: string, c: V3, yaw: number): void { this.orders.push(['mover', id, { x: c.x, y: c.y, z: c.z }, yaw]); }
  stand(id: string, c: V3, h: V3, yaw: number): void { this.orders.push(['stand', id, { x: c.x, y: c.y, z: c.z }, { x: h.x, y: h.y, z: h.z }, yaw]); }
  unstand(id: string): void { this.orders.push(['unstand', id]); }
  frozen(s: Sheet): void { this.orders.push(['frozen', { ids: s.ids, y: s.y, plate: s.plate, i0: s.i0, j0: s.j0, w: s.w, d: s.d, px: s.px, pz: s.pz }]); }
  holes(open: number[]): void { this.orders.push(['holes', open]); }
  dispose(): void { this.far.onmessage = this.far.onerror = null; this.far.terminate(); this.bodies.fill(null); this.bits.clear(); this.orders.length = 0; }
}
