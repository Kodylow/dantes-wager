import { Matrix4, Scene, Vector3, type InstancedMesh } from 'three/webgpu';
import { beforeAll, describe, expect, test, vi } from 'vitest';
import type { Solid } from '../../sim/types.ts';
import { plankHalf, Scenery, type Kind, type Place } from './scenery.ts';
import { Wreck, type Frame } from './wreck.ts';

beforeAll(async () => { vi.spyOn(console, 'warn').mockImplementation(() => {}); vi.spyOn(console, 'error').mockImplementation(() => {}); /* No server: in Replit localhost can answer with the running game, and three then wants a ProgressEvent. */ vi.stubGlobal('fetch', () => Promise.reject(new TypeError('no server in tests'))); await Promise.all([Wreck.load(), Scenery.load()]); });
const FLOOR: Solid = { id: 'floor', c: { x: 0, y: -1, z: 0 }, h: { x: 40, y: 1, z: 40 }, yaw: 0 }, KINDS: Kind[] = ['rack', 'barrel', 'cart', 'cage', 'urn', 'slab', 'stake', 'barricade', 'pier'];
/** A man of sticks in the pose of our T, enough to throw. */
const J: [string, string, number, number, number][] = [['Root', '', 0, 0, 0], ['Hips', 'Root', 0, 1.02, 0], ['Spine1', 'Hips', 0, 0.08, 0], ['Spine2', 'Spine1', 0, 0.09, 0], ['Chest', 'Spine2', 0, 0.11, 0], ['Neck1', 'Chest', 0, 0.32, 0], ['Neck2', 'Neck1', 0, 0.06, 0], ['Head', 'Neck2', 0, 0.05, 0], ...['Left', 'Right'].flatMap((s, i): [string, string, number, number, number][] => { const k = i ? 1 : -1; return [[`${s}Arm`, 'Chest', k * 0.2, 0.22, 0], [`${s}ForeArm`, `${s}Arm`, k * 0.31, 0, 0], [`${s}Hand`, `${s}ForeArm`, k * 0.24, 0, 0], [`${s}Leg`, 'Hips', k * 0.1, -0.05, 0], [`${s}Shin`, `${s}Leg`, 0, -0.4, 0], [`${s}Foot`, `${s}Shin`, 0, -0.44, 0], [`${s}ToeBase`, `${s}Foot`, 0, -0.08, -0.14]]; })];
const at = new Map<string, Vector3>(); for (const [n, up, x, y, z] of J) at.set(n, new Vector3(x, y, z).add(at.get(up) ?? new Vector3()));
const frame: Frame = { names: J.map(j => j[0]), parents: J.map(j => J.findIndex(k => k[0] === j[1])), inverses: new Float32Array(J.flatMap(j => new Matrix4().setPosition(at.get(j[0])!.clone().negate()).elements)) }, stand = (x: number, z: number) => new Float32Array(J.flatMap(j => new Matrix4().setPosition(at.get(j[0])!.clone().add(new Vector3(x, 0, z))).elements));
const world = (places: Place[]) => { const scene = new Scene(), w = new Wreck([FLOOR], frame), s = new Scenery(scene, w, places), run = (secs: number, each = () => {}) => { for (let i = 0; i < secs * 60; i++) { each(); w.update(1 / 60); s.update(1 / 60); } }, pieces = () => scene.children.flatMap(c => { const m = c as InstancedMesh, k = new Matrix4(); return Array.from({ length: m.count }, (_, i) => { m.getMatrixAt(i, k); return k.clone(); }).filter(k => k.elements[13]! > -100); }); return { scene, w, s, run, pieces }; };

