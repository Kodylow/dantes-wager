import type { Scene } from '../story/types.ts';
import type { Canto } from './cantos.ts';
import { cantoAt } from './where.ts';

/** What the guide has to say: a canto he has just come into, or what the scene he has just watched was about. */
export type Word = { kind: 'canto'; canto: Canto } | { kind: 'reading'; id: string; text: string; ascend: boolean };
export interface Moment { level: string; fired: ReadonlySet<string>; /** The scene now playing. */ scene: string | null; /** A fight, a chase or a guardian. */ busy: boolean }
/** Seconds of quiet before he speaks, how long a reading may wait for it before it is left to the book, and how long one stays: a little under four words a second. */
export const WAIT = { calm: 1.2, stale: 40, base: 2.4, word: 0.27, canto: 5.5 };
export const secs = (w: Word) => w.kind === 'canto' ? WAIT.canto : WAIT.base + w.text.split(/\s+/).length * WAIT.word;
/** Whether the scene's reading is owed to Ascend, by its own note of where it comes from. A bare "compare" is not a debt. */
export const owed = (source: string) => /theascent\.io|\bAscend\b/.test(source) && !/compare ascend/i.test(source);

/** Decides when a lesson may be shown. It never speaks over a scene, and never in a fight: what comes then waits for quiet. */
export class Guide {
  now: Word | null = null; /** Every scene whose reading he has had, by id. */ readonly heard = new Set<string>();
  private left = 0; private calm = 0; private n = 0; private level = ''; private was: string | null = null; private queue: { word: Word; age: number }[] = [];
  private readonly scenes: Record<string, Scene>; private readonly told: (id: string) => void;
  constructor(scenes: Record<string, Scene>, told: (id: string) => void = () => {}) { this.scenes = scenes; this.told = told; }
  /** Whether to speak at all. What he hears is kept for the book either way. */ on = true;
  update(m: Moment, dt: number) {
    if (m.level !== this.level) { this.level = m.level; this.queue = []; this.now = null; this.was = null; this.n = cantoAt(m.level, m.fired)?.n ?? 0; } // the level's own title card names the first
    const c = cantoAt(m.level, m.fired); if (c && c.n > this.n) { this.n = c.n; this.queue = this.queue.filter(q => q.word.kind !== 'canto'); this.queue.unshift({ word: { kind: 'canto', canto: c }, age: 0 }); }
    if (this.was && m.scene !== this.was) { const id = this.was, s = this.scenes[id]; if (s && !this.heard.has(id)) { this.heard.add(id); this.told(id); this.queue.push({ word: { kind: 'reading', id, text: s.teach.point, ascend: owed(s.teach.source) }, age: 0 }); } }
    this.was = m.scene; this.calm = m.scene || m.busy ? 0 : this.calm + dt;
    if (m.scene || m.busy) { if (this.now) { if (this.left > 1.5) this.queue.unshift({ word: this.now, age: 0 }); this.now = null; } } // broken off: said again when it is quiet
    else if (this.now && (this.left -= dt) <= 0) { this.now = null; this.calm = 0; }
    for (const q of this.queue) if (!m.scene) q.age += dt; this.queue = this.queue.filter(q => q.word.kind === 'canto' || q.age < WAIT.stale);
    if (!this.on) { this.queue = this.queue.filter(q => q.word.kind === 'canto'); if (this.now?.kind === 'reading') this.now = null; }
    if (!this.now && this.calm >= WAIT.calm) { const q = this.queue.shift(); if (q) { this.now = q.word; this.left = secs(q.word); } }
  }
}
