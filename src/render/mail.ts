/** What is sent to the card, and how. three.js posts each small change by itself, six hundred in a frame of the slaughter, and the browser stops to wait when its postbox is full.
 *  Here they are gathered into one parcel, opened on the card just before the work that needs them, and what the card already has is not sent again. */
import { DynamicDrawUsage, type BufferAttribute, type InterleavedBuffer, type WebGPURenderer } from 'three/webgpu';

const PARCEL = 1 << 20, /** Larger than this goes by itself. */ BIG = 1 << 18, /** Smaller than this is not worth comparing. */ SMALL = 1 << 10;
interface Data { buffer: ArrayBufferLike; byteOffset: number; byteLength: number; BYTES_PER_ELEMENT?: number }

/** three.js sends a buffer marked as changing often with every picture, changed or not: a heap of the dead is four megabytes. Whoever writes to one says so with `needsUpdate`, so an old version is known by its number. */
export function thrift(r: WebGPURenderer) {
  const A = (r as unknown as { _attributes: { get(a: unknown): { version?: number }; update(a: BufferAttribute | InterleavedBuffer, type: number): void } })._attributes, update = A.update;
  A.update = function (a, type) { if (a.usage === DynamicDrawUsage && A.get(a).version === a.version) return; update.call(this, a, type); };
}
/** Gathers the writes made on a device's queue. Their order among themselves, and against the work handed over between them, stays as it was. */
export function gather(device: GPUDevice) {
  const Q = device.queue, write = Q.writeBuffer.bind(Q), submit = Q.submit.bind(Q), done = Q.onSubmittedWorkDone.bind(Q), bytes = new Uint8Array(PARCEL), words = new Uint32Array(bytes.buffer), sent = new WeakMap<GPUBuffer, Uint32Array>(), letters: [GPUBuffer, number, number, number][] = [];
  const parcel = device.createBuffer({ label: 'mail', size: PARCEL, usage: GPUBufferUsage.COPY_SRC | GPUBufferUsage.COPY_DST }); let used = 0;
  const open = (): GPUCommandBuffer[] => { if (!letters.length) return []; write(parcel, 0, bytes, 0, used); const e = device.createCommandEncoder({ label: 'mail' }); for (const [b, to, at, n] of letters) e.copyBufferToBuffer(parcel, at, b, to, n); letters.length = 0; used = 0; return [e.finish()]; };
  const post = () => { const l = open(); if (l.length) submit(l); };
  /** Whether the card holds these very words already, as the whole of what was last written there. */
  const known = (b: GPUBuffer, at: number, n: number) => { const old = sent.get(b); if (old?.length !== n) { sent.set(b, words.slice(at, at + n)); return false; } let i = 0; while (i < n && old[i] === words[at + i]) i++; if (i === n) return true; old.set(words.subarray(at, at + n)); return false; };
  Q.writeBuffer = ((b: GPUBuffer, to: number, data: Data | ArrayBuffer, from = 0, size?: number) => {
    const one = (data as Data).BYTES_PER_ELEMENT ?? 1, skip = from * one, n = size === undefined ? data.byteLength - skip : size * one; if (!n) return;
    if (n > BIG || n % 4 || to % 4) { post(); sent.delete(b); write(b, to, data as ArrayBuffer, from, size); return; }
    if (used + n > PARCEL) post();
    const view = data as Data; bytes.set(new Uint8Array((view.buffer ?? data) as ArrayBuffer, (view.byteOffset ?? 0) + skip, n), used);
    if (to === 0 && n >= SMALL && !(b.usage & GPUBufferUsage.STORAGE)) { if (known(b, used / 4, n / 4)) return; } else sent.delete(b);
    letters.push([b, to, used, n]); used += n;
  }) as GPUQueue['writeBuffer'];
  Q.submit = l => submit([...open(), ...l]); Q.onSubmittedWorkDone = () => { post(); return done(); };
  // What is thrown away while something is in the post for it: that goes first, for nothing may be sent to it afterwards.
  const make = device.createBuffer.bind(device); device.createBuffer = d => { const b = make(d), end = b.destroy.bind(b); b.destroy = () => { if (letters.some(l => l[0] === b)) post(); return end(); }; return b; };
  return { post, get waiting() { return letters.length; } };
}
export function mail(r: WebGPURenderer) { thrift(r); const d = (r.backend as unknown as { device?: GPUDevice | null }).device; if (!d?.queue) return; gather(d);
  // Lost for good: out of memory, a picture that took too long, or a fault in the driver. Everything asked of it afterwards fails with words that say nothing of why.
  void d.lost.then(i => { if (i.reason !== 'destroyed') console.error(`the graphics card was lost after ${r.info.frame} pictures: ${i.reason} ${i.message}; ${r.info.memory.geometries} shapes, ${r.info.memory.textures} pictures held`); }); }
