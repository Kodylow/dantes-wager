import type { Solid, Trigger, V3 } from '../types.ts';
import type { Enemy, Sim } from '../sim.ts';
import { DT, angDiff, clamp, fwd, hdist, turn, yawOf } from '../math.ts';
import { BREED } from './moves.ts';

/** A tomb with a man in it. "The covers all, and no one keepeth guard" (10.9); "They all will be closed up" (10.10). `c`: its middle, on the ground. `yaw`: from head to foot; the lid is hinged at the head and leans there. `out`: where he comes down when he climbs over the foot. `rim`: where one can stand above the lid. */
export interface Tomb { id: string; c: V3; yaw: number; out?: V3; rim?: V3 | null; /** Half its width, half its length, and its height. */ half?: { w: number; l: number; h: number }; /** It is open and nobody lies in it: only fire. */ empty?: true }
export const CHEST = { w: 1.3, l: 2.2, h: 1.1 } as const;
const half = (t: Tomb) => t.half ?? CHEST;
/** Its stone, for a level that has none of its own there. */
export const bedOf = (t: Tomb): Solid => { const q = half(t); return { id: t.id, c: { x: t.c.x, y: t.c.y + q.h / 2, z: t.c.z }, h: { x: q.w, y: q.h / 2, z: q.l }, yaw: t.yaw, skin: 'masonry' }; };

/** out: he walks about. ash: he has fallen and burns away. stir: he is in the fire again. climb: he comes over the edge. shut: for ever. */
export interface Grave { tomb: Tomb; /** 1 open, 0 shut. */ lid: number; closing: boolean; mode: 'out' | 'ash' | 'stir' | 'climb' | 'shut'; t: number; who: string | null; /** How often he has come back. */ times: number; /** Whether he has come out of it for the first time, where the level has him lie in it until he is called. */ risen: boolean; /** Seconds until its fire can throw anyone up again. */ rest: number; /** Seconds in which it remembers that it has thrown him up. */ hot: number; /** How high the fire stands just now, for the picture. */ flare: number }

