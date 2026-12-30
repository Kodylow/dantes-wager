/** What a blow does to him. He does not die of it, but he is flesh all through: the hand shuts and jerks away, the head comes down on what hurts it, the wings start. */
import type { Emperor } from '../../../sim/guardians/emperor.ts';

/** Seconds into a beat at which steel (or his weight) arrives, and how hard. A beat that takes several presses is answered at each: `@`. */
const LANDS: Record<string, [number, number][]> = {
  'bone-stab': [[0.1, 1]], 'bone-tear@': [[0.1, 0.7]], 'bone-tear': [[0.1, 1.2]], 'bone-bare@': [[0.1, 0.9]], 'bone-bare': [[0.1, 1]], 'bone-through': [[0.12, 1.7]],
  'lift-pry@': [[0.1, 0.4]], 'lift-pry': [[0.1, 0.8]],
  'jaws-cassius-wedge@': [[0.1, 0.5]], 'jaws-cassius-wedge': [[0.1, 0.8]], 'jaws-cassius-free': [[0.13, 1.1]], 'jaws-brutus-tongue@': [[0.1, 0.9]], 'jaws-brutus-tongue': [[0.1, 1], [0.38, 1.4]], 'jaws-judas-climb@': [[0.1, 0.4]], 'jaws-eye': [[1.57, 1.8], [2.1, 1]], 'jaws-crest': [[0.16, 0.7]],
};
export class Pain {
  /** How far he is thrown by it, on a spring: 1 is a sound blow. */ throw = 0; /** Muscles shut on it, 0 to 1. */ clench = 0; /** Every so often the other way. */ side = 1; /** How many he has had. */ count = 0;
  private v = 0; private n = 0; private key = ''; private u = 0; private due: [number, number][] = []; private since = 0; private blows = 0;
  private land(k: number) { this.v += 15 * k; this.clench = Math.min(1.2, this.clench + 0.85 * k); this.side = -this.side; this.count++; }
  update(g: Emperor, dt: number) {
    const R = g.ride, id = g.carry?.id ?? '', key = R ? `${id}|${R.go}` : '';
    if (key !== this.key) { this.key = key; this.n = 0; this.u = 0; this.due = R?.go ? LANDS[id] ?? [] : []; }
    if (R) { const was = this.u; this.u = R.go ? R.t : 0; for (const [t, k] of this.due) if (was < t && this.u >= t) this.land(k); if (!R.go && R.n > this.n) { this.n = R.n; this.since = 0; } else if (!R.go && this.n) { const a = this.since; this.since += dt; for (const [t, k] of LANDS[id + '@'] ?? []) if (a < t && this.since >= t) this.land(k * (0.8 + 0.15 * this.n)); } }
    // On the brow every blow is felt more than the last.
    if (g.phase === 'wound') { if (g.blows > this.blows) this.land(0.55 + 0.2 * g.blows); this.blows = g.blows; } else this.blows = 0;
    // About one and a half swings a second and a third of them gone each time.
    for (let left = Math.min(dt, 0.1); left > 1e-5; left -= 1 / 120) { const h = Math.min(left, 1 / 120); this.v += (-110 * this.throw - 7.5 * this.v) * h; this.throw += this.v * h; } this.clench *= Math.exp(-dt * (this.clench > 0.7 ? 3 : 2.1));
  }
}
