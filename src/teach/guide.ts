import { circle } from '../levels/order.ts';
import type { Sim } from '../sim/sim.ts';
import type { Scene } from '../story/types.ts';
import type { Canto } from './cantos.ts';
import { cantoAt } from './where.ts';

/** What the guide has to say: a canto he has just come into, or what the scene he has just watched was about. */
export type Word = { kind: 'canto'; canto: Canto } | { kind: 'reading'; id: string; text: string; ascend: boolean };
export interface Moment { level: string; fired: ReadonlySet<string>; /** The scene now playing. */ scene: string | null; /** Blows are being traded, or he is dead: nothing is said. */ fight: boolean; /** A chase, a siege or a guardian: he may be told where he is, and no more. */ busy: boolean }
/** Guardians that are ground to be crossed and not a fight to be won. */
const GROUND = ['lucifer'];
/** What the guide needs to know of the game. */
export const momentOf = (s: Sim): Moment => { const G = s.guardians.active; return { level: circle(s.level.id), fired: s.fired, scene: s.cutscene, fight: s.inCombat || s.player.state === 'dead', busy: !!G && !GROUND.includes(G.spec.kind) || s.chases.some(c => c.on) || s.sieges.some(x => x.on) }; };
/** Seconds of quiet before he speaks, how long a reading may wait for it before it is left to the book, and how long one stays: a little under four words a second. */
export const WAIT = { calm: 1.2, name: 0.3, stale: 40, base: 2.4, word: 0.27, canto: 5.5 };
export const secs = (w: Word) => w.kind === 'canto' ? WAIT.canto : WAIT.base + w.text.split(/\s+/).length * WAIT.word;
/** Whether the scene's reading is owed to Ascend, by its own note of where it comes from. A bare "compare" is not a debt. */
export const owed = (source: string) => /theascent\.io|\bAscend\b/.test(source) && !/compare ascend/i.test(source);

/** Decides when a lesson may be shown. It never speaks over a scene, and never in a fight: what comes then waits for quiet. */
export class Guide {
  now: Word | null = null; /** Every scene whose reading he has had, by id. */ readonly heard = new Set<string>();
  private left = 0; private calm = 0; private quiet = 0; private n = 0; private level = ''; private was: string | null = null; private queue: { word: Word; age: number }[] = [];
  private readonly scenes: Record<string, Scene>; private readonly told: (id: string) => void;
  constructor(scenes: Record<string, Scene>, told: (id: string) => void = () => {}) { this.scenes = scenes; this.told = told; }
  /** Whether to speak at all. What he hears is kept for the book either way. */ on = true;
  update(m: Moment, dt: number) {
    if (m.level !== this.level) { this.level = m.level; this.queue = []; this.now = null; this.was = null; this.n = cantoAt(m.level, m.fired)?.n ?? 0; } // the level's own title card names the first
    const c = cantoAt(m.level, m.fired); if (c && c.n > this.n) { this.n = c.n; this.queue = this.queue.filter(q => q.word.kind !== 'canto'); this.queue.unshift({ word: { kind: 'canto', canto: c }, age: 0 }); }
    if (this.was && m.scene !== this.was) { const id = this.was, s = this.scenes[id]; if (s && !this.heard.has(id)) { this.heard.add(id); this.told(id); this.queue.push({ word: { kind: 'reading', id, text: s.teach.point, ascend: owed(s.teach.source) }, age: 0 }); } }
    this.was = m.scene; const off = !!m.scene || m.fight, may = (w: Word) => !off && (w.kind === 'canto' || !m.busy); this.calm = off ? 0 : this.calm + dt; this.quiet = off || m.busy ? 0 : this.quiet + dt;
    if (this.now && !may(this.now)) { if (this.left > secs(this.now) * 0.6) this.queue.unshift({ word: this.now, age: 0 }); this.now = null; } // broken off before it could be read: said again when it is quiet
    else if (this.now && (this.left -= dt) <= 0) { this.now = null; this.calm = this.quiet = 0; }
    for (const q of this.queue) if (!m.scene) q.age += dt; this.queue = this.queue.filter(q => q.word.kind === 'canto' || q.age < WAIT.stale);
    if (!this.on) { this.queue = this.queue.filter(q => q.word.kind === 'canto'); if (this.now?.kind === 'reading') this.now = null; }
    const q = this.queue[0]; if (q && !this.now && (q.word.kind === 'canto' ? this.calm >= WAIT.name : this.quiet >= WAIT.calm)) { this.queue.shift(); this.now = q.word; this.left = secs(q.word); }
  }
}
