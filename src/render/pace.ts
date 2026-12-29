import type { Quality } from './post/quality.ts';
/** Pixels the picture may have before any is given up for speed. A sharp laptop screen has five or six million, most of them wasted on motion. */
const PIXELS: Record<Quality, number> = { low: 1.0e6, medium: 2.1e6, high: 3.7e6 };
/** Frames to judge by, or seconds' worth of them in milliseconds, whichever is sooner: a card that is far behind should not be left so while forty slow frames go by. */
const FRAMES = 40, LONG = 700, SLOW = 19, FAST = 17.4, LEAST = 0.5;
/**
 * Keeps the game at sixty frames a second by drawing fewer pixels when the card falls behind, and more again when it has time to spare.
 * If fewer pixels do not help, the time goes elsewhere, and the picture gets them back.
 */
export class Pace {
  /** Share of the full width and height now drawn, 0.5 to 1. */ scale = 1;
  private sum = 0; private n = 0; private trial: { from: number; ms: number } | null = null; private rest = 0; private easy = 0; private top = 1; private hold = 0; private skip = 0;
  /** Device pixels to draw for each CSS pixel. */
  ratio(w: number, h: number, dpr: number, q: Quality) { return Math.min(dpr, 2, Math.sqrt(PIXELS[q] / Math.max(1, w * h))) * this.scale; }
  /** One frame took `ms`. True when `scale` has changed and the picture must be sized again. */
  frame(ms: number): boolean {
    if (ms > 250 || ms <= 0) return false; // loading, or a tab that was away
    if (this.skip > 0) { this.skip--; return false; } this.sum += ms; if (++this.n < FRAMES && this.sum < LONG) return false;
    const mean = this.sum / this.n, was = this.scale; this.sum = this.n = 0; this.rest = Math.max(0, this.rest - 1); if (this.hold > 0 && --this.hold === 0) this.top = 1;
    if (this.trial) { const t = this.trial, less = 1 - (this.scale / t.from) ** 2; this.trial = null; if (mean > t.ms * (1 - less * 0.25)) { this.scale = t.from; this.rest = 25; return this.changed(was); } }
    if (mean > SLOW) {
      this.easy = 0; if (this.rest || this.scale <= LEAST) return false;
      if (this.top > this.scale - 0.01) { this.top = this.scale * 0.95; this.hold = 60; }
      this.trial = { from: this.scale, ms: mean }; this.scale = Math.max(LEAST, this.scale * Math.max(0.75, Math.sqrt(16 / mean)));
    } else if (mean < FAST && this.scale < this.top) { if (++this.easy >= 6) { this.easy = 0; this.scale = Math.min(this.top, this.scale * 1.1); } }
    else this.easy = 0;
    return this.changed(was);
  }
  /** How a level begins: `ms` is what a frame took before play. True when the picture must be sized again. A slow card is spared the size it could not keep up. */
  open(ms: number): boolean {
    const was = this.scale; this.sum = this.n = this.rest = this.hold = this.easy = this.skip = 0; this.top = this.scale = 1; this.trial = null;
    if (ms > SLOW) { this.scale = Math.max(LEAST, Math.max(0.75, Math.sqrt(16 / ms))); }
    return this.changed(was);
  }
  /** The frames just after a change pay for new buffers, and say nothing of what is to come. */
  private changed(was: number) { if (this.scale === was) return false; this.skip = 8; return true; }
}
