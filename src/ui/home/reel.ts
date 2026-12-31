import { h } from '../dom.ts';
import CUTS from './cuts.json' with { type: 'json' };

/** One piece of what plays behind the title: a cut of the film, or, with `live`, the player's own Dante where the story left him. `from` is the second it begins at, live pieces counted in; `at` where that is in the film. */
export interface Piece { from: number; secs: number; at: number; level: string; live: boolean }
export function pieces(c: { secs: number; cuts: { at: number; level?: string; live?: number }[] } = CUTS): Piece[] {
  let from = 0; return c.cuts.map((x, i) => { const end = c.cuts.slice(i + 1).find(y => !y.live)?.at ?? c.secs, secs = x.live ?? end - x.at, p = { from, secs, at: x.at, level: x.level ?? '', live: !!x.live }; from += secs; return p; });
}
/** What is showing at second `t`, over and over. Without `ready` the live pieces are passed over. */
export function place(l: Piece[], t: number, ready: boolean): { i: number; u: number } {
  const use = l.map((p, i) => ({ p, i })).filter(x => ready || !x.p.live), all = use.reduce((s, x) => s + x.p.secs, 0); let u = ((t % all) + all) % all; for (const x of use) { if (u < x.p.secs) return { i: x.i, u }; u -= x.p.secs; } return { i: use.at(-1)!.i, u: use.at(-1)!.p.secs };
}

type Transfer = Pick<PerformanceResourceTiming, 'transferSize' | 'responseStart' | 'responseEnd' | 'initiatorType'>;
/** Only use sizeable, completed script transfers. A cached or tiny file says
 * nothing about whether the title movie would compete with the game. */
export function slowStart(files: readonly Transfer[]) {
  return files.some(f => {
    const ms = f.responseEnd - f.responseStart;
    return f.initiatorType === 'script' && f.transferSize >= 1_000_000 && f.responseStart > 0
      && ms >= 500 && f.transferSize / ms < 4000; // below 4 MB/s
  });
}

/** The film behind the title. It plays by itself; at a live piece it waits while the game is drawn behind the page. */
export class Reel {
  readonly root = h('div', { class: 'reel', 'aria-hidden': 'true' }); private film: HTMLVideoElement; private l = pieces(); private i = -1; private t = 0; private broken = false;
  /** The level is loaded, so it may be shown. */ ready = false;
  /** Called at every cut. */ onCut: (p: Piece) => void = () => {};
  /** Use the poster alone when motion is reduced. No film or orbiting camera. */
  readonly still: boolean;
  constructor(still = false) {
    this.still = still;
    this.film = h('video', { muted: true, playsinline: true, preload: 'auto', poster: 'assets/home/reel.jpg', disablepictureinpicture: true, tabindex: '-1', error: () => { this.broken = true; } }); this.film.muted = true; this.root.append(this.film);
  }
  get live() { return !!this.l[this.i]?.live; }
  /** The film is what is seen, so the game behind it need not be drawn. */ get hides() { return !this.live; }
  private waiting = 0;
  private connect() {
    if (!this.still && !this.film.hasAttribute('src')) this.film.src = 'assets/home/reel.mp4';
  }
  suspend() { this.film.pause(); this.nextPlay = 0; }
  private nextPlay = 0;
  private play() {
    if (!this.film.paused || document.hidden || performance.now() < this.nextPlay) return;
    this.nextPlay = performance.now() + 1000;
    void this.film.play().catch(() => {}); // A low-power phone may refuse autoplay.
  }
  update(dt: number) {
    if (this.still) return;
    // Reserve the first download for play. A quick Continue never needs the movie.
    if (!this.film.hasAttribute('src')) {
      if (!this.ready || (this.waiting += dt) < 2) return;
      this.connect();
    }
    if (this.broken) { if (this.ready) this.go(this.l.findIndex(p => p.live)); return; }
    const p = this.l[this.i]; if (!p) { this.go(0); return; }
    if (p.live) { this.t += dt; if (this.t >= p.secs) this.next(); return; }
    this.play();
    if (this.film.ended || this.film.currentTime >= p.at + p.secs - 0.02) this.next();
  }
  private next() { let i = (this.i + 1) % this.l.length; while (this.l[i]!.live && !this.ready) i = (i + 1) % this.l.length; this.go(i); }
  private go(i: number) {
    if (i === this.i || i < 0) return; const was = this.l[this.i], p = this.l[i]!; this.i = i; this.t = 0; this.root.classList.toggle('live', p.live);
    if (p.live) this.film.pause(); else { if (Math.abs(this.film.currentTime - p.at) > 0.12) this.film.currentTime = p.at + 0.01; if (was?.live) { this.nextPlay = 0; this.play(); } } this.onCut(p);
  }
  /** For tools that take one picture at a time: shows second `t`, and waits until it is there. Gives how far into a live piece it is, or -1. */
  async show(t: number): Promise<number> {
    if (this.still) return -1;
    this.connect();
    const { i, u } = place(this.l, t, this.ready), p = this.l[i]!; if (i !== this.i) { this.i = i; this.root.classList.toggle('live', p.live); this.onCut(p); } if (p.live) return u;
    const at = p.at + u + 0.005; if (Math.abs(this.film.currentTime - at) > 0.004) await new Promise<void>(r => { this.film.addEventListener('seeked', () => r(), { once: true }); this.film.currentTime = at; }); return -1;
  }
  stop() { this.film.pause(); this.film.removeAttribute('src'); this.film.load(); }
}
