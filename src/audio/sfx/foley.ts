import type { Clip } from './dsp.ts';
import type { Surface } from './surface.ts';
/** A recipe: length in seconds, target loudness in dB, number of takes, and how to draw it. */
export interface Recipe { dur: number; db: number; takes: number; make: (c: Clip, take: number) => void }

/** Heel, then toe 40-60 ms later, then whatever the ground does. */
const step = (dur: number, heel: (c: Clip, at: number, g: number) => void, after?: (c: Clip) => void): Recipe => ({ dur, db: -31, takes: 5, make: c => { heel(c, 0.002, 1); heel(c, c.r(0.045, 0.065), c.r(0.35, 0.55)); after?.(c); } });
const thud = (c: Clip, at: number, g: number, f: number) => c.tone({ at, dur: 0.09, f: [f * c.r(1.5, 1.8), f], tau: 0.022, amp: g });
const STEPS: Record<Surface, Recipe> = {
  rock: step(0.24, (c, at, g) => { thud(c, at, g * 0.9, 85); c.noise({ at, dur: 0.05, f: c.r(1100, 1600), q: 0.9, tau: 0.009, amp: g * 1.6 }); }, c => c.grains({ at: 0.02, dur: 0.14, n: 16, f: [1800, 6500], tau: [0.0008, 0.003], amp: 0.5, env: u => 1 - u, noisy: 1 })),
  stone: step(0.22, (c, at, g) => { thud(c, at, g * 0.8, 105); c.noise({ at, dur: 0.03, f: c.r(1700, 2300), q: 1.4, tau: 0.006, amp: g * 1.7 }); c.modes(at, g * 0.12, [[c.r(620, 700), 1, 0.06], [c.r(1500, 1700), 0.7, 0.04]]); }, c => c.noise({ at: 0.05, dur: 0.08, f: [3200, 2200], q: 0.7, amp: 0.18, env: u => 1 - u })),
  earth: step(0.3, (c, at, g) => { thud(c, at, g, 70); c.noise({ at, dur: 0.08, kind: 'lp', f: 650, amp: g * 1.3, tau: 0.02 }); }, c => c.grains({ dur: 0.2, n: 34, f: [2200, 7500], tau: [0.001, 0.004], amp: 0.55, env: u => Math.sin(Math.PI * Math.sqrt(u)), noisy: 1 })),
  mud: step(0.42, (c, at, g) => { thud(c, at, g * 0.8, 62); c.noise({ at, dur: 0.12, f: [420, 900], q: 1.6, tau: 0.03, amp: g * 1.5 }); }, c => { c.noise({ at: 0.15, dur: 0.18, f: [500, 1900], q: 3, amp: 0.9, rough: 60, env: u => u * u * (1 - u) * 5 }); for (let i = 0; i < 4; i++) { const at = c.r(0.12, 0.32), f = c.r(260, 600); c.tone({ at, dur: 0.05, f: [f, f * 1.9], tau: 0.012, amp: 0.3 }); } }),
  sand: step(0.3, (c, at, g) => { thud(c, at, g * 0.45, 65); c.noise({ at, dur: 0.17, f: [2600, 1700], q: 0.6, amp: g, rough: 90, env: u => Math.sin(Math.PI * u ** 0.45) }); }),
  ice: step(0.34, (c, at, g) => { thud(c, at, g * 0.5, 110); c.noise({ at, dur: 0.03, kind: 'hp', f: 3000, tau: 0.004, amp: g * 1.1 }); c.modes(at, g * 0.2, [[c.r(1900, 2200), 1, 0.09], [c.r(3100, 3500), 0.7, 0.07], [c.r(5200, 5600), 0.4, 0.05]]); }, c => c.grains({ at: 0.02, dur: 0.2, n: 38, f: [2800, 9000], tau: [0.0006, 0.002], amp: 0.6, env: u => (1 - u) ** 1.5 })),
  metal: step(0.6, (c, at, g) => { thud(c, at, g * 0.6, 95); c.modes(at, g * 0.3, [[c.r(300, 330), 1, 0.4], [c.r(790, 840), 0.8, 0.3], [c.r(1500, 1600), 0.5, 0.2], [c.r(2700, 2900), 0.3, 0.12]]); c.noise({ at, dur: 0.02, kind: 'hp', f: 2500, tau: 0.004, amp: g * 0.5 }); }),
  wood: step(0.26, (c, at, g) => { thud(c, at, g * 0.6, 100); c.modes(at, g * 0.5, [[c.r(180, 215), 1, 0.1], [c.r(430, 480), 0.7, 0.07], [c.r(900, 1000), 0.4, 0.04]]); c.noise({ at, dur: 0.03, f: 1300, tau: 0.006, amp: g * 0.7 }); }),
  flesh: step(0.26, (c, at, g) => { thud(c, at, g, 60); c.noise({ at, dur: 0.1, kind: 'lp', f: 480, tau: 0.025, amp: g * 1.4 }); }, c => c.noise({ at: 0.06, dur: 0.12, f: 1500, q: 0.6, amp: 0.13, rough: 80, env: u => 1 - u })),
  water: step(0.5, (c, at, g) => { thud(c, at, g * 0.4, 75); c.noise({ at, dur: 0.22, f: [900, 2600], q: 0.6, tau: 0.05, amp: g }); }, c => { for (let i = 0; i < 9; i++) { const at = c.r(0.04, 0.38), f = c.r(500, 1500); c.tone({ at, dur: 0.05, f: [f, f * 1.6], tau: 0.009, amp: 0.25 * c.rnd() }); } }),
};
const flap = (c: Clip, at: number, dur: number, amp: number, f = 900) => c.noise({ at, dur, f: [f * 1.5, f * 0.7], q: 0.5, amp, rough: 45, env: u => Math.sin(Math.PI * u ** 0.6) });

