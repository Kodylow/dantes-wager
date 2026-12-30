import type { Input } from '../sim/types.ts';

const actions = ['jump','sprint','attack','heavy','dodge','parry','interact','sense','lock','swap','ask','arm','armBack','hand','judge'] as const;

/** Record gameplay edges only. No keys, text, or browser events. */
export class Actions {
  private previous: Partial<Record<typeof actions[number], number | boolean>> = {};
  recent: { tick: number; action: string }[] = [];
  sample(input: Input, tick: number) {
    for (const key of actions) {
      const value = input[key];
      if (value && value !== this.previous[key]) {
        this.recent.push({ tick, action: typeof value === 'number' ? key + ' ' + value : key });
        if (this.recent.length > 3) this.recent.shift();
      }
      this.previous[key] = value;
    }
  }
}
