import { readFileSync } from 'node:fs';
import { CapsuleGeometry, Group, PlaneGeometry, Vector3 } from 'three/webgpu';
import { describe, expect, it } from 'vitest';
import { Fall } from '../../src/render/props/avarice/fall.ts';

const load = () => { const b = readFileSync('public/assets/places/avarice/fall.bin'); return new Fall(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer); };
const set = () => ({ head: new Group(), yard: new Group(), mast: new Group() }), berth = new Vector3(0, 11, -3.4);

describe('the fall of Plutus', () => {
  it('begins exactly as he sat, and can be taken back', () => {
    const fall = load(), arm = new CapsuleGeometry(1.2, 3, 6, 12), was = Float32Array.from(arm.getAttribute('position').array), sail = new PlaneGeometry(20, 16, 28, 22), rigid = set(), at = new Vector3(5, 7, 0); fall.hang(arm, 2, at);
    fall.pose(fall.length, sail, berth, rigid); fall.pose(0, sail, berth, rigid); expect(fall.begun).toBe(false);
    const now = arm.getAttribute('position').array; let far = 0; for (let i = 0; i < was.length; i++) far = Math.max(far, Math.abs(was[i] - now[i])); expect(far).toBeLessThan(0.02);
    expect(rigid.head.position.y).toBeCloseTo(10.5); expect(rigid.yard.position.y).toBeCloseTo(19);
  });
  it('ends with him down, whole, inside the gate and at rest', () => {
    const fall = load(), hide = new CapsuleGeometry(4, 3, 10, 24), sail = new PlaneGeometry(20, 16, 28, 22), rigid = set(); fall.hang(hide, 0, new Vector3(0, 5, 0));
    fall.pose(fall.length, sail, berth, rigid); hide.computeBoundingBox(); sail.computeBoundingBox(); const h = hide.boundingBox!, s = sail.boundingBox!.clone().translate(berth);
    for (const v of [h.min.x, h.max.x, s.min.x, s.max.x]) expect(Math.abs(v)).toBeLessThan(13.5);
    expect(h.max.y + 5).toBeLessThan(8); expect(h.min.y + 5).toBeGreaterThan(-1.5); expect(s.min.y).toBeGreaterThan(-1); expect(rigid.head.position.y).toBeLessThan(4);
    const before = Float32Array.from(hide.getAttribute('position').array); fall.pose(fall.length - 0.1, sail, berth, rigid); const now = hide.getAttribute('position').array; let sum = 0; for (let i = 0; i < before.length; i++) sum += Math.abs(before[i] - now[i]); expect(sum / before.length).toBeLessThan(0.06);
  });
});
