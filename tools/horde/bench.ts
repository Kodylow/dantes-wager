/** node tools/horde/bench.ts [bodies] [--cold] : what the tumbling dead cost, in milliseconds a tick, with one more falling every few ticks. The numbers are this machine's; compare two builds, not two machines. */
import { readFileSync } from 'node:fs'; import { Matrix4 } from 'three'; import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { court } from '../../src/levels/arena.ts'; import { Wreck, type Frame } from '../../src/render/horde/wreck.ts'; import type { Way } from '../../src/sim/combat/moves.ts';
export function skeleton(file = 'public/assets/body/fiend.glb'): Frame {
  const b = readFileSync(file), n = b.readUInt32LE(12), j = JSON.parse(b.subarray(20, 20 + n).toString()), S = j.skins[0], up = new Map<number, number>(); j.nodes.forEach((o: { children?: number[] }, i: number) => o.children?.forEach(c => up.set(c, i)));
  const a = j.accessors[S.inverseBindMatrices], v = j.bufferViews[a.bufferView], p = v.extensions?.EXT_meshopt_compression, inverses = new Float32Array(S.joints.length * 16), raw = new Uint8Array(inverses.buffer), from = 28 + n;
  if (p) MeshoptDecoder.decodeGltfBuffer(raw, p.count, p.byteStride, b.subarray(from + (p.byteOffset ?? 0), from + (p.byteOffset ?? 0) + p.byteLength), p.mode, p.filter); else raw.set(b.subarray(from + (v.byteOffset ?? 0) + (a.byteOffset ?? 0)).subarray(0, raw.length));
  return { names: S.joints.map((k: number) => j.nodes[k].name), parents: S.joints.map((k: number) => S.joints.indexOf(up.get(k) ?? -1)), inverses };
}
/** Him standing with his arms out, as he was bound, at a place. */
export function standing(f: Frame, x: number, z: number, yaw: number): Float32Array { const o = new Float32Array(f.inverses.length), at = new Matrix4().makeRotationY(yaw).setPosition(x, 0, z), m = new Matrix4(); for (let i = 0; i < f.names.length; i++) m.fromArray(f.inverses, i * 16).invert().premultiply(at).toArray(o, i * 16); return o; }
if (import.meta.main) {
  await Promise.all([Wreck.load(), MeshoptDecoder.ready]); const f = skeleton(), began = performance.now(); if (!process.argv.includes('--cold')) await Wreck.warm(f); const warm = performance.now() - began, w = new Wreck(court().solids, f, { most: 48 }), want = +(process.argv[2] ?? 24), WAYS: Way[] = ['left', 'right', 'up', 'down', 'thrust', 'round'], out = new Float32Array(f.names.length * 12); let k = 0, live = 0, falls = 0; const T: number[] = [], P: number[] = [], D: number[] = [];
  for (let t = 0; t < 1500; t++) {
    if (w.awake < want && t % 3 === 0) { const a = k * 2.4, r = 2 + k * 0.37 % 1 * 4, b = standing(f, Math.sin(a) * r, 3 + Math.cos(a) * r, a), s = performance.now(); w.fall({ bones: b, vel: { x: 0, y: 0, z: 0 }, blow: { x: Math.sin(a), z: Math.cos(a), force: 5 + k * 0.61 % 1 * 6, way: WAYS[k % 6]! }, lost: [], size: 1 }); D.push(performance.now() - s); k++; falls++; }
    const s = performance.now(); w.update(1 / 60 + 1e-9); T.push(performance.now() - s); live += w.awake; const p = performance.now(); for (const h of (w as unknown as { dolls: ({ handle: number; held: boolean } | null)[] }).dolls) if (h && !h.held) w.pose(h.handle, out, 0); P.push(performance.now() - p);
  }
  const say = (n: string, a: number[]) => { const s = [...a.slice(10)].sort((x, y) => x - y); console.log(`${n.padEnd(8)} mean ${(s.reduce((x, y) => x + y, 0) / s.length).toFixed(2)}  middle ${s[s.length >> 1]!.toFixed(2)}  most ${s[s.length - 1]!.toFixed(2)}  first ${a.slice(0, 4).map(x => x.toFixed(1))}`); };
  console.log(`made ready in ${warm.toFixed(0)} ms, ${falls} fell, ${(live / 1500).toFixed(1)} moving`); say('tick', T); say('pose', P); say('a death', D);
}
