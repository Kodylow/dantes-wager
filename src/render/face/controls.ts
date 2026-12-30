import type { Mood, Pose } from '../../story/types.ts';

/** The controls of a living face, in the order tools/assets/face.py writes them and tools/voice/lips.py records them. 1 is all the way; L is the figure's own left. */
export const CONTROLS = ['jaw', 'close', 'funnel', 'pucker', 'smileL', 'smileR', 'frownL', 'frownR', 'dimple', 'stretch', 'rollLow', 'rollUp', 'shrugLow', 'shrugUp', 'press', 'lowerDown', 'upperUpL', 'upperUpR', 'noseL', 'noseR', 'browDownL', 'browDownR', 'browIn', 'browOutL', 'browOutR', 'blinkL', 'blinkR', 'wide', 'squint', 'cheek', 'lookUp', 'lookDown', 'suck', 'tongueUp'] as const;
export type Control = typeof CONTROLS[number];
export const C = Object.fromEntries(CONTROLS.map((n, i) => [n, i])) as Record<Control, number>;
/** What speech moves. All the rest is acting. */
export const LIPS: readonly Control[] = ['jaw', 'close', 'funnel', 'pucker', 'smileL', 'smileR', 'frownL', 'frownR', 'dimple', 'stretch', 'rollLow', 'rollUp', 'shrugLow', 'shrugUp', 'press', 'lowerDown', 'upperUpL', 'upperUpR', 'tongueUp'];
/** How each mood looks when nothing else is going on. */
export const MOODS: Record<Mood, Partial<Record<Control, number>>> = {
  calm: { browDownL: -0.12, browDownR: -0.08 },
  fear: { browIn: 0.62, browOutL: 0.3, browOutR: 0.22, browDownL: 0.1, browDownR: 0.14, wide: 0.6, stretch: 0.2, jaw: 0.07, frownL: 0.12, frownR: 0.16, suck: 0.35 },
  grief: { browIn: 0.72, browDownL: 0.28, browDownR: 0.22, squint: 0.35, cheek: 0.2, frownL: 0.42, frownR: 0.34, shrugLow: 0.32, blinkL: 0.12, blinkR: 0.12 },
  wrath: { browDownL: 0.85, browDownR: 0.74, noseL: 0.42, noseR: 0.3, squint: 0.5, upperUpL: 0.24, upperUpR: 0.12, press: 0.3, suck: 0.3 },
  awe: { browIn: 0.4, browOutL: 0.36, browOutR: 0.3, browDownL: -0.15, browDownR: -0.15, wide: 0.42, jaw: 0.09 },
  scorn: { browDownL: 0.4, browDownR: 0.2, browOutR: 0.3, noseL: 0.25, upperUpL: 0.3, dimple: 0.2, squint: 0.35, frownR: 0.15 },
  pain: { browDownL: 0.7, browDownR: 0.62, browIn: 0.35, blinkL: 0.45, blinkR: 0.52, squint: 0.7, cheek: 0.6, stretch: 0.5, noseL: 0.4, noseR: 0.35, upperUpL: 0.35, upperUpR: 0.3, jaw: 0.1, lowerDown: 0.35 },
  tender: { browIn: 0.22, browDownL: -0.2, browDownR: -0.2, smileL: 0.13, smileR: 0.1, squint: 0.15, cheek: 0.12 },
  /* Tears without a pout: it is in the brows and the lids. */ sorrow: { browIn: 0.55, browDownL: 0.06, browDownR: 0.04, squint: 0.3, cheek: 0.14, frownL: 0.1, frownR: 0.07, blinkL: 0.12, blinkR: 0.12 },
  love: { blinkL: 0.12, blinkR: 0.12, browIn: 0.16, browDownL: -0.18, browDownR: -0.2, browOutL: 0.08, browOutR: 0.06, smileL: 0.36, smileR: 0.32, squint: 0.14, cheek: 0.26 },
};
/** The mood that goes with how he stands, where a scene does not say. */
export const moodOf = (p: Pose): Mood => ({ beg: 'fear', weep: 'grief', level: 'wrath', crawl: 'pain', wake: 'pain', embrace: 'tender', hands: 'fear', sink: 'fear', kneel: 'grief' } as Partial<Record<Pose, Mood>>)[p] ?? 'calm';
