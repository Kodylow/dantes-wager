/** How fast this computer plays the slaughter, and what holds it back: the game fights by itself while the picture is drawn in five ways, a second each in turn. */
import type { PointLight } from 'three/webgpu';
import { Bot, EXPERT } from './bot/bot.ts';
import type { Game } from './game.ts';

export const WAYS = { whole: 'As you play it', small: 'With a quarter of the pixels', bare: 'Without the words and bars', dark: 'With the shadows held still', none: 'With nothing drawn' } as const;
export type Way = keyof typeof WAYS; const KEYS = Object.keys(WAYS) as Way[], TURN = 1000, SETTLE = 8, ROUNDS = 8;
export interface Tally { way: Way; fps: number; /** Milliseconds: the middle frame, the slowest of twenty, and the game's own share. */ middle: number; slow: number; own: number; frames: number }
/** Frames as [how long until the next, how long the game itself took]. */
export function tally(way: Way, frames: [number, number][]): Tally {
  const at = (l: number[], q: number) => [...l].sort((a, b) => a - b)[Math.min(l.length - 1, Math.floor(l.length * q))] ?? 0, gaps = frames.map(f => f[0]), sum = gaps.reduce((a, b) => a + b, 0);
  return { way, fps: sum ? 1000 * gaps.length / sum : 0, middle: at(gaps, 0.5), slow: at(gaps, 0.95), own: at(frames.map(f => f[1]), 0.5), frames: gaps.length };
}
export interface Verdict { machine: string; tallies: Tally[] }
/** The report in words, to be copied. */
export const written = (v: Verdict) => [`Inferno speed test. ${v.machine}`, ...v.tallies.map(t => `${WAYS[t.way]}: ${t.fps.toFixed(1)} frames a second (middle ${t.middle.toFixed(1)} ms, slow ${t.slow.toFixed(1)} ms, our own work ${t.own.toFixed(1)} ms, ${t.frames} frames)`)].join('\n');

/** The card's own name, where the browser gives it. */
function card() {
  try { const gl = document.createElement('canvas').getContext('webgl'), e = gl?.getExtension('WEBGL_debug_renderer_info'), n = gl && e ? String(gl.getParameter(e.UNMASKED_RENDERER_WEBGL)) : ''; gl?.getExtension('WEBGL_lose_context')?.loseContext(); return /Apple M\d+(?: \w+)?|(?:NVIDIA|AMD|Radeon|GeForce|Intel)[^,(]*/.exec(n)?.[0].trim() ?? (n || 'unknown card'); } catch { return 'unknown card'; }
}
/** The computer and how it draws, in a line. */
export const machine = (g: Game) => { const c = g.r.domElement; return `${card()}, ${(g.r.backend as unknown as { device?: unknown }).device ? 'WebGPU' : 'WebGL'}, ${c.width} by ${c.height}, quality ${g.post.quality}`; };
export class Gauge {
  private g: Game; private done: (v: Verdict) => void; private got = new Map<Way, [number, number][]>(KEYS.map(k => [k, []])); private order: Way[] = []; private way: Way = 'whole'; private since = 0; private n = 0; private own = 0; private back: () => void = () => {}; over = false;
  constructor(g: Game, done: (v: Verdict) => void) {
    this.g = g; this.done = done; g.bot = new Bot(g.sim, EXPERT, 1);
    // Every round has each way once, in an order that moves on, so that no way always has the thick of the fight.
    for (let r = 0; r < ROUNDS; r++) for (let i = 0; i < KEYS.length; i++) this.order.push(KEYS[(i * (r % 2 ? 2 : 3) + r) % KEYS.length]); this.turn();
  }
  private turn() {
    this.back(); this.back = () => {}; const g = this.g, way = this.order.shift(); if (!way) { this.stop(true); return; } this.way = way; this.since = this.n = 0;
    const scale = way === 'small' ? 0.5 : 1; if (g.pace.scale !== scale) { g.pace.scale = scale; g.resize(); }
    if (way === 'bare') { g.hud.root.style.visibility = 'hidden'; const u = g.hud.update; g.hud.update = () => {}; this.back = () => { g.hud.root.style.visibility = ''; g.hud.update = u; }; }
    if (way === 'none') { const r = g.post.render; g.post.render = () => {}; this.back = () => { g.post.render = r; }; }
    if (way === 'dark') { const was: [{ autoUpdate: boolean }, boolean][] = []; g.stage.scene.traverse(o => { const s = (o as PointLight).isLight && (o as PointLight).castShadow ? (o as PointLight).shadow : null; if (s) { was.push([s, s.autoUpdate]); s.autoUpdate = false; } }); this.back = () => { for (const [s, on] of was) s.autoUpdate = on; }; }
  }
  /** Draws one frame. `gap`: milliseconds since the last. */
  frame(gap: number) {
    if (this.over) return; const g = this.g; if (gap > 0 && gap < 1000) { if (++this.n > SETTLE) this.got.get(this.way)!.push([gap, this.own]); this.since += gap; }
    if (this.since > TURN) { this.turn(); if (this.over) return; }
    while (g.sim.cutscene) g.sim.endCutscene(); g.sim.player.hp = 100; const a = performance.now(); g.frame(gap / 1000); this.own = performance.now() - a;
  }
  /** Puts everything back. Only a test that ran to its end says anything. */
  stop(told = false) {
    if (this.over) return; this.over = true; this.back(); const g = this.g; g.bot = null; g.pace.open(0); g.resize(); g.paused = true; if (!told) return;
    this.done({ machine: machine(g), tallies: KEYS.map(k => tally(k, this.got.get(k)!)) });
  }
}