export const FOLEY: Record<string, Recipe> = {
  ...Object.fromEntries(Object.entries(STEPS).map(([k, r]) => [`step_${k}`, r])),
  /** The pages of the menus: a point of iron set down on stone, a leaf turned, and a blade laid flat. */
  page_move: { dur: 0.12, db: -37, takes: 3, make: c => { c.modes(0.001, 0.03, [[c.r(1500, 1700), 1, 0.02], [c.r(3400, 3700), 0.5, 0.012]]); c.noise({ dur: 0.02, f: [2600, 1400], q: 0.8, amp: 0.4, env: u => 1 - u }); } },
  page_turn: { dur: 0.32, db: -34, takes: 3, make: c => { flap(c, 0, 0.26, 1, c.r(1900, 2500)); flap(c, 0.07, 0.18, 0.6, 1200); } },
  page_take: { dur: 1.1, db: -24, takes: 2, make: c => { c.tone({ dur: 0.4, f: [92, 46], tau: 0.09, amp: 1 }); c.modes(0.002, 0.18, [[c.r(605, 625), 0.5, 0.5], [c.r(1480, 1520), 0.32, 0.34], [c.r(2710, 2790), 0.16, 0.2]]); } },
  cloth: { dur: 0.22, db: -42, takes: 5, make: c => { flap(c, 0, 0.2, 1, c.r(800, 1200)); } },
  cloak: { dur: 0.45, db: -33, takes: 3, make: c => { flap(c, 0, 0.4, 1, 700); flap(c, 0.12, 0.25, 0.8, 1300); c.tone({ at: 0.03, dur: 0.2, f: 75, amp: 0.25, env: u => Math.sin(Math.PI * u) }); } },
  /** Palm on stone, fingers finding the hold. */
  grab: { dur: 0.3, db: -29, takes: 5, make: c => { c.tone({ dur: 0.07, f: [210, 120], tau: 0.018, amp: 0.8 }); c.noise({ dur: 0.05, f: c.r(1000, 1500), q: 0.8, tau: 0.011, amp: 1.7 }); c.noise({ at: 0.05, dur: 0.14, f: [2400, 3600], q: 0.9, amp: 0.35, rough: 120, env: u => 1 - u }); c.grains({ at: 0.06, dur: 0.18, n: 10, f: [2000, 6000], tau: [0.001, 0.003], amp: 0.5, noisy: 1 }); } },
  jump: { dur: 0.32, db: -30, takes: 3, make: c => { c.noise({ dur: 0.08, f: [900, 2200], q: 0.7, tau: 0.02, amp: 1.2 }); c.tone({ dur: 0.08, f: [130, 80], tau: 0.02, amp: 0.8 }); flap(c, 0.05, 0.25, 0.6); } },
  leap: { dur: 0.6, db: -27, takes: 3, make: c => { c.noise({ dur: 0.09, f: [700, 2400], q: 0.7, tau: 0.022, amp: 1.3 }); c.tone({ dur: 0.1, f: [140, 70], tau: 0.028, amp: 1 }); c.noise({ at: 0.05, dur: 0.5, f: [350, 1100], q: 0.8, amp: 0.9, env: u => Math.sin(Math.PI * u) ** 1.5 }); flap(c, 0.08, 0.45, 0.7, 800); } },
  vault: { dur: 0.42, db: -28, takes: 3, make: c => { c.tone({ dur: 0.08, f: [190, 110], tau: 0.02, amp: 0.9 }); c.noise({ dur: 0.05, f: 1300, q: 0.8, tau: 0.012, amp: 1.5 }); flap(c, 0.05, 0.33, 0.9, 850); c.noise({ at: 0.09, dur: 0.16, f: [1800, 2900], q: 0.9, amp: 0.3, rough: 100, env: u => 1 - u }); } },
  mantle: { dur: 0.6, db: -29, takes: 3, make: c => { c.noise({ dur: 0.05, f: 1200, q: 0.8, tau: 0.012, amp: 1.3 }); c.tone({ dur: 0.07, f: [180, 110], tau: 0.02, amp: 0.7 }); c.noise({ at: 0.08, dur: 0.35, f: [1200, 2300], q: 0.7, amp: 0.55, rough: 70, env: u => Math.sin(Math.PI * u) }); c.tone({ at: 0.42, dur: 0.09, f: [120, 80], tau: 0.022, amp: 0.7 }); c.noise({ at: 0.42, dur: 0.05, f: 900, tau: 0.012, amp: 0.8 }); flap(c, 0.2, 0.3, 0.5); } },
  dodge: { dur: 0.42, db: -26, takes: 3, make: c => { c.noise({ dur: 0.3, f: [500, 1700], q: 1, amp: 1.1, env: u => Math.sin(Math.PI * u ** 0.7) ** 1.4 }); flap(c, 0.02, 0.34, 0.9, 900); c.noise({ at: 0.24, dur: 0.14, f: [2200, 1200], q: 0.7, amp: 0.4, env: u => 1 - u }); } },
  /** Three weights of landing, blended by impact speed. */
  land_soft: { dur: 0.3, db: -28, takes: 4, make: c => { c.tone({ dur: 0.12, f: [120, 65], tau: 0.03, amp: 1 }); c.noise({ dur: 0.08, f: 900, q: 0.6, tau: 0.018, amp: 1.2 }); flap(c, 0.02, 0.2, 0.35); } },
  land_hard: { dur: 0.6, db: -20, takes: 3, make: c => { c.tone({ dur: 0.3, f: [140, 50], tau: 0.055, amp: 1.2 }); c.noise({ dur: 0.18, kind: 'lp', f: [2200, 450], tau: 0.035, amp: 1.8 }); c.tone({ at: 0.09, dur: 0.12, f: [110, 60], tau: 0.03, amp: 0.7 }); c.noise({ at: 0.09, dur: 0.1, f: 1100, tau: 0.02, amp: 0.7 }); flap(c, 0.03, 0.4, 0.5, 700); c.grains({ at: 0.04, dur: 0.4, n: 22, f: [1500, 5000], tau: [0.001, 0.004], amp: 0.6, env: u => (1 - u) ** 2, noisy: 1 }); } },
  land_crush: { dur: 1.1, db: -14, takes: 2, make: c => { c.tone({ dur: 0.8, f: [130, 34], tau: 0.12, amp: 1.4, curve: 0.5 }); c.noise({ dur: 0.4, kind: 'lp', f: [3000, 320], tau: 0.075, amp: 1.7 }); c.grains({ dur: 0.06, n: 26, f: [300, 1700], tau: [0.004, 0.012], amp: 1.6 }); c.drive(2.2); c.grains({ at: 0.08, dur: 0.8, n: 40, f: [900, 4500], tau: [0.001, 0.006], amp: 0.22, env: u => (1 - u) ** 2, noisy: 1 }); } },
};
