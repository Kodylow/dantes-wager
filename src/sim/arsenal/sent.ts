import type { V3 } from '../types.ts';
import { DT, hdist, v, yawOf } from '../math.ts';

/** The one sent from Heaven (9.64-105). It cannot be called, fought beside or helped. It walks through, and there is no resistance. */
export const SENT = {
  /** Slow, dry-shod, and never hurried by anything here. */
  speed: 1.5,
  /** The sound comes first (9.64-66), for this long, before anyone is seen. */
  sound: 4,
  /** Foes this near break and flee "as the frogs before the hostile serpent" (9.76); this near, what they threw goes out. */
  dread: 13, hush: 16,
  /** Seconds of standing still before Dante bows (9.87). */
  bow: 0.8,
  source: { ref: '9.90', line: 'He opened it, for there was no resistance.', ours: 'That it may be met in a fight. What it does there is what it does at Dis.' },
} as const;
export interface Passage { id: string; /** He comes when so many of the horde are dead. Unset: when `begin` is called. */ dead?: number; /** Or once this trigger or scene is over. */ after?: string; /** Metres a second. Default SENT.speed. */ speed?: number; path: V3[]; /** Metres along the path where it stops and lifts the rod, and for how long. */ rod?: { at: number; secs: number } }
export type SentPhase = 'far' | 'sound' | 'walk' | 'rod' | 'gone';
export type SentCue = 'clangour' | 'seen' | 'rod' | 'open' | 'bow' | 'gone';

/** One passage. Pure: the sim asks it who must flee, and the picture where it stands. */
export class Sent {
  phase: SentPhase = 'far'; t = 0; s = 0; p: V3; yaw = 0; still = 0; bowed = false; private opened = false; private len: number[] = []; way: Passage;
  constructor(way: Passage) { this.way = way; this.p = { ...way.path[0] }; for (let i = 1; i < way.path.length; i++) this.len.push(hdist(way.path[i - 1], way.path[i])); this.put(0); }
  begin() { if (this.phase === 'far') { this.phase = 'sound'; this.t = 0; return 'clangour' as SentCue; } return null; }
  get here() { return this.phase === 'walk' || this.phase === 'rod'; }
  /** How much of the way he has gone, from 0 to 1. */ get share() { return this.phase === 'gone' ? 1 : this.s / this.length; }
  get length() { return this.len.reduce((a, b) => a + b, 0); }
  /** Not yet come, whatever happened before. */
  reset() { this.phase = 'far'; this.t = this.still = 0; this.bowed = this.opened = false; this.put(0); }
  flees(p: V3) { return this.here && hdist(p, this.p) < SENT.dread; }
  /** `moving`: Dante is doing anything at all. */
  tick(moving: boolean): SentCue[] {
    const out: SentCue[] = []; if (this.phase === 'far' || this.phase === 'gone') return out; this.t += DT;
    if (this.phase === 'sound') { if (this.t >= SENT.sound) { this.phase = 'walk'; this.t = 0; out.push('seen'); } return out; }
    this.still = moving ? 0 : this.still + DT; if (!this.bowed && this.still >= SENT.bow) { this.bowed = true; out.push('bow'); }
    if (this.phase === 'rod') { if (this.t >= this.way.rod!.secs) { this.phase = 'walk'; this.t = 0; out.push('open'); } return out; }
    this.put(this.s + (this.way.speed ?? SENT.speed) * DT);
    if (this.way.rod && !this.opened && this.s >= this.way.rod.at) { this.opened = true; this.phase = 'rod'; this.t = 0; out.push('rod'); }
    else if (this.s >= this.length) { this.phase = 'gone'; out.push('gone'); }
    return out;
  }
  private put(s: number) {
    this.s = Math.min(s, this.length); let d = this.s; const q = this.way.path;
    for (let i = 0; i < this.len.length; i++) { if (d <= this.len[i] || i === this.len.length - 1) { const a = q[i], b = q[i + 1], k = this.len[i] ? d / this.len[i] : 0; this.p = v(a.x + (b.x - a.x) * k, a.y + (b.y - a.y) * k, a.z + (b.z - a.z) * k); this.yaw = yawOf(b.x - a.x, b.z - a.z); return; } d -= this.len[i]; }
  }
}
