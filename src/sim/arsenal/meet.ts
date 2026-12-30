import type { Enemy, Sim } from '../sim.ts';
import type { V3 } from '../types.ts';
import type { Doom } from './doom.ts';
import type { Source } from './types.ts';
import { angDiff, clamp, DT, fwd, hdist, v, yawOf } from '../math.ts';
import { DOOM } from './doom.ts';

/** What the hurricane becomes when it crosses fire, and when it crosses water: the elements do not only stand beside each other. */
export type MeetKind = 'whirl' | 'bolt';
export const MEET = {
  /** Seconds after fire or the sea was called in which the next thing to answer is the wind. */ within: 9,
  /** `hold`: how long one is carried round before it is thrown. `feeds`: seconds each fire it passes over gives it. `gathers`: how far off the wind still throws them into it. */
  whirl: { secs: 4.6, most: 7.5, pull: 6.5, grip: 2.5, many: 14, speed: 3.4, spin: 6.4, high: 6, hold: 1.25, lift: 10, dmg: 96, out: 15, up: 4.5, feeds: 0.25, gathers: 11, shy: 4 },
  /** `skies`: out of the dark again after so many. `leap`: how far it goes from one that is wet to the next; `dry`: to one that is not, who takes `half`. */
  bolt: { wait: 0.2, every: 0.045, skies: 6, leap: 6.5, dry: 2.6, many: 20, dmg: 130, half: 0.45, up: 5, sky: 24, glow: 0.45 },
} as const;
export const MEETS: Record<MeetKind, { name: string; source: Source }> = {
  whirl: { name: 'The Whirlwind of Fire', source: { ref: '3.30', line: 'Even as the sand doth, when the whirlwind breathes.', ours: 'That there is fire where it breathes, and that it takes the fire up.' } },
  bolt: { name: 'The Sharp Thunderbolt', source: { ref: '14.53', line: 'He seized in anger the sharp thunderbolt,', ours: 'That it leaps between all who are wet. In the poem it struck one man, who had it coming.' } },
};
/** One leap of the lightning. `sky`: it comes down out of the dark. `t`: seconds since. */
export interface Leap { a: V3; b: V3; t: number; id: string; sky: boolean }
export interface Meet { id: number; kind: MeetKind; p: V3; t: number; /** Which way it leans to go. */ yaw: number; /** 0 to 1. */ k: number; life: number; over: boolean; left: number; taken: { id: string; t: number; hold: number; way: number }[]; leaps: Leap[] }
/** What it borrows of the wrath that made it. */
interface Lent { hurl(e: Enemy, dmg: number, x: number, up: number, z: number, tears?: boolean): void; steer(id: string, x: number, z: number): boolean; foes(met?: string[]): Enemy[] }

export class Meets {
  readonly live: Meet[] = []; private s: Sim; private with: Lent; private next = 1; /** Where the wind that blows now will close on a fire. */ private due: { doom: number; p: V3; at: number; k: number } | null = null; private struck = new Set<number>();
  constructor(s: Sim, lent: Lent) { this.s = s; this.with = lent; }
  reset() { this.live.length = 0; this.due = null; this.struck.clear(); }
  private tell(m: Meet, phase: 'let' | 'strike' | 'end', p: V3 = m.p, n = 0) { this.s.emit({ t: 'meet', p: { ...p }, id: m.id, kind: m.kind, phase, n }); }
  private make(kind: MeetKind, p: V3, yaw: number, k: number, life: number): Meet { const m: Meet = { id: this.next++, kind, p: { ...p }, t: 0, yaw, k, life, over: false, left: 0, taken: [], leaps: [] }; this.live.push(m); return m; }
  wet(e: Enemy) { return (this.s.arsenal.ails.get(e.id)?.has('soaked') ?? false) || !!this.s.matter.current(e.p); }

