import { describe, expect, it } from 'vitest';
import { Vector3 } from 'three/webgpu';
import { Bot, EXPERT, NOVICE } from '../../../bot/bot.ts';
import { ARENAS } from '../../../sim/guardians/arenas.ts';
import type { Nimrod } from '../../../sim/guardians/nimrod.ts';
import { Sim } from '../../../sim/sim.ts';
import { Rail } from '../../camera.ts';

/** The fight as it is played, looked at through the game's own lens. In every part of it Dante's breast is in the picture, and neither the giant nor a stone stands before it for long. (What is thin to the lens, gap() in place-stuff.ts, counts here as if it hid him.) */
describe('Dante in the picture, against Nimrod', () => {
  it.each([[1, EXPERT], [2, EXPERT], [3, EXPERT], [4, NOVICE], [5, NOVICE], [6, NOVICE]] as const)('is seen from first to last, play %i', (seed, skill) => {
    const s = new Sim(ARENAS.nimrod, seed), bot = new Bot(s, skill, seed), r = new Rail(), v = new Vector3(), parts = new Map<string, { n: number; out: number; hid: number; size: number }>(); r.snap(s.player.p, s.player.yaw); let out = 0, hid = 0;
    for (let k = 0; k < 60 * 500 && !s.done; k++) {
      if (s.cutscene) s.endCutscene(); s.step(bot.think()); for (const e of s.events) r.feel(e, s); r.follow(s, s.player.p, 1 / 60); const g = s.guardians.all[0] as Nimrod, p = s.player.p; if (g.phase === 'sleep' || g.phase === 'won' || s.player.state === 'dead') { out = hid = 0; continue; }
      const c = r.cam; c.updateMatrixWorld(); c.updateProjectionMatrix(); v.set(p.x, p.y + 1.2, p.z); const far = v.distanceTo(c.position); v.project(c); const gone = v.z > 1 || Math.abs(v.x) > 0.97 || Math.abs(v.y) > 0.97, q = parts.get(g.phase) ?? parts.set(g.phase, { n: 0, out: 0, hid: 0, size: 0 }).get(g.phase)!;
      out = gone ? out + 1 / 60 : 0; const w = s.world as unknown as { all: { s: { id: string } }[] }, all = w.all; w.all = all.filter(o => /hand|wrist|fore|crown|merlon|step|wall/.test(o.s.id)); const behind = !g.ride && s.world.ray({ x: p.x, y: p.y + 1.2, z: p.z }, c.position) < 0.97; w.all = all; hid = behind ? hid + 1 / 60 : 0;
      q.n++; if (gone) q.out++; if (behind) q.hid++; q.size += 1.8 / (2 * far * Math.tan(c.fov * Math.PI / 360)); const when = `${g.phase} ${g.ride?.id ?? g.act?.mark ?? ''} at ${s.time.toFixed(1)} s`; expect(out, `out of the picture, ${when}`).toBeLessThanOrEqual(0.4); expect(hid, `hidden, ${when}`).toBeLessThanOrEqual(0.7);
    }
    expect([...parts.keys()]).toEqual(expect.arrayContaining(['hunt', 'heaven', 'babel', 'horn'])); for (const [k, q] of parts) { expect(q.out / q.n, `${k}: out of the picture`).toBeLessThanOrEqual(0.02); expect(q.hid / q.n, `${k}: hidden`).toBeLessThanOrEqual(0.1); } const b = parts.get('babel')!; expect(b.size / b.n, 'how much of the height of the picture he fills on the climb').toBeGreaterThan(0.2);
  }, 60000);
});
