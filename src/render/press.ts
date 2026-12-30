/** Pictures kept pressed on the card. A picture of 2048 points a side takes 22 MB there; pressed as BC7 it takes a quarter, and the card reads it just as fast.
 *  The files we send stay as they are: the card presses each picture itself, once, right after it has come and its smaller copies are made. Cards without BC7 (phones) keep the picture whole, as WebGL does. */
import { SRGBColorSpace, type Texture, type WebGPURenderer } from 'three/webgpu';
import { without } from './without.ts';

/** Below this many points a side there is nothing to win. */
const LEAST = 512;
/** BC7, mode 6: each square of 4 x 4 points is kept as two colours, eight bits a channel with alpha, and for every point one of sixteen steps between them.
 *  The two colours lie on the line through the square along which its points differ most; twice they are moved to where the chosen steps fit best, and the best of the three goes out. */
const CODE = /* wgsl */`
struct Job { size: vec2u, row: u32, curved: u32 }
@group(0) @binding(0) var from_: texture_2d<f32>;
@group(0) @binding(1) var<storage, read_write> out_: array<vec4u>;
@group(0) @binding(2) var<uniform> job: Job;
var<private> px: array<vec4f, 16>;
var<private> step_: array<u32, 16>;
struct End { q: vec4u, p: u32, c: vec4f }
fn curve(c: vec3f) -> vec3f { return select(1.055 * pow(max(c, vec3f(0.0)), vec3f(1.0 / 2.4)) - 0.055, c * 12.92, c <= vec3f(0.0031308)); }
fn weight(i: u32) -> f32 { return f32((i * 64u + 7u) / 15u) / 64.0; }
/** The nearest colour that can be written: seven bits a channel, and one last bit that all four share. */
fn end(c: vec4f, solid: bool) -> End {
  var best: End; var low = 1e9;
  for (var p = select(0u, 1u, solid); p < 2u; p++) {
    let q = vec4u(clamp(round((c - f32(p)) * 0.5), vec4f(0.0), vec4f(127.0))); let v = vec4f(q * 2u + p); let d = v - c; let e = dot(d, d);
    if (e < low) { low = e; best = End(q, p, v); }
  }
  return best;
}
@compute @workgroup_size(8, 8) fn main(@builtin(global_invocation_id) id: vec3u) {
  let wide = (job.size + 3u) / 4u; if (id.x >= wide.x || id.y >= wide.y) { return; }
  var mean = vec4f(0.0); var solid = true;
  for (var i = 0u; i < 16u; i++) {
    let c = textureLoad(from_, min(id.xy * 4u + vec2u(i % 4u, i / 4u), job.size - 1u), 0); let v = round(vec4f(select(c.rgb, curve(c.rgb), job.curved == 1u), c.a) * 255.0);
    px[i] = v; mean += v / 16.0; solid = solid && v.a == 255.0;
  }
  var m = mat4x4f(); for (var i = 0u; i < 16u; i++) { let d = px[i] - mean; m[0] += d * d.x; m[1] += d * d.y; m[2] += d * d.z; m[3] += d * d.w; }
  var axis = m[0]; if (m[1].y > axis.x) { axis = m[1]; } if (m[2].z > max(m[0].x, m[1].y)) { axis = m[2]; } if (m[3].w > max(max(m[0].x, m[1].y), m[2].z)) { axis = m[3]; }
  for (var k = 0; k < 8; k++) { let l = length(axis); if (l < 1e-6) { break; } axis = m * (axis / l); }
  let len = length(axis); axis = select(vec4f(0.0), axis / max(len, 1e-9), len > 1e-6);
  var lo = 1e9; var hi = -1e9; for (var i = 0u; i < 16u; i++) { let t = dot(px[i] - mean, axis); lo = min(lo, t); hi = max(hi, t); }
  var a = clamp(mean + axis * lo, vec4f(0.0), vec4f(255.0)); var b = clamp(mean + axis * hi, vec4f(0.0), vec4f(255.0));
  var least = 1e12; var A: End; var B: End; var kept: array<u32, 16>;
  for (var round_ = 0; round_ < 3; round_++) {
    let E = end(a, solid); let F = end(b, solid); let d = F.c - E.c; let dd = max(dot(d, d), 1e-6); var sum = 0.0;
    var aa = 0.0; var ab = 0.0; var bb = 0.0; var ax = vec4f(0.0); var bx = vec4f(0.0);
    for (var i = 0u; i < 16u; i++) {
      let s = u32(clamp(round(dot(px[i] - E.c, d) / dd * 15.0), 0.0, 15.0)); step_[i] = s; let w = weight(s); let r = px[i] - round(mix(E.c, F.c, w)); sum += dot(r, r);
      let v = 1.0 - w; aa += v * v; ab += v * w; bb += w * w; ax += v * px[i]; bx += w * px[i];
    }
    if (sum < least) { least = sum; A = E; B = F; kept = step_; }
    let det = aa * bb - ab * ab; if (sum == 0.0 || abs(det) < 1e-4) { break; }
    a = clamp((ax * bb - bx * ab) / det, vec4f(0.0), vec4f(255.0)); b = clamp((bx * aa - ax * ab) / det, vec4f(0.0), vec4f(255.0));
  }
  // The first point's step is written without its highest bit, so it must lie in the lower half.
  if (kept[0] > 7u) { let t = A; A = B; B = t; for (var i = 0u; i < 16u; i++) { kept[i] = 15u - kept[i]; } }
  var o = vec4u(0u);
  o.x = 64u | (A.q.r << 7u) | (B.q.r << 14u) | (A.q.g << 21u) | (B.q.g << 28u);
  o.y = (B.q.g >> 4u) | (A.q.b << 3u) | (B.q.b << 10u) | (A.q.a << 17u) | (B.q.a << 24u) | (A.p << 31u);
  o.z = B.p | (kept[0] << 1u); for (var i = 1u; i < 8u; i++) { o.z |= kept[i] << (i * 4u); }
  for (var i = 8u; i < 16u; i++) { o.w |= kept[i] << ((i - 8u) * 4u); }
  out_[id.y * job.row + id.x] = o;
}`;

