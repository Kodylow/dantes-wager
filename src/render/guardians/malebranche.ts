import { Group, Vector3 } from 'three/webgpu';
import type { Sim } from '../../sim/sim.ts';
import type { Malebranche } from '../../sim/guardians/malebranche.ts';
import { PITCH_Y } from '../../sim/guardians/arenas/malebranche.ts';
import type { GuardianEvent } from '../../sim/guardians/index.ts';
import type { GuardianRig } from './index.ts';
import { DevilRig, quarry, tar } from './malebranche/devil.ts';
import { TEN } from './malebranche/ten.ts';
import { Guide } from './malebranche/guide.ts';
import { boiling, Marks, Motes } from './malebranche/air.ts';

/** The ten and the guide. Sixteen draws at most. */
export function malebrancheRig(g: Malebranche, sim: Sim): GuardianRig {
  const root = new Group(), mat = tar(), ten = g.devils.map((d, i) => new DevilRig(TEN[d.name], i + 1, mat)), guide = new Guide(), motes = new Motes(), marks = new Marks(), last = g.devils.map(d => new Vector3(d.p.x, d.p.y, d.p.z)), look = new Vector3(); root.add(...ten.map(t => t.mesh), guide.mesh, motes.mesh, marks.rim, marks.fill);
  const L = g.spec.ledge.c, F = g.spec.foot, slope = Math.atan2(L.y - 1 - F.y, Math.hypot(F.x - L.x, F.z - L.z) - 3);
  // The proving ground has no pitch of its own.
  let sea: ReturnType<typeof boiling> | null = null; if (sim.level.id === 'arena-malebranche') { const back = Math.max(...g.spec.path.map(p => p.z)) + 60, front = L.z - 3.3; sea = boiling(PITCH_Y, L.x * 0.5, (back + front) / 2, 260, back - front); root.add(sea.sea, sea.bub); }
  root.userData.tris = ten.reduce((a, t) => a + t.tris, guide.tris);
  return {
    root,
    update(_s, dt) {
      const P = sim.player.p; quarry.value.set(P.x, P.y + 1.1, P.z); g.devils.forEach((d, i) => {
        const v = last[i], jumped = Math.hypot(d.p.x - v.x, d.p.y - v.y, d.p.z - v.z) > 5; if (jumped) ten[i].reset(); v.set(d.p.x, d.p.y, d.p.z);
        const o = d.act === 'signal' && d.t < 0.95 ? g.devils[i ? 0 : 1].p : d.act === 'grapple' || d.act === 'fall' ? g.devils[i === 1 ? 2 : 1].p : P; look.set(o.x, o.y + 1.4, o.z); ten[i].update(d, g.sensing, look, dt); ten[i].mesh.visible = !(d.out && d.act === 'stand');
      });
      const falling = g.beats.filter(b => b.state === 'tell' && b.r > 0 && b.t < b.tell); marks.update(falling.map(b => ({ p: b.p, r: b.r, u: b.t / b.tell }))); for (const b of falling) motes.ring(b.p, b.r);
      guide.update(g.virgil, slope, dt); if (g.state === 'slide' && Math.random() < 0.8) { motes.puff(g.virgil.p, 2, 'dust', 1.6, 1.6); motes.puff(g.virgil.p, 1, 'spark', 1.2, 2.2); }
      motes.update(dt); sea?.update(sim.time, P);
    },
    event(e: GuardianEvent) {
      const p = e.p; switch (e.what) {
        case 'slam': motes.puff(p, 16, 'dust', 4, 2.4); motes.puff(p, 8, 'spark', 4, 3); break; case 'splash': motes.puff(p, 46, 'pitch', 3.4, 9); motes.puff(p, 12, 'spark', 3, 7); break;
        case 'clash': motes.puff({ x: p.x, y: p.y + 1.1, z: p.z }, 26, 'spark', 4, 3); break; case 'hoof': motes.puff(p, 1, 'dust', 0.6, 0.6); break; case 'turn': for (const d of g.devils) motes.puff(d.p, 3, 'dust', 3, 2); break; case 'foot': motes.puff(p, 20, 'dust', 3, 1.6); break;
      }
    },
    dispose() { for (const t of ten) { t.mesh.geometry.dispose(); t.mesh.skeleton.dispose(); } mat.dispose(); guide.mesh.geometry.dispose(); motes.mesh.dispose(); marks.dispose(); if (sea) { sea.sea.geometry.dispose(); sea.bub.dispose(); } },
  };
}
