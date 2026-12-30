import type { V3 } from '../../types.ts';
import { clamp, DT, lerp, v } from '../../math.ts';
import type { CameraHint } from '../types.ts';
import { mark, type Mark, Operator, play } from '../operator.ts';
import { RIDES, type Worm } from '../worm.ts';
import { HEADS, LINKS, linkOf, M } from './plan.ts';

/** Where the camera would stand. On the field it is low and well back, so that a head that comes down on him comes down before the lens and not on it; in the gullet close behind him; on the chain beside him, with all of the dog over the end of it. The great moves are shot from a crane that stands in the dog's own frame; the small ones go with Dante. The only cuts are the two he makes in the dark: into the gullet and out of it. */
const mix = (a: V3, b: V3, k: number) => v(lerp(a.x, b.x, k), lerp(a.y, b.y, k), lerp(a.z, b.z, k)), ease = (u: number) => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); };
interface Set { eye: V3; look: V3; fov: number; time: number }
/** A camera on an arm: it goes to its places through the air, not round Dante. */
class Crane { live = false; eye = v(); look = v(); fov = 60; private s = [0, 0, 0, 0, 0, 0, 0];
  carry(q: Set) { const w = 2 / Math.max(0.02, q.time), e = Math.exp(-w * DT), S = this.s, go = (i: number, x: number, g: number) => { const d = x - g, k = (S[i] + w * d) * DT; S[i] = (S[i] - w * k) * e; return g + (d + k) * e; }; if (!this.live) { this.live = true; S.fill(0); this.eye = { ...q.eye }; this.look = { ...q.look }; this.fov = q.fov; } this.eye = v(go(0, this.eye.x, q.eye.x), go(1, this.eye.y, q.eye.y), go(2, this.eye.z, q.eye.z)); this.look = v(go(3, this.look.x, q.look.x), go(4, this.look.y, q.look.y), go(5, this.look.z, q.look.z)); this.fov = go(6, this.fov, q.fov); }
  from(eye: V3, look: V3, fov: number) { this.live = true; this.s.fill(0); this.eye = { ...eye }; this.look = { ...look }; this.fov = fov; } }
