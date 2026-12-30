import { Data3DTexture, HalfFloatType, LinearFilter, RGBAFormat } from 'three/webgpu';
import { LightProbeGrid } from 'three/addons/lighting/LightProbeGrid.js';
import { HI, LO, N } from './lattice.ts';
/** The light of the sky and of everything the sun strikes, as it reaches each part of the first clearing. Whatever stands in it takes light from the side it comes from: warm from sunlit leaves below, cold from the open sky, little under the roots.
 *  It is worked out once by tools/places/bounce.mjs and costs one picture. It must stand in the place before the first picture is drawn, so it begins dark and fills when the file is here. */
export function bounce() {
  const [w, h, d] = HI.map((v, i) => v - LO[i]) as [number, number, number], [nx, ny, nz] = N, g = new LightProbeGrid(w, h, d, nx, ny, nz); g.position.set((LO[0] + HI[0]) / 2, (LO[1] + HI[1]) / 2, (LO[2] + HI[2]) / 2); g.updateBoundingBox();
  // Seven sheets one behind the other, each with its first and last layer twice, so that no sheet runs into the next.
  const deep = nz + 2, data = new Uint16Array(nx * ny * deep * 7 * 4), t = new Data3DTexture(data, nx, ny, deep * 7); t.format = RGBAFormat; t.type = HalfFloatType; t.minFilter = t.magFilter = LinearFilter; t.needsUpdate = true;
  g.dispose(); g.texture = t; // The one it made for itself is for baking in place.
  const ready = fetch(new URL('assets/places/wood/bounce.bin', new URL(import.meta.env.BASE_URL, document.baseURI)).href).then(r => { if (!r.ok) throw new Error(`bounce.bin: ${r.status}`); return r.arrayBuffer(); }).then(b => {
    const said = new Float32Array(b, 0, 10), all = nx * ny * nz, body = new Uint16Array(b, 40); if ([...LO, ...HI, ...N].some((v, i) => v !== said[i]) || body.length !== all * 27) throw new Error('bounce.bin was made for another lattice: run tools/places/bounce.mjs');
    for (let s = 0; s < 7; s++) for (let k = 0; k < deep; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const from = (i + nx * (j + ny * Math.max(0, Math.min(nz - 1, k - 1)))) * 27 + s * 4, to = (i + nx * (j + ny * (k + s * deep))) * 4; for (let c = 0; c < 4; c++) data[to + c] = s === 6 && c === 3 ? 0 : body[from + c]!; }
    t.needsUpdate = true; });
  return { light: g, ready };
}
