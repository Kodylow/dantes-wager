import { before, great, keyOf, RECORDED, STILL } from '../../story/spoken.ts';
import type { Line, Scene } from '../../story/types.ts';
import type { Mixer } from './mixer.ts';

/** The preview and the friends build store one file per canto (tools/pack-voices.mjs).
 * Four bytes give the table length, then offsets and sizes, then the original recordings. */
const bundled = import.meta.env.MODE === 'friends' || !!import.meta.env.VITE_PREVIEW;
const packs = new Map<string, Promise<(k: string) => ArrayBuffer>>();
const bytes = async (path: string) => { const x = await fetch(new URL(`assets/sound/voices/${path}`, document.baseURI)); if (!x.ok) throw new Error(`${x.status}`); return x.arrayBuffer(); };
function unpack(k: string) {
  const canto = k.split('.')[0]; let p = packs.get(canto);
  if (!p) { packs.set(canto, p = bytes(`${canto}.bin`).then(a => { const n = new DataView(a).getUint32(0, true), at = JSON.parse(new TextDecoder().decode(new Uint8Array(a, 4, n))) as Record<string, [number, number]>; return (k: string) => { const [from, len] = at[k]; return a.slice(4 + n + from, 4 + n + from + len); }; })); p.catch(() => packs.delete(canto)); }
  return p.then(f => f(k));
}

/** The poem said aloud in the scenes. The files are fetched when a place is entered and opened when a scene begins, for opened speech is large and a level holds many minutes of it. */
export class Speech {
  private mix: Mixer; private raw = new Map<string, Promise<ArrayBuffer | null>>(); private open = new Map<string, Promise<AudioBuffer | null>>(); private now: { g: GainNode; s: AudioBufferSourceNode | null } | null = null; private scene = '';
  /** While this is ahead of the clock, everything else steps back. */ until = -1; great = false;
  constructor(mix: Mixer) { this.mix = mix; }
  private fetch(k: string) { let r = this.raw.get(k); if (!r) this.raw.set(k, r = (bundled ? unpack(k) : bytes(`${k}.mp3`)).catch(e => { console.warn('No voice for', k, e); this.raw.delete(k); return null; })); return r; }
  private get(k: string) { let b = this.open.get(k); if (!b) this.open.set(k, b = this.fetch(k).then(a => a ? this.mix.ctx.decodeAudioData(a.slice(0)) : null).catch(e => { console.warn('No voice for', k, e); return null; })); return b; }
  private lines = (s: Scene) => s.shots.flatMap(x => x.line && keyOf(x.line) in RECORDED ? [keyOf(x.line)] : []);
  /** The scenes of the place just entered. Those of the last one are let go. */
  enter(l: Scene[]) { const want = new Set(l.flatMap(this.lines)); for (const k of this.raw.keys()) if (!want.has(k)) this.raw.delete(k); this.open.clear(); this.scene = ''; for (const k of want) void this.fetch(k); }
  begin(s: Scene) { if (this.scene === s.id) return; this.scene = s.id; const want = new Set(this.lines(s)); for (const k of this.open.keys()) if (!want.has(k)) this.open.delete(k); for (const k of want) void this.get(k); }
  /** Whether somebody has said this line; if so he says it. */
  say(l: Line, wet = 0.5): boolean {
    const k = keyOf(l), len = RECORDED[k]; if (!len) return false; this.hush(); const c = this.mix.ctx, at = c.currentTime + before(l), g = c.createGain(), room = c.createGain(), me: { g: GainNode; s: AudioBufferSourceNode | null } = { g, s: null }; this.now = me; this.great = great(l); this.until = at + len + (this.great ? STILL * 0.7 : 0.1);
    room.gain.value = wet * 0.3; g.connect(this.mix.bus.voice); g.connect(room).connect(this.mix.wetBus.voice);
    void this.get(k).then(b => { if (this.now !== me || !b) return; const s = me.s = c.createBufferSource(); s.buffer = b; s.connect(g); s.onended = () => { s.disconnect(); setTimeout(() => { g.disconnect(); room.disconnect(); }, 100); }; const late = Math.max(0, c.currentTime - at); s.start(Math.max(at, c.currentTime), late < 0.5 ? 0 : late); });
    return true;
  }
  hush() { const n = this.now; this.until = -1; if (!n) return; this.now = null; const t = this.mix.ctx.currentTime; n.g.gain.setTargetAtTime(0, t, 0.05); n.s?.stop(t + 0.3); }
}
