import { expect, test } from 'vitest';
import { DynamicDrawUsage, InstancedBufferAttribute, type WebGPURenderer } from 'three/webgpu';
import { gather, thrift } from './mail.ts';

/** A card that keeps bytes and does as it is told, in order. */
function card() {
  Object.assign(globalThis, { GPUBufferUsage: { COPY_SRC: 4, COPY_DST: 8, UNIFORM: 64, STORAGE: 128 } });
  type B = { usage: number; mem: Uint8Array; dead?: boolean; destroy(): void }; const log: string[] = [], put = (b: B, to: number, d: Uint8Array) => { if (b.dead) throw Error('written to after it was thrown away'); b.mem.set(d, to); };
  const queue = {
    writeBuffer(b: B, to: number, d: Uint8Array, from = 0, size?: number) { log.push('write'); const one = d.BYTES_PER_ELEMENT; put(b, to, new Uint8Array(d.buffer, d.byteOffset + from * one, size === undefined ? d.byteLength - from * one : size * one)); },
    submit(l: (() => void)[]) { log.push('submit'); for (const f of l) f(); }, onSubmittedWorkDone: async () => undefined,
  };
  const device = { queue, createBuffer: (d: { size: number; usage: number }): B => { const b: B = { usage: d.usage, mem: new Uint8Array(d.size), destroy() { b.dead = true; } }; return b; }, createCommandEncoder: () => { const l: (() => void)[] = []; return { copyBufferToBuffer: (a: B, at: number, b: B, to: number, n: number) => l.push(() => put(b, to, a.mem.slice(at, at + n))), finish: () => () => l.forEach(f => f()) }; } };
  return { device: device as unknown as GPUDevice, log, read: (b: GPUBuffer) => new Float32Array((b as unknown as B).mem.buffer.slice(0)), work: (f: () => void) => f as unknown as GPUCommandBuffer };
}
test('many small writes go as one, and are there before the work that follows them', () => {
  const c = card(), m = gather(c.device), Q = c.device.queue, b = Array.from({ length: 40 }, () => c.device.createBuffer({ size: 64, usage: 64 })); let saw = 0;
  b.forEach((q, i) => Q.writeBuffer(q, 0, new Float32Array([i, i + 1, i + 2, i + 3]), 1, 2)); expect(c.log).toEqual([]); expect(m.waiting).toBe(40);
  Q.submit([c.work(() => { saw = c.read(b[7])[0]; })]); expect(saw).toBe(8); expect(c.log).toEqual(['write', 'submit']); expect(c.read(b[39])[1]).toBe(41);
});
test('of two writes to one place each piece of work sees its own', () => {
  const c = card(); gather(c.device); const Q = c.device.queue, b = c.device.createBuffer({ size: 16, usage: 64 }), saw: number[] = [], look = c.work(() => { saw.push(c.read(b)[0]); });
  Q.writeBuffer(b, 0, new Float32Array([1])); Q.submit([look]); Q.writeBuffer(b, 0, new Float32Array([2])); Q.writeBuffer(b, 0, new Float32Array([3])); Q.submit([look]); expect(saw).toEqual([1, 3]);
});
test('what the card already has is not sent again, until a part of it has changed', () => {
  const c = card(), m = gather(c.device), Q = c.device.queue, b = c.device.createBuffer({ size: 4096, usage: 64 }), d = new Float32Array(1024).fill(5);
  Q.writeBuffer(b, 0, d); m.post(); Q.writeBuffer(b, 0, d); expect(m.waiting).toBe(0); d[1023] = 6; Q.writeBuffer(b, 0, d); expect(m.waiting).toBe(1); m.post(); expect(c.read(b)[1023]).toBe(6);
  Q.writeBuffer(b, 4, new Float32Array([9])); Q.writeBuffer(b, 0, d); m.post(); expect(c.read(b)[1]).toBe(5);
});
test('large ones keep their turn, a full parcel is sent on, and nothing reaches a buffer thrown away', () => {
  const c = card(), m = gather(c.device), Q = c.device.queue, big = c.device.createBuffer({ size: 1 << 20, usage: 64 }), b = c.device.createBuffer({ size: 1 << 18, usage: 64 });
  Q.writeBuffer(big, 0, new Float32Array([1])); Q.writeBuffer(big, 0, new Float32Array(1 << 18).fill(2)); expect(c.read(big)[0]).toBe(2); Q.writeBuffer(big, 0, new Float32Array([3])); m.post(); expect(c.read(big).slice(0, 2)).toEqual(new Float32Array([3, 2]));
  for (let i = 0; i < 9; i++) Q.writeBuffer(b, 0, new Float32Array(1 << 16).fill(i)); m.post(); expect(c.read(b)[9]).toBe(8);
  Q.writeBuffer(b, 0, new Float32Array([7])); b.destroy(); expect(m.waiting).toBe(0); expect(() => Q.submit([])).not.toThrow();
});
test('a buffer marked as changing often is sent when it has changed', () => {
  const at = new Map<unknown, { version?: number }>(), A = { get: (a: unknown) => at.get(a) ?? at.set(a, {}).get(a)!, sent: 0, update(a: InstancedBufferAttribute) { this.sent++; this.get(a).version = a.version; } }, a = new InstancedBufferAttribute(new Float32Array(4), 4); a.setUsage(DynamicDrawUsage);
  thrift({ _attributes: A } as unknown as WebGPURenderer); const send = () => A.update(a, ); send(); send(); expect(A.sent).toBe(1); a.needsUpdate = true; send(); send(); expect(A.sent).toBe(2);
});
