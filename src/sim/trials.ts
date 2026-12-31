import { T } from './tuning.ts';
import { Sim } from './sim.ts';
import { keelStart, KeelWager } from './keel.ts';
import arena from './guardians/arenas/worm.ts';
import { K, Worm } from './guardians/worm.ts';
import { LINKS, M } from './guardians/worm/plan.ts';

export const TRIALS = ['keel', 'field', 'throat', 'chain'] as const;
export type Trial = typeof TRIALS[number];
export type HoundTrial = Exclude<Trial, 'keel'>;

export function startPoint(id: Trial) {
  if (id === 'keel') return keelStart();
  const k = new Sim(arena, 1).keep()!;
  k.fired = ['field', 'worm.awake', 'worm.wake', 'worm.field', 'said-wakes'];
  k.seen = ['gluttony.worm-wakes'];
  k.guardians.worm = { phase: id, torn: 0, cuts: 0, best: id === 'chain' ? 2 : 0 };
  k.p = [0, 0.001, 42];
  if (id === 'field') return k;
  k.fired.push('worm.gulp', 'worm.throat', 'cp-throat', 'said-eaten');
  k.seen.push('gluttony.worm-eaten');
  k.yaw = Math.PI;
  k.p = [0, M.throat.y + 0.001, M.throat.from];
  if (id === 'chain') {
    k.fired.push('worm.burst', 'worm.chain', 'cp-chain');
    const link = LINKS[2];
    k.p = [link.x, link.y + 0.05, link.z - 1.6];
  }
  return k;
}

export class HoundWager {
  readonly id: HoundTrial;
  ticks = 0;
  progress = 0;
  result: 'won' | 'wound' | null = null;
  constructor(id: HoundTrial) { this.id = id; }
  observe(s: Sim) {
    if (this.result) return;
    const boss = s.guardians.all[0];
    if (!(boss instanceof Worm)) return;
    // Bile wears down health without a hit event. A clean run must avoid both.
    if (s.deaths || s.player.hp < T.hp || s.events.some(e => e.t === 'hurt' || e.t === 'death')) {
      this.result = 'wound';
      return;
    }
    this.progress = this.id === 'field' ? boss.torn : this.id === 'throat'
      ? boss.holes.filter(Boolean).length : Math.max(0, boss.best - 2);
    const done = this.id === 'field' ? boss.torn >= K.torn : this.id === 'chain'
      ? boss.phase === 'back' : s.guardians.events.some(e => e.id === 'worm' && e.what === 'burst-slit');
    if (done) { this.result = 'won'; this.ticks = s.tick; }
  }
  get marks() {
    if (this.id === 'field') return this.progress + '/' + K.torn + ' wounds';
    if (this.id === 'throat') return this.progress + '/3 openings';
    return 'Link ' + (this.progress + 3) + '/' + LINKS.length;
  }
}

export const attemptFor = (id: Trial) => id === 'keel' ? new KeelWager() : new HoundWager(id);
