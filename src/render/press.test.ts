import { describe, expect, it, vi } from 'vitest';
import { SRGBColorSpace, Texture, type WebGPURenderer } from 'three/webgpu';
import { press } from './press.ts';

class Bitmap {}
/** A card that only keeps count: what is held on it, and what was pressed. */
function card(features: string[], architecture = 'apple') {
  vi.stubGlobal('ImageBitmap', Bitmap); vi.stubGlobal('HTMLImageElement', class {}); vi.stubGlobal('GPUTextureUsage', {}); vi.stubGlobal('GPUBufferUsage', {});
  const held = new Set<{ format: string }>(), make = (d: { size: number[]; format: string; mipLevelCount: number }) => { const t = { ...d, width: d.size[0], height: d.size[1], depthOrArrayLayers: 1, dimension: '2d', createView: () => ({}), destroy: () => held.delete(t) }; held.add(t); return t; };
  const pass = { setPipeline() {}, setBindGroup() {}, dispatchWorkgroups() {}, end() {} }, device = { features: new Set(features), adapterInfo: { architecture }, createTexture: make, createShaderModule: () => ({}), createComputePipeline: () => ({ getBindGroupLayout: () => ({}) }), createBindGroup: () => ({}), createBuffer: () => ({ getMappedRange: () => new ArrayBuffer(16), unmap() {}, destroy() {} }), createCommandEncoder: () => ({ beginComputePass: () => pass, copyBufferToTexture() {}, finish: () => ({}) }), queue: { submit() {} } };
  const kept = new Map<Texture, Record<string, unknown>>(), backend = { device, get: (t: Texture) => kept.get(t) ?? kept.set(t, {}).get(t)!, updateTexture() {}, generateMipmaps() {}, destroyTexture() {} };
  const send = (t: Texture, side = 1024, format = 'rgba8unorm') => { const h = backend.get(t); if (!h.texture) { h.textureDescriptorGPU = { size: [side, side], format, mipLevelCount: 11 }; h.texture = make(h.textureDescriptorGPU as never); } (backend.updateTexture as (t: Texture) => void)(t); (backend.generateMipmaps as (t: Texture) => void)(t); return h.texture as { format: string }; };
  press({ backend } as unknown as WebGPURenderer); return { held, send };
}
const picture = (curved = false) => { const t = new Texture(new Bitmap() as never); if (curved) t.colorSpace = SRGBColorSpace; return t; };

describe('pictures pressed on the card', () => {
  it('keeps the pressed one only, in the right kind for colour and for relief', () => { const c = card(['texture-compression-bc']); expect(c.send(picture(true), 1024, 'rgba8unorm-srgb').format).toBe('bc7-rgba-unorm-srgb'); expect(c.send(picture()).format).toBe('bc7-rgba-unorm'); expect(c.held.size).toBe(2); });
  it('presses a picture that changes into the sheet the materials hold', () => { const c = card(['texture-compression-bc']), t = picture(), first = c.send(t); expect(c.send(t)).toBe(first); expect(c.held.size).toBe(1); });
  it('leaves small pictures, and those we make ourselves, whole', () => { const c = card(['texture-compression-bc']); expect(c.send(picture(), 256).format).toBe('rgba8unorm'); expect(c.send(new Texture({ width: 1024, height: 1024 } as never)).format).toBe('rgba8unorm'); });
  it('leaves everything whole on a card that cannot read them, or only says it can', () => { expect(card([]).send(picture()).format).toBe('rgba8unorm'); expect(card(['texture-compression-bc'], 'swiftshader').send(picture()).format).toBe('rgba8unorm'); });
});
