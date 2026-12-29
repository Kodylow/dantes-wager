/** Dante's own measure, fought with. Each blow that lands is a line, and its sound is what it was struck with. Lines rhyme as the poem's do: the first with the third, and the one between opens the next three (aba bcb cdc d).
 *  Three lines close a triangle, three triangles a star of nine points, and the tenth line the circle about it: three times three, and one. Pure arithmetic, no sim. */

/** The nine sounds: two of the sword, three of the spear, three of the chain, and the open hand. */
export type Voice = 'blade:strike' | 'blade:strong' | 'spear:strike' | 'spear:strong' | 'spear:far' | 'chain:strike' | 'chain:strong' | 'chain:far' | 'hand';
export const VOICES: readonly Voice[] = ['blade:strike', 'blade:strong', 'spear:strike', 'spear:strong', 'spear:far', 'chain:strike', 'chain:strong', 'chain:far', 'hand'];
export const WHOLE = 10;
/** What the next line must be: like this sound, unlike it, or anything. */
export type Want = { like: Voice } | { unlike: Voice } | null;
export const want = (lines: readonly Voice[]): Want => {
  const n = lines.length, k = n % 3; if (n >= WHOLE) return null;
  return k === 0 ? n ? { like: lines[n - 2] } : null : k === 1 ? { unlike: lines[n - 1] } : { like: lines[n - 2] };
};
export const fits = (w: Want, v: Voice) => !w || ('like' in w ? v === w.like : v !== w.unlike);
/** Do these lines rhyme from the first? */
const holds = (l: readonly Voice[]) => l.every((v, i) => fits(want(l.slice(0, i)), v));

export type Verse = { kind: 'line' | 'tercet' | 'canto'; n: number; /** How many different sounds it has by now. */ voices: number } | { kind: 'broken'; /** Lines there were, and lines kept: a wrong word begins again from as much of the end as still rhymes. */ was: number; n: number };
export class Canto {
  lines: Voice[] = []; /** Seconds until it is forgotten. */ t = 0;
  get voices() { return new Set(this.lines).size; }
  get want() { return want(this.lines); }
  say(v: Voice, hold: number): Verse[] {
    this.t = hold; const was = this.lines.length, next = [...this.lines, v];
    if (!holds(next)) { let from = 1; while (!holds(next.slice(from))) from++; this.lines = next.slice(from); return [{ kind: 'broken', was, n: this.lines.length }]; }
    this.lines = next; const n = next.length, voices = this.voices;
    if (n === WHOLE) { this.lines = []; this.t = 0; return [{ kind: 'canto', n, voices }]; }
    return [{ kind: n % 3 ? 'line' : 'tercet', n, voices }];
  }
  /** A wound breaks the verse he was in the middle of, not the ones he has finished. */
  wound(): Verse[] { const was = this.lines.length, n = was - was % 3; if (n === was) return []; this.lines = this.lines.slice(0, n); return [{ kind: 'broken', was, n }]; }
  tick(dt: number): Verse[] { if (!this.lines.length || (this.t -= dt) > 0) return []; const was = this.lines.length; this.lines = []; return [{ kind: 'broken', was, n: 0 }]; }
  clear() { this.lines = []; this.t = 0; }
}
