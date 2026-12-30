/** How fast this computer plays, and what holds it back. First the slaughter: the game fights by itself while the picture is drawn in six ways, a second each in turn. Then the clearing of the Dark Wood, held still: as it is, with four times the pixels, and with as much in it as our limits allow. */
import { Mesh, MeshStandardNodeMaterial, type Object3D, type PointLight, SphereGeometry, Vector3 } from 'three/webgpu';
import { Bot, EXPERT } from './bot/bot.ts';
import type { Game } from './game.ts';

export const WAYS = { whole: 'As you play it', small: 'With a quarter of the pixels', big: 'With four times the pixels', bare: 'Without the words and bars', dark: 'With the shadows held still', none: 'With nothing drawn', wood: 'The Dark Wood, standing still', woodBig: 'The Dark Wood with four times the pixels', woodFull: 'The Dark Wood filled to our limits' } as const;
export type Way = keyof typeof WAYS; export type Place = 'slaughter' | 'wood'; const KEYS: Record<Place, Way[]> = { slaughter: ['whole', 'small', 'big', 'bare', 'dark', 'none'], wood: ['wood', 'woodBig', 'woodFull'] };
/** What a view may hold, shadows counted (CLAUDE.md). */
export const LIMIT = { draws: 450, triangles: 4e6 }; /** The point of the wood's route that looks out over the clearing. */ const CLEARING = 2, TURN = 1000, SETTLE = 8, ROUNDS = 8;
export interface Tally { way: Way; fps: number; /** Milliseconds: the middle frame, the slowest of twenty, and the game's own share. */ middle: number; slow: number; own: number; frames: number; /** From the start of our work to the end of the card's, the middle picture, ms. 0: this browser does not say. */ card: number; draws: number; triangles: number }
/** One frame: ms until the next, ms the game itself took, ms until the card had finished, and what was handed over. */
export type Frame = [gap: number, own: number, card?: number, draws?: number, triangles?: number];
export function tally(way: Way, frames: Frame[]): Tally {
  const at = (l: number[], q: number) => [...l].sort((a, b) => a - b)[Math.min(l.length - 1, Math.floor(l.length * q))] ?? 0, gaps = frames.map(f => f[0]), sum = gaps.reduce((a, b) => a + b, 0);
  return { way, fps: sum ? 1000 * gaps.length / sum : 0, middle: at(gaps, 0.5), slow: at(gaps, 0.95), own: at(frames.map(f => f[1]), 0.5), frames: gaps.length, card: at(frames.flatMap(f => f[2] ? [f[2]] : []), 0.5), draws: at(frames.map(f => f[3] ?? 0), 0.5), triangles: at(frames.map(f => f[4] ?? 0), 0.5) };
}
/** One frame as it was seen. `at`: his sword hand, from where he stands. `held`: the world stood still for a blow. `doing`: what he was about; between two different things nothing is counted. */
export interface Seen { gap: number; at: [number, number, number]; held: boolean; doing: string }
export interface Flow { /** Shares of all frames: late by half as much again as the middle one; and, while his hand is moving, standing still between two that moved. */ late: number; still: number; /** The longest frame, ms; one-frame leaps of the hand and stops of the world, both for a minute. */ worst: number; leaps: number; stops: number }
/** A picture can come 120 times a second and still look choppy: when frames come unevenly, or when what is in them does not move evenly. */
export function flowing(turns: Seen[][]): Flow {
  const all = turns.flat(), gaps = all.map(s => s.gap).sort((a, b) => a - b), mid = gaps[gaps.length >> 1] ?? 0, mins = gaps.reduce((a, b) => a + b, 0) / 60000 || 1; let still = 0, moves = 0, leaps = 0, stops = 0;
  for (const t of turns) {
    for (let i = 1; i < t.length; i++) if (t[i].held && !t[i - 1].held) stops++;
    for (let i = 1; i + 2 < t.length; i++) { const w = t.slice(i - 1, i + 3); if (w.some(s => s.held || s.doing !== w[0].doing)) continue; const d = (k: number) => Math.hypot(...w[k + 1].at.map((v, j) => v - w[k].at[j])), a = d(0), b = d(1), c = d(2), n = (a + c) / 2; if (n > 0.003) { moves++; if (b < n / 4) still++; } if (b > 0.1 && b > 3 * Math.max(a, c)) leaps++; }
  }
  return { late: gaps.filter(g => g > mid * 1.5).length / (gaps.length || 1), still: still / (moves || 1), worst: gaps.at(-1) ?? 0, leaps: leaps / mins, stops: stops / mins };
}
export interface Verdict { machine: string; tallies: Tally[]; flow: Flow }
export const smoothness = (f: Flow) => `${(f.late * 100).toFixed(1)}% of frames late, longest ${f.worst.toFixed(0)} ms; his sword hand stands still in ${(f.still * 100).toFixed(0)}% of the frames between two in which it moves, and leaps ${f.leaps.toFixed(0)} times a minute; the world stops ${f.stops.toFixed(0)} times a minute`;
/** The report in words, to be copied. */
export const written = (v: Verdict) => [`Dante’s Wager speed test. ${v.machine}`, ...v.tallies.map(t => `${WAYS[t.way]}: ${t.fps.toFixed(1)} frames a second (middle ${t.middle.toFixed(1)} ms, slow ${t.slow.toFixed(1)} ms, our own work ${t.own.toFixed(1)} ms, ${t.card ? `finished by the card after ${t.card.toFixed(1)} ms, ` : ''}${t.draws} draws, ${(t.triangles / 1e6).toFixed(2)}M triangles, ${t.frames} frames)`), `How smoothly it moves: ${smoothness(v.flow)}`].join('\n');

