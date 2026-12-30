import { readFileSync } from 'node:fs';
import { AnimationMixer, Matrix4, Vector3, type AnimationClip, type Group, type SkinnedMesh } from 'three/webgpu';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { beforeAll, describe, expect, test, vi } from 'vitest';
import type { Lost, Solid } from '../../sim/types.ts';
import { limbOf, Wreck, type Blow, type Frame } from './wreck.ts';
import type { Sheet } from './limp.ts';

/** The real body in its real clips, read from disk. */
let skin: SkinnedMesh, body: Group, clips: AnimationClip[], frame: Frame, bind: Matrix4[];
const at = (n: string) => frame.names.indexOf(n);
beforeAll(async () => {
  vi.stubGlobal('self', globalThis); vi.spyOn(console, 'error').mockImplementation(() => {}); vi.spyOn(console, 'warn').mockImplementation(() => {}); await Promise.all([Wreck.load(), MeshoptDecoder.ready]);
  const get = async (f: string) => { const b = readFileSync(`public/assets/${f}`); return new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(b.buffer.slice(b.byteOffset, b.byteOffset + b.length) as ArrayBuffer, ''); };
  const [g, a] = [await get('body/fiend-far.glb'), await get('anim/umbra.glb')]; body = g.scene as Group; clips = a.animations; body.traverse(o => { if ((o as SkinnedMesh).isSkinnedMesh) skin = o as SkinnedMesh; });
  const s = skin.skeleton; frame = { names: s.bones.map(b => b.name), parents: s.bones.map(b => s.bones.indexOf(b.parent as never)), inverses: new Float32Array(s.boneInverses.flatMap(m => m.elements)) }; bind = s.boneInverses.map(m => m.clone().invert());
});
const FLOOR: Solid = { id: 'floor', c: { x: 0, y: -1, z: 0 }, h: { x: 40, y: 1, z: 40 }, yaw: 0 };
/** One fighting pose, somewhere, turned some way. */
function pose(i: number, x = 0, y = 0, z = 0, yaw = 0, size = 1): Float32Array {
  const c = clips[i % clips.length]!, m = new AnimationMixer(body), a = m.clipAction(c); a.play(); a.time = c.duration * ((i * 0.618) % 1); m.update(0); const hips = body.getObjectByName('Hips')!, y0 = hips.position.y; if (y0 > 0.2 && y0 < 1.4) hips.position.y = y0 * 1.02;
  body.getObjectByName('Root')!.position.set(0, 0, 0); body.position.set(x, y, z); body.rotation.y = yaw; body.scale.setScalar(size); body.updateMatrixWorld(true); const out = new Float32Array(skin.skeleton.bones.flatMap(b => b.matrixWorld.elements)); a.stop(); m.uncacheClip(c); return out;
}
/** Where a bone is, read back from what the renderer gets. */
function bones(w: Wreck, h: number): Vector3[] { const n = frame.names.length, o = new Float32Array(n * 12); w.pose(h, o, 0); return bind.map((b, i) => new Vector3().setFromMatrixPosition(new Matrix4().set(...Array.from(o.subarray(i * 12, i * 12 + 12)) as [number, number, number, number, number, number, number, number, number, number, number, number], 0, 0, 0, 1).multiply(b))); }
const BLOWS: Blow['way'][] = ['left', 'right', 'up', 'down', 'thrust', 'round'], PAIRS: [string, string][] = [['Hips', 'LeftLeg'], ['LeftLeg', 'LeftShin'], ['LeftShin', 'LeftFoot'], ['RightLeg', 'RightShin'], ['RightShin', 'RightFoot'], ['LeftArm', 'LeftForeArm'], ['LeftForeArm', 'LeftHand'], ['RightArm', 'RightForeArm'], ['RightForeArm', 'RightHand'], ['Chest', 'LeftArm'], ['Chest', 'RightArm'], ['Neck2', 'Head']];
const kill = (w: Wreck, b: Float32Array, way: Blow['way'] | null, force = 9, lost: Lost[] = []) => w.fall({ bones: b, vel: { x: 0, y: 0, z: 0 }, blow: way && { x: 0, z: -1, force, way }, lost, size: 1 });

