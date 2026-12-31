import { destination } from './field.ts';
import type { Sim } from '../sim/sim.ts';
import type { Level, Mover, Solid, V3 } from '../sim/types.ts';
import { AHEAD, LOST, type Way } from '../teach/way.ts';
import { place, type Eye } from './cues.ts';
import { art, h } from './dom.ts';
import { starPath } from './ornament.ts';

/** The small map: metres from him to its rim, pixels from its middle to its rim, metres of land drawn at a time, and how far he may go from the middle of that before it is drawn again. */
const VIEW = 29, RIM = 92, LAND = 132, STRAY = 34, K = RIM / VIEW, SIDE = LAND * K, FOES = 18, DOTS = Math.floor(AHEAD / 3.4), DECKS = 8;
/** What stands above his feet by more than this is a ledge, and by more than that a wall. */
const LEDGE = 0.7, WALL = 3.5, HEAD = 1.7;
const WATER = /water|pitch|blood|styx|lake/;

/** One block as the map sees it: its outline from above. */
interface Block { s: Solid; top: number; bot: number; r: number; cos: number; sin: number }
const blocks = (l: Level, but: Set<string>): Block[] => l.solids.filter(s => !but.has(s.id) && s.skin !== 'none').map(s => ({ s, top: s.c.y + s.h.y, bot: s.c.y - s.h.y, r: Math.hypot(s.h.x, s.h.z), cos: Math.cos(s.yaw), sin: Math.sin(s.yaw) }));
type Tone = 'over' | 'wall' | 'ledge' | 'floor' | 'low' | 'deep' | 'pit' | null;
/** What a block is to a man whose feet are at `y`. Stone over his head is only outlined, so that a floor beneath another can be read. */
export function toneOf(top: number, bot: number, y: number): Tone {
  if (bot > y + HEAD) return top < y + 16 ? 'over' : null;
  if (top > y + WALL) return 'wall'; if (top > y + LEDGE) return 'ledge'; const d = y - top; return d < 1.6 ? 'floor' : d < 5 ? 'low' : d < 13 ? 'deep' : d < 30 ? 'pit' : null;
}
const FILL: Record<Exclude<Tone, null>, string> = { over: '', wall: '#1c1614', ledge: '#dcc698', floor: '#a08a66', low: '#6b5a44', deep: '#433a35', pit: '#22242a' };
const ORDER_OF: Record<Exclude<Tone, null>, number> = { pit: 0, deep: 1, low: 2, floor: 3, ledge: 4, wall: 5, over: 6 };

