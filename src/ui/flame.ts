import { T } from '../sim/tuning.ts';
import type { IreBand } from '../sim/types.ts';
import { art, h } from './dom.ts';
/** Names, and what each one does to you. Order is bottom to top of the flame. */
export const BANDS: { id: IreBand; name: string; tell: string }[] = [
  { id: 'sullen', name: 'Sullen', tell: 'Your blows are weak. Strike, or turn a blow, and wake it.' },
  { id: 'calm', name: 'Calm', tell: 'It gives you nothing yet. Parry to raise it well.' },
  { id: 'righteous', name: 'Righteous', tell: 'You strike hard and parry easily. Each parry holds it here.' },
  { id: 'wrath', name: 'Wrath', tell: 'You hit hardest, but you cannot parry. Dodge until it burns out.' },
];
const BASE = 160, TOP = 28;
/** Height of the flame's tip on the drawing for a given ire: 100 touches the crown of the bridle. */
export const tipAt = (ire: number) => BASE - 16 - Math.min(100, Math.max(0, ire)) / 100 * (BASE - 16 - TOP);
/** One tongue of fire as a closed path: round at the foot, drawn out to a point that lags behind the base. */
export function tongue(x: number, base: number, tall: number, wide: number, sway: number, t: number): string {
  const N = 9, L: [number, number][] = [], R: [number, number][] = [];
  for (let i = 0; i <= N; i++) { const u = i / N, w = wide * Math.sin(Math.PI * u ** 0.55) * (1 - u) ** 0.35 * 1.12, c = x + sway * u * u * Math.sin(t * 3.1 - u * 3.4) + sway * 0.35 * u * Math.sin(t * 7.3 - u * 6), y = base - tall * u; L.push([c - w, y]); R.push([c + w, y]); }
  const p = [...L, ...R.reverse()], m = (a: number[], b: number[]) => `${((a[0] + b[0]) / 2).toFixed(1)} ${((a[1] + b[1]) / 2).toFixed(1)}`;
  return `M${m(p[p.length - 1], p[0])}` + p.map((q, i) => `Q${q[0].toFixed(1)} ${q[1].toFixed(1)} ${m(q, p[(i + 1) % p.length])}`).join('') + 'Z';
}
const strap = (d: string) => `<path d="${d}" class="s1"/><path d="${d}" class="s2"/><path d="${d}" class="s3"/>`;
/** Half a bridle: cheek strap, bit ring, half the noseband (at the height a parry brings you to), and a rein. */
const half = `${strap('M80 27C32 62 30 128 80 166')}${strap(`M45 ${tipAt(T.ire.parry).toFixed(1)}Q60 ${(tipAt(T.ire.parry) + 11).toFixed(1)} 80 ${(tipAt(T.ire.parry) + 12).toFixed(1)}`)}<circle cx="44" cy="${tipAt(T.ire.parry).toFixed(1)}" r="7" class="bit"/><circle cx="44" cy="${tipAt(T.ire.parry).toFixed(1)}" r="7" class="bit2"/>${strap(`M38 ${(tipAt(T.ire.parry) + 5).toFixed(1)}C18 122 30 168 76 178`)}`;
const LINES = [0.84, 0.68, 0.53, 0.39];