/** The card's own name, where the browser gives it. */
function card() {
  try { const gl = document.createElement('canvas').getContext('webgl'), e = gl?.getExtension('WEBGL_debug_renderer_info'), n = gl && e ? String(gl.getParameter(e.UNMASKED_RENDERER_WEBGL)) : ''; gl?.getExtension('WEBGL_lose_context')?.loseContext(); return /Apple M\d+(?: \w+)?|(?:NVIDIA|AMD|Radeon|GeForce|Intel)[^,(]*/.exec(n)?.[0].trim() ?? (n || 'unknown card'); } catch { return 'unknown card'; }
}
/** The computer and how it draws, in a line. */
export const machine = (g: Game) => { const c = g.r.domElement; return `${card()}, ${(g.r.backend as unknown as { device?: unknown }).device ? 'WebGPU' : 'WebGL'}, ${c.width} by ${c.height}, quality ${g.post.quality}`; };
export class Gauge {
  private g: Game; private done: (v: Verdict) => void; private got = new Map<Way, Frame[]>(); private order: Way[] = []; private way: Way = 'whole'; private since = 0; private n = 0; private last: [number, number, number, number] | null = null; private keys: Way[]; private place: Place; private extra: Mesh[] = []; private back: () => void = () => {}; private seen: Seen[][] = []; private hand: Object3D | undefined; private v = new Vector3(); over = false;
  constructor(g: Game, done: (v: Verdict) => void, place: Place = 'slaughter') {
    this.g = g; this.done = done; this.place = place; this.keys = KEYS[place]; for (const k of this.keys) this.got.set(k, []); this.hand = g.me.root.getObjectByName('RightHand'); while (g.sim.cutscene) g.sim.endCutscene(); if (place === 'wood') this.fill(); else g.bot = new Bot(g.sim, EXPERT, 1);
    // Every round has each way once, in an order that moves on, so that no way always has the thick of the fight.
    for (let r = 0; r < ROUNDS; r++) for (let i = 0; i < this.keys.length; i++) this.order.push(this.keys[((r % 2 ? i : this.keys.length - 1 - i) + r) % this.keys.length]); this.turn();
  }
  /** What the wood lacks to be as full as we allow: balls before the camera, each its own draw and its own shadow, drawn once now so that their shader is ready. */
  private fill() {
    const g = this.g; const s = g.sim, bot = new Bot(s, EXPERT, 1); for (let k = 0; k < 7200 && bot.i < CLEARING; k++) if (s.cutscene) s.endCutscene(); else s.step(bot.think()); while (s.cutscene) s.endCutscene(); g.ff(0); g.bot = null;
    const at = s.player.p, on = s.level.route[CLEARING + 1]!.p; g.rail.snap(at, Math.atan2(at.x - on.x, at.z - on.z)); for (let i = 0; i < 30; i++) g.frame(1e-4); const r = g.r.info.render, n = Math.max(0, Math.floor((LIMIT.draws - r.drawCalls) / 2)), side = Math.round(Math.sqrt(Math.max(0, LIMIT.triangles - r.triangles) / Math.max(1, n) / 4)); if (!n || side < 3) return;
    const ball = new SphereGeometry(0.12, side, side), skin = new MeshStandardNodeMaterial({ color: 0x665544 }), c = g.rail.cam; c.updateMatrixWorld(true);
    for (let i = 0; i < n; i++) { const m = new Mesh(ball, skin); m.castShadow = m.receiveShadow = true; m.position.set((i % 16 - 7.5) * 0.45, (Math.floor(i / 16) - 3.5) * 0.4, -9).applyMatrix4(c.matrixWorld); g.stage.scene.add(m); this.extra.push(m); } g.frame(1 / 60);
  }
  private turn() {
    this.back(); this.back = () => {}; const g = this.g, way = this.order.shift(); if (!way) { this.stop(true); return; } this.way = way; this.since = this.n = 0; if (way === 'whole') this.seen.push([]);
    for (const m of this.extra) m.visible = way === 'woodFull'; const scale = way === 'small' ? 0.5 : way === 'big' || way === 'woodBig' ? 2 : 1; if (g.pace.scale !== scale) { g.pace.scale = scale; g.resize(); }
    if (way === 'bare') { g.hud.root.style.visibility = 'hidden'; const u = g.hud.update; g.hud.update = () => {}; this.back = () => { g.hud.root.style.visibility = ''; g.hud.update = u; }; }
    if (way === 'none') { const r = g.post.render; g.post.render = () => {}; this.back = () => { g.post.render = r; }; }
    if (way === 'dark') { const was: [{ autoUpdate: boolean }, boolean][] = []; g.stage.scene.traverse(o => { const s = (o as PointLight).isLight && (o as PointLight).castShadow ? (o as PointLight).shadow : null; if (s) { was.push([s, s.autoUpdate]); s.autoUpdate = false; } }); this.back = () => { for (const [s, on] of was) s.autoUpdate = on; }; }
  }
  /** Draws one frame. `gap`: milliseconds since the last. */
  frame(gap: number) {
    if (this.over) return; const g = this.g; if (gap > 0 && gap < 1000) { if (++this.n > SETTLE) if (this.last) this.got.get(this.way)!.push([gap, ...this.last]); this.since += gap; }
    if (this.since > TURN) { this.turn(); if (this.over) return; }
    while (g.sim.cutscene) g.sim.endCutscene(); g.sim.player.hp = 100; const a = performance.now(); g.frame(this.place === 'wood' ? 1e-4 : gap / 1000); const own = performance.now() - a, r = g.r.info.render; g.clock(); this.last = [own, g.busy, r.drawCalls, r.triangles];
    if (this.way === 'whole' && this.n > SETTLE && this.hand) { const P = g.sim.player, o = g.me.root.position, h = this.hand.getWorldPosition(this.v); this.seen.at(-1)!.push({ gap, at: [h.x - o.x, h.y - o.y, h.z - o.z], held: g.sim.hitstop > 0, doing: P.state + (P.still > 0 ? '*' : '') }); }
  }
  /** Puts everything back. Only a test that ran to its end says anything. */
  stop(told = false) {
    if (this.over) return; this.over = true; this.back(); const g = this.g; if (this.extra.length) { for (const m of this.extra) g.stage.scene.remove(m); this.extra[0].geometry.dispose(); (this.extra[0].material as MeshStandardNodeMaterial).dispose(); this.extra = []; } g.bot = null; g.pace.open(0); g.resize(); g.paused = true; if (!told) return;
    this.done({ machine: machine(g), tallies: this.keys.map(k => tally(k, this.got.get(k)!)), flow: flowing(this.seen) });
  }
}
