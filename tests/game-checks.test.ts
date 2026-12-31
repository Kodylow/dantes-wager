import { afterEach, expect, it, vi } from 'vitest';
import { CheckpointWriter, parseSave, readSave } from '../src/save.ts';
import { Actions } from '../src/notes/actions.ts';
import { Grace } from '../src/sim/arsenal/grace.ts';
import { NO_INPUT } from '../src/sim/types.ts';
import { Sim } from '../src/sim/sim.ts';
import { arena } from '../tools/combat.ts';
import { DT } from '../src/sim/math.ts';
import type { Contact } from '../src/sim/combat/fight.ts';

afterEach(() => vi.unstubAllGlobals());
it('keeps the previous save intact and retries an immutable checkpoint with backoff', () => {
  let text = '{"level":"gate","kept":null}', full = true;
  const setItem = vi.fn((key: string, value: string) => { if (full) throw Error('quota'); if (key === 'inferno.save') text = value; });
  vi.stubGlobal('localStorage', { setItem, getItem: () => text });
  const writer = new CheckpointWriter(), kept = { hp: 9 };
  writer.submit({level:'wood', kept}, 0); kept.hp = 0;
  expect(parseSave(writer.queued)).toEqual({level:'wood', kept:{hp:9}});
  expect(readSave()?.level).toBe('gate'); writer.retry(999); expect(setItem).toHaveBeenCalledTimes(1);
  writer.retry(1000); full = false; writer.retry(2999); expect(writer.pending).toBe(true);
  writer.retry(3000); expect(readSave()?.kept).toEqual({hp:9}); expect(writer.pending).toBe(false);
  expect(writer.queued).toBeNull();
});
it('a failed transition cannot overwrite a newer destination or a switched journey', () => {
  const w = new CheckpointWriter(), setItem = vi.fn().mockImplementationOnce(() => { throw Error(); });
  vi.stubGlobal('localStorage', { setItem });
  w.submit({level:'gate', kept:null}, 0); w.submit({level:'arena-charon', kept:null}, 1); w.retry(5000);
  expect(setItem).toHaveBeenCalledTimes(2); expect(parseSave(setItem.mock.calls[1][1])?.level).toBe('arena-charon');
  setItem.mockImplementationOnce(() => { throw Error(); }); w.submit({level:'wood', kept:null}, 6000);
  w.clear(); w.retry(9000); expect(setItem).toHaveBeenCalledTimes(3);
  expect(parseSave(null,'limbo')).toEqual({level:'limbo',kept:null});
});
it('records just three gameplay edges including slot changes, without repeating held buttons', () => {
  const a = new Actions();
  for (let i=1;i<=4;i++) a.sample({...NO_INPUT,jump:true,attack:true,ask:i<4?1:2},i);
  expect(a.recent).toEqual([{tick:1,action:'attack'},{tick:1,action:'ask 1'},{tick:4,action:'ask 2'}]);
});
it('a divine sweep never finances the next sweep', () => {
  const g = new Grace(); g.have = 6;
  for (let i=0;i<5;i++) { g.gain('swept'); expect(g.have).toBe(6); }
});
it('a jump has the same apex and landing tick at three display cadences', () => {
  function jump(hz: number) {
    const s = new Sim(arena([]), 1); let acc=0, apex=0;
    for (let frame=0;frame<3*hz;frame++) {
      acc += 1/hz;
      while (acc >= DT) {
        acc -= DT; s.step({...NO_INPUT, jump:s.tick<4});
        apex=Math.max(apex,s.player.p.y);
        if (apex>0.5 && s.player.state==='ground') return {apex,tick:s.tick};
      }
    }
    throw Error('no landing');
  }
  expect(jump(30)).toEqual(jump(60)); expect(jump(120)).toEqual(jump(60));
});
it('records the actual active frame rejection without changing combat', () => {
  const s = new Sim(arena(['umbra'])), rows: Contact[]=[];
  s.fight.inspect = c => rows.push(c);
  for(let i=0;i<40;i++) s.step({...NO_INPUT,attack:i===0});
  expect(rows.some(c=>c.result==='range' && Math.hypot(c.dx,c.dz)>c.reach+c.radius)).toBe(true);
});

// Produced by the expert at tick 885 of Wood on 690b8980, before the
// cross-door changes. Keep the original serialized data across releases.
it('resumes the old canopy save, reaches the next checkpoint and reloads it', async () => {
  const { readFileSync } = await import('node:fs');
  const { LEVELS } = await import('../src/levels/index.ts');
  const { Bot } = await import('../src/bot/bot.ts');
  const saved = parseSave(readFileSync('tests/fixtures/wood-690b8980.json','utf8'))!;
  const s = new Sim(LEVELS[saved.level]!,1);
  expect(s.resume(saved.kept)).toBe(true);
  expect(s.fired.has('cp-canopy')).toBe(true);
  const bot = new Bot(s); bot.at(9);
  let owed = false;
  for (let i=0; i<3600; i++) {
    if (s.cutscene) s.endCutscene();
    if (s.step(bot.think()).some(e=>e.t==='checkpoint')) owed=true;
    const kept = owed && s.keep();
    if (!kept) continue;
    const next = parseSave(JSON.stringify({level:s.level.id,kept}))!;
    const restored = new Sim(LEVELS[next.level]!,1);
    expect(restored.resume(next.kept)).toBe(true);
    expect(restored.fired.has('cp-canopy')).toBe(true);
    expect(restored.fired.size).toBeGreaterThan(6);
    expect(restored.checkpoint.z).not.toBeCloseTo(-60.45);
    return;
  }
  throw Error('No subsequent checkpoint');
});
