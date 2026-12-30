import type { Sim } from '../sim/sim.ts';
import type { Input } from '../sim/types.ts';
import { C, DOOM, type Out } from '../sim/arsenal/index.ts';
import { fwd, hdist, yawOf } from '../sim/math.ts';
import { T } from '../sim/tuning.ts';

/** When a crowd is close enough and grace has come, he calls down the wrath of God on it. A careful player waits for three of them, a slower one for four. */
export function wrath(s: Sim, inp: Input, n: number, few: number): boolean {
  const P = s.player; if (P.state !== 'ground' || !s.inCombat || s.rites.dooms.busy || s.arsenal.grace.have < DOOM.cost && P.wrath <= 0 || !s.rites.dooms.kind()) return false;
  const near = s.fight.live().filter(e => e.state !== 'idle' && hdist(e.p, P.p) < 9 && Math.abs(e.p.y - P.p.y) < 2); if (near.length < few) return false;
  const x = near.reduce((k, e) => k + e.p.x, 0) / near.length - P.p.x, z = near.reduce((k, e) => k + e.p.z, 0) / near.length - P.p.z; inp.look = yawOf(x, z); inp.judge = n % 2 === 0; inp.attack = inp.heavy = false; return true;
}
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

/** In the yard he does what he is asked, with the keys he is told to use. */
export function pupil(s: Sim, inp: Input, n: number) {
  const P = s.player, S = s.step1, want = S?.did[0] ?? '', tap = n % 2 === 0, G = s.calling.going, A = P.act, near = s.fight.target(0, 0, 3.2);
  if (want !== 'doom') inp.judge = false; if (want.startsWith('hit')) inp.sprint = false;
  if (G && want === 'special:answer') { const i = s.calling.slots.indexOf(G.id); inp.ask = G.open >= 0 && !G.answered && tap ? i + 1 : 0; inp.attack = inp.heavy = false; return; }
  if (want === 'hit:rise' || want === 'hit:wheel') { const at = want === 'hit:rise' ? 'light1' : 'light2'; if (A?.id === at) { inp.attack = false; inp.heavy = A.met && A.t > 0.26 && tap; } else if (want === 'hit:rise' && A) inp.attack = inp.heavy = false; /* that was some other blow: he lets it end and begins again from the first cut */ else if (P.state === 'ground' || A) { inp.heavy = false; if (near) inp.attack = tap; } }
  if (want.startsWith('special')) { const i = s.calling.slots.findIndex(id => !!id && s.calling.able(id) && id === 'rise'); if (i >= 0 && !G && near && P.state === 'ground') { inp.ask = tap ? i + 1 : 0; inp.attack = inp.heavy = false; } }
  if (want === 'doom' && P.state === 'ground' && near) inp.judge = tap;
  if (want === 'spear:called' || want === 'hooked') { const w = want === 'hooked' ? 'chain' : 'spear'; if (P.weapon !== w) { inp.arm = tap; return; } if (!s.fight.target(0, 0, 3.4) && s.fight.live().some(e => hdist(e.p, P.p) < 11) || s.warrior.spear.phase !== 'hand') { inp.mx = inp.mz = 0; inp.dodge = inp.heavy = false; inp.parry = true; inp.attack = P.state === 'guard' && P.t > 0.3 && n % 8 === 0; } }
}
