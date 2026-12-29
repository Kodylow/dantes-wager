import { SPOKEN, VERDICTS } from '../../story/verdicts.ts';
import type { Mixer } from './mixer.ts';
import { db } from './dsp.ts';

/** Dante's voice as he ends a foe (tools/voice). It is close: in the middle of the head, nearly dry, with only the end of it in the room. */
export class Verdicts {
  private mix: Mixer; private all: AudioBuffer | null = null; private now: { s: AudioBufferSourceNode; g: GainNode; until: number } | null = null;
  constructor(mix: Mixer) { this.mix = mix; }
  async fetch(url = new URL('assets/sound/dante.flac', document.baseURI).href) { try { const r = await fetch(url); if (!r.ok) throw new Error(`${r.status}`); this.all = await this.mix.ctx.decodeAudioData(await r.arrayBuffer()); } catch (e) { console.warn('Dante has no voice', e); } }
  /** The fight steps back for as long as this is true, which ends with the last heavy word, so that the blow has all its weight. */
  get speaking() { return !!this.now && this.mix.ctx.currentTime < this.now.until; }
  /** What he is saying is a prayer, and said low. */ low = false;
  say(id: string, at = this.mix.ctx.currentTime) {
    const c = this.mix.ctx, w = SPOKEN[id]; if (!w || !this.all) return; this.hush(); const [from, len, land] = w, s = c.createBufferSource(), g = c.createGain(), room = c.createGain(); s.buffer = this.all; const low = this.low = !!VERDICTS[id].low; g.gain.value = db(low ? 1 : 5);
    room.gain.setValueAtTime(low ? 0.02 : 0.05, at); if (!low) { room.gain.setValueAtTime(0.05, at + land * 0.8); room.gain.linearRampToValueAtTime(0.3, at + land + 0.1); }
    s.connect(g).connect(this.mix.bus.voice); g.connect(room).connect(this.mix.wetBus.voice); s.start(at, from, len); const n = this.now = { s, g, until: at + (low ? len + 0.25 : land + 0.1) }; s.onended = () => { s.disconnect(); g.disconnect(); room.disconnect(); if (this.now === n) this.now = null; };
  }
  hush() { const n = this.now; if (!n) return; this.now = null; n.g.gain.setTargetAtTime(0, this.mix.ctx.currentTime, 0.04); n.s.stop(this.mix.ctx.currentTime + 0.25); }
}
