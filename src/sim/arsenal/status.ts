import type { Element, Status } from './types.ts';
import { BRINGS } from '../combat/elements.ts';
import { DT } from '../math.ts';

/** Every number of the states. Seconds, and shares of 1. */
export const S = {
  /** How long it holds once full. `chilled` never holds: it becomes `frozen`. */
  hold: { burning: 4, chilled: 0, frozen: 2.2, soaked: 8, bound: 1.6, dazzled: 2.4, dread: 6, wound: 12 } as Record<Status, number>,
  /** Share lost each second while nothing feeds it. */
  fade: 0.22,
  /** Health a second. */
  burn: { hero: 5, foe: 9 },
  /** Speed at full chill. */
  slow: 0.5,
  /** Soaked: how much faster cold gathers. */
  wet: 2,
  /** A blow that staggers, on a frozen body: extra damage and poise. */
  shatter: { dmg: 45, poise: 80 },
  /** Shorter each time the same state takes the same body again within a fight. */
  tire: 0.65,
} as const;

/** The states of one body. */
export class Afflicted {
  /** Gathering, 0 to 1. */
  gather: Partial<Record<Status, number>> = {};
  /** Taken hold: seconds left. */
  left: Partial<Record<Status, number>> = {};
  private times: Partial<Record<Status, number>> = {};
  private tell: (kind: Status, on: boolean) => void;
  constructor(tell: (kind: Status, on: boolean) => void = () => {}) { this.tell = tell; }
  has(k: Status) { return (this.left[k] ?? 0) > 0; }
  /** For drawing: 1 while it holds, else how far it has gathered. */
  amount(k: Status) { return this.has(k) ? 1 : this.gather[k] ?? 0; }
  get slow() { return this.has('frozen') || this.has('bound') ? 0 : 1 - (1 - S.slow) * this.amount('chilled'); }
  feel(e: Element, charge: number) {
    if (charge <= 0) return;
    // Contraries undo each other before either can gather.
    if (e === 'fire') { if (this.has('soaked')) return this.dry(charge); if (this.has('frozen')) return this.end('frozen'); charge = this.undo('chilled', charge); }
    if (e === 'ice' || e === 'water' || e === 'wind') { if (this.has('burning')) { this.end('burning'); if (e !== 'water') return; } charge = this.undo('burning', charge); }
    if (e === 'light') { this.end('dread'); this.gather.dread = 0; }
    const k = BRINGS[e]; if (!k || this.has(k) || k === 'chilled' && this.has('frozen')) return;
    if (k === 'chilled' && this.has('soaked')) charge *= S.wet;
    const g = (this.gather[k] ?? 0) + charge; this.gather[k] = Math.min(1, g);
    if (g >= 1 - 1e-6) { this.gather[k] = 0; this.hold(k === 'chilled' ? 'frozen' : k); }
  }
  /** A fire held in the hand: the cold goes, and nothing burns. */
  warm() { this.end('frozen'); this.gather.chilled = 0; }
  /** He strains against the ice. */
  struggle() { if (this.has('frozen')) { this.left.frozen = Math.max(0.01, this.left.frozen! - 0.3); } }
  /** A strong blow on a frozen body. Returns true when it shatters. */
  shatter() { if (!this.has('frozen')) return false; this.end('frozen'); return true; }
  /** The spear's own mark. Returns true if there was one to close. */
  wound() { if (this.has('wound')) { this.end('wound'); return true; } this.left.wound = S.hold.wound; this.tell('wound', true); return false; }
  end(k: Status) { if (this.has(k)) { this.left[k] = 0; this.tell(k, false); } }
  clear() { for (const k of Object.keys(this.left) as Status[]) this.end(k); this.gather = {}; this.times = {}; }
  tick() {
    for (const k of Object.keys(this.gather) as Status[]) this.gather[k] = Math.max(0, this.gather[k]! - S.fade * DT);
    for (const k of Object.keys(this.left) as Status[]) if (this.left[k]! > 0 && (this.left[k]! -= DT) <= 0) { this.left[k] = 0; this.tell(k, false); }
  }
  private hold(k: Status) { const n = this.times[k] ?? 0; this.times[k] = n + 1; this.left[k] = S.hold[k] * S.tire ** n; this.tell(k, true); }
  private undo(k: Status, by: number) { const g = this.gather[k] ?? 0; this.gather[k] = Math.max(0, g - by); return Math.max(0, by - g); }
  private dry(by: number) { if ((this.left.soaked! -= by * 4) <= 0) { this.left.soaked = 0; this.tell('soaked', false); } }
}
