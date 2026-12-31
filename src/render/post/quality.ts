import { launch } from '../../launch.ts';

export type Quality = 'low' | 'medium' | 'high';
export interface PostSettings {
  /** Scene resolution relative to the canvas. */
  scale: number;
  /** Ambient occlusion taps per pixel, at half resolution. 0 turns it off. */
  ao: number;
  /** Second, crossing set of engraved lines in the deepest shade. */
  cross: boolean;
  /** Lit edge along the near side of silhouettes, so ledges part from the dark behind them. */
  contour: boolean;
  bloomScale: number;
  /** Steps of the short walk that finds shadow where things touch. 0 turns it off. */
  contact: number;
  /** The lens in play: streaks from the camera's and the bodies' own speed, and a soft distance. */
  lens: boolean;
  /** Steps through the air for shafts of light, per quarter-resolution pixel. 0 turns them off. */
  shafts: number;
  /** Steps through the mist on the ground, per pixel. 0 turns it off. */
  mist: number;
}
export const SETTINGS: Record<Quality, PostSettings> = {
  low: { scale: 0.8, ao: 0, cross: false, contour: true, bloomScale: 0.25, contact: 0, lens: false, shafts: 0, mist: 4 },
  medium: { scale: 1, ao: 8, cross: true, contour: true, bloomScale: 0.4, contact: 6, lens: true, shafts: 12, mist: 6 },
  high: { scale: 1, ao: 16, cross: true, contour: true, bloomScale: 0.5, contact: 10, lens: true, shafts: 20, mist: 9 },
};
const KEY = 'inferno.quality', known = (q: string | null): q is Quality => q === 'low' || q === 'medium' || q === 'high';
/** `?quality=` wins, then the saved choice, then medium. Safe without a DOM. */
export function readQuality(): Quality {
  const q = launch.query.get('quality');
  if (known(q)) return q;
  if (typeof location === 'undefined') return 'medium';
  try { const s = localStorage.getItem(KEY); if (known(s)) return s; } catch { /* no DOM, or private mode */ }
  return 'medium';
}
export function saveQuality(q: Quality) { try { localStorage.setItem(KEY, q); } catch { /* private mode */ } }
