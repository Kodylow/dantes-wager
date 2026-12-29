import type { Power, PowerId } from './types.ts';

/** What Dante may ask for. In the order he is given them. Costs are shares of 100 grace: about four parries for the small ones, one soul spared for any. */
export const POWERS: Record<PowerId, Power> = {
  lucia: {
    id: 'lucia', name: 'Lucia', element: 'light', cost: 30, dur: 0.7, at: 0.22, guard: 0.34, light: 0.4, opens: true,
    casts: [{ element: 'light', shape: { kind: 'ring', r: 7, secs: 0.35 }, dmg: 0, poise: 14, react: 'flinch', push: 0.6, charge: 0.6, meets: { dark: 'out' } }],
    source: { ref: '2.100', line: 'Lucia, foe of all that cruel is,', ours: 'That her light can be asked for in a fight. In the poem she sends Beatrice.' },
    asks: 'Ask early and it only dims their eyes. Ask as the blow falls and everyone striking is opened.', from: 'wood',
  },
  fire: {
    id: 'fire', name: 'The Fire of Limbo', element: 'fire', cost: 35, dur: 0.6, at: 0.3, guard: 0.32, light: 0.34,
    casts: [], imbue: { element: 'fire', charge: 0.28, secs: 9 },
    source: { ref: '4.68', line: 'This side the summit, when I saw a fire', ours: 'That a brand of it can be carried. It is the light of human reason: it warms and it burns, and it goes out.' },
    asks: 'It runs whether you strike or not, and it thaws the cold. Kindle it when you can press, or save it for the ice.', from: 'limbo',
  },
  bulwark: {
    id: 'bulwark', name: 'Bulwark', element: 'earth', cost: 30, dur: 0.75, at: 0.26, guard: 0.42, light: 0.46,
    casts: [{ element: 'earth', shape: { kind: 'wall', w: 4.4, h: 2.3, secs: 9 }, dmg: 12, poise: 60, react: 'launch', push: 2.6, charge: 0.6 }],
    source: { ref: '15.6', line: 'Their bulwarks build to put the sea to flight;', ours: 'That the earth rises at a gesture. Virgil takes it in his two hands to quiet Cerberus (6.26).' },
    asks: 'A shelter from fire and arrows, or a wall to drive a foe against. Where you put it is the whole of it.', from: 'gluttony',
  },
  hand: {
    id: 'hand', name: 'The Left Hand', element: 'wind', cost: 25, dur: 0.62, at: 0.2, guard: 0.34, light: 0.38,
    casts: [{ element: 'wind', shape: { kind: 'wave', speed: 20, from: 1.6, to: 5.5, len: 10 }, dmg: 6, poise: 26, react: 'stagger', push: 4.5, charge: 0.5, meets: { fire: 'back', dark: 'back', ice: 'back', earth: 'back', water: 'out' } }],
    source: { ref: '9.82', line: 'From off his face he fanned that unctuous air,', ours: 'That Dante may repeat the gesture of the one sent from Heaven, and that it moves more than air.' },
    asks: 'What stands behind them? An edge, a wall, a fire: the wind carries them there, and carries the fire on.', from: 'styx',
  },
};