describe('the dead', () => {
  test('the first frame is the pose he died in', () => { const w = new Wreck([FLOOR], frame), b = pose(3, 2, 0, 1, 0.7, 1.1), h = kill(w, b, 'left'); bones(w, h).forEach((p, i) => expect(p.distanceTo(new Vector3(b[i * 16 + 12], b[i * 16 + 13], b[i * 16 + 14]))).toBeLessThan(0.004)); w.dispose(); });
  test.each([...BLOWS, null])('%s: whole, unstretched, above the floor, asleep in five seconds', way => {
    for (let i = 0; i < 6; i++) {
      const w = new Wreck([FLOOR], frame), b = pose(i * 7 + 1), h = kill(w, b, way, 6 + i * 2), rest = PAIRS.map(([a, c]) => new Vector3(b[at(a) * 16 + 12], b[at(a) * 16 + 13], b[at(a) * 16 + 14]).distanceTo(new Vector3(b[at(c) * 16 + 12], b[at(c) * 16 + 13], b[at(c) * 16 + 14]))); let t = 0;
      for (; t < 5 && !w.asleep(h); t += 1 / 60) { w.update(1 / 60); const p = bones(w, h); for (const v of p) expect(Number.isFinite(v.x + v.y + v.z)).toBe(true); PAIRS.forEach(([a, c], k) => expect(Math.abs(p[at(a)]!.distanceTo(p[at(c)]!) / rest[k]! - 1), `${a}-${c} at ${t.toFixed(2)}`).toBeLessThan(0.05)); for (const n of ['Head', 'LeftFoot', 'RightFoot', 'Hips', 'LeftHand', 'RightHand']) expect(p[at(n)]!.y, `${n} at ${t.toFixed(2)}`).toBeGreaterThan(-0.03); }
      expect(t).toBeLessThan(5); w.dispose();
    }
  });
  test('a great blow throws him metres, and an upward one throws him high', () => { const w = new Wreck([FLOOR], frame), a = kill(w, pose(4), 'round', 12), b = kill(w, pose(4, 9), 'up', 11); let high = 0; for (let i = 0; i < 240; i++) { w.update(1 / 60); high = Math.max(high, bones(w, b)[at('Hips')]!.y); } expect(-bones(w, a)[at('Hips')]!.z).toBeGreaterThan(4); expect(high).toBeGreaterThan(3); w.dispose(); });
  test('what is cut off lies apart', () => {
    for (const [l, up, own] of [['armL', 'LeftShoulder', 'LeftArm'], ['armR', 'RightShoulder', 'RightArm'], ['head', 'Neck1', 'Head'], ['legL', 'Hips', 'LeftLeg'], ['half', 'Hips', 'Chest']] as [Lost, string, string][]) { const w = new Wreck([FLOOR], frame), h = kill(w, pose(9), 'right', 8, [l]); for (let i = 0; i < 300; i++) w.update(1 / 60); const p = bones(w, h); expect(p[at(up)]!.distanceTo(p[at(own)]!), l).toBeGreaterThan(0.4); expect(w.asleep(h)).toBe(true); w.dispose(); }
    expect(limbOf('LeftHand')).toBe('armL'); expect(limbOf('Chest')).toBeNull();
  });
  test('draped over a ledge, not through it', () => { const w = new Wreck([FLOOR, { id: 'step', c: { x: 0, y: 0.5, z: -3 }, h: { x: 3, y: 0.5, z: 1 }, yaw: 0 }], frame), h = kill(w, pose(2, 0, 1, -2.4), 'thrust', 4); for (let i = 0; i < 300; i++) w.update(1 / 60); for (const p of bones(w, h)) expect(p.y < 0.93 && Math.abs(p.z + 3) < 0.9 && Math.abs(p.x) < 2.9).toBe(false); w.dispose(); });
  test('he kicks a body aside once and goes on without it', () => { for (const v of [2, 3.5]) for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) { const w = new Wreck([FLOOR], frame), h = kill(w, pose(seed), null); for (let i = 0; i < 240; i++) w.update(1 / 60); const a = bones(w, h)[at('Hips')]!; let n = 0; for (let i = 0; i < 180; i++) { const x = a.x - 0.15, z = a.z + 1.2 - i / 60 * v; w.hero({ x, y: 0, z }, { x: 0, y: 0, z: -v }); w.update(1 / 60); const b = bones(w, h); if (['Hips', 'Chest'].some(q => Math.hypot(b[at(q)]!.x - x, b[at(q)]!.z - z) < 0.55)) n++; } expect(n / 60, `${v} m/s, body ${seed}`).toBeLessThan(1.2); w.dispose(); } });
  test('he wades through: they are moved, he is not asked', () => { const w = new Wreck([FLOOR], frame), h = kill(w, pose(5), null); for (let i = 0; i < 300; i++) w.update(1 / 60); const a = bones(w, h)[at('Hips')]!; for (let i = 0; i < 60; i++) { w.hero({ x: a.x, y: 0, z: a.z + 1.5 - i / 60 * 5 }, { x: 0, y: 0, z: -5 }); w.update(1 / 60); } expect(bones(w, h)[at('Hips')]!.distanceTo(a)).toBeGreaterThan(0.4); w.dispose(); });
  test('the oldest that sleeps is given up', () => { const w = new Wreck([FLOOR], frame, { most: 3 }), hs = [0, 1, 2].map(i => kill(w, pose(i, i * 3), null)); for (let i = 0; i < 300; i++) w.update(1 / 60); const n = kill(w, pose(4, 12), 'up'); expect(w.has(hs[0]!)).toBe(false); expect(n % 3).toBe(hs[0]! % 3); expect(w.has(hs[2]!)).toBe(true); w.dispose(); });
  test('they lie fallen, not crouching: laid out, some on their backs, no two alike', () => {
    let tucked = 0, up = 0, high = 0; const n = 48, long: number[] = []; for (let i = 0; i < n; i++) { const w = new Wreck([FLOOR], frame), h = kill(w, pose(i, 0, 0, 0, i), [...BLOWS, null][i % 7]!, 3 + i % 6); for (let k = 0; k < 300; k++) w.update(1 / 60); const p = bones(w, h), of = (b: string) => p[at(b)]!, feet = of('LeftFoot').clone().add(of('RightFoot')).multiplyScalar(0.5), l = of('Head').distanceTo(feet); long.push(l); if (l < 0.95) tucked++; if (of('Hips').y > 0.32) high++;
      const side = of('RightArm').clone().sub(of('LeftArm')), spine = of('Neck1').clone().sub(of('Hips')); if (side.cross(spine).y < 0) up++; w.dispose(); }
    long.sort((a, b) => a - b); console.log(`${tucked} of ${n} tucked, ${high} with the hips up, ${up} on their backs; head to feet ${long[0]!.toFixed(2)} ${long[n / 2]!.toFixed(2)} ${long[n - 1]!.toFixed(2)}`); expect(tucked).toBeLessThan(n * 0.15); expect(high).toBeLessThan(n * 0.1); expect(up).toBeGreaterThan(n * 0.3); expect(up).toBeLessThan(n * 0.7);
  });
  test('forty-five at once', () => {
    const w = new Wreck([FLOOR], frame), hs: number[] = [], ms: number[] = [], awake: number[] = []; let knocks = 0;
    for (let i = 0; i < 45; i++) hs.push(kill(w, pose(i, Math.sin(i * 2.4) * Math.sqrt(i) * 0.35, 0.02 + (i % 5) * 0.9, Math.cos(i * 2.4) * Math.sqrt(i) * 0.35, i), BLOWS[i % 6]!, 3 + i % 5));
    const out = new Float32Array(12 * 44 * 45); for (let i = 0; i < 300; i++) { const a = performance.now(); w.update(1 / 60); hs.forEach((h, k) => { if (!w.asleep(h)) w.pose(h, out, k * 528); }); ms.push(performance.now() - a); awake.push(w.awake); knocks += w.knocks.length; }
    const part = (a: number, b: number) => { const s = ms.slice(a, b).sort((x, y) => x - y); return `${(s.reduce((x, y) => x + y) / s.length).toFixed(2)} (worst ${s.at(-1)!.toFixed(2)}, ${awake[a]}-${awake[b - 1]} awake)`; };
    console.log(`45 bodies, ms a tick with poses: first half second ${part(0, 30)}, to 1 s ${part(30, 60)}, to 2 s ${part(60, 120)}, to 3 s ${part(120, 180)}, last second ${part(240, 300)}; ${knocks} knocks`);
    for (const h of hs) { expect(w.asleep(h)).toBe(true); const p = bones(w, h); expect(p[at('Head')]!.y).toBeGreaterThan(0); expect(p[at('LeftFoot')]!.y).toBeGreaterThan(-0.03); } expect(knocks).toBeGreaterThan(20); w.dispose();
  });
  test('thrown up, he turns in the air and comes down: he is never held at the top of it', () => { const w = new Wreck([FLOOR], frame), h = w.fall({ bones: pose(2, 0, 1), vel: { x: 0, y: 6, z: 0 }, blow: null, lost: [], size: 1 }); const ys: number[] = []; for (let i = 0; i < 90; i++) { w.update(1 / 60); ys.push(bones(w, h)[at('Hips')]!.y); } const top = ys.indexOf(Math.max(...ys)); expect(top).toBeGreaterThan(15); expect(ys[top]! - ys[Math.min(89, top + 24)]!).toBeGreaterThan(0.4); w.dispose(); });
  test('in the blood he strikes it once, slows, and goes under', () => {
    const w = new Wreck([], frame, { water: 0 }), h = w.fall({ bones: pose(2, 0, 2), vel: { x: 3, y: 0, z: 0 }, blow: null, lost: [], size: 1 }); let hits = 0, y1 = 0; for (let i = 0; i < 480; i++) { w.update(1 / 60); hits += w.knocks.filter(k => k.on === 'water' && k.handle === h).length; if (i === 90) y1 = bones(w, h)[at('Hips')]!.y; }
    expect(hits).toBe(1); expect(y1).toBeGreaterThan(-2); expect(bones(w, h)[at('Hips')]!.y).toBeLessThan(-0.5); w.dispose();
  });
  test('a man on a stake hangs there by the chest until it breaks, and then he falls', () => {
    const w = new Wreck([FLOOR], frame), b = pose(3), pin = { x: 0.15, y: 1.25, z: -0.1 }, h = w.fall({ bones: b, vel: { x: 0, y: 0, z: -4 }, blow: { x: 0, z: -1, force: 4, way: 'thrust' }, lost: [], size: 1, pin }), chest = () => bones(w, h)[at('Chest')]!;
    for (let i = 0; i < 180; i++) w.update(1 / 60); expect(chest().distanceTo(new Vector3(pin.x, pin.y, pin.z))).toBeLessThan(0.3); expect(bones(w, h)[at('Head')]!.y).toBeGreaterThan(0.7);
    w.unpin(h); for (let i = 0; i < 120; i++) w.update(1 / 60); expect(chest().y).toBeLessThan(0.5); w.dispose();
  });
  test('burst, every part goes its own way', () => { const w = new Wreck([FLOOR], frame), h = kill(w, pose(3), 'up', 5, ['half', 'head', 'armL', 'legR']); for (let i = 0; i < 90; i++) w.update(1 / 60); const q = bones(w, h), far = ['Hips', 'Chest', 'Head', 'LeftHand', 'RightFoot'].map(n => q[at(n)]!); let least = 9; for (let i = 0; i < 5; i++) for (let j = 0; j < i; j++) least = Math.min(least, far[i]!.distanceTo(far[j]!)); expect(least).toBeGreaterThan(0.35); w.dispose(); });
});

