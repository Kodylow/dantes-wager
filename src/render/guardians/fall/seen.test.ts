import { describe, expect, it } from 'vitest';
import { Vector3 } from 'three/webgpu';
import { Bot, EXPERT, NOVICE } from '../../../bot/bot.ts';
import { ARENAS } from '../../../sim/guardians/arenas.ts';
import { back } from '../../../sim/guardians/fall/plan.ts';
import type { GeryonFall } from '../../../sim/guardians/geryon-fall.ts';
import { GuardedSim } from '../../../sim/guardians/index.ts';
import { Rail } from '../../camera.ts';

/** The fall as it is played, looked at through the game's own lens: Dante is in the picture from first to last, and nothing of the beast stands before him for long. There is no ground in it, so what can hide him is the beast alone: his trunk, taken as thick as the rules have it. */
describe('Dante in the picture, falling', () => {
  it.each([[1, EXPERT], [2, EXPERT], [3, EXPERT], [4, NOVICE], [5, NOVICE], [6, NOVICE]] as const)('is seen from first to last, play %i', (seed, skill) => {
    const s = new GuardedSim(ARENAS['geryon-fall'], seed), bot = new Bot(s, skill, seed), r = new Rail(), v = new Vector3(), parts = new Map<string, { n: number; out: number; hid: number; size: number }>(); r.snap(s.player.p, s.player.yaw); let out = 0, hid = 0;
    for (let k = 0; k < 60 * 400 && !s.done; k++) {
      s.step(bot.think()); for (const e of s.events) r.feel(e, s); r.follow(s, s.player.p, 1 / 60); const g = s.guardians.all[0] as GeryonFall, p = s.player.p; if (g.phase === 'sleep' || g.phase === 'won' || s.player.state === 'dead') { out = hid = 0; continue; }
      const c = r.cam; c.updateMatrixWorld(); c.updateProjectionMatrix(); v.set(p.x, p.y + 1, p.z); const far = v.distanceTo(c.position), to = v.clone().sub(c.position).normalize(), eye = c.position; v.project(c); const gone = v.z > 1 || Math.abs(v.x) > 0.95 || Math.abs(v.y) > 0.95, part = g.ride?.id ?? g.phase, q = parts.get(part) ?? parts.set(part, { n: 0, out: 0, hid: 0, size: 0 }).get(part)!;
      const body = g.bare < 0 ? g.a : g.b; let behind = false; if (part !== 'skin' && part !== 'end') for (let i = 1; i < 34; i++) { const w = g.world(body.p[i]), t = (w.x - eye.x) * to.x + (w.y - eye.y) * to.y + (w.z - eye.z) * to.z; if (t < 0.3 || t > far - back(i) - 0.6) continue; if (Math.hypot(w.x - eye.x - to.x * t, w.y - eye.y - to.y * t, w.z - eye.z - to.z * t) < back(i) * 0.85) behind = true; }
      out = gone ? out + 1 / 60 : 0; hid = behind ? hid + 1 / 60 : 0; q.n++; if (gone) q.out++; if (behind) q.hid++; q.size += 1.8 / (2 * far * Math.tan(c.fov * Math.PI / 360)); const when = `${g.phase} ${g.ride?.id ?? g.act?.kind ?? ''} ${g.ride?.step ?? ''} at ${s.time.toFixed(1)} s`; expect(out, `out of the picture, ${when}`).toBeLessThanOrEqual(0.4); expect(hid, `hidden, ${when}`).toBeLessThanOrEqual(0.7);
    }
    expect([...parts.keys()]).toEqual(expect.arrayContaining(['hang', 'fall', 'blind', 'walls', 'neck', 'end']));
    // He is no speck: only when the rock wakes may the lens go off to look at that.
    for (const [k, q] of parts) { expect(q.out / q.n, `${k}: out of the picture`).toBeLessThanOrEqual(0.02); expect(q.hid / q.n, `${k}: hidden`).toBeLessThanOrEqual(0.1); if (k !== 'lie') expect(q.size / q.n, `${k}: how much of the height of the picture he is`).toBeGreaterThan(0.18); }
  }, 60000);
});