/** Draws the land about (cx, cz) as it is to a man standing at height `y`. `shade`: the colour of ground by its height, instead of by how far it lies below him. The context is already set so that one unit is a metre and the middle is (cx, cz). `px`: pixels to a metre. */
function land(c: CanvasRenderingContext2D, s: Sim, all: Block[], cx: number, cz: number, y: number, reach: number, px: number, shade?: (top: number) => string) {
  const line = 1 / px, seen: { b: Block; t: Exclude<Tone, null> }[] = [];
  for (const b of all) { if (s.hidden.has(b.s.id) || Math.abs(b.s.c.x - cx) > reach + b.r || Math.abs(b.s.c.z - cz) > reach + b.r) continue; const t = toneOf(b.top, b.bot, y); if (t) seen.push({ b, t }); }
  seen.sort((a, b) => ORDER_OF[a.t] - ORDER_OF[b.t] || a.b.top - b.b.top);
  const path = (b: Block) => { const { x, z } = b.s.h, at = (u: number, v: number): [number, number] => [b.s.c.x + u * b.cos + v * b.sin, b.s.c.z - u * b.sin + v * b.cos]; c.beginPath(); c.moveTo(...at(-x, -z)); c.lineTo(...at(x, -z)); c.lineTo(...at(x, z)); c.lineTo(...at(-x, z)); c.closePath(); };
  c.lineJoin = 'round'; const cut = hatch(c, px);
  for (const { b, t } of seen) {
    path(b); if (t === 'over') { c.setLineDash([3 * line, 4 * line]); c.strokeStyle = '#d8c7a53a'; c.lineWidth = line; c.stroke(); c.setLineDash([]); continue; }
    c.fillStyle = WATER.test(b.s.skin ?? '') ? t === 'pit' || t === 'deep' ? '#1d2a30' : '#34505a' : t === 'wall' ? cut : shade && t !== 'pit' ? shade(b.top) : FILL[t]; c.fill();
    // A wall he can climb has a bright edge; one he cannot is dark right up to it.
    if (t === 'wall') { c.strokeStyle = b.s.climb ? '#e8a765' : '#8d7b5f'; c.lineWidth = (b.s.climb ? 1.7 : 1) * line; c.stroke(); } else if (t !== 'pit') { c.strokeStyle = t === 'ledge' && !shade ? '#fff0cf' : '#0d090a80'; c.lineWidth = line; c.stroke(); }
  }
  const zone = (z: { c: V3; h: V3 }, fill: string) => { if (Math.abs(z.c.y - y) > z.h.y + 5 || Math.abs(z.c.x - cx) > reach + z.h.x || Math.abs(z.c.z - cz) > reach + z.h.z) return; c.fillStyle = fill; c.fillRect(z.c.x - z.h.x, z.c.z - z.h.z, z.h.x * 2, z.h.z * 2); };
  c.globalCompositeOperation = 'source-atop'; // on the ground, and not over the void
  for (const f of s.level.surfaces) if (s.isOn(f.id)) zone(f.zone, f.kind === 'mire' ? '#4b5a2c8c' : f.kind === 'ice' ? '#a9ccd970' : '#47758a8c');
  for (const q of s.level.hazards) if (s.isOn(q.id) && q.kind !== 'gaze') zone(q.zone, '#c4392b66'); c.globalCompositeOperation = 'source-over';
}
/** Stone cut through is ruled on the slant, as an engraver does it, so that a wall is never taken for a drop. */
let ruled: HTMLCanvasElement | null = null;
function hatch(c: CanvasRenderingContext2D, px: number) { if (!ruled) { ruled = document.createElement('canvas'); ruled.width = ruled.height = 8; const g = ruled.getContext('2d')!; g.fillStyle = FILL.wall; g.fillRect(0, 0, 8, 8); g.strokeStyle = '#8d7b5f'; g.lineWidth = 1.3; g.beginPath(); for (const k of [-8, 0, 8]) { g.moveTo(k - 1, 9); g.lineTo(k + 9, -1); } g.stroke(); } const p = c.createPattern(ruled, 'repeat')!; p.setTransform(new DOMMatrix().scale(1 / px)); return p; }
const dpr = () => Math.min(2, Math.max(1, devicePixelRatio || 1));

/** The small map in the corner, the star that shows the way in the world, and the great map.
 *  What changes in each frame is only moved, turned and faded. The land itself is painted when he has gone a good way across it, or up or down by a floor: seldom, and never on the way to a frame that needs it. */
export class Chart {
  private distance = h('span', { class: 'guide-range' });
  private arrow = h('span', { class: 'guide-arrow' }, '➤');
  root = h('div', { class: 'wayfinder', 'aria-hidden': 'true' }); /** In the world, where the way leads. */ star = art('guide', `<svg viewBox="-20 -20 40 40"><path d="${starPath(18)}"/></svg>`);
  /** What he wants to see of it. */ mode: 'way' | 'map' | 'off' = 'way'; /** Turns with the view, or keeps the same side up. */ turns = true;
  private ground = h('div', { class: 'land' }); private sheets = [h('canvas'), h('canvas')]; private front = 0; private me: HTMLElement; private goal: HTMLElement; private boss = h('i', { class: 'foe great' });
  private foes: { e: HTMLElement; on: boolean; cls: string }[] = []; private dots: HTMLElement[] = []; private decks: { e: HTMLElement; id: string }[] = [];
  private sim: Sim | null = null; private all: Block[] = []; private movers: { m: Mover; s: Solid }[] = []; private cx = 0; private cz = 0; private y = 0; private since = 9; private stale = true; private n = 0; private point = -1; private asked = 0; private shown = 0;
  constructor() {
    this.star.append(this.distance, this.arrow);
    const disc = h('div', { class: 'disc' }, this.ground); this.ground.append(...this.sheets); for (const c of this.sheets) c.style.cssText = `width:${SIDE}px;height:${SIDE}px;left:${-SIDE / 2}px;top:${-SIDE / 2}px`;
    for (let i = 0; i < DECKS; i++) { const e = h('i', { class: 'deck' }); this.decks.push({ e, id: '' }); this.ground.append(e); } for (let i = 0; i < DOTS; i++) { const e = h('i', { class: 'dot' }); this.dots.push(e); this.ground.append(e); } for (let i = 0; i < FOES; i++) { const e = h('i', { class: 'foe' }); this.foes.push({ e, on: false, cls: 'foe' }); this.ground.append(e); } this.ground.append(this.boss);
    this.me = art('me', '<svg viewBox="-10 -10 20 20"><path d="M0-9L6.500 7 0 3.500-6.500 7z"/></svg>'); this.goal = art('goal', `<svg viewBox="-12 -20 24 40"><path class="star" d="${starPath(10)}"/><path class="up" d="M-5-12L0-18 5-12"/><path class="down" d="M-5 12L0 18 5 12"/></svg>`);
    this.root.append(disc, art('rim', `<svg viewBox="-100 -100 200 200"><circle r="93.500"/><circle class="fine" r="97.500"/>${[0, 90, 180, 270].map(a => `<path transform="rotate(${a})" d="M0-100L4-94 0-88-4-94z"/>`).join('')}</svg>`), this.me, this.goal);
  }
  /** Something that stood is gone, or the other way about. */ redraw() { this.stale = true; }
  /** For six seconds, or as long as he looks, the star stands in the world. */ show(secs = 6) { this.asked = secs; }

