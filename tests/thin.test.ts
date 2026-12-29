import { readFileSync } from 'node:fs'; import { describe, expect, it } from 'vitest';
const corners = (n: string) => { const f = readFileSync(`public/assets/body/${n}.glb`), j = JSON.parse(f.subarray(20, 20 + f.readUInt32LE(12)).toString()); return j.accessors[j.meshes[0].primitives[0].attributes.POSITION].count as number; };
describe('the simpler bodies of the horde', () => {
  it('are lists over the corners of the bodies as they are now (else run tools/horde/thin.mjs again)', () => {
    const b = readFileSync('public/assets/horde/thin.bin'), d = new Uint16Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)), L: Uint16Array[] = []; for (let o = 0; o < d.length;) { const n = d[o]! + d[o + 1]! * 65536; L.push(d.slice(o + 2, o + 2 + n)); o += 2 + n; }
    const want = [corners('fiend'), corners('fiend-far'), corners('fiend-far'), corners('fiend-far')]; expect(L.length).toBe(4); L.forEach((l, i) => { expect(l.length % 3).toBe(0); expect(l.length).toBeGreaterThan(900); expect(Math.max(...l)).toBeLessThan(want[i]!); if (i !== 3) expect(Math.max(...l)).toBeGreaterThan(want[i]! * 0.9); });
  });
});
