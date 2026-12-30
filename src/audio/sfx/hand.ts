import { VOICES } from '../../sim/warrior/canto.ts';
import type { Sim } from '../../sim/sim.ts';
import type { Element, Status } from '../../sim/combat/elements.ts';
import type { MatterEvent } from '../../sim/elements/matter.ts';
import type { SimEvent } from '../../sim/types.ts';
import type { DoomKind, DoomPhase } from '../../sim/arsenal/doom.ts';
import { cry, layers, roar, type Layer } from './blows.ts';
import type { Mixer, PlayOpt } from './mixer.ts';

const R = Math.random;
/** What can be heard of a piece of the world: taken up, kept, let go, come down, broken on something, driven into a body. */
export type Deed = 'take' | 'keep' | 'throw' | 'land' | 'burst' | 'hit';
export type Stuff = Element | 'steam' | 'arrow' | 'foe';

/** One element doing one thing. `size` is in measures: a splinter is 0.2, a handful 1, all he can hold 3. More of it is lower and longer as well as louder. */
export function touch(kind: Stuff, deed: Deed, size: number, rnd: () => number): Layer[] {
  const k = Math.min(1, Math.max(0, size / 3)), q = 1.12 - 0.34 * k, g = -9 + 9 * Math.sqrt(k), out = deed === 'burst' || deed === 'hit';
  return layers(rnd, put => {
    const add = (n: string, db: number, o: Partial<Layer> = {}) => put(n, db + g, { ...o, rate: (o.rate ?? 1) * q });
    if (out && k > 0.25) put(k > 0.6 ? 'b_vast' : 'b_deep', -8 + 8 * k);
    switch (kind) {
      case 'fire':
        if (deed === 'take') { add('t_fire', -1, { rate: 1.1 }); add('t_swish', -8, { rate: 0.5 }); } else if (deed === 'keep') add('t_fire', -9, { rate: 0.8 }); else if (deed === 'throw') { add('t_blaze', 0, { rate: 1.15 }); add('t_swish', -5, { rate: 0.45 }); }
        else if (deed === 'land') add('t_fire', -6, { rate: 0.9 }); else { add('t_blaze', -2, { rate: 1.02 }); add('t_fire', -4); add('t_punch', -7, { rate: 0.7 }); } break;
      case 'water':
        if (deed === 'take') { add('t_drip', -2, { rate: 0.8 }); add('t_water', -8, { rate: 0.7, dull: 2400 }); } else if (deed === 'keep') add('t_drip', -9, { rate: 0.75 }); else if (deed === 'throw') { add('t_water', -4, { rate: 1.1 }); add('t_swish', -5, { rate: 0.6 }); }
        else if (deed === 'land') add('t_water', -5, { rate: 0.9 }); else { add('t_water', 1, { rate: 0.8 }); add('t_water', -3, { at: 0.03, rate: 1.15 }); add('t_flesh', -7, { rate: 0.8 }); } break;
      case 'ice':
        if (deed === 'take') { add('t_freeze', -4); add('t_ice', -11, { rate: 1.4 }); } else if (deed === 'keep') add('t_ice', -19, { rate: 1.7 }); else if (deed === 'throw') { add('t_swish', -1, { rate: 0.7 }); add('t_freeze', -7, { rate: 1.3 }); }
        else if (deed === 'land') { add('t_ice', -5, { rate: 1.2 }); add('t_stone', -8, { rate: 1.3 }); } else { add('t_ice', 0, { rate: 0.85 }); add('t_ice', -5, { at: 0.02, rate: 1.25 }); add('t_rocks', -8, { rate: 1.3 }); } break;
      case 'earth':
        if (deed === 'take') { add('t_rubble', -5, { rate: 1.2 }); add('t_rocks', -5); } else if (deed === 'keep') add('t_rocks', -17, { rate: 0.8, dull: 2600 }); else if (deed === 'throw') { add('t_swish', -2, { rate: 0.4 }); add('t_rocks', -10, { rate: 1.1 }); }
        else if (deed === 'land') { add('t_stone', -2, { rate: 0.7 }); add('t_rocks', -7, { at: 0.03 }); put(k > 0.5 ? 'b_deep' : 'b_low', -9 + 6 * k); } else { add('t_rocks', 1, { rate: 0.75 }); add('t_stone', 0, { rate: 0.7 }); add('t_rubble', -7, { at: 0.03 }); add('t_punch', -3, { rate: 0.65 }); } break;
      case 'wind': add('gust', deed === 'keep' ? -8 : -2, { rate: 1.2 }); if (deed !== 'keep') { add('t_swish', -2, { rate: 0.4 }); add('b_deep', -11); } break;
      case 'light': add('verb_on', 0, { rate: 0.98, wet: 1.6 }); if (deed !== 'keep') { add('t_ring', -10, { rate: 1.3, wet: 2 }); add('release', -6); } break;
      case 'dark': add('t_steam', -12, { rate: 0.4, dull: 1500 }); if (deed !== 'keep') { add('t_die', 0); add('b_deep', -5); } break;
      case 'steam': add('t_steam', -6, { rate: 0.9 }); break;
      case 'arrow': add('t_swish', -3, { rate: 1.3 }); add('t_block', deed === 'take' ? 0 : -10, { rate: 1.3 }); if (deed === 'take') add('t_leather', -5); break;
      case 'foe': add('t_leather', -3, { rate: 0.8 }); add('t_swish', -5, { rate: 0.5 }); if (deed === 'take') add('t_flesh', -7, { rate: 0.8 }); break;
    }
  }).flatMap(l => l.n === 't_die' ? [{ ...l, n: 'v_die', db: l.db - 13, rate: 0.42, dull: 1400, wet: 2 }] : [l]);
}
/** Two things meet, and there is a third. */
export function meet(a: string, b: string, size: number, rnd: () => number): Layer[] {
  const k = Math.min(1, size / 3), g = -6 + 6 * Math.sqrt(k), has = (x: string) => a === x || b === x;
  return layers(rnd, put => {
    if (has('water') && has('fire')) { put('t_steam', g + 2, { rate: 0.85 }); put('t_water', g - 6, { rate: 1.1 }); put('t_fire', g - 8, { rate: 1.3 }); }
    else if (has('fire') && has('ice')) { put('t_steam', g - 3, { rate: 1.1 }); put('t_ice', g - 5); put('t_drip', g - 3); }
    else if (has('water') && has('ice')) { put('t_freeze', g + 1); put('t_ice', g - 9, { at: 0.12, rate: 1.4 }); }
    else if (has('earth') && has('water')) { put('t_water', g - 2, { rate: 0.7 }); put('t_stone', g - 9, { rate: 0.6, dull: 900 }); put('t_drip', g - 5, { at: 0.15, rate: 0.7 }); }
    else if (has('earth')) { put('t_stone', g - 2, { rate: 0.7 }); put('t_fire', g - 9, { rate: 0.7, dull: 1800 }); }
    else if (has('wind')) { put('gust', g, { rate: 1.1 }); if (has('fire')) put('t_blaze', g, { rate: 1.05 }); }
  });
}
/** Something takes hold of a body, or lets go of it. */
export const beset = (kind: Status, on: boolean, rnd: () => number): Layer[] => layers(rnd, put => {
  if (!on) { if (kind === 'burning') put('t_steam', -14, { rate: 1.3 }); if (kind === 'frozen') put('t_ice', -8, { rate: 1.3 }); return; }
  if (kind === 'burning') put('t_fire', -5); else if (kind === 'chilled') put('t_freeze', -14, { rate: 1.3 }); else if (kind === 'frozen') { put('t_freeze', 0, { rate: 0.8 }); put('t_ice', -5, { at: 0.2, rate: 0.8 }); }
  else if (kind === 'soaked') put('t_drip', -9); else if (kind === 'bound') { put('t_rocks', -5, { rate: 0.8 }); put('t_stone', -7, { at: 0.08 }); } else if (kind === 'dazzled') put('verb_on', -8, { rate: 1.5 }); else if (kind === 'dread') put('b_deep', -4, { rate: 0.7 });
});
/** A frozen body goes to pieces. Second only to a finisher. */
export const shatter = (rnd: () => number): Layer[] => layers(rnd, put => { put('t_ice', 3, { rate: 0.68 }); put('t_ice', 0, { at: 0.015, rate: 1 }); put('t_ice', -5, { at: 0.11, rate: 1.4 }); put('t_rocks', -2, { rate: 0.9 }); put('t_snap', -1, { rate: 0.8 }); put('t_punch', -2, { rate: 0.7 }); put('b_vast', 2); });
/** Its sin is met. Each answer strikes the same bell; the last one opens it. */
export const answered = (left: number, rnd: () => number): Layer[] => layers(rnd, put => { put('t_ring', left ? -9 : -3, { rate: left ? 0.75 : 0.5, wet: 2 }); if (!left) { put('t_great', -6, { rate: 0.5, wet: 2 }); put('b_deep', -4); } });

