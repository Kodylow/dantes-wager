import { TEN, type SpecialId } from '../sim/warrior/specials.ts';
import { listening, type Listening } from '../audio/listening.ts';
import { ORDER } from '../levels/index.ts';
export type TextSize = 's' | 'm' | 'l' | 'xl';
/** What the interface itself remembers. Controls, camera and picture quality keep their own settings. */
export interface Prefs { mix?: Listening; warnings?: 'always' | 'quiet'; airKeys?: boolean; volume: number; text: TextSize; plate: boolean; /** Whether a scene is followed by a line on what it was about. */ glosses: boolean; hud: 'fade' | 'always'; /** The small map: with the way marked, without, or none. Whether it turns with the view. */ map: 'way' | 'map' | 'off'; turns: boolean; /** Whether he is told how to do things and how to get on, and what he need not be told again. */ hints: boolean; known: string[]; /** What he has put on his four keys. */ slots: (SpecialId | null)[]; /** Help: the share of each wound felt, how fast a fight runs, how wide his hand looks for a mark. */ hurt: number; pace: number; aim: number; reached: number; finished: boolean }
const KEY = 'inferno.ui', DEFAULT: Prefs = { volume: 0.8, text: 'm', plate: false, glosses: true, hud: 'fade', map: 'way', turns: true, hints: true, known: [], slots: [], hurt: 1, pace: 1, aim: 1, reached: -1, finished: false };
/** Rebuild from untrusted text; anything wrong falls back. */
export function parsePrefs(text: string | null): Prefs {
  let o: Partial<Record<keyof Prefs, unknown>> = {}; try { const x: unknown = JSON.parse(text ?? '{}'); if (x && typeof x === 'object') o = x; } catch { /* corrupt */ }
  const num = (v: unknown, d: number, a: number, b: number) => typeof v === 'number' && Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : d;
  return { ...(o.mix && typeof o.mix === 'object' ? { mix: listening(o.mix) } : {}), ...(o.warnings === 'always' || o.warnings === 'quiet' ? { warnings: o.warnings } : {}),
    ...(o.airKeys === true ? { airKeys: true } : {}), volume: num(o.volume, DEFAULT.volume, 0, 1), text: o.text === 's' || o.text === 'l' || o.text === 'xl' ? o.text : 'm', plate: o.plate === true, glosses: o.glosses !== false, hud: o.hud === 'always' ? 'always' : 'fade', map: o.map === 'map' || o.map === 'off' ? o.map : 'way', turns: o.turns !== false, hints: o.hints !== false, known: Array.isArray(o.known) ? o.known.filter((x): x is string => typeof x === 'string').slice(0, 80) : [], slots: Array.isArray(o.slots) ? o.slots.slice(0, 4).map(x => (TEN as string[]).includes(x as string) ? x as SpecialId : null) : [], hurt: num(o.hurt, 1, 0.25, 1.5), pace: num(o.pace, 1, 0.6, 1), aim: num(o.aim, 1, 0, 2), reached: Math.round(num(o.reached, -1, -1, ORDER.length - 1)), finished: o.finished === true };
}
export const loadPrefs = (): Prefs => { try { return parsePrefs(localStorage.getItem(KEY)); } catch { return parsePrefs(null); } };
export const savePrefs = (p: Prefs) => { try { localStorage.setItem(KEY, JSON.stringify(p)); } catch { /* private mode: lasts for this visit */ } };
