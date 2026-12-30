export type Dir = 'up' | 'down' | 'left' | 'right';
interface Box { left: number; right: number; top: number; bottom: number }
/** The nearest box in a direction, or -1. Things straight ahead win over things nearer but to one side. */
export function nearest(from: Box, list: Box[], dir: Dir): number {
  let best = -1, low = Infinity; const flip = (b: Box): Box => dir === 'down' ? b : dir === 'up' ? { left: b.left, right: b.right, top: -b.bottom, bottom: -b.top } : dir === 'right' ? { left: b.top, right: b.bottom, top: b.left, bottom: b.right } : { left: b.top, right: b.bottom, top: -b.right, bottom: -b.left }; const a = flip(from);
  list.forEach((q, i) => { const b = flip(q); if (b.top + b.bottom <= a.top + a.bottom + 4 || b.top < a.top + 2) return; const away = Math.max(0, b.top - a.bottom), side = Math.max(0, b.left - a.right, a.left - b.right), s = away + side * 3 + Math.abs(b.left + b.right - a.left - a.right) * 0.02; if (s < low) { low = s; best = i; } });
  return best;
}
export interface Scope { /** Escape, B, and the menu button. */ back?: () => void; /** Q and E, Page Up and Page Down, or the shoulder buttons: to the page beside this one. */ turn?: (n: -1 | 1) => void; /** Milliseconds before confirm works, so a held button cannot choose. */ guard?: number; focus?: HTMLElement | null }
const KEYS: Record<string, Dir> = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' };
const ITEMS = 'button,textarea,a[href],input:not([type=radio]),input[type=radio]:checked';