describe('things that burst', () => {
  test('a broken board fits itself, tooth for tooth', () => {
    const p = plankHalf().attributes.position!, edge = new Set<string>(), key = (x: number, y: number, z: number) => [x, y, z].map(v => Math.round(v * 1e5) + 0).join(); for (let i = 0; i < p.count; i++) if (p.getX(i) > -0.3) edge.add(key(p.getX(i), p.getY(i), p.getZ(i))); expect(edge.size).toBeGreaterThan(20);
    for (let i = 0; i < p.count; i++) if (p.getX(i) > -0.3) expect(edge.has(key(-p.getX(i), p.getY(i), -p.getZ(i)))).toBe(true);
  });
  test.each(KINDS)('%s: stands until struck, then flies along the blow, falls, and lies still', kind => {
    const y = kind === 'cage' ? 3.6 : 0, { w, s, run, pieces } = world([{ kind, x: 1, y, z: 0, yaw: 0.4 }]), before = pieces().map(m => m.elements.slice()); run(0.5); expect(pieces().map(m => m.elements.slice())).toEqual(before);
    expect(s.strike({ x: 9, y: 1, z: 0 }, 1, { x: 0, y: 0, z: -8 })).toBe(0); expect(s.strike({ x: 1, y: kind === 'cage' ? 1.5 : 0.5, z: 0.6 }, 1, { x: 0, y: 1, z: -8 })).toBe(1); s.update(0); expect(s.bursts[0]!.kind).toBe(kind);
    run(5); expect(w.awake).toBe(0); const after = pieces(); let z = 0; for (const m of after) { const e = m.elements; expect(e.every(Number.isFinite)).toBe(true); expect(e[13]!).toBeGreaterThan(-0.75); expect(e[13]!).toBeLessThan(1.6); z += e[14]! / after.length; } expect(z).toBeLessThan(-0.2);
    s.dispose(); w.dispose();
  });
  test('a flying body goes through a rack, and he goes through an urn', () => {
    const a = world([{ kind: 'rack', x: 0, y: 0, z: -2, yaw: 0 }]); a.w.fall({ bones: stand(0, 0), vel: { x: 0, y: 0, z: 0 }, blow: { x: 0, z: -1, force: 11, way: 'round' }, lost: [], size: 1 }); let n = 0; a.run(1.5, () => { n += a.s.bursts.length; }); expect(n).toBe(1);
    const b = world([{ kind: 'urn', x: 0, y: 0, z: -2, yaw: 0 }]); let t = 0, m = 0; b.run(0.8, () => { b.w.hero({ x: 0, y: 0, z: -t / 10 }, { x: 0, y: 0, z: -6 }); t++; m += b.s.bursts.length; }); expect(m).toBe(1);
  });
  test('an arena full of them keeps to twelve draw calls and 150,000 triangles; and what it costs to burst with bodies', () => {
    const places = Array.from({ length: 20 }, (_, i): Place => ({ kind: KINDS[i % 8]!, x: (i % 5) * 4 - 8, y: i % 8 === 3 ? 3.6 : 0, z: Math.floor(i / 5) * 4 - 6, yaw: i })), { s, w } = world(places), { calls, triangles } = s.cost; expect(calls).toBeLessThanOrEqual(12); expect(triangles).toBeLessThan(150000);
    for (let i = 0; i < 45; i++) w.fall({ bones: stand((i % 9) - 4, Math.floor(i / 9) * 1.2 - 3), vel: { x: 0, y: 0, z: 0 }, blow: { x: Math.sin(i), z: Math.cos(i), force: 4 + i % 6, way: 'right' }, lost: [], size: 1 }); for (const p of places.slice(0, 6)) s.strike(p, 1, { x: 3, y: 1, z: -6 });
    const ms: number[] = [], up: number[] = []; for (let i = 0; i < 300; i++) { const a = performance.now(); w.update(1 / 60); s.update(1 / 60); ms.push(performance.now() - a); up.push(w.awake); } const mean = (a: number, b: number) => (ms.slice(a, b).reduce((x, y) => x + y) / (b - a)).toFixed(2);
    console.log(`20 things: ${calls} calls, ${triangles} triangles. 45 bodies and six things bursting, ms a tick: first second ${mean(0, 60)} (${up[5]} awake), second ${mean(60, 120)}, third ${mean(120, 180)}, last ${mean(240, 300)} (${up[299]} awake)`); expect(w.awake).toBe(0);
  });
});
