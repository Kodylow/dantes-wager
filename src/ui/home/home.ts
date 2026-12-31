import { art, h } from '../dom.ts';
import type { Nav } from '../nav.ts';
import { wordmark } from '../ornament.ts';
import { Embers } from './embers.ts';
import { Reel, slowStart, type Piece } from './reel.ts';
import { trailer, trailerThere } from './trailer.ts';

/** Seconds without a touch before the trailer plays by itself. */
export const IDLE = 45;
/** What the first page asks of whoever puts it up. */
export interface Front {
  /** The lines of the menu, made when the way is open. */ items(watch: HTMLElement): (HTMLElement | null)[];
  /** The line that starts the trailer. */ watch(act: () => void): HTMLElement;
  /** Name and canto of a level, for the corner. */ told(level: string): { title: string; canto: string };
  still: boolean; nav: Nav; /** Makes the first line the chosen one, and hands the keys to the page. */ opened(): void;
  /** The game's own picture is wanted behind the page, or not. */ live(on: boolean): void; /** A key has been pressed for the first time: sound may begin. */ woke(): void; /** The trailer is on, or over. */ hush(on: boolean): void;
}
/** The home screen: the fiercest of the game behind its name, first with nothing but the name, and after a key with the menu. */
export class Home {
  readonly root = h('div', { class: 'home shut' }); readonly reel: Reel; private embers: Embers | null = null; private F: Front; private word = h('p', { class: 'word', role: 'status' }, 'The way down is opening'); private bar = h('i', { class: 'got', role: 'progressbar', 'aria-label': 'Game files' }); private menu = h('nav'); private where = h('p', { class: 'circle' }); private quiet = 0; private pressed = false; private ready = false; private trail: (() => void) | null = null; private has = trailerThere();
  private tip = h('span', { class: 'home-tip' }, 'Progress saves in this browser. Use Journeys to keep a copy.');
  constructor(F: Front, open: boolean) {
    const network = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
    const poster = F.still || network?.saveData || matchMedia('(prefers-reduced-data: reduce)').matches
      || (import.meta.env.MODE === 'friends' && slowStart(performance.getEntriesByType('resource') as PerformanceResourceTiming[]));
    if (!poster) this.embers = new Embers();
    this.F = F; this.reel = new Reel(poster); this.reel.onCut = p => this.cut(p); this.root.append(this.reel.root, h('div', { class: 'veil', 'aria-hidden': 'true' }), ...this.embers ? [this.embers.root] : [], h('div', { class: 'name' }, h('h1', { id: 'menu-name', class: 'wordmark', 'aria-label': 'Dante’s Wager' }, art('', wordmark())), h('p', { class: 'after' }, 'after the Inferno of Dante Alighieri')), this.menu, h('div', { class: 'press' }, this.word, this.bar,
      import.meta.env.MODE === 'friends' && this.tip), this.where);
    if (open) { this.ready = this.reel.ready = true; this.open(true); } else for (const t of ['pointerdown', 'padpress'] as const) this.root.addEventListener(t, this.press); if (!open) addEventListener('keydown', this.press, true);
  }
  /** Asset progress ends before the renderer has prepared the first frame. */
  progress(u: number) {
    this.bar.style.setProperty('--got', u.toFixed(3));
    this.bar.setAttribute('aria-valuenow', String(Math.floor(100 * u)));
    if (!this.ready && !this.pressed) {
      const text = u < 1 ? 'Loading the journey…' : 'Preparing the scene…';
      if (this.word.textContent !== text) this.word.textContent = text;
    }
  }
  /** The level is loaded and drawn once. */
  arrived() {
    this.ready = this.reel.ready = true;
    this.root.classList.add('ready');
    this.bar.setAttribute('aria-hidden', 'true');
    this.word.textContent = matchMedia('(pointer: coarse)').matches ? 'Tap to begin' : 'Click or press any key';
    if (this.pressed) this.open();
  }
  private press = (e: Event) => {
    const k = e as KeyboardEvent;
    if (this.root.classList.contains('open') || k.repeat || k.metaKey || k.ctrlKey || k.altKey) return;
    if (e.type === 'keydown') { e.preventDefault(); e.stopPropagation(); }
    if (!this.pressed) {
      this.pressed = true;
      if (!this.ready) {
        this.tip.textContent = 'The menu will open automatically when the scene is ready.';
        this.word.textContent = 'Opening the menu when ready…';
      }
      this.F.woke();
    }
    if (this.ready) this.open();
  };
  private free() { removeEventListener('keydown', this.press, true); }
  private open(at_once = false) {
    this.free(); this.root.classList.remove('shut'); this.root.classList.add('open'); if (at_once) this.root.classList.add('at-once'); this.menu.replaceChildren(...this.F.items(this.F.watch(() => this.play())).filter(x => !!x)); [...this.menu.children].forEach((x, i) => (x as HTMLElement).style.setProperty('--n', String(i))); this.quiet = 0; this.wake(); this.F.opened();
  }
  private wake() { for (const t of ['pointermove', 'pointerdown', 'padpress'] as const) this.root.addEventListener(t, () => { this.quiet = 0; }); addEventListener('keydown', this.stir, true); }
  private stir = () => { this.quiet = 0; };
  private cut(p: Piece) { this.F.live(p.live); const t = this.F.told(p.level); this.where.replaceChildren(h('span', {}, p.live ? 'Where you stand' : t.canto), p.live ? this.F.told('').title : t.title); this.where.style.animation = 'none'; void this.where.offsetWidth; this.where.style.animation = ''; }
  private play() { if (this.trail) return; this.reel.suspend(); this.F.hush(true); this.root.classList.add('showing'); this.trail = trailer(this.root, this.F.nav, () => { this.trail = null; this.quiet = 0; this.root.classList.remove('showing'); this.F.hush(false); }); }
  /** Once a frame, by the page's own clock. */
  update(dt: number) { if (this.trail || document.hidden) return; if (this.menu.classList.contains('with-trailer') !== this.has) this.menu.classList.toggle('with-trailer', this.has); this.reel.update(dt); this.embers?.update(dt); if (this.root.classList.contains('open') && this.root.contains(document.activeElement)) this.quiet += dt; if (!this.reel.still && this.has && this.quiet > IDLE) this.play(); }
  /** The film hides the game, so the game need not be drawn. */ get hides() { return !!this.trail || this.reel.hides; }
  stop() { this.trail?.(); this.free(); removeEventListener('keydown', this.stir, true); this.embers?.stop(); this.reel.stop(); this.F.live(false); }
}
