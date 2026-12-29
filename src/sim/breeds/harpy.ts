import type { Input, V3 } from '../types.ts';
import type { Enemy, Sim } from '../sim.ts';
import { DT, angDiff, clamp, fwd, hdist, turn, yawOf } from '../math.ts';
import { T } from '../tuning.ts';
import { BREED } from './moves.ts';

/** He hangs in a Harpy's claws. `base`: where she took him from. `to`: where she means to let him fall. `cuts`: how many times he has cut at her. `broken`: she can't hold the height, and goes where he drags her. */
export interface Load { id: string; t: number; base: V3; to: V3; cuts: number; since: number; broken: boolean; /** Driven straight down, on what stands there. */ driven: boolean; yaw: number; v: V3 }
/** "The brutal Harpies make their nests" (13.10). One takes him by the shoulders and carries him out over the abyss to where the others wait. Three cuts bring her down, and then it is he who steers. */
export class Talons {
  load: Load | null = null; /** Seconds until one may try again. */ wait: number = BREED.harpy.first; private s: Sim;
  constructor(s: Sim) { this.s = s; }
  private get her(): Enemy | undefined { return this.s.enemies.find(e => e.id === this.load?.id && e.state !== 'dead' && e.state !== 'dormant'); }
  /** May she try it now? Never in a fight with a guardian, never where there is stone over him. */
  may(e: Enemy): boolean {
    const s = this.s, P = s.player; if (this.load || this.wait > 0 || P.state === 'air' || s.guardians.active || e.spawn.nests?.some(q => hdist(q, P.p) < 6 && Math.abs(q.y - P.p.y) < 2) /* out there he is left to find his way back */) return false;
    return s.world.ray({ x: P.p.x, y: P.p.y + 1.9, z: P.p.z }, { x: P.p.x, y: P.p.y + BREED.harpy.rise + 3, z: P.p.z }) >= 1 && !s.enemies.some(o => o !== e && o.act && o.state !== 'recover');
  }
  seize(e: Enemy) {
    const s = this.s, P = s.player, C = BREED.harpy, base = { ...P.p }, nests = [...e.spawn.nests ?? []].sort((a, b) => hdist(a, base) - hdist(b, base)), f = fwd(e.yaw), n = nests.find(q => hdist(q, base) > 6);
    this.load = { id: e.id, t: 0, base, to: n ? { ...n } : { x: base.x + f.x * 3, y: base.y, z: base.z + f.z * 3 }, cuts: 0, since: 0, broken: false, driven: false, yaw: e.yaw, v: { x: f.x * 5, y: 4, z: f.z * 5 } };
    s.set('move'); P.act = null; P.ask = null; P.pain = null; P.climb = null; P.dive = null; P.on = null; P.vel = { x: 0, y: 0, z: 0 }; P.move = { kind: 'borne', from: { ...P.p }, to: { ...P.p }, dur: 1e9, arc: 0, on: null };
    e.act = null; e.state = 'chase'; e.wing!.mode = 'bear'; e.wing!.t = 0; this.wait = C.again; s.emit({ t: 'wing', p: { ...P.p }, by: e.id, as: 'seized' }); s.tell('{attack} Cut at her. Three cuts and she can’t hold you');
  }
  /** He is out on their own rock, with nowhere to step back to: they take longer over it. */
  out(): boolean { const s = this.s, n = s.enemies.find(e => e.spawn.nests)?.spawn.nests; return !!n?.some(q => hdist(q, s.player.p) < 6.5); }
  /** Once a tick, instead of anything he would do by himself. False: she has him no longer. */
  carry(inp: Input, dx: number, dz: number, take: (b: 'attack' | 'jump' | 'heavy') => boolean): boolean {
    const L = this.load; if (!L) return false; const s = this.s, P = s.player, e = this.her, C = BREED.harpy; if (!e?.wing?.up) { this.free(0, 0, 0); return true; }
    L.t += DT; L.since += DT; const hang = (): V3 => ({ x: P.p.x, y: P.p.y + C.hang, z: P.p.z });
    if (!L.broken) {
      const far = hdist(P.p, L.to), high = L.base.y + C.rise, up = P.p.y < high - 1.5 && L.t < 2, sp = up ? 4 : Math.min(C.speed, 2.5 + far * 1.5), want = yawOf(L.to.x - P.p.x, L.to.z - P.p.z); L.yaw = turn(L.yaw, want, 3.2 * DT); const f = fwd(L.yaw), k = Math.min(1, 4 * DT);
      L.v.x += (f.x * sp - L.v.x) * k; L.v.z += (f.z * sp - L.v.z) * k; L.v.y += (clamp((high - P.p.y) * 2, -3, 6.5) + Math.sin(L.t * 9) * 0.9 - L.v.y) * k; this.shift(L.v); e.p = hang(); e.yaw = L.yaw; P.yaw = L.yaw; P.move!.cut = L.cuts ? L.since : 9; e.wing.t += DT; P.vel = { ...L.v }; e.wing.v = { ...L.v };
      if (L.since > C.rest && (take('attack') || take('heavy'))) { L.since = 0; L.cuts++; e.hp = Math.max(1, e.hp - C.cut); L.v.y -= 2.2; s.emit({ t: 'wing', p: { ...e.p }, by: e.id, as: 'cut' }); if (L.cuts >= C.cuts) { L.broken = true; L.t = 0; e.wing.limp = true; s.emit({ t: 'wing', p: { ...e.p }, by: e.id, as: 'broken' }); s.tell('She falls where you steer her. {attack} Drive her down on them. {jump} Let go'); return true; } }
      if ((far < 1.3 && L.t > 1) || L.t > C.most) { const down = { ...e.p }; this.free(L.v.x * 0.2, -3, L.v.z * 0.2); /* it shakes him, and they let him find his feet: to be thrown on a rock is bad enough */ s.hurt(Math.min(C.drop, P.hp - 1), down, 'blow', e.id); s.breeds.spare(C.spare); s.emit({ t: 'wing', p: down, by: e.id, as: 'dropped' }); }
      return true;
    }
    // He has her by the leg. Four metres on for each one down, and round as he leans.
    // If he does nothing, she circles down to where she took him.
    { const lean = dx || dz, want = lean ? yawOf(dx, dz) : yawOf(L.base.x - P.p.x, L.base.z - P.p.z); L.yaw += clamp(angDiff(want, L.yaw), -C.bank * DT, C.bank * DT); } const under = s.world.ground(P.p.x, P.p.z, P.p.y, 0.1);
    if (!L.driven && L.t > 0.3 && under && P.p.y - under.y > 1.2 && (take('attack') || take('heavy'))) { L.driven = true; L.since = 0; s.emit({ t: 'wing', p: { ...e.p }, by: e.id, as: 'driven' }); }
    const f = fwd(L.yaw), k = Math.min(1, (L.driven ? 7 : 3) * DT), go = L.driven ? 2.5 : dx || dz ? C.glide : clamp(hdist(L.base, P.p) * 1.4, 2, C.glide); L.v.x += (f.x * go - L.v.x) * k; L.v.z += (f.z * go - L.v.z) * k; L.v.y += ((L.driven ? -C.drive : -C.sink + Math.sin(L.t * 13) * 0.8) - L.v.y) * k;
    const wall = this.shift(L.v), g = s.world.ground(P.p.x, P.p.z, P.p.y + 0.5, 0.2); e.p = hang(); e.yaw = P.yaw = L.yaw; P.move!.cut = L.driven ? L.since : 9; e.wing.t += DT; P.vel = { ...L.v }; e.wing.v = { ...L.v };
    if (g && P.p.y <= g.y + 0.12) { P.p.y = g.y; this.land(e); return true; }
    // Short by less than the length of his arm and her wings: they come down over the lip.
    if (wall) { const q = s.world.face(P.p, f.x, f.z, 1); if (q && q.top - P.p.y < C.lip && !s.world.blocked(P.p.x + f.x * (q.dist + 0.8), q.top + 0.1, P.p.z + f.z * (q.dist + 0.8), 0.3, 1.6)) { P.p = { x: P.p.x + f.x * (q.dist + 0.8), y: q.top, z: P.p.z + f.z * (q.dist + 0.8) }; this.land(e); return true; } }
    if (take('jump') || wall || P.p.y < L.base.y - C.lost) { this.slay(e, L.v); this.free(f.x * T.walk, wall ? 1 : T.soar.leap * 0.8, f.z * T.walk); }
    return true;
  }
  /** Moves him, and says whether stone was in the way. */
  private shift(d: V3): boolean { const s = this.s, p = s.player.p, x = p.x + d.x * DT, z = p.z + d.z * DT, n = { x, y: p.y + d.y * DT, z }; s.world.push(n, T.radius, T.height, 0.1); const g = s.world.ground(n.x, n.z, Math.max(p.y, n.y) + 0.5, 0.2); p.x = n.x; p.z = n.z; p.y = g ? Math.max(g.y, n.y) : n.y; return Math.hypot(n.x - x, n.z - z) > 0.05; }
  /** She comes down under him, on whoever stands there. */
  private land(e: Enemy) {
    const s = this.s, C = BREED.harpy, dmg = this.load!.driven ? C.dmg * 2 : C.dmg, wide = this.load!.driven ? C.crush + 1 : C.crush, at = { ...s.player.p }, v = this.load!.v; this.slay(e, v); e.p = { ...at }; s.emit({ t: 'slam', p: at, target: e.id, on: 'floor', speed: this.load!.driven ? 22 : 15 }); this.load = null; s.player.move = null; s.player.vel = { x: v.x * 0.5, y: 0, z: v.z * 0.5 }; s.set('ground');
    for (const o of s.enemies) if (o !== e && o.state !== 'dead' && o.state !== 'dormant' && !o.wing?.up && hdist(o.p, at) < wide && Math.abs(o.p.y - at.y) < 2) { const w = Math.hypot(o.p.x - at.x, o.p.z - at.z) || 1, f = { x: (o.p.x - at.x) / w, z: (o.p.z - at.z) / w }; o.act = null; if (o.hp <= dmg) { s.fight.slay(o, 'plunge', dmg, 'launch', { ...f }, 4); o.vy = 5; continue; } o.hp -= dmg; if (o.spawn.kind !== 'brute') { o.state = 'launch'; o.t = 9; o.vy = 5; o.lifted = 1; o.push = { x: f.x * 5, z: f.z * 5 }; } }
  }
  private slay(e: Enemy, v: V3) { const s = this.s, l = Math.hypot(v.x, v.z) || 1; if (e.wing) { e.wing.up = false; e.wing.mode = 'ride'; } s.fight.slay(e, 'plunge', e.hp, 'launch', { x: v.x / l, z: v.z / l }, 2); e.hurled = 2; }
  /** Nobody holds him. */
  private free(x: number, y: number, z: number) { const s = this.s, e = this.her; this.load = null; if (e?.wing && e.wing.mode === 'bear') { e.wing.mode = 'ride'; e.wing.t = 0; e.wing.a = 0; } if (s.player.state !== 'move') return; s.player.move = null; s.drop({ x, y, z }, false); }
  /** He died, or woke somewhere else, or something took him out of her hands. */
  check() { if (this.wait > 0) this.wait -= DT; const L = this.load; if (L && (this.s.player.state !== 'move' || this.s.player.move?.kind !== 'borne')) { const e = this.her; if (e?.wing?.mode === 'bear') { e.wing.mode = 'ride'; e.wing.t = 0; } this.load = null; } }
}
