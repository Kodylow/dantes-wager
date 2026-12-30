/** node tools/places/bounce.mjs [--rays 512] [--port 5470] [--keep file]
 *  Light thrown from thing to thing in the first woods, from the clearing where he wakes to the leopard's steps. Takes every shape that stands there out of the game, cuts the place into half-metre cells, and follows rays from a lattice of points: to the sky, to sunlit leaves, to bark in shade, four strikes deep.
 *  Writes public/assets/places/wood/bounce.bin, which src/render/props/wood/bounce.ts lays over the place: nine numbers a colour at each point, so that whatever stands there, still or moving, is lit from the side the light comes from. */
import { writeFileSync, readFileSync, existsSync } from 'node:fs'; import { Worker, isMainThread, workerData, parentPort } from 'node:worker_threads'; import { fileURLToPath } from 'node:url'; import { cpus } from 'node:os'; import { HI, LO, LOW, N } from '../../src/render/props/wood/lattice.ts';
const CELL = 0.5, PAD = 6, G0 = LO.map(v => v - PAD), DIM = HI.map((v, i) => Math.ceil((v + PAD * (i === 1 ? 3 : 1) - G0[i]) / CELL));
const SUN = (() => { const d = LOW, l = Math.hypot(...d); return d.map(v => v / l); })(), SUNLIGHT = [1, 0.578, 0.279].map(v => v * 11 * 0.75), THICK = 0.0055;
const args = process.argv.slice(2), opt = (k, d) => { const i = args.indexOf('--' + k); return i < 0 ? d : args[i + 1]; };
const at = (x, y, z) => x + DIM[0] * (y + DIM[1] * z);
/** The sky as the game paints it is far darker than a sky that lights a wood: this much cold cloud is added to it, more overhead. */
const CLOUD = [0.105, 0.145, 0.19];
/** Light out of the sky in one direction, from the six pictures taken of it. */
const skyAt = (sky, S, x, y, z) => { const a = Math.abs(x), b = Math.abs(y), c = Math.abs(z); let f, u, v; if (a >= b && a >= c) { f = x > 0 ? 0 : 1; u = (x > 0 ? -z : z) / a; v = -y / a; } else if (b >= c) { f = y > 0 ? 2 : 3; u = x / b; v = (y > 0 ? z : -z) / b; } else { f = z > 0 ? 4 : 5; u = (z > 0 ? x : -x) / c; v = -y / c; } const i = Math.min(S - 1, Math.floor((u * 0.5 + 0.5) * S)), j = Math.min(S - 1, Math.floor((v * 0.5 + 0.5) * S)), o = (f * S * S + j * S + i) * 3; const up = 0.35 + 0.65 * Math.max(0, y); return [0, 1, 2].map(c => sky[o + c] * 1.6 + CLOUD[c] * up); };
if (!isMainThread) {
  const { dens, shade, nor, alb, sky, S, from, to, rays, buf } = workerData, out = new Float32Array(buf); let seed = 7919 * (from + 1); const rnd = () => { seed = seed + 0x6d2b79f5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  /** Walks the cells along a ray. Thin things let some of it by. Returns the cell struck and how far off, or null. */
  const walk = (ox, oy, oz, dx, dy, dz, most, cells = dens) => {
    let px = (ox - G0[0]) / CELL, py = (oy - G0[1]) / CELL, pz = (oz - G0[2]) / CELL, x = Math.floor(px), y = Math.floor(py), z = Math.floor(pz); const sx = dx > 0 ? 1 : -1, sy = dy > 0 ? 1 : -1, sz = dz > 0 ? 1 : -1, ix = Math.abs(1 / (dx || 1e-9)), iy = Math.abs(1 / (dy || 1e-9)), iz = Math.abs(1 / (dz || 1e-9)); let tx = (dx > 0 ? x + 1 - px : px - x) * ix, ty = (dy > 0 ? y + 1 - py : py - y) * iy, tz = (dz > 0 ? z + 1 - pz : pz - z) * iz, t = 0; const far = most / CELL;
    while (t < far) { if (x < 0 || y < 0 || z < 0 || x >= DIM[0] || y >= DIM[1] || z >= DIM[2]) return null; const c = at(x, y, z), d = cells[c]; if (d && (d === 255 || rnd() * 255 < d)) return [c, t * CELL]; if (tx < ty && tx < tz) { t = tx; tx += ix; x += sx; } else if (ty < tz) { t = ty; ty += iy; y += sy; } else { t = tz; tz += iz; z += sz; } }
    return null;
  };
  const sunlit = (x, y, z) => walk(x, y, z, SUN[0], SUN[1], SUN[2], 90, shade) ? 0 : 1;
  /** What comes back along one ray. */
  const look = (ox, oy, oz, dx, dy, dz, left) => {
    const hit = walk(ox, oy, oz, dx, dy, dz, 200); if (!hit) return dy < -0.02 ? [0, 0, 0] : skyAt(sky, S, dx, Math.max(dy, 0.02), dz);
    const [c, t] = hit, k = c * 3; let nx = nor[k], ny = nor[k + 1], nz = nor[k + 2]; const l = Math.hypot(nx, ny, nz); if (l < 1e-3) { nx = -dx; ny = -dy; nz = -dz; } else { nx /= l; ny /= l; nz /= l; } if (nx * dx + ny * dy + nz * dz > 0) { nx = -nx; ny = -ny; nz = -nz; }
    const x = ox + dx * t + nx * 0.8, y = oy + dy * t + ny * 0.8, z = oz + dz * t + nz * 0.8, e = [0, 0, 0], q = nx * SUN[0] + ny * SUN[1] + nz * SUN[2]; if (q > 0 && sunlit(x, y, z)) for (let i = 0; i < 3; i++) e[i] = SUNLIGHT[i] * q / Math.PI;
    if (left > 0) { const u = rnd() * 6.2832, v = rnd(), r = Math.sqrt(v), h = Math.sqrt(1 - v), ax = Math.abs(nx) < 0.9 ? [0, -nz, ny] : [nz, 0, -nx], m = Math.hypot(...ax), a = ax.map(w => w / m), b = [ny * a[2] - nz * a[1], nz * a[0] - nx * a[2], nx * a[1] - ny * a[0]], cu = Math.cos(u) * r, su = Math.sin(u) * r, L = look(x, y, z, a[0] * cu + b[0] * su + nx * h, a[1] * cu + b[1] * su + ny * h, a[2] * cu + b[2] * su + nz * h, left - 1); for (let i = 0; i < 3; i++) e[i] += L[i]; }
    // Air stands between, and it is lit too.
    const clear = Math.exp(-t * THICK), veil = clear < 0.97 ? skyAt(sky, S, dx, Math.max(dy, 0.03), dz) : e; return [0, 1, 2].map(i => e[i] * alb[k + i] / 255 * clear + veil[i] * 0.6 * (clear < 0.97 ? 1 - clear : 0));
  };
  for (let n = from; n < to; n++) {
    const i = n % N[0], j = Math.floor(n / N[0]) % N[1], k = Math.floor(n / N[0] / N[1]), p = [i, j, k].map((v, a) => LO[a] + (v + 0.5) * (HI[a] - LO[a]) / N[a]), q = p.map((v, a) => Math.floor((v - G0[a]) / CELL)), o = n * 28; let deep = 0; for (let b = 0; b < 27; b++) if (dens[at(q[0] + b % 3 - 1, q[1] + Math.floor(b / 3) % 3 - 1, q[2] + Math.floor(b / 9) - 1)] === 255) deep++;
    let below = 0, back = 0; if (!walk(p[0], p[1], p[2], 0, -1, 0, 60)) below = 1; const turn = rnd() * 6.2832;
    for (let r = 0; r < rays; r++) { const y = 1 - 2 * (r + 0.5) / rays, h = Math.sqrt(1 - y * y), g = r * 2.399963 + turn, x = Math.cos(g) * h, z = Math.sin(g) * h, near = walk(p[0], p[1], p[2], x, y, z, 0.6); if (near) back++; const L = look(p[0], p[1], p[2], x, y, z, 3), w = 12.56637 / rays, B = [0.282095, y * 0.488603, z * 0.488603, x * 0.488603, x * y * 1.092548, y * z * 1.092548, (3 * z * z - 1) * 0.315392, x * z * 1.092548, (x * x - y * y) * 0.546274]; for (let c = 0; c < 9; c++) for (let a = 0; a < 3; a++) out[o + c * 3 + a] += L[a] * B[c] * w; }
    out[o + 27] = deep > 5 || below || back > rays * 0.5 ? 0 : 1;
  }
  parentPort.postMessage('done');
} else {
  const keep = opt('keep', ''); let raw;
  if (keep && existsSync(keep)) raw = JSON.parse(readFileSync(keep)); else {
    const { openGame } = await import('../lab/page.mjs'), { page: p, load, close, errors } = await openGame({ port: +opt('port', 5470), width: 320 }); p.setDefaultTimeout(900000); if (!await load('wood')) throw new Error(errors.join('\n'));
    await p.evaluate(() => { const g = window.__g; g.r.setAnimationLoop?.(null); g.paused = true; while (g.sim.cutscene) g.sim.endCutscene(); }); await p.waitForFunction(() => { window.__g.frame(1 / 60); let w = null; window.__g.stage.scene.traverse(o => { w ??= o.userData.world; }); return w && !w.land.beds.empty; }, null, { polling: 1000 });
    raw = await p.evaluate(async ({ G0, DIM, CELL, LO, HI }) => {
      const g = window.__g, scene = g.stage.scene, r = g.r; let W = null; scene.traverse(o => { W ??= o.userData.world; }); scene.updateMatrixWorld(true);
      const n = DIM[0] * DIM[1] * DIM[2], /* What throws a shadow in the game, which is less than what one sees: the sun must reach the same floor here as there. */ shade = new Uint8Array(n), dens = new Uint8Array(n), nor = new Float32Array(n * 3), alb = new Uint8Array(n * 3);
      /** Marks the cells a shape passes through. `k`: how much of the light it stops, of 255. */
      const cut = (geo, m, k, c, dark = 0) => {
        const P = geo.attributes.position, I = geo.index, e = m.elements, t = I ? I.count : P.count, q = [0, 0, 0].map(() => [0, 0, 0]); for (let i = 0; i < t; i += 3) {
          for (let j = 0; j < 3; j++) { const v = I ? I.getX(i + j) : i + j, x = P.getX(v), y = P.getY(v), z = P.getZ(v); q[j][0] = e[0] * x + e[4] * y + e[8] * z + e[12]; q[j][1] = e[1] * x + e[5] * y + e[9] * z + e[13]; q[j][2] = e[2] * x + e[6] * y + e[10] * z + e[14]; }
          const [a, b, d] = q; let out = false; for (let h = 0; h < 3; h++) if (Math.max(a[h], b[h], d[h]) < G0[h] || Math.min(a[h], b[h], d[h]) > G0[h] + DIM[h] * CELL) out = true; if (out) continue;
          const u = b.map((v, h) => v - a[h]), w = d.map((v, h) => v - a[h]), N = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], A = Math.hypot(...N) || 1e-9, s = Math.max(1, Math.ceil(Math.max(Math.hypot(...u), Math.hypot(...w)) / (CELL * 0.6)));
          if (s > 900) continue; for (let y = 0; y <= s; y++) for (let x = 0; x <= s - y; x++) { const X = Math.floor((a[0] + (u[0] * x + w[0] * y) / s - G0[0]) / CELL), Y = Math.floor((a[1] + (u[1] * x + w[1] * y) / s - G0[1]) / CELL), Z = Math.floor((a[2] + (u[2] * x + w[2] * y) / s - G0[2]) / CELL); if (X < 0 || Y < 0 || Z < 0 || X >= DIM[0] || Y >= DIM[1] || Z >= DIM[2]) continue; const o = X + DIM[0] * (Y + DIM[1] * Z); if (dark) shade[o] = Math.max(shade[o], dark); if (!k) continue; if (k === 255) { if (dens[o] !== 255) nor[o * 3] = nor[o * 3 + 1] = nor[o * 3 + 2] = 0; dens[o] = 255; } else { if (dens[o] === 255) continue; dens[o] = Math.min(200, Math.max(dens[o], k)); } const f = 1 / A * Math.min(1, A); for (let h = 0; h < 3; h++) { nor[o * 3 + h] += N[h] * f; alb[o * 3 + h] = c[h] * 255; } }
        }
      };
      const LEAF = [0.075, 0.046, 0.024], BARK = [0.075, 0.062, 0.05], STONE = [0.11, 0.105, 0.09], CROWN = [0.06, 0.036, 0.02], land = W.land, M = land.root.matrixWorld;
      // Earth is what lies widest and flattest; the rest of the built land is bark or stone.
      const flat = new Map(); for (const q of land.parts) if (!q.o.isInstancedMesh) { const a = q.o.geometry.attributes.normal; let up = 0; for (let i = 0; i < a.count; i += 7) up += a.getY(i) > 0.8 ? 1 : 0; const f = flat.get(q.o.material.id) ?? [0, 0]; f[0] += up; f[1] += a.count / 7; flat.set(q.o.material.id, f); }
      const said = [...flat].map(([id, f]) => [id, f[0] / f[1]]); for (const q of land.parts) if (!q.o.isInstancedMesh && !(q.side > 28 && q.z > -150)) { const f = flat.get(q.o.material.id); cut(q.o.geometry, q.o.matrixWorld, q.o.material.transparent ? 0 : 255, f[0] / f[1] > 0.3 ? LEAF : BARK, q.o.castShadow ? 255 : 0); }
      for (const [, o] of land.gates) if (o.visible) cut(o.geometry, o.matrixWorld, 60, BARK);
      const D = new (Object.getPrototypeOf(land.root).constructor)(), kinds = {};
      for (const b of land.beds.beds) { const s = b.sort, id = s.near; if (/^(fall|grass|sprout|fern|weed|rock|branch)/.test(id)) continue; const thin = s.face ? 70 : /^(thorn)/.test(id) ? 60 : 255; kinds[id] = b.list.length;
        b.list.forEach((p, i) => { if (Math.abs(p.x) > 60 || p.z < LO[2] - 18 || p.z > HI[2] + 18) return; const m = b.at[i].clone(); if (s.face) { D.position.set(p.x, p.y, p.z); D.rotation.set(0, Math.atan2(-p.x, 2 - p.z), 0); D.scale.setScalar(p.s); D.updateMatrix(); m.copy(D.matrix); } m.premultiply(M); cut((b.far ?? b.near).geometry, m, thin, BARK, s.shade ? 255 : 0); if (b.tops && !p.bare) cut(b.tops.geometry, m, 40, CROWN); if (b.roof && !p.bare) cut(b.roof.geometry, m, 0, CROWN, 60); }); }
      // The sky and the mountain alone, six ways, each picture made four by four smaller.
      const { dome, mount, cube } = W.life, hid = []; scene.traverse(o => { if ((o.isMesh || o.isSprite || o.isPoints || o.isLine) && o.visible && o !== dome && o !== mount) { o.visible = false; hid.push(o); } });
      cube.position.set(0, 6, 0); cube.updateMatrixWorld(true); cube.update(r, scene); const B = 256, S = B / 4, sky = new Float32Array(6 * S * S * 3), half = h => { const e = h >> 10 & 31, m = h & 1023; return (h & 32768 ? -1 : 1) * (e ? 2 ** (e - 15) * (1 + m / 1024) : m * 2 ** -24); };
      for (let f = 0; f < 6; f++) { const a = await r.readRenderTargetPixelsAsync(cube.renderTarget, 0, 0, B, B, 0, f), w = a.length / B; for (let y = 0; y < B; y++) for (let x = 0; x < B; x++) { const o = (f * S * S + (y >> 2) * S + (x >> 2)) * 3; for (let c = 0; c < 3; c++) sky[o + c] += (a instanceof Uint16Array ? half(a[y * w + x * 4 + c]) : a[y * w + x * 4 + c]) / 16; } }
      hid.forEach(o => { o.visible = true; });
      const pack = a => { let s = ''; const b = new Uint8Array(a.buffer); for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode(...b.subarray(i, i + 32768)); return btoa(s); };
      return { shade: pack(shade), dens: pack(dens), nor: pack(nor), alb: pack(alb), sky: pack(sky), S, said, kinds };
    }, { G0, DIM, CELL, LO, HI }); await close(); if (keep) writeFileSync(keep, JSON.stringify(raw));
  }
  const open = (s, K) => { const b = Buffer.from(s, 'base64'), o = new SharedArrayBuffer(b.length); new Uint8Array(o).set(b); return new K(o); }, dens = open(raw.dens, Uint8Array), shade = open(raw.shade, Uint8Array), nor = open(raw.nor, Float32Array), alb = open(raw.alb, Uint8Array), sky = open(raw.sky, Float32Array), S = raw.S; let full = 0, part = 0; for (const d of dens) d === 255 ? full++ : d && part++;
  console.log('cells', DIM.join(' x '), 'full', full, 'thin', part, JSON.stringify(raw.said), JSON.stringify(raw.kinds)); for (const e of [0.05, 0.4, 0.9]) console.log('sky, height', e, 'from the south round by the east:', [0, 1, 2, 3, 4, 5, 6, 7].map(i => { const a = i * Math.PI / 4, h = Math.sqrt(1 - e * e); return skyAt(sky, S, Math.sin(a) * h, e, Math.cos(a) * h).map(v => v.toFixed(2)).join('/'); }).join('  '));
  const all = N[0] * N[1] * N[2], buf = new SharedArrayBuffer(all * 28 * 4), rays = +opt('rays', 512), jobs = +opt('workers', cpus().length), t0 = Date.now(), size = Math.ceil(all / jobs / 6); let next = 0;
  await Promise.all(Array.from({ length: jobs }, async () => { while (next < all) { const from = next; next += size; await new Promise((ok, no) => { const w = new Worker(fileURLToPath(import.meta.url), { workerData: { dens, shade, nor, alb, sky, S, from, to: Math.min(all, from + size), rays, buf } }); w.once('message', ok); w.once('error', no); }); } }));
  // A point inside a trunk or under the earth knows nothing: it takes the light of its neighbours, or dark would leak out round every root.
  const out = new Float32Array(buf), idx = (i, j, k) => (i + N[0] * (j + N[1] * k)) * 28; let left = 1, blind = 0; for (let n = 0; n < all; n++) if (!out[n * 28 + 27]) blind++;
  for (let pass = 0; pass < 40 && left; pass++) { left = 0; const add = []; for (let k = 0; k < N[2]; k++) for (let j = 0; j < N[1]; j++) for (let i = 0; i < N[0]; i++) { const o = idx(i, j, k); if (out[o + 27]) continue; const sum = new Float32Array(27); let n = 0; for (const [a, b, c] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) { const x = i + a, y = j + b, z = k + c; if (x < 0 || y < 0 || z < 0 || x >= N[0] || y >= N[1] || z >= N[2]) continue; const q = idx(x, y, z); if (out[q + 27]) { n++; for (let e = 0; e < 27; e++) sum[e] += out[q + e]; } } if (n) add.push([o, sum.map(v => v / n)]); else left++; } for (const [o, s] of add) { out.set(s, o); out[o + 27] = 1; } }
  // Head: from, to, how many. Then for every point the nine numbers of each colour, as halves.
  const half = v => { if (!v) return 0; const s = v < 0 ? 32768 : 0, a = Math.min(65504, Math.abs(v)), e = Math.max(-14, Math.floor(Math.log2(a))); return a < 2 ** -14 ? s | Math.round(a * 2 ** 24) : s | (e + 15 << 10) + Math.round((a / 2 ** e - 1) * 1024); }, head = new Float32Array([...LO, ...HI, ...N, 0]), body = new Uint16Array(all * 27); for (let n = 0; n < all; n++) for (let c = 0; c < 27; c++) body[n * 27 + c] = half(out[n * 28 + c]);
  const file = opt('out', 'public/assets/places/wood/bounce.bin'); writeFileSync(file, Buffer.concat([Buffer.from(head.buffer), Buffer.from(body.buffer)])); console.log(all, 'points,', blind, 'of them inside something,', rays, 'rays each,', Math.round((Date.now() - t0) / 1000), 's', file);
  for (const y of [0, 1]) for (const z of [-190, -124, -30, -10, 0, 8]) console.log('height', (LO[1] + (y + 0.5) * (HI[1] - LO[1]) / N[1]).toFixed(1), 'z', z, [-20, -10, 0, 10, 20].map(x => { const o = idx(...[x, 0, z].map((v, a) => a === 1 ? y : Math.floor((v - LO[a]) / (HI[a] - LO[a]) * N[a]))); return [0, 1, 2].map(c => (out[o + c] * 0.886).toFixed(2)).join('/'); }).join('  '));
}