/** Makes the presser of a device: gives back a pressed copy, or presses into one that is there already. */
export function presser(device: GPUDevice) {
  let line: GPUComputePipeline | null = null;
  return (from: GPUTexture, curved: boolean, into?: GPUTexture): GPUTexture => {
    line ??= device.createComputePipeline({ label: 'press', layout: 'auto', compute: { module: device.createShaderModule({ label: 'press', code: CODE }), entryPoint: 'main' } });
    const to = into ?? device.createTexture({ label: from.label, size: [from.width, from.height], mipLevelCount: from.mipLevelCount, format: curved ? 'bc7-rgba-unorm-srgb' : 'bc7-rgba-unorm', usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST | GPUTextureUsage.COPY_SRC });
    const e = device.createCommandEncoder({ label: 'press' }), spent: GPUBuffer[] = [];
    for (let i = 0; i < from.mipLevelCount; i++) {
      const w = Math.max(1, from.width >> i), h = Math.max(1, from.height >> i), x = Math.ceil(w / 4), y = Math.ceil(h / 4), row = Math.ceil(x / 16) * 16;
      const out = device.createBuffer({ size: row * y * 16, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_SRC }), job = device.createBuffer({ size: 16, usage: GPUBufferUsage.UNIFORM, mappedAtCreation: true });
      new Uint32Array(job.getMappedRange()).set([w, h, row, +curved]); job.unmap(); spent.push(out, job);
      const p = e.beginComputePass(); p.setPipeline(line); p.setBindGroup(0, device.createBindGroup({ layout: line.getBindGroupLayout(0), entries: [{ binding: 0, resource: from.createView({ baseMipLevel: i, mipLevelCount: 1 }) }, { binding: 1, resource: { buffer: out } }, { binding: 2, resource: { buffer: job } }] })); p.dispatchWorkgroups(Math.ceil(x / 8), Math.ceil(y / 8)); p.end();
      e.copyBufferToTexture({ buffer: out, bytesPerRow: row * 16 }, { texture: to, mipLevel: i }, [x * 4, y * 4]);
    }
    device.queue.submit([e.finish()]); for (const b of spent) b.destroy(); return to;
  };
}

interface Held { texture?: GPUTexture; textureDescriptorGPU?: GPUTextureDescriptor; pressed?: GPUTexture }
interface Backend { device?: GPUDevice | null; get(t: Texture): Held; updateTexture(t: Texture, o: unknown): void; generateMipmaps(t: Texture, e?: GPUCommandEncoder | null): void; destroyTexture(t: Texture, isDefault?: boolean): void }
/** Whether a picture is worth pressing: one that came as a file, eight bits a channel, flat, with smaller copies. */
const fits = (t: Texture, h: Held) => { const g = h.texture, i = t.image as unknown; return !!g && (i instanceof ImageBitmap || i instanceof HTMLImageElement) && g.format.startsWith('rgba8unorm') && g.dimension === '2d' && g.depthOrArrayLayers === 1 && g.mipLevelCount > 1 && Math.max(g.width, g.height) >= LEAST && g.width % 4 === 0 && g.height % 4 === 0; };
/** From here on every picture the renderer sends to the card is pressed there. Drawing in software reads BC7 as black, whatever it says of itself, so there they stay whole. */
export function press(r: WebGPURenderer) {
  const b = r.backend as unknown as Backend, d = b.device; if (without('press') || !d?.features.has('texture-compression-bc') || d.adapterInfo?.architecture === 'swiftshader') return;
  const squeeze = presser(d), send = b.updateTexture, shrink = b.generateMipmaps;
  // A picture that changes is sent whole to a new sheet, and pressed again into the one the materials hold.
  b.updateTexture = function (t, o) { const h = this.get(t); if (h.pressed) h.texture = d.createTexture(h.textureDescriptorGPU!); send.call(this, t, o); };
  b.generateMipmaps = function (t, e) { shrink.call(this, t, e); const h = this.get(t); if (e || !fits(t, h)) return; const whole = h.texture!; h.texture = h.pressed = squeeze(whole, t.colorSpace === SRGBColorSpace, h.pressed); whole.destroy(); };
}
