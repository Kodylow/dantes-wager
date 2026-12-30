/** Tells Dante's body what holds him: which cut, what his hands are on, and what his steel is in. */
import { Vector3 } from 'three/webgpu';
import { back, F, RIDES } from '../../../sim/guardians/fall/plan.ts';
import type { GeryonFall } from '../../../sim/guardians/geryon-fall.ts';
import { SADDLE } from '../../body/ridecuts.ts';
import type { Smooth } from './smooth.ts';
import './cuts.ts';
export class Seat { private p = new Vector3(); private q = new Vector3();
  update(g: GeryonFall, a: Smooth, b: Smooth, virgil: Vector3) {
    const c = g.carry, R = g.ride, G = SADDLE.grab; SADDLE.now = c; SADDLE.free = !!c; SADDLE.step = R?.step ?? 0; SADDLE.n = R?.n ?? 0; SADDLE.of = R ? RIDES[R.id][R.step]?.n ?? 1 : 1; SADDLE.duck = -1; SADDLE.rim = g.phase === 'lie' || g.phase === 'won' ? 0 : 0.45; { const to = R?.id === 'end' && R.step < 5 ? 2.3 : R?.id === 'skin' || g.phase === 'walls' || g.phase === 'neck' ? 1.5 : g.phase === 'lie' || g.phase === 'sleep' ? 0.35 : g.phase === 'won' ? 0.6 : 0.7; SADDLE.fill += (to - SADDLE.fill) * 0.04; } const S = g.steel; SADDLE.steel.k = S.k; SADDLE.steel.x = S.p.x; SADDLE.steel.y = S.p.y; SADDLE.steel.z = S.p.z; G.l = G.r = 0; G.reach = 0.25; if (!c) return;
    const left = (p: Vector3, k = 1) => { G.l = k; G.lx = p.x; G.ly = p.y; G.lz = p.z; }, right = (p: Vector3, k = 1) => { G.r = k; G.rx = p.x; G.ry = p.y; G.rz = p.z; }, H = g.hang;
    if (H) { a.at(H.joint, H.x, back(H.joint, H.x) + 0.24, this.p); if (H.noose > 0) left(this.p); else if (H.move >= 1) { left(this.p); a.axes(H.joint, this.q, new Vector3(), new Vector3()); right(this.p.addScaledVector(this.q, -0.12)); } else if (H.move > 0.45) left(this.p, (H.move - 0.45) / 0.4 > 1 ? 1 : (H.move - 0.45) / 0.4); return; }
    if (c.id === 'seat-over' && R!.t > 1.15) { left(a.at(F.seat, 0, back(F.seat) + 0.24, this.p)); return; }
    if (R?.id === 'seat' && c.id !== 'seat-up' && c.id !== 'seat-over') left(a.at(F.seat - 0.5, -0.12, back(F.seat - 0.5) + 0.24, this.p));
    if (R?.id === 'pale' && ['pale-arch', 'pale-blood', 'pale-wall'].includes(c.id)) left(b.at(6.45, -0.2, back(6.45) + 0.02, this.p));
    if (c.id === 'end-turn' || c.id === 'end-throat') { const x = virgil.x - g.d.x, z = virgil.z - g.d.z, l = Math.hypot(x, z) || 1; left(this.p.set(virgil.x + z / l * 0.2, virgil.y + 1.42, virgil.z - x / l * 0.2), 0.9); }
    if (c.id === 'end-bear' || c.id === 'end-set' && R!.t < 1.2) { left(a.at(F.seat + 0.9, 0.5, back(F.seat) + 0.35, this.p)); G.reach = 0.4; }
  }
  dispose() { SADDLE.now = null; SADDLE.free = false; SADDLE.rim = SADDLE.fill = 0; SADDLE.steel.k = 0; SADDLE.grab.l = SADDLE.grab.r = 0; }
}
