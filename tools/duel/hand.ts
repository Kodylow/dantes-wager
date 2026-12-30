/** The one fight, told by a hand that only presses what a player could. Shared by the film (tools/duel.mjs) and its rehearsal (tools/duel/rehearse.ts), so that what was rehearsed is what is filmed.
 *  Beats: he walks in; the first runs at him and is parried and run through; two fall to the four cuts; one comes from behind and gets the turning cut and the heavy; the last is walked down and ended; one breath, and on. */
import { NO_INPUT, type Input, type Level } from '../../src/sim/types.ts';
import { actOf } from '../../src/sim/combat/fight.ts';
import type { Enemy, Sim } from '../../src/sim/sim.ts';

/** Where they wait, ahead of the way he comes in and to its right, in metres. */
const PLACES: [string, number, number][] = [['first', 9, 0.4], ['left', 11, -3.6], ['right', 12, 3.4], ['last', 15.5, 0.6], ['behind', 5, -7.5]];
export function staged(L: Level): Level {
  /* Nearer the middle of the clearing than where he woke: the lens would have the tree of that morning's branch before it. */ const S = { ...L.spawn, z: L.spawn.z - 6 }, f = { x: -Math.sin(L.yaw), z: -Math.cos(L.yaw) };
  return { ...L, spawn: S, enemies: PLACES.map(([id, d, r]) => ({ id, kind: 'umbra' as const, group: id === 'last' ? 'last' : 'duel', yaw: L.yaw + Math.PI, p: { x: S.x + f.x * d - f.z * r, y: S.y, z: S.z + f.z * d + f.x * r } })), triggers: [], strikes: [], intro: undefined, opening: undefined, cutscene: undefined } as unknown as Level;
}
const alive = (e?: Enemy) => !!e && e.state !== 'dead';
export class Hand {
  beat = 'walk'; private since = 0; private quiet = 0; private left = 5; private rest = 0;
  private s: Sim;
  constructor(s: Sim) { this.s = s;
    while (s.cutscene) s.endCutscene();
    const hp: Record<string, number> = { first: 40, left: 30, right: 42, behind: 90, last: 90 }; for (const e of s.enemies) { e.common = false; e.hp = Math.min(e.hp, hp[e.id] ?? 40); e.state = e.id === 'behind' ? 'dormant' : 'idle'; }
  }
  private of(id: string) { return this.s.enemies.find(e => e.id === id); }
  private go(beat: string) { this.beat = beat; this.since = 0; }
  private danger() {
    const P = this.s.player; return this.s.enemies.some(o => { if (!o.act || o.state !== 'windup' && o.state !== 'strike') return false; const h = actOf(o)?.hits[o.act.n]; return !!h && h.from - o.act.t < 0.14 && h.from - o.act.t > 0 && Math.hypot(o.p.x - P.p.x, o.p.z - P.p.z) < h.reach + 1; });
  }
  think(look: number): Input {
    const s = this.s, P = s.player, F = s.fight as unknown as { token: number; phrase: number; shatter(e: Enemy): void; finish(e: Enemy, id: 'last'): void }, i: Input = { ...NO_INPUT, look }, dt = 1 / 60; this.since += dt; this.rest -= dt;
    P.hp = Math.max(P.hp, 60); const n = s.enemies.filter(alive).length; if (n < this.left) { this.left = n; this.quiet = 0.45; } this.quiet -= dt;
    const to = (e: Enemy) => { const x = e.p.x - P.p.x, z = e.p.z - P.p.z, d = Math.hypot(x, z) || 1; return { x: x / d, z: z / d, d }; }, wake = (id: string) => { const e = this.of(id); if (e && e.state === 'idle') { e.state = 'chase'; e.seen = 1; } };
    const walk = (x: number, z: number, k = 0.4) => { i.mx = x * k; i.mz = z * k; }, ahead = { x: -Math.sin(s.level.yaw), z: -Math.cos(s.level.yaw) };
    const strike = (e: Enemy, heavy = false) => { const q = to(e); i.mx = q.x; i.mz = q.z; if (this.quiet > 0) { walk(q.x, q.z, 0.4); return; } if (q.d < 4.2 && this.rest <= 0) { /* whoever still has his guard up gets the strong blow from the first; cuts are for one who is open */ const open = e.state === 'stagger' || e.state === 'broken' || e.state === 'recover' || !!e.act; if (heavy || !open && !P.act) i.heavy = true; else i.attack = true; this.rest = 0.12; } };
    /* One at a time: whose turn it isn't keeps to the ring. */ F.phrase = 0; /* two come at once: the one from the left is turned and run through, and the first is on him in the same breath */ const turn = { parry: 'left', cuts: alive(this.of('right')) ? '' : 'first', turn: 'behind', heavy: '', last: 'last' }[this.beat]; for (const e of s.enemies) { if (e.id !== turn) e.last = s.time + 20; /* the last stands off and watches the others die */ if (e.id === 'last' && this.beat !== 'last') e.seen = 0; }
    if (this.beat !== 'walk' && this.danger()) { i.parry = true; return i; }
    switch (this.beat) {
      case 'walk': F.token = 0.5; if (this.since < 2.2) walk(ahead.x, ahead.z); else /* they are round him: blade up, a slow step to the side, eyes on the first */ { const e = this.of('first'); if (e) { const q = to(e); walk(-q.z, q.x, 0.22); } } if (this.since > 1) for (const id of ['first', 'left']) wake(id); if (this.since > 2) wake('right'); if (this.since > 2.9) this.go('parry'); break;
      case 'parry': { const e = this.of('left'); if (!alive(e)) { this.go('cuts'); break; } if (e!.act) this.rest = Math.max(this.rest, 0); else if (P.state !== 'attack') F.token = Math.min(F.token, 0.05); if (P.state !== 'parry' && (e!.state === 'stagger' || e!.state === 'broken') || this.since > 6) strike(e!); break; }
      case 'cuts': { if (alive(this.of('right'))) F.token = Math.max(F.token, 0.8); const e = [this.of('first'), this.of('right')].filter(alive).sort((a, b) => to(a!).d - to(b!).d)[0]; if (!e) { this.go('turn'); break; } /* alone with the first, who has seen two die: he lets him come, and turns him */ if (e.id === 'first' && !alive(this.of('right')) && e.state !== 'stagger' && e.state !== 'broken') { if (!e.act) F.token = Math.min(F.token, 0.05); const q = to(e); if (q.d > 2.4) walk(q.x, q.z, 0.35); break; } strike(e); break; }
      case 'turn': {
        const e = this.of('behind'); if (!alive(e)) { this.go('last'); break; }
        if (e!.state === 'dormant') { const b = { x: Math.sin(P.yaw), z: Math.cos(P.yaw) }; e!.p = { x: P.p.x + b.x * 6.5 + b.z * 1.5, y: P.p.y, z: P.p.z + b.z * 6.5 - b.x * 1.5 }; e!.yaw = P.yaw; e!.state = 'chase'; e!.seen = 1; }
        const q = to(e!); F.token = 0.6; if (e!.hp < 90) this.go('heavy'); else if (q.d < 3.8 && !e!.act) strike(e!); else if (this.since < 1.2) walk(ahead.x, ahead.z, 0.3); break;
      }
      /* A ready one steps out of the great blow; one whose own blow is spent, or that was turned aside, cannot. */
      case 'heavy': { const e = this.of('behind'); if (!alive(e)) { this.go('last'); break; } const q = to(e!), open = e!.state === 'recover' && e!.t > 0.35 || e!.state === 'stagger' || e!.state === 'broken'; if (!e!.act) F.token = Math.min(F.token, 0.1); i.mx = q.x; i.mz = q.z; if (q.d < 1.6 && !open) i.mx = i.mz = 0; if (!P.act && open && q.d < 4 && this.rest <= 0) { i.heavy = true; this.rest = 0.12; } break; }
      case 'last': { F.token = Math.max(F.token, 0.8); const e = this.of('last'); if (!alive(e)) { this.go('breath'); break; } wake('last'); const q = to(e!); if (P.state === 'finish') break; if (this.since < 1.6) walk(-q.z * 0.8 + q.x * 0.3, q.x * 0.8 + q.z * 0.3, 0.25); else if (q.d > 2.5) walk(q.x, q.z, 0.35); else if (q.d < 2.15) walk(-q.x, -q.z, 0.25); else if (!e!.act) /* one unbroken take from here, by its name */ F.finish(e!, 'last'); break; }
      case 'breath': /* counted from when he is done with the last of them */ if (P.state === 'finish') this.since = 0; if (P.state !== 'finish' && this.since > /* a breath, and the blade wiped */ 3.1) walk(ahead.x, ahead.z); break;
    }
    return i;
  }
  get over() { return this.beat === 'breath' && this.s.player.state !== 'finish' && this.since > 4.5; }
}
