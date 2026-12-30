/** node tools/blender/measure.ts <chain-raw.glb>: holds baked blows against what a man's joints can do and how fast they can turn (docs/MOTION.md). It reads the file as bake.py leaves it, before packing. */
import { readFileSync } from 'node:fs';
import { snaps, strained, type Clip } from '../../src/render/body/measure.ts';
import type { Quat } from '../../src/render/body/man.ts';
const f = readFileSync(process.argv[2]!), n = f.readUInt32LE(12), g = JSON.parse(f.toString('utf8', 20, 20 + n)), bin = f.subarray(28 + n);
const read = (a: number, k: number) => { const A = g.accessors[a], V = g.bufferViews[A.bufferView], o = (V.byteOffset ?? 0) + (A.byteOffset ?? 0); return Array.from({ length: A.count }, (_, i) => Array.from({ length: k }, (_, j) => bin.readFloatLE(o + (i * k + j) * 4))); };
for (const a of g.animations) {
  const turns = new Map<string, number[][]>(); let N = 0; for (const c of a.channels) if (c.target.path === 'rotation') { const s = a.samplers[c.sampler], v = read(s.output, 4); turns.set(g.nodes[c.target.node].name, v); N = Math.max(N, v.length); }
  const c: Clip = { id: a.name, n: N, fps: 60, names: [...turns.keys()], pose: i => j => { const v = turns.get(j); return (v ? v[Math.min(i, v.length - 1)] : [0, 0, 0, 1]) as unknown as Quat; } }, bad = strained(c), quick = snaps(c), tell = (x: typeof bad) => { const by = new Map<string, { n: number; w: (typeof bad)[0] }>(); for (const q of x) { const k = q.what.replace(/ -?\d+.*/, ''), h = by.get(k); if (h) h.n++; else by.set(k, { n: 1, w: q }); } return [...by.values()].slice(0, 9).map(({ n, w }) => `\n    ${n} pictures, worst ${w.what} at ${w.at.toFixed(2)}, ${(w.by).toFixed(2)}`).join(''); };
  console.log(`${a.name}: ${N} pictures\n  past a joint's limits: ${bad.length}${tell(bad)}\n  faster than a man: ${quick.length}${tell(quick)}`);
}
