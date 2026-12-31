import { Charon } from '../sim/guardians/charon.ts';
import { Worm } from '../sim/guardians/worm.ts';
import { TRIALS, type Trial } from '../sim/trials.ts';
import type { ControlAction } from './input.ts';
import { ORDER } from '../levels/order.ts';

export type Contest = Trial | 'crossing';
export const titles: Record<Contest, string> = {
  keel: 'The broken oar', field: 'Four wounds', throat: 'Into the light', chain: 'The falling chain', crossing: 'The four trials',
};
export const rules: Record<Contest, string> = {
  keel: 'Turn two fists and sheathe your sword.',
  field: 'Wound Cerberus four times. Bait one head into biting another.',
  throat: 'Dodge three bites and cut your way out through the last opening.',
  chain: 'Climb from the third link to his back before the chain falls.',
  crossing: 'Win all four without a wound. One hit restarts the series.',
};
export const seconds = (ticks: number) => (ticks / 60).toFixed(2) + ' s';
export const rematches = [
  ['arena-charon', 'Charon', 'limbo'], ['arena-minos', 'Minos', 'gluttony'],
  ['arena-worm', 'Cerberus', 'avarice'], ['arena-asterion', 'The Minotaur', 'malebolge'],
  ['arena-geryon', 'Geryon', 'malebolge'], ['arena-cacus', 'Cacus', 'cocytus'],
  ['arena-nimrod', 'Nimrod', 'dis'], ['arena-emperor', 'Lucifer', 'end'],
] as const;
export function available(reached: number, finished: boolean) {
  return rematches.filter(([, , after]) => after === 'end' ? finished : reached >= ORDER.indexOf(after));
}

/** Each leg is banked immediately. Only a complete series can set the combined time. */
export class TrialRun {
  readonly contest: Contest;
  private leg = 0;
  private sum = 0;
  get id(): Trial { return this.contest === 'crossing' ? TRIALS[this.leg] : this.contest; }
  get prefix() { return this.contest === 'crossing' ? (this.leg + 1) + '/4 · ' : ''; }
  constructor(contest: Contest) { this.contest = contest; }
  complete(ticks: number): number | null {
    this.sum += ticks;
    if (this.contest === 'crossing' && this.leg < TRIALS.length - 1) { this.leg++; return null; }
    return this.sum;
  }
}

export class Records {
  private times = new Map<Contest, number>();
  get(id: Contest) {
    if (!this.times.has(id)) {
      let ticks = 0;
      try { ticks = Number(localStorage.getItem('inferno.' + id + '.best')); } catch { /* session only */ }
      this.times.set(id, Number.isSafeInteger(ticks) && ticks > 0 ? ticks : 0);
    }
    return this.times.get(id)!;
  }
  bank(id: Contest, ticks: number) {
    const old = this.get(id);
    if (old && old <= ticks) return false;
    this.times.set(id, ticks);
    try { localStorage.setItem('inferno.' + id + '.best', String(ticks)); } catch { /* session only */ }
    return true;
  }
}

export function instruction(boss: Charon | Worm, id: Trial, key: (a: ControlAction) => string) {
  if (boss instanceof Charon) {
    const act = boss.act;
    if (boss.ride?.id === 'vex') return key('interact') + ' · Sheathe your sword';
    if (act?.kind === 'fist') return act.stuck ? key('attack') + ' · Strike the hand' : key('parry') + ' · Turn the fist';
    if (act?.kind === 'rake') return key('jump') + ' · Jump as the hand nears';
    return 'Turn two fists · Take no wound';
  }
  if (boss.ride?.id === 'burst') return key('attack') + ' · Cut through · ' + Math.min(5, boss.ride.n) + '/5';
  const a = boss.acts.find(a => !a.hit);
  switch (a?.kind) {
    case 'bite': return key('dodge') + ' · Dodge beside the other neck';
    case 'sweep': return key('jump') + ' · Clear the neck';
    case 'dive': return 'Keep moving until the head surfaces';
    case 'fangs': return key('dodge') + ' · Evade the bite';
    case 'swallow': case 'yank': return key('parry') + ' · Hold fast';
    case 'snap': return 'Leave the marked link';
  }
  if (id === 'chain') return key('jump') + ' · Climb to his back';
  if (id === 'throat') return boss.holes.every(Boolean) ? key('attack') + ' · Strike the last opening' : 'Run toward the light';
  return 'Wound the necks · Take no wound';
}
export function advice(id: Trial, turns: number) {
  if (id === 'chain') return 'Leap again in the air. Hold guard when he pulls the chain.';
  if (id === 'throat') return 'Keep ahead of the bile. Guard the swallow and dodge the teeth.';
  if (id === 'field') return 'Wait beside a fallen neck. Dodge when the second head strikes.';
  return turns === 1 ? 'One fist turned. Jump just before the hand reaches you.' : 'Parry as the fist lands, then strike while it rests.';
}
