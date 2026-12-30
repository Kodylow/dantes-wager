import type { Quality } from './post/quality.ts';
/** Pixels the picture may have before any is given up for speed. A sharp laptop screen has five or six million, most of them wasted on motion. */
const PIXELS: Record<Quality, number> = { low: 1.0e6, medium: 2.1e6, high: 3.7e6 };
/** Pixels of the finished picture, which past frames fill in (post/past.ts). The scene is drawn with the number above. */
const SCREEN: Record<Quality, number> = { low: 1.6e6, medium: 4.7e6, high: 8.3e6 };
/** Frames to judge by, or seconds' worth of them in milliseconds, whichever is sooner: a card that is far behind should not be left so while forty slow frames go by. */
const FRAMES = 40, LONG = 700, LEAST = 0.5;
/** How long a picture may stand, in milliseconds: in play, and in a scene. */
export const STAND = { play: 25, scene: 33.4 };
/**
 * Shows every picture for equally long. A screen changes at fixed moments, 120 a second on Kody's: pictures that take now two of them and now three look choppier than a steady three, however many there are.
 * So a picture is begun at every second or third or fourth of those moments, and which it is changes seldom: at once when the card cannot keep up, and back only after a good while with time to spare.
 */
export class Beat {
  /** Changes of the screen for each picture. */ n = 1;
  /** Milliseconds between two changes of the screen. */ refresh = 1000 / 60; private gaps: number[] = []; private last = -1; private late = 0; private seen = 0; private easy = 0; private cost: number[] = [];
  /** The screen has changed, at `t`. Whether a picture should be begun now. `scene`: a cutscene, where one may stand longer. */
  due(t: number, was: number, scene: boolean): boolean {
    if (this.last >= 0) {
      const g = t - this.last; if (g > 2 && g < 60) this.gaps.push(g);
      // Never slower than what was seen, for a card that is behind hides changes of the screen; unless they come evenly further apart while there is time to spare: the page is on another screen.
      if (this.gaps.length >= 120) { const l = this.gaps.sort((a, b) => a - b), few = l[12]!, busy = this.cost.at(-1) ?? 0; if (few < this.refresh * 0.9 || few > this.refresh * 1.4 && l[108]! < few * 1.1 && busy > 0 && busy < this.refresh * 0.7) this.refresh = few; this.gaps = []; }
    } this.last = t;
    const most = this.most(scene); if (this.n > most) this.n = most; return t - was > (this.n - 0.5) * this.refresh;
  }
  /** Learns how often the screen changes, from `gaps` measured while nothing was drawn. */
  tune(gaps: number[]) { const l = gaps.filter(g => g > 2 && g < 60).sort((a, b) => a - b); if (l.length > 8) this.refresh = l[l.length >> 1]!; }
  /** The longest a picture may stand, in changes of the screen: three at 120 a second, one at 60. */
  most(scene: boolean) { return Math.max(1, Math.floor(((scene ? STAND.scene : STAND.play) + 0.5) / this.refresh)); }
  /** A picture came `ms` after the last, and took the card and us `busy` ms from start to end (0: not known). */
  shown(ms: number, busy: number, scene: boolean) {
    if (ms > 250) return; this.seen++; if (ms > (this.n + 0.5) * this.refresh) this.late++; if (busy > 0) { this.cost.push(busy); if (this.cost.length > 240) this.cost.shift(); }
    if (this.seen < 40) return; const bad = this.late > 4; this.seen = this.late = 0;
    if (bad) { this.easy = 0; if (this.n < this.most(scene)) { this.n++; this.cost.length = 0; } return; }
    // Faster again only when nineteen pictures in twenty would have been done in time, with extra margin for rates above sixty. Recover sixty first.
    const next = (this.n - 1) * this.refresh, recovering = next >= 1000 / 60 - 0.5;
    if (this.n > 1 && this.cost.length >= 40 && [...this.cost].sort((a, b) => a - b)[Math.floor(this.cost.length * 0.95)]! < next * (recovering ? 0.93 : 0.8)) { if (++this.easy >= (recovering ? 2 : 6)) { this.easy = 0; this.n--; this.cost.length = 0; } } else this.easy = 0;
  }
}
/**
 * Keeps up with the beat by drawing fewer pixels when the card falls behind, and more again when it has time to spare.
 * If fewer pixels do not help, the time goes elsewhere, and the picture gets them back.
 */
