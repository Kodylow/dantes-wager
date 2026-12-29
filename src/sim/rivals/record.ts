/** What is remembered of one man between his meetings with Dante. It is plain data, so the game can keep it from one level, and one evening, to the next.
 *  A record changes only by what Dante and that same man did to each other. Nothing in here is ever written because of what happened to anybody else: see docs/RIVALS.md. */

/** What was taken from him when he last fell. He comes back without it, and fights with the lack. */
export type Cut = 'head' | 'armL' | 'armR' | 'leg' | 'half' | 'whole';
/** What he died of besides the blade. He comes back full of it. */
export type Brand = 'fire' | 'ice' | 'water' | 'earth' | 'wind';
/** What body he has. It is what he was when he first fell, and it never changes: it is no rank. */
export type Kind = 'umbra' | 'brute' | 'hound' | 'archer';
export const KINDS: readonly Kind[] = ['umbra', 'brute', 'hound', 'archer'];
export type Ending = 'abroad' | 'spared' | 'quit' | 'ended';
export interface Deed { /** Level it happened in. */ at: string; what: 'slew' | 'slain' | 'spared' | 'saved' | 'ended'; /** The wound, where there was one, and the blow. */ cut?: Cut; brand?: Brand | null; move?: string }
export interface Rival {
  id: string; kind: Kind; /** Which of the names is his. */ name: number; /** Tells his body and voice from the others'. */ seed: number;
  state: Ending; cut: Cut; brand: Brand | null;
  /** Times he has died by Dante's hand, times Dante has died by his, and times they have met since the first. */
  deaths: number; wins: number; met: number;
  /** Blows that have bitten him, in meetings that are over: the past, which is all he can see by. */
  past: Record<string, number>;
  /** How he last died, for the finisher that will not work twice. */
  last: string; deeds: Deed[];
  /** Said already, so that he does not repeat himself. */ said: string[];
}
export const born = (n: number, name: number, seed: number, kind: Kind = 'umbra'): Rival => ({ id: `rival${n}`, kind, name, seed, state: 'abroad', cut: 'whole', brand: null, deaths: 0, wins: 0, met: 0, past: {}, last: '', deeds: [], said: [] });

const CUTS: Cut[] = ['head', 'armL', 'armR', 'leg', 'half', 'whole'], BRANDS = ['fire', 'ice', 'water', 'earth', 'wind'], STATES = ['abroad', 'spared', 'quit', 'ended'];
/** What was kept, if it is still sound. A page can be handed anything: whatever is not a record is left out. */
export function recall(raw: unknown, names: number): Rival[] {
  if (!Array.isArray(raw)) return []; const out: Rival[] = [], num = (v: unknown) => typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.floor(v) : 0, str = (v: unknown) => typeof v === 'string' ? v.slice(0, 80) : '';
  for (const r of raw.slice(0, 24) as Partial<Rival>[]) {
    if (!r || typeof r !== 'object' || typeof r.id !== 'string' || !CUTS.includes(r.cut!) || !STATES.includes(r.state!) || out.some(o => o.id === r.id)) continue; const past: Record<string, number> = {}; for (const [k, v] of Object.entries(r.past ?? {}).slice(0, 40)) if (num(v)) past[k.slice(0, 24)] = Math.min(99, num(v));
    out.push({ id: str(r.id), /* Those kept from before there were others were all fiends. */ kind: KINDS.includes(r.kind!) ? r.kind! : 'umbra', name: num(r.name) % names, seed: num(r.seed), state: r.state!, cut: r.cut!, brand: BRANDS.includes(r.brand!) ? r.brand! : null, deaths: num(r.deaths), wins: num(r.wins), met: num(r.met), past, last: str(r.last), deeds: (Array.isArray(r.deeds) ? r.deeds : []).filter(d => d && typeof d === 'object').slice(-12), said: (Array.isArray(r.said) ? r.said : []).map(str).slice(-20) });
  }
  return out;
}