  // ---- the wind's side ----
  /** Asked once, as it is let go: is there fire where it is going? The one most worth closing on is well out from him, and large. */
  scent(d: Doom) {
    const s = this.s, W = DOOM.wind, all: { p: V3; m: number }[] = []; this.due = null;
    const add = (p: V3, m: number) => { const x = p.x - d.from.x, z = p.z - d.from.z, l = Math.hypot(x, z); if (l < W.len - 1 && Math.abs(p.y - d.from.y) < 2.6 && (l < 1.6 || Math.abs(angDiff(yawOf(x, z), d.yaw)) < W.arc)) all.push({ p, m }); };
    for (const b of s.matter.bodies) if (b.kind === 'fire' && b.at !== 'held' && b.m > 0.2) add(b.p, b.m); for (const w of s.matter.wells) if (w.s.kind === 'fire' && w.lit && w.s.p && w.m > 0.5) add(w.s.p, w.m);
    for (const e of s.fight.live()) if (s.arsenal.ails.get(e.id)?.has('burning')) add(e.p, 0.6);
    for (const q of s.ground.patches) if (Math.abs(q.y - d.from.y) < 2.6) { const f = fwd(d.yaw); for (const o of [5, 8, 11]) for (const c of q.cells(v(d.from.x + f.x * o, d.from.y, d.from.z + f.z * o), 1)) if (q.burning(c.i, s.ground.now)) add(v(c.x, q.y, c.z), 0.15); }
    const sum = all.reduce((n, o) => n + o.m, 0); if (sum < 0.5) return; const worth = (o: { p: V3; m: number }) => Math.min(o.m, 1.5) - Math.abs(hdist(o.p, d.from) - 8) * 0.22 + this.with.foes().filter(e => hdist(e.p, o.p) < 5).length * 0.12;
    const best = all.sort((a, b) => worth(b) - worth(a)).find(o => s.world.ray(v(d.from.x, d.from.y + 1.5, d.from.z), v(o.p.x, o.p.y + 1.5, o.p.z)) >= 0.9); if (!best) return;
    const g = s.world.ground(best.p.x, best.p.z, best.p.y + 1, 0.2), p = v(best.p.x, g && g.y > best.p.y - 3 ? g.y : best.p.y, best.p.z); this.due = { doom: d.id, p, at: hdist(p, d.from), k: clamp(sum / 2.5, 0.55, 1) };
  }
  /** Where the wind throws this one: into the fire it is closing on, or null to be blown away. */
  into(d: Doom, e: Enemy): { x: number; z: number } | null { const u = this.due, w = this.live.find(m => m.kind === 'whirl' && !m.over), p = u?.doom === d.id ? u.p : w?.p; if (!p || hdist(p, e.p) > MEET.whirl.gathers) return null; return { x: clamp((p.x - e.p.x) / 0.62, -19, 19), z: clamp((p.z - e.p.z) / 0.62, -19, 19) }; }
  /** Its front has come this far, over these. */
  pass(d: Doom, met: Enemy | null) {
    const s = this.s, u = this.due; if (u && u.doom === d.id && d.r >= u.at) { this.due = null; const old = this.live.find(m => m.kind === 'whirl' && !m.over); if (old) old.life = Math.min(old.t + MEET.whirl.secs, MEET.whirl.most); else { const m = this.make('whirl', u.p, d.yaw, u.k, MEET.whirl.secs); this.tell(m, 'let'); } }
    if (met && !this.struck.has(d.id) && this.wet(met)) { if (this.struck.size > 20) this.struck.clear(); this.struck.add(d.id); const m = this.make('bolt', met.p, d.yaw, 1, MEET.bolt.wait); m.taken.push({ id: met.id, t: 0, hold: 0, way: 1 }); void s; }
  }

  // ---- what they do ----
  step() { for (const m of this.live) { m.t += DT; for (const l of m.leaps) l.t += DT; if (m.over) m.left += DT; else if (m.kind === 'whirl') this.whirl(m); else this.bolt(m); } for (let i = this.live.length - 1; i >= 0; i--) if (this.live[i].left > 2) this.live.splice(i, 1); }
  private end(m: Meet) { m.over = true; m.left = 0; this.tell(m, 'end'); }

