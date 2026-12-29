import { BufferAttribute, BufferGeometry, CircleGeometry, ConeGeometry, Group, type Material, Mesh } from 'three/webgpu';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import level from '../../../levels/cocytus.ts';
import { LAKE, matter, type Matter } from '../../../levels/cocytus/plan.ts';
import type { Solid } from '../../../sim/types.ts';
import { fbm, noise } from './sculpt.ts';
import { abyss, berg, drift, lake, masonry, rock } from './matter.ts';

const MAT: Record<string, Material> = { rock, masonry, ice: berg, drift };
/** One solid as broken stone. Tops stay level where feet go; the flanks are quarried, cracked and undercut. */
function hew(s: Solid, m: Matter): BufferGeometry {
  const hx = s.h.x, hz = s.h.z, H = s.h.y * 2, top = s.c.y + s.h.y, jag = m === 'ice' && !s.climb && H >= 7.9 && Math.min(hx, hz) < 2, cos = Math.cos(s.yaw), sin = Math.sin(s.yaw);
  const step = m === 'masonry' ? 1.1 : m === 'rock' ? 1.15 : 0.7, nx = Math.max(2, Math.round(2 * hx / step)), nz = Math.max(2, Math.round(2 * hz / step)), ys = [0]; { let y = 0, d = m === 'drift' ? 0.3 : 0.55; while (y < H) { y = Math.min(H, y + d); ys.push(y); d = Math.min(d * 1.18, 4); } }
  const cliff = m === 'rock' && top >= 9, amp = m === 'masonry' ? 0.07 : m === 'drift' ? 0.5 : cliff ? 2.4 : s.climb ? 0.2 : m === 'ice' ? 0.55 : 0.42;
  const pos: number[] = [], col: number[] = [], uvs: number[] = [], idx: number[] = [];
  const put = (lx: number, y: number, lz: number, ox: number, oz: number, push: number, u: number, v?: number) => {
    const bx = s.c.x + lx * cos + lz * sin, bz = s.c.z - lx * sin + lz * cos, l = Math.hypot(ox, oz) || 1, depth = top - y;
    let d = 0; if (push) { const n = cliff ? fbm(bx * 0.13, y * 0.07, bz * 0.13, 4) - 0.12 : fbm(bx * 0.33, y * 0.22, bz * 0.33, 3), c = Math.abs(noise(bx * 0.42 + 9, y * 0.1, bz * 0.42)); d = amp * (n * 1.6 - (c < 0.13 ? (0.13 - c) * 7 : 0)) - (depth < 0.1 ? 0.1 + 0.16 * Math.max(0, noise(bx * 1.3, 3, bz * 1.3)) : 0); if (m === 'drift') d = (depth / 0.9) ** 1.7 * 2.6 - 1 + n * 0.7; if (jag) d += depth * 0.1 - 0.55; if (m === 'ice' && !jag && !s.climb) d += depth < 1.2 ? 0 : Math.min(0.9, (depth - 1.2) * 0.28) - 0.25; }
    let yy = y; if (jag && depth < H * 0.75) { const f = 1 - depth / (H * 0.75), r = Math.abs(noise(bx * 0.55, 1.5, bz * 0.55)), r2 = Math.abs(noise(bx * 1.7, 7, bz * 1.7)); yy += f * ((0.55 - r) * 6.5 + (0.4 - r2) * 2.2); } else if (cliff && depth < H * 0.4) yy += (1 - depth / (H * 0.4)) * (fbm(bx * 0.16, 2, bz * 0.16, 3) * 4.5 + 0.8); else if (depth < 0.1 && m !== 'masonry') yy += noise(bx * 0.8, 0, bz * 0.8) * 0.03 - 0.02; if (m === 'drift') yy -= 0.04;
    const wx = lx + ox / l * d, wz = lz + oz / l * d; pos.push(s.c.x + wx * cos + wz * sin, yy, s.c.z - wx * sin + wz * cos); const t = Math.max(0.28, 1 - Math.max(0, depth) / 42) * (push && depth > H - 1.2 && H < 12 ? 0.6 : 1); col.push(t, t, t); uvs.push(u, v ?? yy);
  };
  // perimeter ring, corners shared so the edge never splits
  const ring: [number, number, number, number][] = []; for (let i = 0; i < nx; i++) ring.push([-hx + 2 * hx * i / nx, hz, i ? 0 : -1, 1]); for (let i = 0; i < nz; i++) ring.push([hx, hz - 2 * hz * i / nz, 1, i ? 0 : 1]); for (let i = 0; i < nx; i++) ring.push([hx - 2 * hx * i / nx, -hz, i ? 0 : 1, -1]); for (let i = 0; i < nz; i++) ring.push([-hx, -hz + 2 * hz * i / nz, -1, i ? 0 : -1]);
  const R = ring.length, per = 4 * (hx + hz); for (const y of ys) for (let i = 0; i <= R; i++) { const [lx, lz, ox, oz] = ring[i % R]; put(lx, top - y, lz, ox, oz, 1, per * i / R); }
  for (let j = 0; j < ys.length - 1; j++) for (let i = 0; i < R; i++) { const a = j * (R + 1) + i, b = a + 1, c = a + R + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
  const base = pos.length / 3; for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const lx = -hx + 2 * hx * i / nx, lz = -hz + 2 * hz * j / nz, ox = i === 0 ? -1 : i === nx ? 1 : 0, oz = j === 0 ? -1 : j === nz ? 1 : 0; put(lx, top, lz, ox, oz, ox || oz ? 1 : 0, lx, lz); }
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = base + j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('color', new BufferAttribute(new Float32Array(col), 3)); g.setAttribute('uv', new BufferAttribute(new Float32Array(uvs), 2)); g.setIndex(idx); if (m === 'drift') { g.deleteAttribute('uv'); const w = mergeVertices(g, 0.05); w.computeVertexNormals(); w.setAttribute('uv', new BufferAttribute(new Float32Array(w.attributes.position.count * 2), 2)); return w; } g.computeVertexNormals(); if (m !== 'ice' || jag) return g;
  // Broken plates thrust up against the block, so that no edge of it runs straight.
  const parts = [g], count = Math.min(26, Math.round((hx + hz) * 1.5)); for (let i = 0; i < count; i++) {
    const [lx, lz, ox, oz] = ring[Math.floor((i + 0.5 * Math.abs(noise(i, s.c.x, 2))) / count * R) % R], e = Math.abs(noise(i * 1.7, s.c.z, 5)), h2 = Math.min(H - 0.6, H * (0.35 + e * 0.8)), c = new ConeGeometry(0.5 + e * 0.8, h2, 5, 3), l = Math.hypot(ox, oz) || 1; c.translate(0, h2 / 2, 0); c.rotateY(i * 2.4); c.rotateZ(-ox / l * (0.12 + e * 0.2)); c.rotateX(oz / l * (0.12 + e * 0.2)); c.translate(lx + ox / l * 0.15, 0, lz + oz / l * 0.15); c.rotateY(s.yaw); c.translate(s.c.x, top - H + 0.6, s.c.z);
    c.setAttribute('color', new BufferAttribute(new Float32Array(c.attributes.position.count * 3).fill(0.85), 3)); parts.push(c);
  } return mergeGeometries(parts);
}
/** All stone and ice, merged by matter and by 45-degree sector so the camera can cull what is behind it. */
export function terrain(): Group {
  const bins = new Map<string, BufferGeometry[]>(), G = new Group();
  for (const s of level.solids) { const m = matter.get(s.id); if (!m || m === 'unseen') continue; const a = Math.floor(((Math.atan2(-s.c.x, s.c.z) * 180 / Math.PI + 360) % 360) / 30), k = `${m}:${a}:${s.c.y + s.h.y < -12 ? 0 : 1}:${Math.hypot(s.c.x, s.c.z) > 136 ? 1 : 0}`; (bins.get(k) ?? bins.set(k, []).get(k)!).push(hew(s, m)); }
  for (const [k, gs] of bins) { const o = new Mesh(mergeGeometries(gs), MAT[k.split(':')[0]]); o.castShadow = !k.endsWith(':1'); o.receiveShadow = true; G.add(o); }
  const sheet = new Mesh(new CircleGeometry(113, 96), lake); sheet.rotation.x = -Math.PI / 2; sheet.position.y = LAKE; sheet.receiveShadow = true; sheet.renderOrder = 2; G.add(sheet);
  const floor = new Mesh(new CircleGeometry(114, 48), abyss); floor.rotation.x = -Math.PI / 2; floor.position.y = LAKE - 5; G.add(floor);
  return G;
}
