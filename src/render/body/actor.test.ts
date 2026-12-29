import { describe, expect, it } from 'vitest';
import { makeEnemy, makePlayer } from '../characters.ts';
import { Sim, type Enemy, type Player } from '../../sim/sim.ts';
import { NO_INPUT, type EnemyKind } from '../../sim/types.ts';
import { ASHEN, at, Kit, level } from '../../levels/kit.ts';

const KINDS: EnemyKind[] = ['umbra', 'archer', 'brute', 'hound'], DT = 1 / 60;
const game = () => { const k = new Kit(); k.slab(0, 0, 0, 40, 40, 2); KINDS.forEach((n, i) => k.enemy(n, n, i * 2 - 3, 0, -3, 'g')); return new Sim(level(k, { id: 'a', title: '', canto: '', mood: ASHEN, spawn: at(0, 0, 0), yaw: 0, killY: -20, triggers: [] }), 1); };
/** Every bone of a body, checked for a number that is not one. */
const whole = (r: { root: import('three/webgpu').Object3D }) => { r.root.updateMatrixWorld(true); let ok = true; r.root.traverse(o => { if (o.matrixWorld.elements.some(x => !Number.isFinite(x))) ok = false; }); return ok; };
describe('bodies', () => {
  it('stand up to a sim that leaves things out', () => {
    const s = game(); for (let i = 0; i < 20; i++) s.step(NO_INPUT); const me = makePlayer(), foes = s.enemies.map(e => makeEnemy(e.spawn.kind)), P = s.player as Partial<Player> & Record<string, unknown>; Object.assign(P, { hand: { element: 'foe', size: 1, heat: 0, t: 0, phase: 'take' } });
    for (const f of ['met', 'cold', 'sink', 'on']) delete P[f]; for (const e of s.enemies) for (const f of ['mercy', 'spared', 'rank', 'place', 'eager', 'last', 'push', 'hurled', 'eye', 'vault']) delete (e as unknown as Record<string, unknown>)[f];
    for (const state of ['ground', 'climb', 'move', 'finish', 'attack', 'hurt', 'air']) { Object.assign(P, { state, move: null, climb: null, fin: null, act: null, pain: null }); for (let i = 0; i < 3; i++) me.player!(s.player, DT); expect(whole(me), state).toBe(true); }
    for (const state of ['idle', 'chase', 'circle', 'held', 'kneel', 'vault', 'launch', 'fall', 'down', 'stagger', 'broken', 'recover', 'windup', 'dead']) s.enemies.forEach((e, i) => { Object.assign(e, { state, t: 0.3, act: null, pain: null }); foes[i].root.position.copy(e.p); for (let j = 0; j < 3; j++) foes[i].enemy!(e, DT); expect(whole(foes[i]), `${e.spawn.kind} ${state}`).toBe(true); });
  });
  it('go up a ledge and down one', () => {
    const s = game(), me = makePlayer(); me.player!(s.player, DT); for (const up of [true, false]) for (const e of s.enemies as (Enemy & { vault?: unknown })[]) { const b = makeEnemy(e.spawn.kind), from = { x: 0, y: up ? 0 : 5, z: -6 }, to = { x: 0, y: up ? 3.2 : 0, z: -4.6 }; for (let i = 0; i <= 37; i++) { const u = i / 37; Object.assign(e, { state: i < 37 ? 'vault' : 'chase', vault: { from, to }, t: 0.62 * (1 - u), p: { x: 0, y: from.y + (to.y - from.y) * u, z: -6 + 1.4 * u } }); b.root.position.copy(e.p); b.root.rotation.y = Math.PI; b.enemy!(e, DT); expect(whole(b), `${e.spawn.kind} ${up ? 'up' : 'down'} ${i}`).toBe(true); } }
  });
});
