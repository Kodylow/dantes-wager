import { Bank } from '../../src/audio/sfx/bank.ts';
import { Mixer } from '../../src/audio/sfx/mixer.ts';
import { measure, wav } from '../../src/audio/score/check.dev.ts';
import type { Mark } from './score.dev.ts';

/** The blows, roars and stone of the trailer: the game's own sounds, each at a beat of a shot. [shot, beats in, sound, dB, pitch] */
export type Effect = [string, number, string, number?, number?];
export async function effects(marks: Mark[], beat: number, list: Effect[]) {
  const SR = 48000, end = marks.at(-1)!.at + marks.at(-1)!.beats, c = new OfflineAudioContext(2, Math.ceil(end * beat * SR), SR), bank = new Bank(false), mix = new Mixer(c, bank); await bank.record(c);
  // The game's mixer starts sounds from the present, so the render stops wherever something begins; two stops may not share a moment.
  const dumb: string[] = [], then = new Map<number, (() => void)[]>();
  for (const [shot, off, name, db = 0, rate = 1] of list) { const m = marks.find(x => x.id === shot); if (!m) throw new Error(`no shot ${shot}`); const at = (m.at + off) * beat, k = Math.floor(at * SR / 128) * 128 / SR; then.set(k, [...then.get(k) ?? [], () => { if (!mix.play(name, { bus: 'sfx', db, rate, at, wet: 0.8 })) dumb.push(name); }]); }
  for (const [k, all] of then) void c.suspend(k).then(() => { for (const f of all) f(); }).catch(e => { dumb.push(String(e)); }).then(() => c.resume());
  mix.update(1); const b = await c.startRendering(); return { wav: wav(b), m: measure(b), n: list.length - dumb.length, dumb };
}