export class Pace {
  /** Share of the full width and height now drawn, 0.5 to 1. */ scale = 1; /** How long a picture is meant to stand, milliseconds. */ readonly aim = 1000 / 60;
  private slow = 0; private sum = 0; private n = 0; private trial: { from: number; ms: number } | null = null; private rest = 0; private easy = 0; private top = 1; private hold = 0; private skip = 0;
  /** Device pixels to draw for each CSS pixel. */
  ratio(w: number, h: number, dpr: number, q: Quality) { return Math.min(dpr, 2, Math.sqrt(PIXELS[q] / Math.max(1, w * h))) * this.scale; }
  /** The same for the finished picture, never fewer than are drawn. Scales gently when the card falls behind so full-screen post passes also get relief. */
  screen(w: number, h: number, dpr: number, q: Quality) { return Math.max(this.ratio(w, h, dpr, q), Math.min(dpr, 2, Math.sqrt(SCREEN[q] / Math.max(1, w * h))) * Math.sqrt(this.scale)); }
  /** One frame took `ms`. True when `scale` has changed and the picture must be sized again. */
  frame(ms: number): boolean {
    if (ms > 250 || ms <= 0) return false; // loading, or a tab that was away
    if (this.skip > 0) { this.skip--; return false; } if (ms > this.aim * 1.07) this.slow++; this.sum += ms; if (++this.n < FRAMES && this.sum < LONG) return false;
    // Reserve time for the expensive frames. Ignore isolated shader or GC stalls.
    const strained = this.slow >= Math.ceil(this.n / 5);
    const SLOW = this.aim * 1.04, FAST = this.aim * 1.015, mean = this.sum / this.n, was = this.scale;
    this.slow = this.sum = this.n = 0; this.rest = Math.max(0, this.rest - 1); if (this.hold > 0 && --this.hold === 0) this.top = 1;
    if (this.trial) { const t = this.trial, less = 1 - (this.scale / t.from) ** 2; this.trial = null; if (mean > t.ms * (1 - less * 0.25)) { this.scale = t.from; this.rest = 25; return this.changed(was); } }
    if (mean > SLOW || strained) {
      this.easy = 0; if (this.rest || this.scale <= LEAST) return false;
      if (this.top > this.scale - 0.01) { this.top = this.scale * 0.95; this.hold = 60; }
      this.trial = { from: this.scale, ms: mean }; this.scale = Math.max(LEAST, this.scale * Math.max(0.75, Math.min(0.93, Math.sqrt(this.aim * 0.9 / mean))));
    } else if (mean < FAST && this.scale < this.top) { if (++this.easy >= 6) { this.easy = 0; this.scale = Math.min(this.top, this.scale * 1.1); } }
    else this.easy = 0;
    return this.changed(was);
  }
  /** How a level begins: `ms` is what a frame took before play. True when the picture must be sized again. A slow card is spared the size it could not keep up. */
  open(ms: number): boolean {
    const was = this.scale; this.slow = this.sum = this.n = this.rest = this.hold = this.easy = this.skip = 0; this.top = this.scale = 1; this.trial = null;
    if (ms > this.aim * 1.04) { this.scale = Math.max(LEAST, Math.max(0.75, Math.sqrt(this.aim * 0.96 / ms))); }
    return this.changed(was);
  }
  /** The frames just after a change pay for new buffers, and say nothing of what is to come. */
  private changed(was: number) { if (this.scale === was) return false; this.skip = 8; return true; }
}
