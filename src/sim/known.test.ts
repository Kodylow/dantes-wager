import { describe, expect, it } from 'vitest';
import { Known, typeOf } from './known.ts';
import { parseKnown } from '../save.ts';
import { Sim } from './sim.ts';
import { LEVELS } from '../levels/index.ts';
import { executionOf } from './combat/executions.ts';

const still = { look: 0, mx: 0, mz: 0 } as never;
const first = (known?: Known) => {
  const s = new Sim(LEVELS.arena, 1); if (known) s.known = known; while (s.cutscene) s.endCutscene(); const e = s.enemies.find(x => x.spawn.kind === 'umbra' && !x.common)!, P = s.player;
  for (const o of s.enemies) if (o !== e) { o.state = 'dormant'; o.p.y = -40; }
  P.state = 'attack'; Object.assign(e.p, { x: P.p.x, y: P.p.y, z: P.p.z - 1.5 }); P.yaw = 0; e.state = 'stagger'; e.t = 9; e.hp = 0;
  const due = (s.fight as unknown as { due(o: typeof e): boolean }).due(e); return { s, e, due };
};
describe('whom he has met and killed', () => {
  it('sorts them by name, guise, number and kind', () => { expect(typeOf({ kind: 'umbra', name: 'pazzi' })).toBe('pazzi'); expect(typeOf({ kind: 'umbra', guise: 'gilded' })).toBe('gilded'); expect(typeOf({ kind: 'umbra', rank: 'common' })).toBe('throng'); expect(typeOf({ kind: 'hound', rank: 'common' })).toBe('hound'); });
  it('says yes once', () => { let n = 0; const k = new Known(); k.onChange = () => n++; expect(k.meet('hound')).toBe(true); expect(k.meet('hound')).toBe(false); expect(k.slay('brute')).toBe(true); expect(k.meet('brute')).toBe(false); expect(n).toBe(2); });
  it('is read back as it was written, and rubbish as nothing', () => { const k = new Known({ met: ['a'], slain: ['b'] }); expect(new Known(parseKnown(JSON.stringify(k.keep()))).keep()).toEqual(k.keep()); expect(parseKnown('{"met":3,"slain":["x",4]}')).toEqual({ met: [], slain: ['x'] }); expect(parseKnown('nonsense')).toEqual({ met: [], slain: [] }); });
  it('holds the first of a sort for its own end, and only the first', () => {
    const { s, e, due } = first(); expect(due).toBe(true); s.step(still); expect(s.player.fin && executionOf(s.player.fin.id)!.first).toContain('umbra');
    for (let i = 0; i < 600 && s.player.fin; i++) s.step(still); expect(e.state).toBe('dead'); expect(s.known.slain.has('umbra')).toBe(true); expect(first(s.known).due).toBe(false);
  });
});