interface Hand { op: Operator; crane: Crane; deep: boolean; last: { eye: V3; at: V3; fov: number } | null }
const ops = new WeakMap<Worm, Hand>();
export function lens(g: Worm, at: V3): CameraHint | null {
  let H = ops.get(g); if (!H) ops.set(g, H = { op: new Operator(), crane: new Crane(), deep: false, last: null }); const O = H.op, C = H.crane; if (g.phase === 'sleep') { O.drop(); C.live = false; H.last = null; return null; }
  const d = g.mine(at), deep = g.phase === 'throat'; if (deep !== H.deep) { H.deep = deep; O.drop(); C.live = false; H.last = null; } const cut = deep ? 1 : 0, give = (eye: V3, look: V3, fov: number, rider: boolean): CameraHint => { H.last = { eye, at: look, fov }; return { shot: { eye: g.world(eye), at: g.world(look), fov, cut, rider } }; };
  const s = g.ride ? crane(g, d) : null; if (s) { if (!C.live && H.last) C.from(H.last.eye, H.last.at, H.last.fov); C.carry(s); O.drop(); return give({ ...C.eye }, { ...C.look }, C.fov, true); }
  const m = g.ride || g.won ? ride(g, d) : stage(g, d), h = m ? null : hint(g, d); O.rest += DT; if (m) O.rest = 0; const start = C.live ? mark(d, C.eye, C.look, C.fov, 0.3) : null; C.live = false; const now = h?.look ? play(d, { look: g.mine(h.look), dist: h.dist ?? 6.4, height: h.height, fov: h.fov }, 0.34) : null;
  if (m || now && O.live && O.rest < 0.7) { const c = O.carry(d, m ?? now!, start ?? now, deep ? M.throat.y + 0.4 : undefined); if (deep) { c.eye.x = clamp(c.eye.x, -2.6, 2.6); c.eye.y = Math.min(c.eye.y, M.throat.y + 5); c.eye.z = clamp(c.eye.z, -M.throat.l + 1.5, -1.5); } return give(c.eye, c.at, c.fov, !!m); }
  O.drop(); H.last = null; return h;
}
function hint(g: Worm, d: V3): CameraHint | null {
  const look = (q: V3) => g.world(q), H = g.frame.heads, live = HEADS.filter(i => H[i].life > 0.5);
  switch (g.phase) {
    case 'wake': return { dist: 8.4, height: -0.2, fov: 74, look: look(v(0, 9, 0)) };
    case 'field': { const up = g.acts.find(a => a.kind === 'dive' && a.hit); if (up) return { dist: 15, height: 2.6, fov: 78, look: look(v(lerp(d.x, up.at.x, 0.8), 7, lerp(d.z, up.at.z, 0.8))) }; const a = g.acts.at(-1), q = a && a.kind !== 'dive' ? H[a.head].p : null, bite = a?.kind === 'bite'; return { dist: bite ? 15 : g.quarrel ? 10 : 11, height: bite ? 2.6 : 0.6, fov: 72, look: look(q ? v(lerp(0, q.x, 0.45), lerp(7, q.y, 0.35), lerp(2, q.z, 0.3)) : v(d.x * 0.2, 7, 0)) }; }
    case 'back': { const a = g.acts.at(-1), q = a && H[a.head].life > 0.5 ? H[a.head].p : H[live[0] ?? 0].p; return { dist: a?.kind === 'bite' ? 13.5 : 10.5, height: a?.kind === 'bite' ? 2.6 : a?.kind === 'sweep' ? 4.8 : 1.6, fov: 72, look: look(v(q.x * 0.4, M.back.y + 4.5, M.back.c.z + 11)) }; }
  }
  return null;
}
/** In the gullet close behind him. Up the chain: outside it and a little below, so that what it is made fast to stands over him, and the drop under. */
function stage(g: Worm, d: V3): Mark | null {
  if (g.phase === 'throat') return mark(d, v(d.x * 0.35, M.throat.y + 2.5, d.z - 5), v(d.x * 0.5, M.throat.y + 2.1, d.z + 9), 74, 0.3);
  if (g.phase !== 'chain') return null; const i = linkOf(d), q = LINKS[Math.min(LINKS.length - 1, Math.max(0, i < 0 ? g.best : i) + 2)];
  return mark(d, v(d.x + 4.6, d.y + 2.1, d.z - 5.6), v(lerp(d.x, q.x, 0.6), lerp(d.y + 1.4, q.y + 4, 0.55), lerp(d.z, q.z, 0.8)), 70, 0.5);
}
/** The moves that are bigger than Dante, from the side, where a mouth can be seen to be a mouth. */
function crane(g: Worm, d: V3): Set | null {
  const R = g.ride!, c = RIDES[R.id][R.step]?.cue, u = R.go ? clamp(R.t / RIDES[R.id][R.step].dur, 0, 1) : 0, S = g.seat0, B0 = g.bed, H = g.frame.heads, up = v(d.x, d.y + 1.1, d.z), D = v(0, M.back.y + 9, M.back.c.z + 6);
  if (c === 'open' || c === 'shut') { const s = S.x > 4 ? -1 : 1, k = c === 'shut' ? ease(u) : 0; return { eye: v(S.x + s * (7.5 + 17 * k), 3.6 + 5 * k, S.z + 7 + 6 * k), look: v(S.x, c === 'open' ? 0.9 + 1.4 * ease(u) : lerp(2.3, 15, ease(u * 1.3)), S.z), fov: 64, time: c === 'open' ? 0.45 : 0.35 }; }
  // From beside him as he gets up, to the chain where Dante comes down.
  if (c === 'out') return { eye: v(34, 5.5, -22), look: v(lerp(3, 7, u), lerp(12, 7, u), lerp(2, -12, u)), fov: 66, time: 0.8 };
  // All of him from the side as he gets up, heads against the sky; then back along the chain as it comes taut.
  if (c === 'stands') { const l = LINKS[2], k = ease((R.t - 2.7) / 2.7), a = v(37, 3.2, -9), m = v(52, 16, -62), z = v(l.x + 4.6, l.y + 2.1, l.z - 7.2), e = mix(mix(a, m, k), mix(m, z, k), k); return { eye: e, look: mix(mix(v(0, 7 + 23 * g.frame.up, -5), up, 0.12 + 0.4 * k), v(l.x, l.y + 5, l.z + 22), k), fov: lerp(74, 70, k), time: 0.5 }; }
  const F = H[HEADS.find(i => i !== g.fed && H[i].life > 0.5) ?? 1].p;
  if (c === 'first') { const s = M.shoulders[Math.max(0, g.fed)].x > 0 ? 1 : -1; return { eye: v(d.x - s * 5.4, M.back.y + 2.5, d.z - 5.6), look: v(lerp(d.x, H[Math.max(0, g.fed)].p.x, 0.55), M.back.y + 2.8, lerp(d.z, H[Math.max(0, g.fed)].p.z, 0.6)), fov: 66, time: 0.7 }; }
  // Round with him on the storm, an arm's length outside his ring.
  if (c === 'leap' && R.go || c === 'whirl') { const a = c === 'leap' ? -2.2 : Math.atan2(d.x - D.x, d.z - D.z), r = Math.hypot(d.x - D.x, d.z - D.z) + 4.2; return { eye: v(D.x + Math.sin(a - 0.2) * r, d.y + 2.1, D.z + Math.cos(a - 0.2) * r), look: mix(up, F, 0.25), fov: 68, time: c === 'leap' ? 0.5 : 0.22 }; }
  if (c === 'miss') return { eye: v(d.x + 6, d.y + 2.6, d.z + 5), look: mix(up, v(F.x, F.y + 3, F.z), 0.4), fov: 68, time: 0.4 };
  if (c === 'dive') return { eye: v(d.x + 5, d.y + 3.4, d.z + 5), look: mix(up, v(F.x, F.y + 3, F.z), 0.3), fov: 66, time: 0.3 };
  if (c === 'ram') return { eye: v(D.x + 4, D.y + 8.6, D.z + 8.4), look: v(F.x, F.y + 3, F.z + 2), fov: 52, time: 0.4 };
  // He goes down with it; seen from out over the field, which closes again under the three of them.
  if (c === 'sinks') { const k = ease(u * 1.25 - 0.2); return { eye: mix(v(11, M.back.y + 27, 15), v(B0.x + 9, 4.2, B0.z + 13), k), look: mix(v(0, M.back.y + 2, 1), v(B0.x, 2, B0.z - 2), k), fov: 66, time: 0.8 }; }
  return null;
}
/** From Dante, metres: aside, up, towards +Z; how far the look leans to the head he has to do with; field of view; seconds to get there. */
type Place = [number, number, number, number, number, number];
const PATHS: Record<string, Record<string, Place>> = {
  gulp: { down: [0.6, 1.4, 5, 0, 76, 0.4] }, burst: { slit: [-3.2, 0.9, -2.4, 0, 66, 0.4] },
  earth: { scoop: [3.4, 1, -4.2, 0.15, 60, 0.6], leap: [-5, 1.6, -6.4, 0.3, 66, 0.6], quiet: [5, 2.6, 8, 0, 58, 1.6] },
};
function ride(g: Worm, d: V3): Mark { const R = g.ride ?? { id: 'earth' as const, step: RIDES.earth.length - 1 }, c = RIDES[R.id][Math.min(R.step, RIDES[R.id].length - 1)].cue, [x, y, z, k, fov, time] = PATHS[R.id][c], i = R.id === 'earth' ? HEADS.find(i => i !== g.fed && g.frame.heads[i].life > 0.5) ?? 1 : 1; return mark(d, v(d.x + x, d.y + 1 + y, d.z + z), mix(v(d.x, d.y + 1.1, d.z), g.frame.heads[i].p, clamp(k, 0, 1)), fov, time); }