/** The Entombed: whoever is cut down goes back to his fire and climbs out of it, for as long as his lid is open. */
export class Tombs {
  private s: Sim; readonly all: Grave[]; private told = false;
  constructor(s: Sim) { this.s = s; this.all = (s.level.tombs ?? []).map(tomb => ({ tomb, lid: 1, closing: false, mode: 'out', t: 0, who: s.level.enemies.find(e => e.tomb === tomb.id)?.id ?? null, times: 0, risen: false, rest: 0, hot: 0, flare: 0 })); }
  of(e: Enemy) { return this.all.find(g => g.who === e.id) ?? null; }
  /** Dead, but not for good. */
  unburied(e: Enemy) { const g = e.spawn.tomb ? this.of(e) : null; return !!g && g.mode !== 'shut'; }
  /** Somebody is on his way back: the fight is not over. */
  get restless() { return this.all.some(g => g.mode === 'ash' || g.mode === 'stir' || g.mode === 'climb'); }
  /** After a death or an old save: whoever is gone for good lies under his lid, and every other lid is open again. */
  reset() { for (const g of this.all) { const e = this.man(g), gone = e?.state === 'dead'; g.lid = gone ? 0 : 1; g.closing = false; g.mode = gone ? 'shut' : 'out'; g.t = g.rest = g.hot = g.flare = g.times = 0; g.risen = false; } }
  private man(g: Grave) { return g.who ? this.s.enemies.find(e => e.id === g.who) ?? null : null; }
  /** Nobody has called him yet: his lid is not to be shut on him before he has shown himself. */
  private sleeps(g: Grave) { return g.mode === 'out' && !g.risen && this.man(g)?.state === 'dormant'; }
  private say(g: Grave, as: 'ash' | 'stir' | 'climb' | 'beaten' | 'push' | 'shut' | 'crush' | 'blast' | 'fed') { this.s.emit({ t: 'tomb', p: { ...g.tomb.c, y: g.tomb.c.y + half(g.tomb).h }, id: g.tomb.id, as }); }
  /** How far from its middle: across, and toward the foot. */
  private at(g: Grave, p: V3) { const f = fwd(g.tomb.yaw), x = p.x - g.tomb.c.x, z = p.z - g.tomb.c.z; return { a: Math.abs(x * f.z - z * f.x), l: x * f.x + z * f.z }; }
  /** Is this place over the open mouth? */
  private mouth(g: Grave, p: V3, more = 0) { const q = this.at(g, p), H = half(g.tomb); return q.a < H.w + more && Math.abs(q.l) < H.l + more; }
  /** How far he stands from its edge. */
  private gap(g: Grave, p: V3) { const q = this.at(g, p), H = half(g.tomb); return Math.hypot(Math.max(0, q.a - H.w), Math.max(0, Math.abs(q.l) - H.l)); }
  /** The open tomb before him, whose lid he can put his strength to. */
  near(): Grave | null {
    const P = this.s.player, C = BREED.entombed; let best: Grave | null = null, bs: number = C.reach;
    for (const g of this.all) { if (g.lid < 1 || g.closing || g.tomb.empty || this.sleeps(g) || Math.abs(P.p.y - g.tomb.c.y) > half(g.tomb).h + 0.6) continue; const d = this.gap(g, P.p); if (d >= bs || d > 0.1 && Math.abs(angDiff(yawOf(g.tomb.c.x - P.p.x, g.tomb.c.z - P.p.z), P.yaw)) > 1.3) continue; best = g; bs = d; }
    return best;
  }
  prompt(): Trigger | null { const P = this.s.player; return P.state === 'ground' && this.near() ? { id: 'tomb.shut', interact: 'Shut the lid', actions: [] } : null; }
  /** He puts his shoulder to it. True: that is what the button was for. */
  shove(): boolean { const s = this.s, P = s.player, g = P.state === 'ground' ? this.near() : null; if (!g) return false; P.yaw = yawOf(g.tomb.c.x - P.p.x, g.tomb.c.z - P.p.z); s.fight.play('heavy', null); if (P.act) P.act.gather = -1; return true; }
  /** A strong blow, or he himself out of the air, meets the lid. */
  struck() { const g = this.near(); if (g) this.close(g); }
  private close(g: Grave) { if (g.closing || g.lid < 1) return; g.closing = true; this.say(g, 'push'); }
  /** Nothing keeps a lid but its weight. */
  step() {
    const s = this.s, P = s.player, C = BREED.entombed;
    for (const g of this.all) {
      g.rest = Math.max(0, g.rest - DT); g.hot = Math.max(0, g.hot - DT); g.flare = Math.max(0, g.flare - DT * 1.6);
      // Nobody stays standing upon one: he jumps down, on the side where Dante is.
      const H = half(g.tomb), top = g.tomb.c.y + H.h; for (const e of s.enemies) if ((e.state === 'chase' || e.state === 'circle') && !e.act && e.spawn.kind !== 'brute' && !e.wing?.up && Math.abs(e.p.y - top) < 0.35 && this.mouth(g, e.p, 0.1)) {
        const f = fwd(g.tomb.yaw), x = P.p.x - g.tomb.c.x, z = P.p.z - g.tomb.c.z, a = x * f.z - z * f.x, l = x * f.x + z * f.z, u = Math.min((H.w + 0.8) / (Math.abs(a) || 1e-3), (H.l + 0.8) / (Math.abs(l) || 1e-3)), to = { x: g.tomb.c.x + (f.z * a + f.x * l) * u, y: g.tomb.c.y, z: g.tomb.c.z + (-f.x * a + f.z * l) * u }; if (s.world.blocked(to.x, to.y, to.z, 0.35, 1.7)) continue;
        e.state = 'vault'; e.t = 0.5; e.vault = { from: { ...e.p }, to, secs: 0.5 }; e.yaw = yawOf(x, z);
      }
      if (g.closing) { g.lid = Math.max(0, g.lid - DT / C.close); if (g.lid <= 0) this.shut(g); continue; }
      if (g.lid < 1) continue;
      // Whoever stands on the open mouth is thrown up by what burns in it.
      if (!g.rest && P.state === 'ground' && !P.act && this.mouth(g, P.p, 0.05) && Math.abs(P.p.y - g.tomb.c.y - half(g.tomb).h) < 0.12) {
        // Once it is a stair. He who comes down on it again is burnt, and it throws him off over the nearer side.
        const again = g.hot > 0; g.rest = 0.5; g.hot = C.again; g.flare = 1; this.say(g, 'blast'); const f = fwd(g.tomb.yaw), a = (P.p.x - g.tomb.c.x) * f.z - (P.p.z - g.tomb.c.z) * f.x < 0 ? -1 : 1;
        if (again && s.hurt(C.scald, { ...g.tomb.c }, 'burn') && P.hp <= 0) continue; s.drop(again ? { x: f.z * a * 7, y: C.blast * 0.45, z: -f.x * a * 7 } : { x: P.vel.x * 0.55, y: C.blast, z: P.vel.z * 0.55 }, false);
      }
      // Whoever is thrown into it stays there.
      for (const e of s.enemies) if ((e.state === 'launch' || e.state === 'down') && e.id !== g.who && e.vy <= 0 && e.spawn.kind !== 'brute' && this.mouth(g, e.p) && e.p.y < g.tomb.c.y + half(g.tomb).h + 0.5) { g.flare = 1; this.say(g, 'fed'); s.fight.slay(e, 'burn', e.hp, 'down'); e.alight = true; }
      if (s.events.some(q => q.t === 'slam' && q.on === 'wall' && !g.tomb.empty && this.gap(g, q.p) < 0.9 && Math.abs(q.p.y - g.tomb.c.y) < 2 && q.target !== g.who)) this.close(g); // a body thrown against it does as well
    }
  }
  private shut(g: Grave) {
    const s = this.s, P = s.player, e = this.man(g), was = g.mode, u = g.t / BREED.entombed.climb; g.closing = false; g.mode = 'shut'; s.hitstop = Math.max(s.hitstop, 5); this.say(g, 'shut'); if (P.state === 'attack') P.still = Math.max(P.still, 6);
    if (!e || was === 'out') return;
    if (was === 'climb') { this.say(g, 'crush'); e.lost = ['half']; e.p = { ...g.tomb.c, y: Math.max(e.p.y, g.tomb.c.y + 0.4) }; const f = fwd(g.tomb.yaw); s.fight.slay(e, 'slam', e.hp, 'down', u > 0.4 ? f : undefined, 1.4); return; }
    e.state = 'dead'; e.hp = 0; e.t = 99; e.p = { ...g.tomb.c, y: s.level.killY - 60 }; s.rites.gain('kill');
  }
  /** One of them, one tick. True: nothing else is to move him. */
  tick(e: Enemy): boolean {
    const g = this.of(e), s = this.s, C = BREED.entombed; if (!g || g.mode === 'shut') return false; if (g.closing) return g.mode === 'climb' || g.mode === 'stir';
    if (g.mode === 'out' && !g.risen) { if (e.state === 'dormant') return false; g.risen = true; if (e.spawn.dormant && e.state !== 'dead' && e.state !== 'held') { g.mode = 'stir'; g.t = 0; e.state = 'dormant'; e.p = { ...g.tomb.c, y: g.tomb.c.y - 0.6 }; this.say(g, 'stir'); return true; } }
    if (g.mode === 'out') { if (e.state !== 'dead') return false; g.mode = 'ash'; g.t = 0; e.alight = true; this.say(g, 'ash'); if (!this.told) { this.told = true; s.tell('His lid is open, and he will climb out again. {heavy} at the tomb: shut it on him'); } return false; }
    g.t += DT;
    if (g.mode === 'ash') { if (g.t < C.ash) return false; g.mode = 'stir'; g.t = 0; g.times++; e.state = 'dormant'; e.p = { ...g.tomb.c, y: g.tomb.c.y - 0.6 }; this.say(g, 'stir'); return true; }
    const f = fwd(g.tomb.yaw), H = half(g.tomb), top = g.tomb.c.y + H.h, bed = { x: g.tomb.c.x + f.x * (H.l - 0.9), y: g.tomb.c.y - 0.6, z: g.tomb.c.z + f.z * (H.l - 0.9) };
    if (g.mode === 'stir') {
      g.flare = Math.max(g.flare, clamp(g.t / C.stir, 0, 1) * 0.8); if (g.t < C.stir) return true;
      const n = s.freshEnemy(e.spawn); Object.assign(e, n, { state: 'vault', t: C.climb, seen: 1, hp: Math.round(n.hp * (g.times ? C.back : 1)), p: bed, yaw: yawOf(f.x, f.z) }); g.mode = 'climb'; g.t = 0; g.flare = 1; this.say(g, 'climb'); return true;
    }
    // Struck on the edge he goes back in, unless he is lifted clean out of it.
    if (e.state === 'dead') { g.mode = 'ash'; g.t = C.ash * 0.5; return false; }
    if (e.state !== 'vault') { if (e.state === 'launch') { e.p.y = Math.max(e.p.y, top); g.mode = 'out'; return false; } g.mode = 'stir'; g.t = 0; g.flare = 1; e.state = 'dormant'; e.p = bed; this.say(g, 'beaten'); return true; }
    const u = clamp(g.t / C.climb, 0, 1), up = clamp(u / 0.62, 0, 1), over = clamp((u - 0.62) / 0.38, 0, 1), k = up * up * (3 - 2 * up), q = over * over * (3 - 2 * over), out = g.tomb.out ?? { x: g.tomb.c.x + f.x * (H.l + 0.9), y: g.tomb.c.y, z: g.tomb.c.z + f.z * (H.l + 0.9) }, lip = { x: bed.x + f.x * 0.55 * k, z: bed.z + f.z * 0.55 * k };
    e.p = { x: lip.x + (out.x - lip.x) * q, y: over > 0 ? top + Math.sin(over * Math.PI) * 0.25 + (out.y - top) * q * q : bed.y + (top - bed.y) * k, z: lip.z + (out.z - lip.z) * q }; e.t = C.climb - g.t; e.speed = 0; e.yaw = turn(e.yaw, over > 0 ? yawOf(s.player.p.x - e.p.x, s.player.p.z - e.p.z) : yawOf(f.x, f.z), 5 * DT);
    if (u >= 1) { e.p.y = s.world.ground(e.p.x, e.p.z, g.tomb.c.y + 0.8, 0.1)?.y ?? g.tomb.c.y; e.state = 'chase'; e.t = 0; g.mode = 'out'; g.t = 0; }
    return true;
  }
  /** For telling two runs apart. */
  hash() { return this.all.flatMap(g => [g.lid, g.t, g.mode.length]); }
}