/** Moves focus through whatever menu is on top, by arrow keys, Tab, or gamepad. While one is open the game does not see the keys. */
export class Nav {
  private stack: { root: HTMLElement; o: Scope; at: number; was: Element | null }[] = []; private held = new Map<string, number>(); private prev: boolean[] = []; private ready: boolean[] = []; private running = false;
  /** Set while a key is being bound: everything passes through untouched. */
  idle = false;
  /** Something was gone to, chosen, or turned over. */ onHand: (did: 'move' | 'turn' | 'take') => void = () => {};
  constructor() {
    addEventListener('click', e => { const s = this.top, b = (e.target as HTMLElement).closest?.('button,label'); if (s && b && s.root.contains(b) && b.getAttribute('aria-disabled') !== 'true') this.onHand(b.classList.contains('tab') ? 'turn' : 'take'); }, true);
    addEventListener('keydown', e => this.key(e), true); const mouse = () => { document.documentElement.dataset.nav = 'mouse'; };
    addEventListener('pointermove', e => { if (!e.movementX && !e.movementY) return; const s = this.top; if (!s) return; mouse(); const b = (e.target as HTMLElement).closest?.<HTMLElement>('button'); if (b && s.root.contains(b) && document.activeElement !== b) { b.focus({ preventScroll: true }); this.onHand('move'); } });
    addEventListener('pointerdown', mouse, true); document.documentElement.dataset.nav = 'keys';
  }
  private get top() { return this.stack.at(-1); }
  get open() { return this.stack.length > 0; }
  /** Give the menu under `root` the keys. Returns the way to take them back. */
  enter(root: HTMLElement, o: Scope = {}): () => void {
    const s = { root, o, at: performance.now(), was: document.activeElement }; this.stack.push(s); this.held.clear(); this.pads(true); (o.focus ?? this.items(root)[0])?.focus({ preventScroll: true }); if (!this.running) { this.running = true; requestAnimationFrame(this.poll); }
    return () => { const i = this.stack.indexOf(s); if (i < 0) return; const last = i === this.stack.length - 1; this.stack.splice(i, 1); this.pads(true); if (last) if (this.top?.root.contains(s.was)) (s.was as HTMLElement).focus({ preventScroll: true }); else (document.activeElement as HTMLElement | null)?.blur?.(); };
  }
  private items(root: HTMLElement) { return [...root.querySelectorAll<HTMLElement>(ITEMS)].filter(e => !(e as HTMLButtonElement).disabled && e.getClientRects().length > 0); }
  private key(e: KeyboardEvent) {
    const s = this.top; if (!s || this.idle || e.metaKey || e.ctrlKey || e.altKey) return; e.stopPropagation(); document.documentElement.dataset.nav = 'keys'; delete document.documentElement.dataset.pad; const early = performance.now() - s.at < (s.o.guard ?? 200);
    if (e.code === 'Escape') { e.preventDefault(); if (!early && !e.repeat) s.o.back?.(); return; }
    if (e.code === 'Tab') { e.preventDefault(); this.step(e.shiftKey ? -1 : 1); return; }
    if (e.code === 'Enter' || e.code === 'NumpadEnter' || e.code === 'Space') { if (early || e.repeat) e.preventDefault(); else if (!s.root.contains(document.activeElement)) { e.preventDefault(); this.items(s.root)[0]?.focus(); } return; }
    const n = e.code === 'KeyQ' || e.code === 'PageUp' ? -1 : e.code === 'KeyE' || e.code === 'PageDown' ? 1 : 0; if (n && s.o.turn && document.activeElement?.tagName !== 'TEXTAREA') { e.preventDefault(); if (!early && !e.repeat) { this.onHand('turn'); s.o.turn(n); } return; }
    const d = KEYS[e.code]; if (!d) return; const t = document.activeElement as HTMLInputElement | null; if ((d === 'left' || d === 'right') && t?.tagName === 'INPUT' && t.type !== 'checkbox' || t?.tagName === 'TEXTAREA' && t.value) return; // the browser moves sliders and radios, and the caret among words
    e.preventDefault(); this.move(d);
  }
  private step(n: number) { const s = this.top!, l = this.items(s.root), i = l.indexOf(document.activeElement as HTMLElement); this.go(l[(i + n + l.length) % l.length]); }
  private go(e?: HTMLElement) { if (!e) return; if (e !== document.activeElement) this.onHand('move'); e.focus({ preventScroll: true }); (e.closest<HTMLElement>('.row') ?? e).scrollIntoView({ block: 'nearest' }); }
  move(d: Dir) {
    const s = this.top; if (!s) return; const l = this.items(s.root), cur = document.activeElement as HTMLElement; if (!l.includes(cur)) return this.go(l[0]);
    if (d === 'left' || d === 'right') { const t = cur as HTMLInputElement, n = d === 'left' ? -1 : 1; if (t.type === 'range') { n < 0 ? t.stepDown() : t.stepUp(); t.dispatchEvent(new Event('input', { bubbles: true })); return; } if (t.type === 'radio') { const g = [...s.root.querySelectorAll<HTMLInputElement>(`input[name="${t.name}"]`)], o = g[g.indexOf(t) + n]; if (o) { o.click(); o.focus(); } return; } }
    const rest = l.filter(e => e !== cur), i = nearest(cur.getBoundingClientRect(), rest.map(e => e.getBoundingClientRect()), d); if (i >= 0) this.go(rest[i]); else if (d === 'down') this.go(l[0]); else if (d === 'up') this.go(l.at(-1));
  }
  /** Buttons act when let go, so the press that closes a menu is never also a jump. */
  private activePad: number | null = null;
  private pads(quiet = false): { down: number[]; up: number[] } {
    let g: Gamepad | null = null; for (const p of navigator.getGamepads?.() ?? []) if (p?.connected && (!g || p.timestamp > g.timestamp)) g = p;
    const on = g ? g.buttons.map(b => b.pressed || b.value > 0.5) : []; if (g) { on[12] ||= (g.axes[1] ?? 0) < -0.6; on[13] ||= (g.axes[1] ?? 0) > 0.6; on[14] ||= (g.axes[0] ?? 0) < -0.6; on[15] ||= (g.axes[0] ?? 0) > 0.6; }
    const index = g?.index ?? null;
    if (index !== this.activePad) {
      // Buttons held through a disconnect cannot confirm, leave or turn a
      // page on release. Directional navigation can resume immediately.
      this.activePad = index; this.prev = on.slice(0, 12); this.ready = [];
      for (let i=0; i<4; i++) this.held.delete('d'+i);
    }
    const down: number[] = [], up: number[] = []; on.forEach((x, i) => { if (x && !this.prev[i]) { down.push(i); this.ready[i] = true; } else if (!x && this.prev[i] && this.ready[i]) up.push(i); }); if (quiet) this.ready = []; this.prev = on; return quiet ? { down: [], up: [] } : { down, up };
  }
  private poll = () => {
    const s = this.top; if (!s) { this.running = false; return; } requestAnimationFrame(this.poll); if (this.idle) { this.pads(true); return; }
    const { down, up } = this.pads(), now = performance.now(); if (down.length) { document.documentElement.dataset.nav = 'keys'; document.documentElement.dataset.pad = ''; s.root.dispatchEvent(new Event('padpress')); if (this.top !== s) return; } if (now - s.at < (s.o.guard ?? 200)) return;
    if (s.o.turn && (up.includes(4) || up.includes(5))) { this.onHand('turn'); s.o.turn(up.includes(4) ? -1 : 1); return; }
    (['up', 'down', 'left', 'right'] as const).forEach((d, i) => { const k = `d${i}`; if (!this.prev[12 + i]) { this.held.delete(k); return; } const next = this.held.get(k); if (down.includes(12 + i)) { this.held.set(k, now + 380); this.move(d); } else if (next !== undefined && now > next) { this.held.set(k, now + 110); this.move(d); } });
    if (up.includes(0)) { const a = document.activeElement as HTMLElement | null; if (a && s.root.contains(a)) a.click(); else this.items(s.root)[0]?.focus(); } else if (up.includes(1) || up.includes(9)) s.o.back?.();
  };
}
