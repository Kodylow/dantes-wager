import { BoxGeometry, BufferGeometry, DirectionalLight, Float32BufferAttribute, Group, Mesh, PlaneGeometry, Vector3, type MeshStandardNodeMaterial } from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Level } from '../../../sim/types.ts';
import { rng } from '../../../sim/math.ts';
import { noise3 } from '../sculpt.ts';
import { boulder } from './stone.ts';

/** Proving ground only: the broken edge of the mountain, so that he can be judged in something like his own place. */
export function brokenMountain(l: Level, mat: MeshStandardNodeMaterial): Group {
  const r = rng(12), g = new Group(), parts: BufferGeometry[] = [], v = new Vector3();
  const add = (x: number, y: number, z: number, sx: number, sy: number, sz: number, yaw: number, seed: number, lean = 0) => { const b = boulder(1, seed, 3); b.scale(sx, sy, sz); b.rotateZ(lean); b.rotateY(yaw); b.translate(x, y, z); parts.push(b); };
  // Crags over every wall block; their feet are kept out of the ring.
  for (const s of l.solids) { if (s.c.y + s.h.y < 5) continue; const top = s.c.y + s.h.y, core = new BoxGeometry(s.h.x * 2 - 0.3, top * 0.8, s.h.z * 2 - 0.3); core.rotateY(s.yaw); core.translate(s.c.x + (s.h.x > s.h.z ? 0 : Math.sign(s.c.x) * 1.7), top * 0.4, s.c.z + (s.h.x > s.h.z ? Math.sign(s.c.z) * 1.7 : 0)); core.setAttribute('tone', new Float32BufferAttribute(new Array(24).fill(0.5), 1)); parts.push(core); const long = Math.max(s.h.x, s.h.z), alongX = s.h.x > s.h.z; for (let q = -long + 0.8, i = 0; q < long; q += 1.9, i++) { const out = 0.25 + r() * 0.8, x = s.c.x + (alongX ? q : Math.sign(s.c.x) * out), z = s.c.z + (alongX ? Math.sign(s.c.z) * out : q); add(x, top * 0.42, z, 1.55 + r() * 0.5, top * (0.68 + r() * 0.35), 1.6 + r() * 0.5, r() * 6, i + long * 3 + s.c.x, (r() - 0.5) * 0.16); } }
  // Far teeth of rock, and rubble in the corners.
  for (let i = 0; i < 22; i++) { const a = r() * Math.PI + Math.PI * 0.02, d = 34 + r() * 26; add(Math.cos(a) * d * 1.1, -6, Math.sin(a) * d * (0.6), 4 + r() * 5, 12 + r() * 13, 4 + r() * 5, r() * 6, i * 1.3, (r() - 0.5) * 0.3); }
  for (let i = 0; i < 60; i++) { const side = Math.floor(r() * 4), k = (r() - 0.5) * 28, e = 14.1 + r() * 0.7, x = side < 2 ? (side ? e : -e) : k, z = side < 2 ? k : side === 2 ? e : -e; if (Math.abs(x) < 3.6 && side > 1 || side < 2 && Math.abs(z - (side ? -1.5 : 1.5)) < 3.4) continue; const q = 0.2 + r() * 0.45; add(x, q * 0.3, z, q * 1.3, q, q, r() * 6, i); }
  const p = new PlaneGeometry(31, 31, 110, 110); p.rotateX(-Math.PI / 2); const a = p.getAttribute('position'), tone: number[] = [];
  for (let i = 0; i < a.count; i++) { v.fromBufferAttribute(a, i); const c = Math.abs(noise3(v.x * 0.32, 4, v.z * 0.32) + noise3(v.x * 0.9, 8, v.z * 0.9) * 0.4), crack = Math.max(0, 1 - c * 14); a.setY(i, 0.045 + noise3(v.x * 0.8, 1, v.z * 0.8) * 0.022 + noise3(v.x * 2.6, 2, v.z * 2.6) * 0.016 - crack * 0.02); tone.push(0.82 - crack * 0.5 + noise3(v.x * 0.2, 3, v.z * 0.2) * 0.18); }
  p.setAttribute('tone', new Float32BufferAttribute(tone, 1)); p.computeVertexNormals(); parts.push(p.toNonIndexed());
  const all = mergeGeometries(parts.map(q => { const n = q.index ? q.toNonIndexed() : q; for (const k of Object.keys(n.attributes)) if (!['position', 'normal', 'tone'].includes(k)) n.deleteAttribute(k); return n; }))!; const m = new Mesh(all, mat); m.castShadow = m.receiveShadow = true; g.add(m);
  // A cold rim from the drop beyond the passage, to part him from the rock.
  const rim = new DirectionalLight(0x8fa0c8, 0.75); rim.position.set(14, 9, -30); g.add(rim, rim.target); return g;
}
