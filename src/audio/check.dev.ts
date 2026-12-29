import { Sim } from '../sim/sim.ts';
import { Bot } from '../bot/bot.ts';
import { LEVELS } from '../levels/index.ts';
import { ARENAS } from '../sim/guardians/arenas.ts';
import { SCENES } from '../story/index.ts';
import type { Scene } from '../story/types.ts';
import { Audio } from './audio.ts';
import { measure, wav } from './score/check.dev.ts';

/** The whole mix, as a player hears it: the bot plays the level, unseen, and everything the game would sound is rendered offline. Driven by check.mjs. */
const SR = 48000;
export interface Heard { t: number; what: string }
export async function play(id: string, from: number, sec: number, o: { solo?: string; scenes?: Record<string, Scene> } = {}) {
  Object.assign(SCENES, o.scenes ?? {}); const arenas = ARENAS as unknown as Record<string, (typeof LEVELS)[string]>, level = LEVELS[id] ?? arenas[id]; if (!level) throw new Error('no level ' + id);
  const sim = new Sim(level, 1), bot = new Bot(sim), log: Heard[] = [];
  // Run ahead in silence to the part worth hearing: `from` is a route point.
  let n = 0; while (bot.i < from && n++ < 60 * 1500 && !sim.done) { if (sim.cutscene) { if (bot.i >= from - 1) break; sim.endCutscene(); } sim.step(bot.think()); }
  const c = new OfflineAudioContext(2, sec * SR, SR), a = new Audio(); a.level(level.id); a.start(c as unknown as AudioContext); const inside = a as unknown as { k: { music: { ready: Promise<void>; level(id: string): void }; mix: { bus: Record<string, GainNode>; wetBus: Record<string, GainNode>; play(n: string, o?: unknown): number } } }, k = inside.k;
  if (o.solo) for (const b of Object.keys(k.mix.bus)) if (b !== o.solo) { k.mix.bus[b].disconnect(); k.mix.wetBus[b].disconnect(); }
  a.update(sim, 1 / 60); await k.music.ready; await new Promise(r => setTimeout(r, 4000)); const was = k.mix.play.bind(k.mix); let now = 0; k.mix.play = (name, x) => { log.push({ t: +now.toFixed(2), what: name }); return was(name, x); };
  let shot = -1, t = 0; const frame = 1 / 30;
  for (let u = 0; u < sec - 0.05; u += frame) void c.suspend(u).then(() => {
    now = u; if (sim.cutscene) { const s = SCENES[sim.cutscene]; if (!s) sim.endCutscene(); else { if (shot < 0) { shot = 0; t = 0; log.push({ t: now, what: 'SCENE ' + s.id }); if (s.shots[0].line) a.line(s.shots[0].line.who, s.shots[0].line.text); } t += frame; if (t >= s.shots[shot].dur) { t = 0; shot++; if (shot >= s.shots.length) { shot = -1; sim.endCutscene(); log.push({ t: now, what: 'SCENE ENDS' }); } else { const l = s.shots[shot].line; if (l) a.line(l.who, l.text); } } } }
    else for (let i = 0; i < 2 && !sim.cutscene; i++) { for (const e of sim.step(bot.think())) a.event(e); for (const e of sim.guardians.events) a.guardian(e); }
    a.listen(sim.player.yaw); a.update(sim, frame);
  }).catch(e => console.error(String(e?.stack ?? e))).then(() => c.resume());
  const b = await c.startRendering(); return { b, log };
}
Object.assign(window, { P: { play, measure, wav } });
