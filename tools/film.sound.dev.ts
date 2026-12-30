import { Audio } from '../src/audio/audio.ts';
import { measure, wav } from '../src/audio/score/check.dev.ts';
import { Bot, EXPERT, NOVICE } from '../src/bot/bot.ts';
import { LEVELS } from '../src/levels/index.ts';
import { ARENAS } from '../src/sim/guardians/arenas.ts';
import { Sim } from '../src/sim/sim.ts';

export interface Reel { level: string; from: number; who: string; seed: number; fps: number; start: number; ticks: number[] }
/** The same bot plays the same fight again, and the game's sound is rendered offline, frame by frame as the film shows it: slow motion and held blows included. */
export async function sound(R: Reel) {
  const SR = 48000, arenas = ARENAS as unknown as Record<string, (typeof LEVELS)[string]>, level = LEVELS[R.level] ?? arenas[R.level], s = new Sim(level, 1), bot = new Bot(s, R.who === 'novice' ? NOVICE : EXPERT, R.seed);
  while (s.time < R.from || s.cutscene) { if (s.cutscene) s.endCutscene(); else s.step(bot.think()); } if (s.tick !== R.start) throw new Error(`the film began at tick ${R.start}, the sound at ${s.tick}`);
  const sec = R.ticks.length / R.fps, c = new OfflineAudioContext(2, Math.ceil(sec * SR), SR), a = new Audio(), inside = a as unknown as { k: { music: { ready: Promise<void> } }; bank: { record(c: BaseAudioContext): Promise<void> } };
  a.level(level.id); a.start(c as unknown as AudioContext); a.update(s, 1 / 60); await inside.k.music.ready; await inside.bank.record(c); await new Promise(r => setTimeout(r, 4000));
  R.ticks.forEach((to, i) => { void c.suspend(i / R.fps).then(() => {
    while (s.tick < to && !s.done) { if (s.cutscene) { s.endCutscene(); continue; } for (const e of s.step(bot.think())) a.event(e); for (const e of s.guardians.events) a.guardian(e); }
    a.listen(s.player.yaw); a.update(s, 1 / R.fps);
  }).catch(e => console.error(String(e?.stack ?? e))).then(() => c.resume()); });
  const b = await c.startRendering(); return { wav: wav(b), m: measure(b, 0), end: s.guardians.all.map(g => g.won) };
}