/** What he asked for, and did not make: the wrath itself. Each is one long thing that goes out from him, so its parts are laid along the time it takes, and the end of it is the heaviest. Null when the phase makes no sound. */
export function doom(kind: DoomKind, phase: DoomPhase, rnd: () => number): Layer[] | null {
  if (phase === 'end') return null; const go = phase === 'let', call = go ? layers(rnd, put => { put('b_sub', -2); put('t_ring', -8, { rate: 0.42, wet: 2.4 }); }) : [];
  /** The same thing again and again, further off each time. */
  const along = (put: (n: string, db: number, o?: Partial<Layer>) => void, n: string, db: number, rate: number, at: number[]) => at.forEach((t, i) => put(n, db - i * 1.5, { at: t, rate: rate * (1 - i * 0.05), dull: 9000 / (1 + i), wet: 1 + i * 0.3 }));
  return [...call, ...layers(rnd, put => {
    if (kind === 'wind') { put('gust', 6, { rate: 0.75 }); put('gust', 3, { at: 0.12, rate: 1.15 }); put('t_swish', 2, { rate: 0.26 }); put('thunder', 0, { at: 0.05, rate: 1.1 }); along(put, 't_rocks', -6, 0.8, [0.2, 0.45, 0.75]); }
    if (kind === 'fire') { put('t_blaze', 4, { rate: 0.72 }); along(put, 't_blaze', 1, 0.95, [0.3, 0.7, 1.1]); along(put, 't_fire', -2, 0.8, [0.1, 0.5, 0.95, 1.4]); put('b_vast', -2, { at: 0.05 }); }
    if (kind === 'water') { if (go) { put('t_water', 2, { rate: 0.5 }); along(put, 't_water', 1, 0.62, [0.18, 0.42, 0.7, 1, 1.35]); along(put, 'b_vast', -3, 0.8, [0.1, 0.8]); } else { put('t_water', 4, { rate: 0.55 }); put('t_water', 1, { at: 0.06, rate: 0.85 }); put('b_sub', -1); put('t_punch', -2, { rate: 0.5 }); put('t_water', -4, { at: 0.4, rate: 0.7 }); } }
    if (kind === 'earth' && go) { put('t_rubble', 3, { rate: 0.7 }); put('t_rocks', 0, { rate: 0.6 }); put('b_vast', 1); along(put, 't_rubble', -2, 0.85, [0.35, 0.7]); }
    if (kind === 'ice') { if (go) { put('t_freeze', 3, { rate: 0.62 }); put('t_ice', -4, { at: 0.25, rate: 0.7 }); put('t_ice', -5, { at: 0.48, rate: 0.9 }); } else if (phase === 'fall') { put('t_swish', 2, { rate: 0.34 }); put('gust', -4, { rate: 1.3 }); } else put('b_sub', -3); }
  }), ...(kind === 'earth' && phase === 'fall' ? roar(rnd) : []), ...(kind === 'ice' && phase === 'burst' ? shatter(rnd) : [])];
}
/** What the wind becomes. The whirlwind is one long roar, laid out for as long as it walks; the lightning is a crack for each leap, the first with the whole sky behind it. */
export function became(kind: 'whirl' | 'bolt', phase: 'let' | 'strike' | 'end', n: number, rnd: () => number): Layer[] {
  return layers(rnd, put => {
    if (kind === 'whirl') {
      if (phase === 'let') { put('t_blaze', 5, { rate: 0.6 }); put('b_vast', 0); put('thunder', -4, { rate: 0.7 }); for (let i = 0; i < 9; i++) { put('gust', 1 - i * 0.3, { at: 0.1 + i * 0.52, rate: 0.62 + (i % 3) * 0.13 }); put('t_blaze', -1 - i * 0.25, { at: 0.3 + i * 0.5, rate: 0.7 + (i % 2) * 0.2 }); } }
      if (phase === 'strike') { put('t_fire', -4, { rate: 0.9 }); put('t_swish', -3, { rate: 0.4 }); } if (phase === 'end') { put('t_blaze', 4, { rate: 0.85 }); put('b_vast', 1); put('gust', 3, { rate: 0.9 }); }
    } else if (phase === 'strike') { if (n % 6 === 1) { put('thunder', n === 1 ? 7 : 2, { rate: 1.25 }); put('t_snap', 3, { rate: 0.6 }); put('b_sub', 0); put('thunder', 0, { at: 0.18, rate: 0.7, wet: 2 }); } else { put('t_snap', -1 - n * 0.3, { rate: 1.1 + (n % 4) * 0.16 }); put('t_steel', -13, { rate: 2.2 }); } }
  });
}
/** Pure fifths brought within an octave: 1, 9/8, 81/64, 4/3, 3/2, 27/16, 16/9, 2, and the ninth above. */
const NOTES = [1, 3 / 2, 9 / 8, 27 / 16, 2, 81 / 64, 4 / 3, 16 / 9, 9 / 4].map(x => x * 0.72);
/** The elements, the hand that turns them, the things he asks for, and mercy. Reads events and the hand; answers what fight.ts does not. */
export class HandSound {
  private mix: Mixer; private pulse = 0; private when = new Map<string, number>(); private hot = false; private had: object | null = null;
  private put: (ls: Layer[], o?: PlayOpt) => void;
  constructor(mix: Mixer, put: (ls: Layer[], o?: PlayOpt) => void) { this.mix = mix; this.put = put; }
  reset() { this.when.clear(); this.pulse = 0; this.hot = false; this.had = null; }
  /** Nine splinters landing are three sounds, not nine. */
  private few(key: string, gap: number) { const t = this.mix.ctx.currentTime; if (t - (this.when.get(key) ?? -9) < gap) return false; this.when.set(key, t); return true; }

