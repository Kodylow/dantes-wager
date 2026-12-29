import { Audio } from '../../audio/audio.ts';
import { measure, wav } from '../../audio/score/check.dev.ts';
import { LEVELS } from '../../levels/index.ts';
import { Sim } from '../../sim/sim.ts';
import type { V3 } from '../../sim/types.ts';
import type { Noise } from './beats.ts';

/** What play.mjs wrote down: for each picture, where the ear was and what was asked for. */
export interface Reel { scene: string; from: number; fps: number; frames: { yaw: number; p?: V3; noise: Noise[]; line: [string, string] | null }[] }
/** The sound of a filmed cutscene, rendered offline: the level's air and music, the voices, and every blow on its beat. */
export async function sound(R: Reel) {
  const SR = 48000, level = LEVELS[R.scene.split(/[.-]/)[0]], s = new Sim(level, 1), c = new OfflineAudioContext(2, Math.ceil(R.frames.length / R.fps * SR), SR), a = new Audio(), inside = a as unknown as { k: { music: { ready: Promise<void> } }; bank: { record(c: BaseAudioContext): Promise<void> } };
  s.cutscene = R.scene; a.level(level.id); a.start(c as unknown as AudioContext); a.update(s, 1 / 60); await inside.k.music.ready; await inside.bank.record(c); await new Promise(r => setTimeout(r, 4000));
  R.frames.forEach((f, i) => { void c.suspend(i / R.fps).then(() => { a.listen(f.yaw, f.p); for (const n of f.noise) a.noise(n); if (f.line) a.line(...f.line); a.update(s, 1 / R.fps); }).catch(e => console.error(String(e?.stack ?? e))).then(() => c.resume()); });
  const b = await c.startRendering(); return { wav: wav(b), m: measure(b, 0) };
}