describe('ice that opens', () => {
  /** One plate to a metre and a half, in rows, so that which is which can be told. */
  const lake = (): Sheet => { const w = 20, d = 20, px = new Float32Array(w * d), pz = new Float32Array(w * d); for (let j = 0; j < d; j++) for (let i = 0; i < w; i++) { px[j * w + i] = (i - 10 + 0.5) * 1.5; pz[j * w + i] = (j - 10 + 0.5) * 1.5; } return { ids: ['floor'], y: 0, plate: 1.5, i0: -10, j0: -10, w, d, px, pz }; };
  const hole = (s: Sheet, r: number) => [...s.px].map((x, k) => Math.hypot(x, s.pz[k]!) < r ? k : -1).filter(k => k >= 0);
  const run = (w: Wreck, secs: number) => { for (let t = 0; t < secs; t += 1 / 60) w.update(1 / 60); };
  test('he lies on it while it is whole, and goes in and stays under when it opens', () => {
    const w = new Wreck([FLOOR], frame, { water: -0.28 }), s = lake(); w.frozen(s); const h = kill(w, pose(4), 'down', 6); run(w, 5); expect(bones(w, h)[at('Hips')]!.y).toBeGreaterThan(0); expect(w.asleep(h)).toBe(true);
    w.holes(hole(s, 4)); expect(w.asleep(h)).toBe(false); run(w, 3); const y = bones(w, h)[at('Hips')]!.y; expect(y).toBeLessThan(-0.8); w.holes([]); run(w, 3); const p = bones(w, h); expect(p[at('Hips')]!.y).toBeLessThan(y); for (const q of p) expect(q.y).toBeLessThan(0); w.dispose();
  });
  test('one beside the hole does not', () => { const w = new Wreck([FLOOR], frame, { water: -0.28 }), s = lake(); w.frozen(s); const h = kill(w, pose(4, 6), 'down', 6); run(w, 1); w.holes(hole(s, 2.5)); run(w, 4); expect(bones(w, h)[at('Hips')]!.y).toBeGreaterThan(0); w.dispose(); });
});
