import type { Enemy, Sim } from '../../sim/sim.ts';
import { BREED } from '../../sim/breeds/moves.ts';
import type { Act } from './takes.ts';

/** How those look whom the wind has. The clip gives the limbs; the way gives the whole body its lie in the air. */
export const AIR_ACTS: Record<string, Act> = {
  // Carried: on his front, everything trailing, as the storm's own dead are.
  'air/ride': { takes: [{ at: 0, clip: 'shade/fall', map: [[0, 0.1], [3, 3.1]], span: 0.28, loose: true }], go: [[0, 0, 0, 0, 0, -58, -8], [1.5, 0, 0, 0.12, 0, -74, 10], [3, 0, 0, 0, 0, -60, -6]] },
  'air/swoop': { takes: [{ at: 0, clip: 'umbra/lunge', map: [[0, 0.35], [0.5, 0.92], [1.02, 1.2], [1.2, 1.42], [1.62, 1.75]], span: 0.16, loose: true }], go: [[0, 0, 0, 0, 0, -40], [0.24, 0, 0, 0.15, 0, 14], [0.5, 0, 0, 0.1, 0, 2], [0.68, 0, 0, 0, 0, -86], [1.02, 0, 0, 0.1, 0, -66], [1.24, 0, 0, 0, 0, -30, 24], [1.62, 0, 0, 0, 0, -62, 6]] },
  'air/missile': { takes: [{ at: 0, clip: 'umbra/launch', map: [[0, 0.2], [0.2, 0.42], [0.6, 0.55]], rate: 0.3, span: 0.06, loose: true }], go: [[0, 0, 0, 0, 0, 70], [0.2, 40, 0, 0, 0, -60, 40], [0.6, 80, 0, 0, 0, -330, 20], [1.02, 90, 0, 0, 0, -480]] },
  // A Harpy: along the wind with her feet drawn up behind; upright against it; feet out before her; and over him, holding.
  'air/soar': { takes: [{ at: 0, clip: 'shade/fall', map: [[0, 0.1], [3, 1.2]], span: 0.3, loose: true, legs: [[0, -0.12, -0.72, 0.34, 0.12, -0.76, 0.28], [3, -0.12, -0.76, 0.28, 0.12, -0.72, 0.34]] }], go: [[0, 0, 0, 0, 0, 24, -7], [1.5, 0, 0, 0.1, 0, 17, 8], [3, 0, 0, 0, 0, 24, -6]] },
  'air/rake': { takes: [{ at: 0, clip: 'shade/fall', map: [[0, 0.1], [1.58, 0.6]], span: 0.18, loose: true, legs: [[0, -0.13, -0.7, 0.2, 0.13, -0.7, 0.2], [0.4, -0.15, -0.4, -0.2, 0.15, -0.44, -0.16], [0.7, -0.14, -0.5, 0, 0.14, -0.5, 0], [0.92, -0.17, -0.62, -0.62, 0.17, -0.56, -0.66], [1.08, -0.16, -0.8, -0.2, 0.16, -0.76, -0.3], [1.58, -0.12, -0.72, 0.3, 0.12, -0.74, 0.28]] }], go: [[0, 0, 0, 0, 0, 28], [0.4, 0, 0, 0.12, 0, 52], [0.66, 0, 0, 0, 0, 6], [0.94, 0, 0, 0.1, 0, 56], [1.14, 0, 0, 0, 0, 36], [1.58, 0, 0, 0, 0, 28]] },
  'air/snatch': { takes: [{ at: 0, clip: 'shade/fall', map: [[0, 0.1], [1.9, 0.7]], span: 0.2, loose: true, legs: [[0, -0.13, -0.7, 0.2, 0.13, -0.7, 0.2], [0.5, -0.18, -0.45, -0.3, 0.18, -0.45, -0.3], [1.16, -0.2, -0.86, -0.4, 0.2, -0.86, -0.4], [1.9, -0.14, -0.74, 0.1, 0.14, -0.74, 0.1]] }], go: [[0, 0, 0, 0, 0, 28], [0.5, 0, 0, 0.2, 0, 54], [0.8, 0, 0, 0, 0, 12], [1.16, 0, 0, 0, 0, 44], [1.9, 0, 0, 0, 0, 26]] },
  'air/bear': { takes: [{ at: 0, clip: 'shade/fall', map: [[0, 0.1], [2, 0.7]], span: 0.2, loose: true, legs: [[0, -0.17, -0.96, 0, 0.17, -0.96, 0], [2, -0.17, -0.96, 0, 0.17, -0.96, 0]] }], go: [[0, 0, 0, 0.42, -0.34, 22, -4], [1, 0, 0, 0.47, -0.34, 16, 5], [2, 0, 0, 0.42, -0.34, 22, -4]] },
  'air/limp': { takes: [{ at: 0, clip: 'shade/writhe', map: [[0, 0.3]], rate: 1.2, span: 0.2, loose: true, legs: [[0, -0.17, -0.96, 0, 0.17, -0.96, 0], [2, -0.17, -0.96, 0, 0.17, -0.96, 0]] }], go: [[0, 0, 0, 0.42, -0.34, 18], [0.5, 0, 0, 0.42, -0.3, -2, 20], [1.2, 0, 0, 0.42, -0.3, 6, -16], [2, 0, 0, 0.42, -0.3, 0, 13]] },
  'air/grip': { takes: [{ at: 0, clip: 'shade/writhe', map: [[0, 0.4]], rate: 1.6, span: 0.2, loose: true }], go: [[0, 0, 0, 0, 0, -50], [0.4, 90, 0, 0, 0, 84], [1.2, 90, 0, 0, 0, 96]] },
  // The two hold each other at arm's length and lean out against their own turning.
  'air/clasp': { takes: [{ at: 0, clip: 'umbra/lunge', map: [[0, 1.16], [2.4, 1.3]], span: 0.3, loose: true }], go: [[0, 0, 0, 0, 0, 20, -10], [1.2, 0, 0, 0.1, 0, 32, 8], [2.4, 0, 0, 0, 0, 20, -10]] },
  'air/whirl': { takes: [{ at: 0, clip: 'umbra/lunge', map: [[0, 1.16], [2.5, 1.32]], span: 0.2, loose: true }], go: [[0, 0, 0, 0, 0, 24], [0.6, 0, 0, 0.1, 0, 6], [1.1, 0, 0, 0.1, 0, 58], [1.6, 0, 0, 0, 0, 30], [2.5, 0, 0, 0, 0, 14]] },
};
/** Those who keep to the ground: out over the edge of a tomb on his hands, and teeth first at a run. */
export const MAD_ACTS: Record<string, Act> = {
  'tomb/climb': { takes: [{ at: 0, clip: 'umbra/getup', map: [[0, 0.25], [1.2, 1.05], [1.9, 1.7]], span: 0.1 }], go: [[0, 0, 0, 0, 0, -34], [0.7, 0, 0, 0, 0, -46, 6], [1.2, 0, 0, 0, 0, -30, -4], [1.6, 0, 0, 0, 0, -8], [1.9, 0, 0, 0, 0, 0]] },
  'umbra/maul': { takes: [{ at: 0, clip: 'fiend/leap', map: [[0, 0], [0.72, 0.5], [1.35, 1]], span: 0.14 }], go: [[0, 0, 0, 0, 0, -14], [0.5, 0, 0, 0, 0, -24], [0.76, 0, 0, 0, 0, -38], [1.0, 0, 0, 0, 0, -20], [1.35, 0, 0, 0, 0, -10]] },
};
/** How much of him there is to see through, 0 whole and 1 gone: a false Myrrha to the sight, and an Entombed who burns away and is burnt together again. */
export function thinOf(s: Sim, e: Enemy): number {
  if (e.spawn.breed === 'myrrha') return s.sensing && s.breeds.mad.false(e) ? 0.62 : 0;
  if (e.spawn.breed === 'thief') { const g = s.breeds.thieves.of(e); return g.mode === 'melt' ? 1 - Math.max(0, g.t / BREED.thief.melts - 0.45) / 0.55 : 0; }
  if (e.spawn.breed !== 'entombed') return 0; const g = s.breeds.tombs.of(e); if (!g) return 0;
  return g.mode === 'ash' ? Math.min(1, Math.max(0, (g.t - 0.5) / (BREED.entombed.ash - 0.7))) : g.mode === 'climb' ? Math.max(0, 0.7 - g.t * 1.1) : 0;
}
/** There and back again. */
const swing = (t: number, d: number) => { const u = t % (2 * d); return u < d ? u : 2 * d - u; };
/** What the body of one in the air is doing: a cue's name and second. */
export function air(e: Enemy, secs: number, lead: Enemy['act'] = e.act): { id: string; t: number; dur: number } | null {
  const w = e.wing; if (!w?.up) return null; const seed = w.foot * 5;
  if (e.spawn.breed === 'clasped') return lead?.id === 'whirl' ? { id: 'air/whirl', t: lead.t, dur: 2.5 } : { id: 'air/clasp', t: swing(secs + seed, 2.4), dur: 2.4 };
  if (e.spawn.breed === 'harpy') return e.act ? { id: `air/${e.act.id}`, t: e.act.t, dur: e.act.id === 'rake' ? 1.58 : 1.9 } : w.mode === 'bear' ? { id: w.limp ? 'air/limp' : 'air/bear', t: swing(w.t, 2), dur: 2 } : { id: 'air/soar', t: swing(secs + seed, 3), dur: 3 };
  if (e.spawn.breed === 'neutral' && !e.act) return { id: 'air/soar', t: swing(secs + seed, 3), dur: 3 };
  if (e.act?.id === 'gaff' || e.act?.id === 'pincer' || e.act?.id === 'stoop' || e.act?.id === 'help') { const d = e.act.id === 'gaff' ? 1.7 : 1.9; return { id: 'air/swoop', t: e.act.t * 1.62 / d, dur: 1.62 }; } if (e.act?.id === 'swoop') return { id: 'air/swoop', t: e.act.t, dur: 1.62 }; if (e.act?.id === 'missile') return { id: 'air/missile', t: e.act.t, dur: 1.02 };
  return w.mode === 'grip' ? { id: 'air/grip', t: w.t, dur: 1.2 } : { id: 'air/ride', t: swing(secs + seed, 3), dur: 3 };
}
