import { ORDER } from '../levels/index.ts';
export type TextSize = 's' | 'm' | 'l' | 'xl';
/** What the interface itself remembers. Controls, camera and picture quality keep their own settings. */
export interface Prefs { volume: number; text: TextSize; plate: boolean; hud: 'fade' | 'always'; reached: number; finished: boolean }
const KEY = 'inferno.ui', DEFAULT: Prefs = { volume: 0.8, text: 'm', plate: false, hud: 'fade', reached: -1, finished: false };
/** Rebuild from untrusted text; anything wrong falls back. */
export function parsePrefs(text: string | null): Prefs {
  let o: Partial<Record<keyof Prefs, unknown>> = {}; try { const x: unknown = JSON.parse(text ?? '{}'); if (x && typeof x === 'object') o = x; } catch { /* corrupt */ }
  const num = (v: unknown, d: number, a: number, b: number) => typeof v === 'number' && Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : d;
  return { volume: num(o.volume, DEFAULT.volume, 0, 1), text: o.text === 's' || o.text === 'l' || o.text === 'xl' ? o.text : 'm', plate: o.plate === true, hud: o.hud === 'always' ? 'always' : 'fade', reached: Math.round(num(o.reached, -1, -1, ORDER.length - 1)), finished: o.finished === true };
}
export const loadPrefs = (): Prefs => { try { return parsePrefs(localStorage.getItem(KEY)); } catch { return { ...DEFAULT }; } };
export const savePrefs = (p: Prefs) => { try { localStorage.setItem(KEY, JSON.stringify(p)); } catch { /* private mode: lasts for this visit */ } };
