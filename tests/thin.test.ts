import { readFileSync } from 'node:fs'; import { describe, expect, it } from 'vitest';
const corners = (n: string) => { const f = readFileSync(`public/assets/${n}.glb`), j = JSON.parse(f.subarray(20, 20 + f.readUInt32LE(12)).toString()); return j.accessors[j.meshes[0].primitives[0].attributes.POSITION].count as number; };
describe('the simpler bodies of the horde', () => {
  it('are lists over the corners of the bodies as they are now (else run tools/horde/thin.mjs again)', () => {
    const b = readFileSync('public/assets/horde/thin.bin'), d = new Uint16Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)), L: Uint16Array[] = []; for (let o = 0; o < d.length;) { const n = d[o]! + d[o + 1]! * 65536; L.push(d.slice(o + 2, o + 2 + n)); o += 2 + n; }
    const F = corners('body/fiend-far'), C = corners('weapon/cleaver'), S = corners('weapon/corpse-sword'), want = [corners('body/fiend'), F, F, F, F, C, C, S, S]; expect(L.length).toBe(9); L.forEach((l, i) => { expect(l.length % 3).toBe(0); expect(l.length).toBeGreaterThan(450); expect(Math.max(...l)).toBeLessThan(want[i]!); if (i !== 3 && i !== 4 && i !== 6 && i !== 8) expect(Math.max(...l)).toBeGreaterThan(want[i]! * 0.9); });
  });
  it('and the stones of the court that throw shadows', () => {
    const f = readFileSync('public/assets/places/arena/arena.glb'), j = JSON.parse(f.subarray(20, 20 + f.readUInt32LE(12)).toString()), P = j.meshes.find((m: { name: string }) => m.name === 'shade').primitives, b = readFileSync('public/assets/places/arena/shade.bin'), d = new Uint16Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); let k = 0;
    for (let o = 0; o < d.length; k++) { const n = d[o]! + d[o + 1]! * 65536, l = d.slice(o + 2, o + 2 + n), v = j.accessors[P[k].attributes.POSITION].count; expect(Math.max(...l)).toBeLessThan(v); expect(Math.max(...l)).toBeGreaterThan(v * 0.8); o += 2 + n; } expect(k).toBe(P.length);
  });
});