/** The Far-seer: he sees "The things [...] that distant are from us" (10.101), so nothing sent at him from afar can touch him. "When they draw near, or are, is wholly vain" his intellect (10.103). */
export class Seers {
  private s: Sim; private last = new Map<string, number>(); constructor(s: Sim) { this.s = s; }
  blind(e: Enemy) { return e.spawn.breed === 'seer' && hdist(e.p, this.s.player.p) < BREED.seer.near; }
  /** With Dante at arm's length he can only strike about him. True: he is doing that. */
  grope(e: Enemy, d: number, walk: (yaw: number, sp: number) => unknown): boolean {
    const s = this.s, C = BREED.seer; if (!this.blind(e)) return false; e.state = 'chase'; e.yaw += Math.sin(s.time * 2.3 + e.p.x) * 1.4 * DT; walk(e.yaw + Math.PI, 0.7);
    if (d < 3 && s.time - e.last > C.every[0] + 2.1 + (e.side > 0 ? C.every[1] - C.every[0] : 0) && !s.enemies.some(o => o !== e && o.act)) s.fight.start(e, 'grope'); return true;
  }
  /** Something flies at him: he has seen it before it was thrown, and is no longer there. */
  foresees(e: Enemy, x: number, z: number): boolean {
    const s = this.s; if (e.spawn.breed !== 'seer' || this.blind(e) || ['dead', 'dormant', 'stagger', 'down', 'launch', 'broken', 'held', 'kneel'].includes(e.state)) return false;
    const l = Math.hypot(x, z) || 1, to = [1, -1].map(k => ({ x: -z / l * k, z: x / l * k })).find(f => { const g = s.world.ground(e.p.x + f.x * 1.5, e.p.z + f.z * 1.5, e.p.y + 0.5, 0.1); return g && Math.abs(g.y - e.p.y) < 0.6; }); if (to) e.push = { x: to.x * BREED.seer.step, z: to.z * BREED.seer.step };
    if (s.time - (this.last.get(e.id) ?? -9) > 0.4) s.emit({ t: 'tomb', p: { ...e.p }, id: e.id, as: 'foreseen' }); this.last.set(e.id, s.time); return true;
  }
}
