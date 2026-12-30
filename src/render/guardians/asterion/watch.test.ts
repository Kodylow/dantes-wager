import { expect, it } from 'vitest';
import { ARENAS } from '../../../sim/guardians/arenas.ts';
import type { Asterion } from '../../../sim/guardians/asterion.ts';
import { GuardedSim } from '../../../sim/guardians/index.ts';
import { GuardianBot } from '../../../sim/guardians/trial.ts';
import { inside, Watch, type Seen } from './watch.ts';

/** Plays the fight and hands over what the player saw of it. */
function film(seed: number, profile?: { skill: number; aggression: number }) {
  const s = new GuardedSim(ARENAS.asterion, seed), b = new GuardianBot(s, profile as never, seed), g = s.guardians.all[0] as Asterion, w = new Watch(s, g), all: Seen[] = [];
  while (!s.done && s.time < 600) { s.step(b.think()); const o = w.see(); if (g.phase !== 'sleep' && g.phase !== 'won' && !g.won) all.push({ ...o, act: g.heard.hidden ? 'hidden' : o.act }); } return all;
}
const share = (all: Seen[], f: (o: Seen) => boolean) => all.filter(f).length / all.length;
it('holds the two of them in the picture all through play, near enough to read, and never leaps', () => {
  for (const [seed, who] of [[1], [2], [1, { skill: 0.45, aggression: 0.6 }]] as const) {
    const all = film(seed, who), play = all.filter(o => o.play), at = `${seed} ${who ? 'novice' : 'expert'}`; expect(play.length / 60, at).toBeGreaterThan(60);
    expect(share(play, o => inside(o.man)), `${at}: Dante's breast`).toBeGreaterThan(0.98);
    for (const phase of ['cow', 'maze', 'horns', 'fists', 'slide']) { const near = play.filter(o => o.phase === phase && o.act !== 'hidden'); expect(share(near.filter(o => o.gap < 14), o => inside(o.eyes)), `${at} ${phase}: the bull's eyes`).toBeGreaterThan(0.85); expect(share(near.filter(o => o.gap < 12), o => inside(o.horns, 0.97)), `${at} ${phase}: air over his horns`).toBeGreaterThan(0.85); }
    const tall = play.map(o => o.tall).sort((a, b) => a - b); expect(tall[tall.length >> 1], `${at}: how tall Dante is`).toBeGreaterThan(0.2); expect(tall[Math.floor(tall.length * 0.1)], `${at}: when he is smallest`).toBeGreaterThan(0.165);
    if (!who) for (const o of all) { expect(o.went, `${at} ${o.t.toFixed(2)} ${o.phase} ${o.act}: metres in a tick`).toBeLessThan(1); expect(o.turned, `${at} ${o.t.toFixed(2)} ${o.phase} ${o.act}: radians in a tick`).toBeLessThan(0.16); }
  }
}, 120000);
it('lets the stick lean the view round Dante, keeps him where he was in the picture, and goes back by itself', () => {
  const s = new GuardedSim(ARENAS.asterion, 1), b = new GuardianBot(s, undefined, 1), g = s.guardians.all[0] as Asterion, w = new Watch(s, g); let o = w.see(); while (!(g.phase === 'fists' && o.play && s.guardians.camera?.shot?.play && !g.act)) { s.step(b.think()); o = w.see(); }
  for (let i = 0; i < 60; i++) o = w.see(); const yaw = w.rail.yaw, x = o.man!.x, turned = w.rail.turned, by = () => Math.abs(Math.atan2(Math.sin(w.rail.yaw - yaw), Math.cos(w.rail.yaw - yaw)));
  for (let i = 0; i < 30; i++) { w.rail.look(0.02, 0); o = w.see(); } expect(by()).toBeGreaterThan(0.45); expect(Math.abs(o.man!.x - x)).toBeLessThan(0.05); expect(Math.abs(w.rail.turned - turned)).toBeLessThan(0.05);
  for (let i = 0; i < 300; i++) { o = w.see(); expect(o.turned).toBeLessThan(0.05); } expect(by()).toBeLessThan(0.05);
});