  /** It walks to where they stand thickest, draws them in, carries them round and up, and throws them out alight. */
  private whirl(m: Meet) {
    const s = this.s, W = MEET.whirl, P = s.player, foes = this.with.foes(), grown = clamp(m.t / 0.5, 0, 1);
    let bx = 0, bz = 0, n = 0; for (const e of foes) { const l = hdist(e.p, m.p); if (l > 12 || Math.abs(e.p.y - m.p.y) > 3 || m.taken.some(q => q.id === e.id)) continue; const k = 1 / (2 + l); bx += (e.p.x - m.p.x) * k; bz += (e.p.z - m.p.z) * k; n++; }
    if (n) m.yaw += clamp(angDiff(yawOf(bx, bz), m.yaw), -2.4 * DT, 2.4 * DT); m.yaw += Math.sin(m.t * 2.1 + m.id) * 0.9 * DT;
    // Never over the one who called it.
    const px = m.p.x - P.p.x, pz = m.p.z - P.p.z, near = Math.hypot(px, pz) || 1, f = fwd(m.yaw), shy = clamp((W.shy + 2 - near) / 2, 0, 1), go = v((f.x * (1 - shy) + px / near * shy) * W.speed * grown, 0, (f.z * (1 - shy) + pz / near * shy) * W.speed * grown);
    const to = v(m.p.x + go.x * DT, m.p.y, m.p.z + go.z * DT), g = s.world.ground(to.x, to.z, m.p.y + 0.7, 0.2), l = Math.hypot(go.x, go.z) || 1, clear = s.world.ray(v(m.p.x, m.p.y + 1.2, m.p.z), v(m.p.x + go.x / l * 1.4, m.p.y + 1.2, m.p.z + go.z / l * 1.4)) >= 0.99;
    if (g && g.y > m.p.y - 0.8 && clear) m.p = v(to.x, g.y, to.z); else m.yaw += 3.5 * DT;
    // Those it has not lifted yet lean toward it and are dragged.
    for (const e of foes) {
      const x = m.p.x - e.p.x, z = m.p.z - e.p.z, l = Math.hypot(x, z) || 1; if (l > W.pull * grown || Math.abs(e.p.y - m.p.y) > W.high || m.taken.some(q => q.id === e.id) || s.world.ray(v(m.p.x, m.p.y + 1.3, m.p.z), v(e.p.x, e.p.y + 1.3, e.p.z)) < 0.97) continue;
      if (l < W.grip && m.t < m.life - 0.3 && m.taken.length < W.many) { this.with.hurl(e, Math.min(e.hp - 1, 10), 0, W.lift * 0.6, 0); m.taken.push({ id: e.id, t: 0, hold: W.hold + s.rand() * 0.5, way: s.rand() }); continue; }
      if (e.state !== 'launch' && e.state !== 'held' && e.state !== 'vault') { const k = 3.2 * (1 - l / W.pull) * DT * (e.spawn.kind === 'brute' ? 0.4 : 1) / l, a = v(e.p.x + (x - z * 0.7) * k, e.p.y, e.p.z + (z + x * 0.7) * k), G = s.world.ground(a.x, a.z, e.p.y + 0.4, 0.2); if (G && Math.abs(G.y - e.p.y) < 0.4) { e.p.x = a.x; e.p.z = a.z; } }
    }
    for (const q of m.taken) {
      const e = s.enemies.find(o => o.id === q.id); q.t += DT; if (!e || e.state !== 'launch' && !(e.state === 'dead' && e.hurled === 2)) { q.hold = -1; continue; }
      const u = q.t / q.hold, big = e.spawn.kind === 'brute' ? 0.6 : 1, x = e.p.x - m.p.x, z = e.p.z - m.p.z, l = Math.hypot(x, z) || 0.01, high = (1 + (W.high - 1.5) * Math.min(1, u) * (0.65 + 0.5 * q.way)) * big, wide = 1.15 + high * 0.2 + 0.4 * q.way, spin = W.spin * wide * (1.15 - 0.3 * q.way), k = clamp((wide - l) * 5, -7, 7);
      if (q.t >= q.hold) { const h = l || 1, tx = (-z * 0.85 + x * 0.55) / h, tz = (x * 0.85 + z * 0.55) / h; this.with.hurl(e, W.dmg, tx * W.out, W.up + s.rand() * 2.5, tz * W.out, s.rand() < 0.35); s.arsenal.cling(e.id, 'fire', 1); this.tell(m, 'strike', e.p, 1); q.hold = -1; continue; }
      if (!this.with.steer(e.id, go.x + (x * k - z * spin) / l, go.z + (z * k + x * spin) / l)) { q.hold = -1; continue; } e.vy = clamp((m.p.y + high - e.p.y) * 6, -8, W.lift);
    }
    m.taken = m.taken.filter(q => q.hold >= 0);
    // It leaves the ground alight, and lives on what burns there; water it only drinks, and is less for it.
    s.ground.ignite(m.p, 1.5); for (const b of s.matter.bodies) if (b.at !== 'held' && hdist(b.p, m.p) < 1.7 && Math.abs(b.p.y - m.p.y) < 2) { if (b.kind === 'fire' && b.t > 1 && b.m > 0.1) { b.m = 0; m.life = Math.min(W.most, m.life + W.feeds); } if ((b.kind === 'water' || b.kind === 'ice') && b.m > 0.1) { m.life -= b.m * 0.5; const c = b.m; b.m = 0; s.matter.spawn('steam', Math.min(1.5, c), v(b.p.x, b.p.y + 0.3, b.p.z)); } }
    if (Math.floor(m.t / 0.45) !== Math.floor((m.t - DT) / 0.45) && m.t < m.life - 0.4) s.matter.spawn('fire', 0.45, v(m.p.x, m.p.y + 0.15, m.p.z), v(), 'wrath');
    if (m.t < m.life) return; for (const q of m.taken) q.hold = 0;
    for (const e of foes) { const x = e.p.x - m.p.x, z = e.p.z - m.p.z, l = Math.hypot(x, z) || 1; if (l > 4.5 || Math.abs(e.p.y - m.p.y) > W.high + 1) continue; this.with.hurl(e, W.dmg * 0.7, x / l * 11, 5 + s.rand() * 2, z / l * 11, s.rand() < 0.35); s.arsenal.cling(e.id, 'fire', 1); } m.taken = []; this.end(m);
  }
  /** Out of the dark into the midst of them; then always from one already struck to the nearest who is wet, wherever they are thrown to by then, so that it spreads through them like a root. */
  private bolt(m: Meet) {
    if (m.t < m.life) return; const s = this.s, B = MEET.bolt, n = m.leaps.length, sky = n % B.skies === 0, done = m.leaps.map(l => l.id), chest = (e: Enemy) => v(e.p.x, e.p.y + (e.spawn.kind === 'brute' ? 1.6 : 1.1), e.p.z); m.life += B.every; let e: Enemy | undefined, last: Leap | undefined;
    if (!n) { const all = this.with.foes().filter(o => this.wet(o) && hdist(o.p, m.p) < 14), among = (o: Enemy) => all.reduce((k, q) => k + 1 / (1.5 + hdist(q.p, o.p)), 0); e = all.map(o => ({ o, k: among(o) })).sort((a, b) => b.k - a.k)[0]?.o; }
    else if (n < B.many) { const all = this.with.foes(done).map(o => { const w = this.wet(o); let d = 1e9, from = m.leaps[0]; for (const l of m.leaps) { const k = Math.hypot(o.p.x - l.b.x, o.p.y + 1.1 - l.b.y, o.p.z - l.b.z); if (k < d) { d = k; from = l; } } return { o, d, w, from }; }).filter(q => q.d < (q.w ? B.leap : B.dry) && s.world.ray(q.from.b, chest(q.o)) >= 0.97).sort((a, b) => a.d + (a.w ? 0 : 3) - b.d - (b.w ? 0 : 3)), best = all[0]; e = best?.o; last = best?.from; }
    if (!e) { this.end(m); return; } const b = chest(e), a = last && !sky ? { ...last.b } : v(b.x + (s.rand() - 0.5) * 7, b.y + B.sky, b.z + (s.rand() - 0.5) * 7), w = this.wet(e), A = s.arsenal.ails.get(e.id);
    m.leaps.push({ a, b, t: 0, id: e.id, sky }); m.p = { ...e.p }; const x = b.x - a.x, z = b.z - a.z, l = last ? Math.hypot(x, z) || 1 : 1; this.with.hurl(e, B.dmg * (w ? 1 : B.half), last ? x / l * 4 : 0, B.up + s.rand() * 2, last ? z / l * 4 : 0, s.rand() < 0.3);
    if (w) { A?.end('soaked'); s.matter.spawn('steam', sky ? 0.9 : 0.35, v(e.p.x, e.p.y + 0.8, e.p.z)); } this.tell(m, 'strike', b, m.leaps.length);
  }
}
