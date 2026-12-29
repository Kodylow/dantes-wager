import { takes, type Cut } from './kit.ts';

export const furnace: Cut = {
  takes: takes('furnace', [[0, 0], [4.6, 4.6]], 1.6),
  // Its sword leaves its hand as it strikes the floor, and lies there. His own is pulled at by the hand that is free.
  binds: [{ do: 'sword', of: 'foe', frame: 'stage', from: 1.35, to: 99, in: 0.2, keys: [[1.35, -0.9, 0.3, -1.4, -0.7, 0.35, -0.4], [1.55, -1.2, 0.035, -1.5, -0.95, 0, -0.35], [1.8, -1.35, 0.03, -1.5, -1, 0, -0.1]] }, { do: 'leave', of: 'foe', from: 1.8, to: 99 },
    // Nothing is left of what was between its hips and its neck.
    { do: 'trophy', who: 'foe', part: 'half', by: 'stage', off: [0, -8, 0], from: 4.05, to: 99 }],
};
