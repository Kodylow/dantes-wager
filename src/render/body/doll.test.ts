import { readFileSync } from 'node:fs';
import { Matrix4, Vector3, type Group, type SkinnedMesh } from 'three/webgpu';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { beforeAll, describe, expect, test, vi } from 'vitest';
import { ASHEN, Kit, at, level } from '../../levels/kit.ts';
import type { Way } from '../../sim/combat/moves.ts';
import { Sim } from '../../sim/sim.ts';
import type { Lost } from '../../sim/types.ts';
import { Wreck } from '../horde/wreck.ts';
import { Dolls, type Doll } from './doll.ts';

let names: string[], parents: number[], stand: Float32Array;
beforeAll(async () => {
  vi.stubGlobal('self', globalThis); vi.spyOn(console, 'error').mockImplementation(() => {}); vi.spyOn(console, 'warn').mockImplementation(() => {}); await Promise.all([Wreck.load(), MeshoptDecoder.ready]);
  const b = readFileSync('public/assets/body/fiend-far.glb'), g = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(b.buffer.slice(b.byteOffset, b.byteOffset + b.length) as ArrayBuffer, ''); let skin!: SkinnedMesh; const body = g.scene as Group; body.traverse(o => { if ((o as SkinnedMesh).isSkinnedMesh) skin = o as SkinnedMesh; });
  body.position.set(0, 0, -2); body.rotation.y = Math.PI; body.updateMatrixWorld(true); const B = skin.skeleton.bones; names = B.map(q => q.name); parents = B.map(q => B.indexOf(q.parent as never)); stand = new Float32Array(B.flatMap(q => q.matrixWorld.elements));
});
/** One struck dead on open ground, seen for two seconds. */
async function die(way: Way, lost: Lost[], each: (D: Dolls, d: Doll, t: number) => void = () => {}, push = 6) {
  const k = new Kit(); k.slab(0, 0, 0, 40, 40, 2); k.enemy('e', 'umbra', 0, 0, -2, 'g'); const s = new Sim(level(k, { id: 'a', title: '', canto: '', mood: ASHEN, spawn: at(0, 0, 0), yaw: 0, killY: -20, triggers: [] }), 1), e = s.enemies[0]!, D = new Dolls(s); for (let i = 0; i < 200 && !D.ready; i++) await new Promise(q => setTimeout(q, 5));
  s.player.p = { x: 0, y: 0, z: 3 }; e.state = 'dead'; e.lost = lost; e.push.x = 0; e.push.z = -push; e.blow = { x: 0, z: -1, force: 0.6, way }; const d = D.fall(e, names, parents, stand)!; expect(d).not.toBeNull(); for (let t = 0; t < 2; t += 1 / 60) { D.update(1 / 60); each(D, d, t); } return { D, d };
}
const where = (D: Dolls, d: Doll, n: string) => { const p = { x: 0, y: 0, z: 0 }; return D.at(d, n, p); }, WAYS: Way[] = ['left', 'right', 'up', 'down', 'thrust', 'round'];

describe('one of a few, struck dead', () => {
  test.each(WAYS)('%s: he is down within a second, near where he was struck, and does not fly', async way => {
    let down = 9, high = 0; const { D, d } = await die(way, [], (D, d, t) => { const y = where(D, d, 'Head').y; high = Math.max(high, where(D, d, 'Hips').y); if (y < 0.5) down = Math.min(down, t); }); expect(down).toBeLessThan(1); expect(high).toBeLessThan(1.7); const h = where(D, d, 'Hips'); expect(Math.hypot(h.x, h.z + 2)).toBeLessThan(3.2); expect(h.y).toBeLessThan(0.45); D.dispose();
  });
  test('which way the blade went shows in where he lies', async () => { const end = async (w: Way) => { const { D, d } = await die(w, []), h = { ...where(D, d, 'Chest') }; D.dispose(); return h; }, l = await end('left'), r = await end('right'); expect(Math.abs(l.x - r.x)).toBeGreaterThan(0.5); });
  test('no skin is stretched between a man and what was cut off him', async () => {
    const a = new Matrix4(), b = new Matrix4(), p = new Vector3(), q = new Vector3(), gap = (D: Dolls, d: Doll, m: string, n: string, part: Lost | null) => p.setFromMatrixPosition(D.bone(d, names.indexOf(m), part, a)).distanceTo(q.setFromMatrixPosition(D.bone(d, names.indexOf(n), part, b)));
    const { D } = await die('left', ['armL', 'half'], (D, d) => { for (const part of [null, 'half', 'armL'] as (Lost | null)[]) for (const [m, n] of [['Spine1', 'Spine2'], ['Hips', 'Chest'], ['LeftShoulder', 'LeftArm']]) { const was = gap({ bone: (d: Doll, i: number, _: unknown, o: Matrix4) => o.fromArray(d.was, i * 16) } as unknown as Dolls, d, m!, n!, null); expect(Math.abs(gap(D, d, m!, n!, part) - was), `${m} to ${n} on ${part ?? 'what is left'}`).toBeLessThan(0.03); } }); D.dispose();
  });
  test('Dante runs over one who lies in his way, and does not kick him across the wood', async () => {
    const { D, d } = await die('thrust', []), s = (D as unknown as { sim: Sim }).sim, from = { ...where(D, d, 'Hips') }; let high = 0; for (let t = 0; t < 1.5; t += 1 / 60) { s.player.p = { x: from.x, y: 0, z: from.z + 3 - t * 8 }; s.player.vel = { x: 0, y: 0, z: -8 }; D.update(1 / 60); high = Math.max(high, where(D, d, 'Hips').y, where(D, d, 'Head').y); }
    const to = where(D, d, 'Hips'), far = Math.hypot(to.x - from.x, to.z - from.z); expect(high).toBeLessThan(0.9); expect(far).toBeLessThan(1.5); D.dispose();
  });
  test('cut through at the waist, his legs do not sit there with the knees up', async () => {
    const hips: number[] = [], knees: number[] = []; for (const way of ['left', 'right', 'down'] as Way[]) for (const push of [0, 2, 4, 6]) for (const lost of [['half'], ['armL', 'half']] as Lost[][]) { let h = 0, k = 0; const { D } = await die(way, lost, (D, d, t) => { if (where(D, d, 'Hips').y > 0.35) h = t; if (Math.max(where(D, d, 'LeftShin').y, where(D, d, 'RightShin').y) > 0.33) k = t; }, push); hips.push(+h.toFixed(2)); knees.push(+k.toFixed(2)); D.dispose(); }
    expect(Math.max(...hips), hips.join()).toBeLessThan(0.7); expect(Math.max(...knees), knees.join()).toBeLessThan(1.1);
  });
  test('what is cut off falls beside him, not over the trees', async () => { let high = 0; const { D, d } = await die('up', ['head', 'armR'], (D, d) => { high = Math.max(high, where(D, d, 'Head').y, where(D, d, 'RightHand').y); }); expect(high).toBeLessThan(2.6); const h = where(D, d, 'Head'); expect(Math.hypot(h.x, h.z + 2)).toBeLessThan(5); D.dispose(); });
});