/** Ire, drawn as a flame inside a bridle. Below the first notch it smoulders; inside the bridle it burns true; past the crown the bridle breaks. */
export class Flame {
  root: HTMLElement; private svg: SVGSVGElement; private fire: SVGPathElement[]; private lines: SVGPathElement[]; private heart: SVGPathElement; private names = new Map<string, HTMLElement>(); private tell: HTMLElement;
  private t = 0; private acc = 1; private shown = 20; private band = ''; private seen: Record<string, number> = {}; private tellT = 0; private legend = 45; private bit = 0; still = false;
  constructor() {
    const notch = (v: number) => { const y = tipAt(v).toFixed(1); return `<path class="notch" d="M22 ${y}h9l3-2.6 3 2.6-3 2.6-3-2.6M138 ${y}h-9l-3-2.6-3 2.6 3 2.6 3-2.6"/>`; };
    const a = art('flame', `<svg viewBox="0 0 160 196"><defs><linearGradient id="fg" x1="0" y1="1" x2="0" y2="0"><stop offset="0" class="g0"/><stop offset=".5" class="g1"/><stop offset="1" class="g2"/></linearGradient></defs>${notch(T.ire.sullen)}${notch(T.ire.low)}<path class="fire a"/><path class="fire a"/><path class="fire"/><path class="heart"/>${LINES.map(() => '<path class="cut"/>').join('')}<g class="half l">${half}</g><g class="half r"><g transform="matrix(-1 0 0 1 160 0)">${half}</g></g><path class="crown" d="M80 14l4.5 8 8 4.5-8 4.5-4.5 8-4.5-8-8-4.5 8-4.5z"/><path class="foot" d="M80 169l5 8-5 12-5-12z"/></svg>`);
    this.svg = a.querySelector('svg')!; this.fire = [...a.querySelectorAll<SVGPathElement>('.fire')]; this.lines = [...a.querySelectorAll<SVGPathElement>('.cut')]; this.heart = a.querySelector('.heart')!;
    const list = h('div', { class: 'names' }); for (const [b, v] of [[BANDS[0], 1], [BANDS[1], 26], [BANDS[2], 62], [BANDS[3], 100]] as const) { const e = h('span', { style: `top:${(tipAt(v) / 196 * 100).toFixed(1)}%` }, b.name); list.append(e); this.names.set(b.id, e); }
    this.tell = h('p', { class: 'tell' }); this.root = h('div', { class: 'ire' }, a, list, this.tell);
  }
  /** `fight`: an enemy is awake, which is when the lesson counts. */
  update(ire: number, band: IreBand, wrath: number, fight: boolean, all: boolean, dt: number) {
    this.t += dt; this.tellT -= dt; if (fight) this.legend -= dt; const want = band === 'wrath' ? 100 : ire; this.shown += (want - this.shown) * (1 - Math.exp(-dt * 9)); this.bit = Math.max(0, this.bit - dt * 2.5);
    if (band !== this.band) {
      this.root.dataset.band = band; for (const [id, e] of this.names) e.classList.toggle('on', id === band); const first = !this.band; this.band = band;
      if (!first && fight && (this.seen[band] = (this.seen[band] ?? 0) + 1) <= 2) { this.tell.textContent = BANDS.find(b => b.id === band)!.tell; this.tellT = 5.5; }
    }
    this.root.classList.toggle('learn', this.legend > 0 || all); this.root.classList.toggle('telling', this.tellT > 0); this.root.classList.toggle('strain', band === 'righteous' && ire >= T.ire.high); this.root.classList.toggle('tug', this.bit > 0);
    if ((this.acc += dt) < 1 / 30) return; this.acc = 0;
    const t = this.still ? 0.8 : this.t, hot = band === 'wrath', tall = (BASE - tipAt(this.shown)) * (hot ? 1.12 + 0.05 * Math.sin(t * 11) : 1), wide = (15 + this.shown * 0.2) * (hot ? 1.5 : 1), sway = this.still ? 3 : 3 + this.shown * 0.09 + (hot ? 7 : 0);
    this.fire[0].setAttribute('d', tongue(80 - wide * 0.62, BASE, tall * (0.52 + 0.06 * Math.sin(t * 5)), wide * 0.5, -sway * 0.9, t + 1.7)); this.fire[1].setAttribute('d', tongue(80 + wide * 0.6, BASE, tall * (0.6 + 0.06 * Math.sin(t * 4.3 + 2)), wide * 0.5, sway * 0.9, t + 0.6));
    this.fire[2].setAttribute('d', tongue(80, BASE, tall, wide, sway, t)); LINES.forEach((k, i) => this.lines[i].setAttribute('d', tongue(80, BASE - 2 - i, tall * k, wide * k, sway * k, t))); this.heart.setAttribute('d', tongue(80, BASE - 6, tall * 0.3, wide * 0.27, sway * 0.3, t));
    this.svg.style.setProperty('--burn', wrath > 0 ? (wrath / T.ire.wrathDur).toFixed(2) : '0');
  }
  /** A parry: the reins are drawn in. */
  tug() { this.bit = 1; }
}
