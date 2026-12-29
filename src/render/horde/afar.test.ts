import { beforeAll, describe, expect, test, vi } from 'vitest';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { skeleton, standing } from '../../../tools/horde/bench.ts';
import type { Solid } from '../../sim/types.ts';
import { Afar, type FromFar, type Post, type ToFar } from './afar.ts';
import type { Fall, Frame, Tumbler } from './limp.ts';
import { attend } from './worker.ts';
import { Wreck } from './wreck.ts';

let frame: Frame; const FLOOR: Solid = { id: 'floor', c: { x: 0, y: -1, z: 0 }, h: { x: 40, y: 1, z: 40 }, yaw: 0 };
beforeAll(async () => { vi.spyOn(console, 'warn').mockImplementation(() => {}); await Promise.all([Wreck.load(), MeshoptDecoder.ready]); frame = skeleton(); });
/** A worker that is not one: every letter is copied, as a real one's is, and arrives when the browser next looks. */
function near(): Post { const p: Post = { onmessage: null, onerror: null, terminate() {}, postMessage: () => {} }, read = attend((m, give) => { const c = structuredClone(m, { transfer: give }); setTimeout(() => p.onmessage?.({ data: c } as MessageEvent<FromFar>), 0); }); p.postMessage = (m: ToFar, give) => { const c = structuredClone(m, { transfer: give }); setTimeout(() => void read(c), 0); }; return p; }
/** Until the answer is in. */ const letters = async (far: Afar) => { do await new Promise(f => setTimeout(f, 1)); while ((far as unknown as { busy: boolean }).busy); },
  fallen = (x: number, z = 0): Fall => ({ bones: standing(frame, x, z, 0.4), vel: { x: 0, y: 0, z: 0 }, blow: { x: 0.3, z: -1, force: 9, way: 'left' }, lost: [], size: 1 });
const hips = (w: Tumbler, h: number) => { const o = new Float32Array(frame.names.length * 12); w.pose(h, o, 0); return o; };

describe('the dead, worked out beside the game', () => {
  test('fall as they do in it, one letter late', async () => {
    const far = (await Afar.open([FLOOR], frame, 6, near))!, own = new Wreck([FLOOR], frame, { most: 6 }), a = far.fall(fallen(0)), b = own.fall(fallen(0)); const same = (gap: number) => { const p = hips(far, a), q = hips(own, b); expect(Math.max(...p.map((x, i) => Math.abs(x - q[i]!)))).toBeLessThan(gap); }; same(1e-5);
    for (let i = 0; i < 20; i++) { far.update(1 / 60); own.update(1 / 60); await letters(far); } same(0.02);
    for (let i = 0; i < 400 && !far.asleep(a); i++) { far.update(1 / 60); await letters(far); hips(far, a); } expect(far.asleep(a)).toBe(true); expect(far.awake).toBe(0); far.dispose(); own.dispose();
  });
  test('a slow answer holds nothing up, and nothing told meanwhile is lost', async () => {
    const far = (await Afar.open([FLOOR], frame, 3, near))!, hs = [0, 1, 2, 3, 4].map(k => { far.update(1 / 60); return far.fall(fallen(k * 2)); }), id = far.loose({ p: { x: 0, y: 2, z: 4 }, q: { x: 0, y: 0, z: 0, w: 1 }, v: { x: 0, y: 0, z: 0 }, w: { x: 0, y: 0, z: 0 }, shape: 'box', h: { x: 0.2, y: 0.1, z: 0.2 } }), t = new Float64Array(7);
    expect(new Set(hs).size).toBe(5); expect(hs.filter(h => far.has(h)).length).toBe(3); for (let i = 0; i < 90; i++) { far.update(1 / 60); await letters(far); }
    expect(far.where(id, t)).toBe(true); expect(t[1]).toBeLessThan(0.3); expect(t[1]).toBeGreaterThan(0); far.shove({ x: 0, y: 0, z: 4 }, 3, { x: 6, y: 0, z: 0 }, 4); for (let i = 0; i < 12; i++) { far.update(1 / 60); await letters(far); } far.where(id, t); expect(t[0]).toBeGreaterThan(0.3); far.clear(id); expect(far.where(id, t)).toBe(false); far.dispose();
  });
  test('where no worker is allowed, says so and leaves it to the game', async () => {
    vi.spyOn(console, 'info').mockImplementation(() => {}); expect(await Afar.open([FLOOR], frame, 3, () => { throw new Error('no'); })).toBeNull();
    expect(await Afar.open([FLOOR], frame, 3, () => { const p: Post = { onmessage: null, onerror: null, terminate() {}, postMessage: () => setTimeout(() => p.onerror?.({ message: 'refused' } as ErrorEvent), 0) }; return p; })).toBeNull();
  });
});
