/**
 * The plain picture a material is given until the real one has come. In WebGPU the way a picture is read is written into the program itself, from whatever picture is there when the program is made,
 * and a DataTexture is read as "nearest" unless told otherwise: then the real one, put in its place later, is never repeated nor smoothed, and a wall is one long smear for good (seen on Heresy, 30 December 2026; WebGL does not do it).
 * So a spare picture is read from the start as the real one will be. Make every one here; tests/spare.test.ts looks for any made elsewhere.
 */
import { ClampToEdgeWrapping, DataTexture, HalfFloatType, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping, RGBAFormat } from 'three/webgpu';
/** One colour, 0 to 255, for a picture that repeats and has smaller copies of itself. `once` is for one that is laid down a single time. */
export function spare(r: number, g: number, b: number, a = 255, once = false): DataTexture {
  const t = new DataTexture(new Uint8Array([r, g, b, a]), 1, 1);
  t.wrapS = t.wrapT = once ? ClampToEdgeWrapping : RepeatWrapping; t.magFilter = LinearFilter; t.minFilter = LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t;
}
/** Nothing at all, for a picture that the card itself draws, in half floats. */
export function nought(): DataTexture { const t = new DataTexture(new Uint16Array(4), 1, 1, RGBAFormat, HalfFloatType); t.magFilter = t.minFilter = LinearFilter; t.needsUpdate = true; return t; }
