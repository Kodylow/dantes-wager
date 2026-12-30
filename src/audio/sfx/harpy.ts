import { layers, type Layer } from './blows.ts';

/** The Harpies, who have "necks and faces human, and feet with claws", and "make laments upon the wondrous trees" (13.13-15). A woman's cry and a sea bird's are begun together, both slowed, so that neither can be told from the other. */
export const HARPY: Record<string, (rnd: () => number) => Layer[]> = {
  /** She stoops: it rises as she comes. */
  dive: r => layers(r, add => { add('v_gull', -4, { rate: 0.72, slide: 1.25, wet: 1.8 }); add('v_shriek', -9, { rate: 0.7, slide: 1.2, wet: 2 }); add('t_swish', -4, { at: 0.12, rate: 0.5 }); }),
  /** She has him, and says so for a long time. */
  seized: r => layers(r, add => { add('v_shriek', -1, { rate: 0.74, slide: 0.92, wet: 2 }); add('v_gull', -4, { at: 0.03, rate: 0.62, slide: 1.08, wet: 1.8 }); add('v_gull', -9, { at: 0.7, rate: 0.55, slide: 0.8, wet: 2.4 }); add('t_leather', -5, { rate: 0.7 }); add('t_rip', -10, { at: 0.02, rate: 1.1 }); }),
  cut: r => layers(r, add => { add('v_gullcut', -2, { rate: 0.8, wet: 1.4 }); add('v_moan', -5, { at: 0.02, rate: 0.86, wet: 1.2 }); }),
  /** Beaten off, more angry than hurt. */
  driven: r => layers(r, add => { add('v_gullcut', -4, { rate: 0.7, slide: 1.12, wet: 1.6 }); add('v_moan', -8, { rate: 0.75, wet: 1.4 }); add('t_leather', -8, { at: 0.08, rate: 0.6 }); }),
  /** The wing goes, and the cry goes with it: what is left as she falls is only the woman. */
  broken: r => layers(r, add => { add('t_snap', -2, { rate: 0.8 }); add('v_shriek', -2, { at: 0.04, rate: 0.8, slide: 0.62, wet: 2.2 }); add('v_gullcut', -5, { at: 0.04, rate: 0.6, slide: 0.7, wet: 1.8 }); add('v_moan', -8, { at: 0.95, rate: 0.72, slide: 0.8, wet: 2.8 }); }),
  /** She lets him go, and laughs, or weeps. */
  dropped: r => layers(r, add => { add('v_gull', -5, { rate: 0.66, slide: 0.85, wet: 2.2 }); add('v_moan', -10, { at: 0.3, rate: 0.9, wet: 2.2 }); add('t_swish', -5, { rate: 0.6 }); }),
};