  private paint(s: Sim) {
    const P = s.player.p, k = dpr(), c = this.sheets[1 - this.front]!, w = Math.round(SIDE * k); if (c.width !== w) c.width = c.height = w; const g = c.getContext('2d')!; this.cx = P.x; this.cz = P.z; this.y = P.y; this.since = 0; this.stale = false;
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, w, w); const px = K * k; g.setTransform(px, 0, 0, px, w / 2 - this.cx * px, w / 2 - this.cz * px); land(g, s, this.all, this.cx, this.cz, this.y, LAND / 2, px);
    this.sheets[this.front]!.classList.remove('on'); this.front = 1 - this.front; c.classList.add('on'); this.point = -1;
  }
  update(s: Sim, way: Way, eye: Eye | null, off: boolean, dt: number) {
    if (s !== this.sim) { this.sim = s; const own = new Set(s.level.movers.map(m => m.solid)); this.all = blocks(s.level, own); this.movers = s.level.movers.filter(m => !m.hit).flatMap(m => { const q = s.level.solids.find(x => x.id === m.solid); return q ? [{ m, s: q }] : []; }); this.stale = true; this.since = 9; this.asked = 0; for (const d of this.decks) d.id = ''; }
    const P = s.player, p = P.p, on = !off && this.mode !== 'off'; this.root.classList.toggle('on', on); this.since += dt; this.asked = Math.max(0, this.asked - dt); this.n++;
    const target = way.star(p); this.lead(way, target?.p ?? null, s, eye, !off && (this.asked > 0 && this.mode === 'way' || s.sensing || this.mode === 'way' && way.lost > LOST.light && !s.inCombat && !s.guardians.active), dt); if (!on) return;
    // He is on a new floor once he stands on it: in the air the land keeps still beneath him.
    const footed = P.state === 'ground' || P.state === 'climb', far = Math.hypot(p.x - this.cx, p.z - this.cz); if (far > STRAY || this.since > 0.6 && (this.stale || footed && Math.abs(p.y - this.y) > 1.3)) this.paint(s);
    const m = eye?.matrixWorldInverse.elements, yaw = !this.turns ? 0 : m ? Math.atan2(m[2]!, m[10]!) : P.yaw, cos = Math.cos(yaw), sin = Math.sin(yaw), dx = p.x - this.cx, dz = p.z - this.cz;
    this.ground.style.transform = `translate(${(-(dx * cos - dz * sin) * K).toFixed(2)}px,${(-(dx * sin + dz * cos) * K).toFixed(2)}px) rotate(${yaw.toFixed(4)}rad)`; this.me.style.transform = `rotate(${(yaw - P.yaw).toFixed(3)}rad)`;
    if (this.n % 3 === 0) this.crowd(s); this.ride(s);
    if (this.mode === 'way' && (way.i !== this.point || this.n % 20 === 0)) { this.point = way.i; const a = way.ahead(p); this.dots.forEach((d, i) => { const q = a[i]; d.style.opacity = q ? (0.95 - i / DOTS * 0.6).toFixed(2) : '0'; if (q) d.style.transform = this.at(q.x, q.z); }); }
    this.ground.classList.toggle('bare', this.mode !== 'way');
    if (target && this.mode === 'way') { const x = target.p.x - p.x, z = target.p.z - p.z, u = (x * cos - z * sin) * K, v = (x * sin + z * cos) * K, l = Math.hypot(u, v), q = l > RIM ? RIM / l : 1, up = target.p.y - p.y; this.goal.style.transform = `translate(${(u * q).toFixed(1)}px,${(v * q).toFixed(1)}px)`; this.goal.dataset.lies !== (up > 2.2 ? 'up' : up < -2.2 ? 'down' : '') && (this.goal.dataset.lies = up > 2.2 ? 'up' : up < -2.2 ? 'down' : ''); }
    this.goal.classList.toggle('on', !!target && this.mode === 'way');
  }
  private at(x: number, z: number) { return `translate(${((x - this.cx) * K).toFixed(1)}px,${((z - this.cz) * K).toFixed(1)}px)`; }
  /** The nearest of them. Filled on his own floor, a ring above it, small and dim below; pale while they have not seen him. */
  private crowd(s: Sim) {
    const p = s.player.p, r = VIEW + 2, near: { x: number; z: number; d: number; cls: string }[] = [];
    for (const e of s.enemies) { if (e.state === 'dead' || e.state === 'dormant') continue; const d = Math.hypot(e.p.x - p.x, e.p.z - p.z), idle = e.state === 'idle', up = e.p.y - p.y; if (d > r || Math.abs(up) > 14 || idle && d > 24) continue; near.push({ x: e.p.x, z: e.p.z, d, cls: `foe${idle ? ' idle' : ''}${up > 2.4 ? ' up' : up < -2.4 ? ' down' : ''}${e.rival ? ' great' : e.common ? ' many' : ''}` }); }
    if (near.length > FOES) near.sort((a, b) => a.d - b.d); this.foes.forEach((f, i) => { const q = near[i]; if (!q) { if (f.on) { f.on = false; f.e.className = 'foe'; f.cls = 'foe'; } return; } f.on = true; f.e.style.transform = this.at(q.x, q.z); if (f.cls !== q.cls) { f.cls = q.cls; f.e.className = `${q.cls} on`; } else if (!f.e.classList.contains('on')) f.e.classList.add('on'); });
    const g = s.guardians.active?.solids[0]?.c; this.boss.classList.toggle('on', !!g && Math.hypot(g.x - p.x, g.z - p.z) < r); if (g) this.boss.style.transform = this.at(g.x, g.z);
  }
  /** What moves and can be stood on. */
  private ride(s: Sim) {
    if (!this.movers.length) return; const p = s.player.p;
    if (this.n % 15 === 0) { const near = this.movers.flatMap(q => { const c = s.world.solid(q.s.id)?.c, up = c ? c.y + q.s.h.y - p.y : 99, d = c ? Math.hypot(c.x - p.x, c.z - p.z) : 99; return d < VIEW + 12 && Math.abs(up) < 12 && !s.hidden.has(q.s.id) ? [{ q, d, up }] : []; }).sort((a, b) => a.d - b.d).slice(0, DECKS), want = new Set(near.map(n => n.q.s.id)); for (const d of this.decks) if (d.id && !want.has(d.id)) { d.id = ''; d.e.style.opacity = '0'; }
      for (const { q, up } of near) { let d = this.decks.find(d => d.id === q.s.id); if (!d) { d = this.decks.find(d => !d.id)!; d.id = q.s.id; d.e.style.cssText = `width:${(q.s.h.x * 2 * K).toFixed(1)}px;height:${(q.s.h.z * 2 * K).toFixed(1)}px;margin:${(-q.s.h.z * K).toFixed(1)}px ${(-q.s.h.x * K).toFixed(1)}px`; } d.e.style.opacity = Math.abs(up) < 2 ? '1' : '.5'; } }
    for (const d of this.decks) if (d.id) { const c = s.world.solid(d.id); if (c) d.e.style.transform = `${this.at(c.c.x, c.c.z)} rotate(${(-c.yaw).toFixed(3)}rad)`; }
  }
  /** The star in the world. It comes and goes softly, and stands at the edge of the picture when what it marks is behind him. */
  private lead(way: Way, p: V3 | null, s: Sim, eye: Eye | null, on: boolean, dt: number) {
    this.shown += ((on && p ? 1 : 0) - this.shown) * Math.min(1, dt * 6); const lit = this.shown > 0.02 && !!p && !!eye; this.star.classList.toggle('on', lit); if (!lit) return;
    const q = place(eye!, { x: p!.x, y: p!.y + 1.4, z: p!.z }), d = Math.hypot(p!.x - s.player.p.x, p!.y - s.player.p.y, p!.z - s.player.p.z), z = Math.max(0.55, Math.min(1.25, 14 / (d + 4))); const words = s.sensing ? destination(way, s.player.p) : '';
    if (this.distance.textContent !== words) this.distance.textContent = words;
    this.distance.style.transform = `translateX(-50%) scale(${1 / z})`;
    this.arrow.hidden = !q.out;
    if (q.out) this.arrow.style.transform = `rotate(${q.turn}rad) translateX(30px)`;
    const margin = words ? Math.min(0.45, 114 / innerWidth) : 0;
    q.x = Math.min(1 - margin, Math.max(margin, q.x));
    if (words) q.y = Math.min(q.y, 1 - 64 / innerHeight);
    this.star.style.opacity = (this.shown * (d < 2.5 ? 0 : 0.95)).toFixed(2); this.star.style.transform = `translate(${(q.x * innerWidth).toFixed(1)}px,${(q.y * innerHeight).toFixed(1)}px) scale(${z.toFixed(3)})`;
  }

  /** All he has come through, drawn at the height it was walked at, with the piece nearest to `at` on top. Null where there is nothing to draw. */
  great(s: Sim, way: Way, lift: number, w: number, ht: number): HTMLElement | null {
    const known = way.known(); if (!known.length) return null;
    const target = this.mode === 'way' ? way.star(s.player.p) : null;
    const bounds = [...known, s.player.p, s.checkpoint];
    if (target) bounds.push(target.p); const p = s.player.p, y = p.y + lift, R = 21; let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity; for (const q of bounds) { x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); z0 = Math.min(z0, q.z); z1 = Math.max(z1, q.z); }
    x0 -= R + 3; x1 += R + 3; z0 -= R + 3; z1 += R + 3; const lie = x1 - x0 < z1 - z0 && w > ht, W = lie ? z1 - z0 : x1 - x0, H = lie ? x1 - x0 : z1 - z0, k = dpr(), fit = Math.min(w / W, ht / H, 6), c = h('canvas', { role: 'img', 'aria-label': 'A map of the ground you have covered' }); c.width = Math.round(W * fit * k); c.height = Math.round(H * fit * k); c.style.width = `${W * fit}px`;
    const g = c.getContext('2d')!, f = fit * k, all = this.all; if (lie) g.setTransform(0, f, -f, 0, z1 * f, -x0 * f); else g.setTransform(f, 0, 0, f, -x0 * f, -z0 * f); const base = g.getTransform();
    // A disc of land for each place he has been, the furthest from this height first, so that the floor asked for lies uppermost and the rest shows round it.
    const thin: V3[] = []; for (const q of [...known].reverse()) if (!thin.some(o => Math.hypot(o.x - q.x, o.z - q.z) < 8 && Math.abs(o.y - q.y) < 2)) thin.push(q); thin.sort((a, b) => Math.abs(b.y - y) - Math.abs(a.y - y)); // The same ground has the same colour from wherever it was seen: bright on the floor asked for, darker the further above or below.
    const mix = (top: number) => { const u = Math.min(1, Math.max(0, Math.abs(top - y) - 1) / 24) ** 0.7, m = (a: number, b: number) => Math.round(a + (b - a) * u); return `rgb(${m(184, 58)},${m(158, 49)},${m(116, 46)})`; };
    for (const q of thin) { g.save(); g.beginPath(); g.arc(q.x, q.z, R, 0, 7); g.clip(); g.fillStyle = '#0d0808'; g.fill(); land(g, s, all, q.x, q.z, q.y, R, f, mix); g.restore(); }
    const dot = (q: V3, r: number, fill: string) => { g.fillStyle = fill; g.beginPath(); g.arc(q.x, q.z, r * k / f, 0, 7); g.fill(); }; for (const q of way.crumbs) dot(q, 1.4, '#f0e4cd70'); if (this.mode === 'way') for (const q of way.ahead(p, 5, 90)) dot(q, 1.7, '#ff9a4d');
    const mark = (q: V3, d: string, z: number, turn: number, fill: string) => { g.setTransform(base); g.translate(q.x, q.z); g.rotate(turn); g.scale(z * k / f, z * k / f); const path = new Path2D(d); g.lineWidth = 4 / z; g.strokeStyle = '#0a0607'; g.stroke(path); g.fillStyle = fill; g.fill(path); }; mark(s.checkpoint, 'M0-8L7 0 0 8-7 0Z', 1, 0, '#93d7ca');
    if (target) mark(target.p, starPath(12), 1, 0, '#f3c969'); mark(p, 'M0-9L6.500 7 0 3.500-6.500 7z', 1.3, -s.player.yaw, '#fff8ea'); return c;
  }
}
