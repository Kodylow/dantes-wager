import type { Line, Scene } from '../../story/types.ts';

/** Words said over play, while he walks: one line after another, and then quiet. Nothing stops for them. A fight or a scene puts an end to them, and what was not said is still in the book. */
export class Talk {
  private s: Scene | null = null; private i = 0; private t = 0; private wait = 0;
  private say: (l: Line | null) => void; private over: (id: string) => void;
  constructor(say: (l: Line | null) => void, over: (id: string) => void) { this.say = say; this.over = over; }
  get now() { return this.s?.id ?? null; }
  /** A second talk waits for nobody: it takes the place of the first. */
  begin(s: Scene) { this.s = s; this.i = -1; this.t = 0; this.wait = 0.4; }
  /** `held`: something else has the stage. */
  update(dt: number, held: boolean) {
    const s = this.s; if (!s) return; if (held) return this.stop(); if (this.wait > 0) { this.wait -= dt; if (this.wait > 0) return; }
    if (this.i >= 0) { this.t += dt; if (this.t < s.shots[this.i].dur) return; }
    this.i++; this.t = 0; const x = s.shots[this.i]; if (!x) { const id = s.id; this.s = null; this.say(null); this.over(id); return; } this.say(x.line ?? null);
  }
  /** On to the next thing said, or out of it after the last. */
  next() { if (this.s && this.i >= 0) this.t = Infinity; }
  stop() { if (!this.s) return; const id = this.s.id, begun = this.i >= 0; this.s = null; if (begun) this.say(null); this.over(id); }
}
