import type { Sim } from '../sim/sim.ts';
import type { Input } from '../sim/types.ts';
import { C, type Out } from '../sim/arsenal/index.ts';
import { fwd, hdist } from '../sim/math.ts';
import { T } from '../sim/tuning.ts';

/** What a player does about things thrown, raised and spread: parry what flies, dodge what sweeps, step off what burns. `will`: does he see it in time? */
export function ward(s: Sim, inp: Input, n: number, will: (key: string) => boolean): boolean {
  const P = s.player, tap = n % 2 === 0; if (P.state === 'dead') return false; let away: { x: number; z: number } | null = null, near = Infinity;
  const flee = (x: number, z: number, d: number) => { if (d >= near) return; near = d; const l = Math.hypot(P.p.x - x, P.p.z - z) || 1; away = { x: (P.p.x - x) / l, z: (P.p.z - z) / l }; };
  for (const o of s.arsenal.live) {
    if (o.hero || Math.abs(o.p.y - P.p.y) > 2.5) continue; const k = o.cast.shape, d = hdist(o.p, P.p), f = fwd(o.yaw), at = (P.p.x - o.p.x) * f.x + (P.p.z - o.p.z) * f.z, side = Math.abs((P.p.z - o.p.z) * f.x - (P.p.x - o.p.x) * f.z);
    if (k.kind === 'bolt') { const t = (at - T.radius - k.r) / k.speed; if (at > 0 && side < k.r + T.radius && t < 0.13 && will(`c${o.id}`)) { if (s.can('parry') && P.wrath <= 0) inp.parry = tap; else inp.dodge = tap; return true; } }
    else if (k.kind === 'wave' || k.kind === 'ring') { const front = arrives(o, k.kind === 'wave' ? at : d); if (front < 0.12 && front > -0.05 && (k.kind === 'ring' ? d < k.r + 0.6 : at > 0 && side < o.r + 0.6) && will(`c${o.id}`)) { inp.dodge = tap; return true; } }
    else if (k.kind === 'beam') { if (side < k.r + 0.9 && at > 0 && at < o.r + 1 && will(`c${o.id}`)) { const r = Math.sign((P.p.x - o.p.x) * -f.z + (P.p.z - o.p.z) * f.x) || 1; inp.mx = -f.z * r; inp.mz = f.x * r; inp.sprint = true; inp.attack = inp.heavy = false; return true; } }
    else if (k.kind === 'rain') { const warn = o.cast.warn ?? C.warn, every = k.n > 1 ? k.secs / (k.n - 1) : 0; o.spots!.forEach((q, i) => { const left = warn + i * every - o.t; if (left > 0 && left < 0.8 && hdist(q, P.p) < k.spot + 0.5 && will(`c${o.id}.${i}`)) flee(q.x, q.z, hdist(q, P.p)); }); }
    else if (k.kind === 'field' && d < o.r + 0.3 && will(`c${o.id}`)) { if (o.r <= (o.cast.douse ?? 0) && P.state === 'ground') { inp.dodge = tap; return true; } flee(o.p.x, o.p.z, d); }
  }
  if (!away || P.state !== 'ground') return false; const a = away as { x: number; z: number }; inp.mx = a.x; inp.mz = a.z; inp.attack = inp.heavy = false; return true;
}
/** Seconds until the front of a wave or a ring reaches `d` metres. */
function arrives(o: Out, d: number) { const k = o.cast.shape; if (k.kind === 'wave') return (d - T.radius) / k.speed - o.t; if (k.kind !== 'ring') return Infinity; const u = Math.min(1, Math.max(0, (d - T.radius) / k.r)); return k.secs * (1 - Math.sqrt(1 - u)) - o.t; }
