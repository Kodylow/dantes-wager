import { describe, expect, it } from 'vitest';
import { Vector3 } from 'three/webgpu';
import type { V3 } from '../../src/sim/types.ts';
import { beatOf } from '../../src/audio/sfx/beasts.ts';
import { Rail } from '../../src/render/camera.ts';
import { ARENAS } from '../../src/sim/guardians/arenas.ts';
import { GuardedSim } from '../../src/sim/guardians/index.ts';
import { GuardianBot } from '../../src/sim/guardians/trial.ts';
import type { Cacus } from '../../src/sim/guardians/cacus.ts';
import { RIDES, type Emperor } from '../../src/sim/guardians/emperor.ts';

const novice = { skill: 0.45, aggression: 0.6 };

describe('Guardian presentation & audio integration', () => {
  it('Asterion has a voice for everything he does', () => {
    const mute = new Set<string>();
    for (const p of [undefined, novice]) {
      const s = new GuardedSim(ARENAS.asterion, 5), b = new GuardianBot(s, p, 5);
      while (!s.done && s.time < 400) {
        s.step(b.think());
        for (const e of s.guardians.events) if (!beatOf(e)) mute.add(e.what);
      }
    }
    for (const x of mute) expect(x).toMatch(/^(awake|won|phase-.*|bout-close)$/);
  }, 60000);

  it('Cacus keeps Dante in the picture, and the head of the beast in it too unless he is hidden in the smoke', () => {
    const L = ARENAS.cacus, of = (s: GuardedSim) => s.guardians.all[0] as Cacus;
    let n = 0, dante = 0, hid = 0, seen = 0, m = 0, head = 0; const q = new Vector3();
    for (const [seed, who] of [[1, undefined], [2, undefined], [3, novice]] as const) {
      const s = new GuardedSim(L, seed), b = new GuardianBot(s, who, seed), g = of(s), r = new Rail();
      r.cam.aspect = 16 / 9; r.cam.updateProjectionMatrix(); r.snap(s.player.p, s.level.yaw);
      const see = (p: V3, up = 0, k = 1) => { q.set(p.x, p.y + up, p.z).project(r.cam); return Math.abs(q.x) < k && Math.abs(q.y) < k && q.z < 1; };
      while (!s.done && s.time < 420) {
        for (const e of s.step(b.think())) { r.feel(e, s); if (e.t === 'respawn') r.snap(s.player.p, s.player.yaw); }
        const P = s.player.p; r.follow(s, new Vector3(P.x, P.y, P.z), 1 / 60); r.cam.updateMatrixWorld(true);
        if (g.phase === 'sleep' || g.won || s.player.state === 'dead') continue;
        n++;
        const on = see(P, 0.3, 0.98) && see(P, 1.6, 0.98), dim = g.phase === 'cave' && g.act?.kind === 'lurk';
        if (dim) hid++;
        if (on) { dante++; if (dim) seen++; }
        if (g.phase === 'cave' && (!g.act || g.act.kind === 'lurk')) continue;
        m++;
        if (see(g.world(g.head))) head++;
      }
    }
    expect(dante / n).toBeGreaterThan(0.98);
    expect(seen / hid, 'and in the dark, among the pillars').toBeGreaterThan(0.98);
    expect(head / m).toBeGreaterThan(0.85);
  }, 120000);

  it('Lucifer has a sound for what he does', () => {
    const s = new GuardedSim(ARENAS.emperor, 3), b = new GuardianBot(s, undefined, 3), g = s.guardians.all[0] as Emperor;
    const cues = new Set<string>();
    let k = 0;
    while (!g.won && k++ < 60 * 400 && !s.done) {
      s.step(b.think());
      for (const e of s.guardians.events) cues.add(e.what);
    }
    const silent = [...cues].filter(c => !beatOf({ kind: 'emperor', what: c }));
    const must = ['slam', 'wings-fall', 'star-lands', 'bone-heal', 'lift-rise', 'true-strike', 'let-go', 'turn-roll', 'gale-pale', 'gale-red', 'gale-black'];
    expect(must.filter(m => silent.includes(m))).toEqual([]);
    for (const id of Object.keys(RIDES)) expect(id).toBeTruthy();
  }, 60000);
});
