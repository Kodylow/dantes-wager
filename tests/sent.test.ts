import { describe, expect, it } from 'vitest';
import slaughter from '../src/levels/slaughter.ts';
import { Sim } from '../src/sim/sim.ts';
import { hdist } from '../src/sim/math.ts';
import { SENT } from '../src/sim/arsenal/index.ts';
import { NO_INPUT, type SimEvent } from '../src/sim/types.ts';

/** The slaughter with him on his way, and Dante standing aside, unhurt. */
const walk = () => { const s = new Sim(slaughter), ev: SimEvent[] = []; const step = () => { s.player.hp = 100; ev.push(...s.step(NO_INPUT)); }; for (let i = 0; i < 120; i++) step(); s.player.p = { x: 9, y: 0, z: 9 }; s.rites.sent!.begin(); return { s, ev, step, sent: s.rites.sent! }; };
describe('the one sent, through a fight', () => {
  it('is heard first, walks in, lifts the rod and is gone, and nothing touches Dante while he is near', () => {
    const { s, ev, step, sent } = walk(); for (let i = 0; i < SENT.sound * 60 + 60; i++) step(); expect(sent.here).toBe(true); for (let i = 0; i < 180; i++) step(); ev.length = 0; let hurt = 0, close = 99;
    for (let i = 0; i < 60 * 25 && sent.here; i++) { const n = ev.length; step(); if (hdist(s.player.p, sent.p) < 9) hurt += ev.slice(n).filter(e => e.t === 'hurt').length; if (i > 240) for (const e of s.enemies) if (e.common && e.state !== 'dormant' && e.state !== 'dead' && e.state !== 'vault') close = Math.min(close, hdist(e.p, sent.p)); }
    expect(ev.filter(e => e.t === 'sent').map(e => e.t === 'sent' && e.cue).filter(c => c !== 'bow')).toEqual(['rod', 'open', 'gone']); expect(hurt).toBe(0); expect(close).toBeGreaterThan(1.2);
  });
  it('the fight goes on when he has gone', () => { const { s, step, sent } = walk(); for (let i = 0; i < 60 * 40 && sent.phase !== 'gone'; i++) step(); expect(sent.phase).toBe('gone'); for (let i = 0; i < 60 * 8; i++) step(); expect(s.horde.close).toBeGreaterThan(2); });
  it('comes by himself, once two hundred are dead', () => { const { s, step } = walk(); const q = new Sim(slaughter); for (let i = 0; i < 30; i++) q.step(NO_INPUT); q.enemies.filter(e => e.spawn.group === 'horde').slice(-200).forEach(e => { e.state = 'dead'; e.hp = 0; }); q.step(NO_INPUT); q.step(NO_INPUT); expect(q.rites.sent!.phase).toBe('sound'); void s; void step; });
});