  event(e: SimEvent, s: Sim): boolean {
    const p = e.p, { mix } = this;
    switch (e.t) {
      case 'matter': this.matter(e.m); return true;
      case 'grasp': this.put(touch(e.element, 'take', e.size, R), { p: e.size > 1 ? undefined : p, db: e.size > 1 ? -4 : 0 }); if (e.element === 'arrow') mix.clear(8, 0.18); if (e.element === 'foe') this.choke(s, 1, 0.08); return true;
      case 'cast': if (e.how === 'set') this.put(touch(e.element, 'land', e.size, R)); else if (e.how === 'burst') { mix.clear(10, 0.3); this.put(touch(e.element, 'burst', 3, R)); } else { this.when.set('cast', mix.ctx.currentTime); this.put(touch(e.element, 'throw', e.size, R)); if (e.size > 1 || e.element === 'foe') this.put(cry('hero', 'strike', e.size / 3, R), { bus: 'sfx' }); if (e.element === 'foe') this.put(cry('umbra', 'fall', 1, R, 0.05), { db: -5 }); } return true;
      case 'let': if (this.few('let' + e.element, 0.09)) this.put(touch(e.element, 'throw', 2, R), { p }); return true;
      case 'end': if (this.few('end' + e.element, 0.12)) this.put(touch(e.element, 'land', 0.6, R), { p, db: -6 }); return true;
      case 'break': this.put(touch(e.element, 'burst', 3, R), { p }); return true;
      case 'join': if (this.few('join', 0.3)) this.put(touch(e.element, 'land', 2, R), { p }); return true;
      case 'turned': mix.clear(6, 0.15); this.put([...touch(e.element, 'throw', 2, R), { n: 't_steel', db: -5 }], { p }); return true;
      case 'taken': return true; // The hand has already said so.
      case 'quell': if (this.few('quell', 0.12)) this.put(meet(e.element, e.by, 1.2, R), { p }); return true;
      case 'spot': if (this.few('spot', 0.1)) mix.play('warn', { p, ref: 8, db: -6, rate: 1 }); return true;
      case 'status': if (this.few(`${e.kind}${e.on}${e.target}`, 0.6)) this.put(beset(e.kind, e.on, R), { p, db: e.target === 'hero' ? 0 : -3 }); return true;
      case 'meet': if (e.phase === 'strike' && e.kind === 'whirl' && !this.few('whirl', 0.12)) return true; if (e.phase !== 'strike' || e.n === 1 && e.kind === 'bolt') mix.clear(14, 0.5); this.put(became(e.kind, e.phase, e.n, R), { p, ref: e.kind === 'bolt' && e.n === 1 || e.kind === 'whirl' && e.phase !== 'strike' ? 16 : 8 }); return true;
      case 'doom': { const l = doom(e.kind, e.phase, R); if (l) { mix.clear(16, e.phase === 'let' ? 0.7 : 0.4); this.put(l, e.phase === 'let' ? {} : { p, ref: 14 }); if (e.phase === 'let') this.put(cry('hero', 'strike', 1, R)); } return true; }
      case 'shatter': mix.clear(12, 0.35); this.put(shatter(R), { p }); return true;
      case 'answered': this.put(answered(e.left, R), { p }); return true;
      case 'healed': mix.play('release', { bus: 'sfx', db: -8, rate: 1.5 }); return true;
      case 'arm': this.put([{ n: 't_leather', db: -4 }, { n: e.weapon === 'chain' ? 't_swish' : 't_scrape', db: -9, at: 0.08, rate: e.weapon === 'chain' ? 0.7 : 1.1 }], { bus: 'sfx' }); return true;
      case 'won': mix.clear(12, 1.6); this.put(layers(R, put => { put('t_ring', -3, { rate: 0.5, wet: 2.4 }); put('t_ring', -6, { rate: 0.75, at: 0.16, wet: 2.4 }); put('t_ring', -7, { rate: 1, at: 0.34, wet: 2.4 }); put('t_great', -6, { rate: 0.5, wet: 2 }); put('b_deep', -3); })); return true;
      case 'spear': if (e.phase === 'thrown') { mix.clear(5, 0.2); this.put(layers(R, put => { put('t_swish', 2, { rate: 0.55 }); put('t_swish', -3, { rate: 1.3, at: 0.05 }); put('t_leather', -8); })); this.put(cry('hero', 'strike', 0.7, R)); } else if (e.phase === 'stuck') this.put(layers(R, put => { if (e.in) { put('t_meat', 0, { rate: 0.7 }); put('t_bone', -4); } else { put('t_block', -1, { rate: 0.8 }); put('t_stone', -4, { rate: 1.2 }); } put('t_ring', -12, { rate: 1.6 }); })); else if (e.phase === 'called') this.put([{ n: 't_scrape', db: -6, rate: 1.4 }, { n: 't_swish', db: -4, rate: 0.5, at: 0.05 }], { p }); else this.put([{ n: 't_block', db: -4, rate: 1.3 }, { n: 't_leather', db: -5 }, { n: 't_ring', db: -14, rate: 2 }]); return true;
      // The arm is drawn back and time waits: the fight goes under, and what is left is his breath, the shaft in his grip, and one low string.
      case 'aim': mix.clear(16, 1.4); this.put(layers(R, put => { put('b_sub', -5, { rate: 0.8 }); put('gust', -9, { rate: 0.5, dull: 1400 }); put('t_leather', -6, { rate: 0.7, at: 0.05 }); put('t_ring', -15, { rate: 0.36, wet: 2.2, at: 0.1 }); }), { bus: 'sfx' }); return true;
      case 'hooked': mix.clear(7, 0.2); this.put(layers(R, put => { put('t_rattle', 0, { rate: 0.8 }); put('t_iron', -2, { rate: 0.7 }); put('t_meat', -4, { rate: 0.8 }); put('t_rattle', -4, { rate: 1.1, at: 0.12 }); }), { p }); return true;
      case 'verse': this.verse(e); return true;
      case 'ask': if (e.answer === 'given') { mix.clear(5, 0.5); mix.play('verb_on', { bus: 'sfx', wet: 1.6 }); } else mix.play('verb_off', { bus: 'sfx', db: -7, wet: 1.2 }); return true;
      // Its weapon drops, and then its knees. The fight steps back to hear what he will do.
      case 'kneel': mix.clear(8, 0.9); this.put(layers(R, put => { put('t_rattle', -4, { at: 0.12, rate: 0.75 }); put('t_iron', -10, { at: 0.14, rate: 1.1 }); }), { p }); return true;
      // Let go: no blow at all, a breath and a chord.
      case 'spare': { mix.clear(12, 1.4); mix.play('release', { bus: 'blow', db: 0, wet: 1.8 }); const o = s.enemies.find(x => x.id === e.target); if (o) this.put(cry(o.spawn.kind, 'pain', 0, R, 0.15).map(l => ({ ...l, rate: (l.rate ?? 1) * 0.8, slide: 0.8, db: l.db - 5, dull: 1600, wet: 2.4 })), { p }); return true; }
    }
    return false;
  }
  /** Each of the nine sounds of the measure has its own note, nine notes laid out by fifths as Pythagoras laid them, so that lines which rhyme are heard to. A triangle closes on a chord, and the whole on its octaves. */
  private verse(e: Extract<SimEvent, { t: 'verse' }>) {
    if (e.kind === 'broken') { if (e.was > 2) this.mix.play('verb_off', { bus: 'sfx', db: -14, wet: 1 }); return; } const f = NOTES[VOICES.indexOf(e.voice ?? 'blade:strike')]!, ring = (rate: number, db: number, at = 0): Layer => ({ n: 't_ring', rate, db, at, wet: 2.2 });
    if (e.kind === 'line') { this.put([ring(f, -13)], { bus: 'sfx' }); return; }
    if (e.kind === 'tercet') { const k = e.n / 3; this.put([ring(f / 2, -7), ring(f * 0.75, -9, 0.03), ring(f, -10, 0.06), ...layers(R, put => { put('t_blaze', -9 + k * 2, { rate: 1.3 }); put('b_deep', -9 + k * 2); })], { bus: 'sfx' }); return; }
    this.mix.clear(12, 0.8); this.put([0.375, 0.5, 0.75, 1, 1.5].map((r, i) => ring(r, -4 - i * 1.5, i * 0.045)), { bus: 'sfx' }); this.put(layers(R, put => { put('t_blaze', 2, { rate: 0.7 }); put('b_vast', 0); put('t_great', -4, { rate: 0.5, wet: 2 }); }));
  }
  /** A man held by the throat has little voice left, and uses it. */
  private choke(s: Sim, w: number, at: number) { const o = s.enemies.find(x => x.id === s.player.hand?.foe); if (o) this.put(cry(o.spawn.kind, 'pain', w, R, at).map(l => ({ ...l, rate: (l.rate ?? 1) * 0.92, dull: 1500, slide: 0.86 }))); }
  private matter(m: MatterEvent) {
    const p = m.p, say = (kind: Stuff, deed: Deed, n: number) => this.put(touch(kind, deed, n, R), { p });
    switch (m.t) {
      case 'hit': if (m.lingers) { if (this.few('sear', 0.5)) this.put(touch(m.kind, 'keep', 1, R), { p }); return; } if (this.few('hit' + m.kind, 0.05)) { if (m.mass > 0.8 && (m.by === 'hero' || m.target === 'hero')) this.mix.clear(4 + 2.5 * Math.min(3, m.mass), 0.16); say(m.kind, 'hit', m.mass); } return;
      case 'burst': if (this.few('burst' + m.kind, 0.07) && !this.just('hit' + m.kind)) say(m.kind, 'burst', m.mass); return;
      case 'land': if (this.few('land' + m.kind, m.mass < 0.4 ? 0.22 : 0.1) && !this.just('burst' + m.kind)) say(m.kind, 'land', m.mass); return;
      case 'caught': say(m.kind, 'take', m.mass); return;
      // His own throw is told by the hand. A foe's is news.
      case 'thrown': if (!this.just('cast') && Math.hypot(m.v.x, m.v.z) > 3 && this.few('thrown' + m.kind, 0.08) && Math.hypot(p.x - this.mix.ear.x, p.z - this.mix.ear.z) > 4) say(m.kind, 'throw', m.mass); return;
      case 'set': if (this.few('set', 0.12)) this.put(m.by === 'fire' ? meet('earth', 'fire', 2, R) : meet('water', 'ice', 2, R), { p }); return;
      case 'react': if (this.few('meet' + m.a + m.b, 0.12)) this.put(meet(m.a, m.b, m.size, R), { p }); return;
      case 'gust': this.put(touch('wind', 'throw', m.strength, R), { p }); return;
      case 'kindled': this.put(touch('fire', 'take', 2, R), { p }); return;
      case 'quenched': this.put(meet('water', 'fire', 1.5, R), { p }); return;
    }
  }
  /** Said a moment ago, in the same tick or the next, so that this would only be saying it again. */
  private just(key: string) { return this.mix.ctx.currentTime - (this.when.get(key) ?? -9) < 0.04; }
  /** What he holds does not lie still, and the longer he holds it the less it likes it. */
  update(s: Sim) {
    const H = s.player.hand, t = this.mix.ctx.currentTime; if (H !== this.had) { this.had = H; this.hot = false; this.pulse = t + 0.35; } if (!H || H.phase !== 'hold') return;
    if (H.heat > 0.72 && !this.hot) { this.hot = true; if (H.element !== 'arrow') this.put(H.element === 'foe' ? [{ n: 't_leather', db: -5, rate: 0.7 }] : [{ n: 't_steam', db: -5, rate: 1.25 }, { n: 'b_deep', db: -9 }], { bus: 'sfx' }); }
    if (t < this.pulse || H.element === 'arrow' || H.element === 'foe' && t < this.pulse + 0.4) return; if (H.element === 'foe') { this.pulse = t + 0.5 + R() * 0.4; this.choke(s, 0.4, 0); return; } this.pulse = t + 0.62 - 0.32 * H.heat; this.put(touch(H.element, 'keep', H.size, R), { bus: 'sfx', db: 7 * H.heat, rate: 1 + 0.2 * H.heat });
  }
}
