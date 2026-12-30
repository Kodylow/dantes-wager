import { Data3DTexture, HalfFloatType, LinearFilter, RGBAFormat } from 'three/webgpu';
import { LightProbeGrid } from 'three/addons/lighting/LightProbeGrid.js';
import { N, PLACES, type PlaceId } from './lattice.ts';
/** The light of the sky and of everything the sun strikes, as it reaches each part of a place. Whatever stands in it takes light from the side it comes from: warm from sunlit leaves below, cold from the open sky, little under the roots.
 *  It is worked out once by tools/places/bounce.mjs and costs one picture, which every place writes over in its turn. The first must stand there before the first picture is drawn, so it begins dark and fills when the file is here. */
export function bounce() {
  const [nx, ny, nz] = N, g = new LightProbeGrid(1, 1, 1, nx, ny, nz);
  // Seven sheets one behind the other, each with its first and last layer twice, so that no sheet runs into the next.
  const deep = nz + 2, data = new Uint16Array(nx * ny * deep * 7 * 4), t = new Data3DTexture(data, nx, ny, deep * 7); t.format = RGBAFormat; t.type = HalfFloatType; t.minFilter = t.magFilter = LinearFilter; t.needsUpdate = true;
  g.dispose(); g.texture = t; // The one it made for itself is for baking in place.
  const bodies = new Map<PlaceId, Uint16Array>(), asked = new Map<PlaceId, Promise<void>>(); let laid: PlaceId | null = null;
  const ask = (id: PlaceId) => { let p = asked.get(id); if (!p) asked.set(id, p = fetch(new URL(`assets/places/wood/bounce-${id}.bin`, new URL(import.meta.env.BASE_URL, document.baseURI)).href).then(r => { if (!r.ok) throw new Error(`bounce-${id}.bin: ${r.status}`); return r.arrayBuffer(); }).then(b => {
    const { lo, hi } = PLACES[id], said = new Float32Array(b, 0, 10), body = new Uint16Array(b, 40); if ([...lo, ...hi, ...N].some((v, i) => v !== said[i]) || body.length !== nx * ny * nz * 27) throw new Error(`bounce-${id}.bin was made for another lattice: run tools/places/bounce.mjs`);
    bodies.set(id, body); })); return p; };
  /** Lays the light of this place over it. False while its file is still on the way. */
  const lay = (id: PlaceId) => {
    if (laid === id) return true; const body = bodies.get(id); if (!body) { ask(id).catch(e => { if (!bodies.has(id)) console.warn(e); }); return false; } laid = id;
    for (let s = 0; s < 7; s++) for (let k = 0; k < deep; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const from = (i + nx * (j + ny * Math.max(0, Math.min(nz - 1, k - 1)))) * 27 + s * 4, to = (i + nx * (j + ny * (k + s * deep))) * 4; for (let c = 0; c < 4; c++) data[to + c] = s === 6 && c === 3 ? 0 : body[from + c]!; }
    const { lo, hi } = PLACES[id]; g.boundingBox.min.fromArray(lo); g.boundingBox.max.fromArray(hi); t.needsUpdate = true; return true;
  };
  return { light: g, lay, ask, ready: ask('woods').then(() => { lay('woods'); }) };
}
