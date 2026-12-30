import { BufferAttribute, Group, Vector3 } from 'three/webgpu';
import type { Nimrod } from '../../../sim/guardians/nimrod.ts';
import type { Sim } from '../../../sim/sim.ts';
import { rng } from '../../../sim/math.ts';
import { BRICK, burnt, CORE, GLAZE, ICE, Mason, put, STONE, T, turn, wob, type Q } from './place-stuff.ts';
const { attribute, vec3 } = T, ROW = 0.33;

/** What is left of a wall of the city, built round the plain box that stops Dante: `w` along x, `d` through, `h` high. Every face stands a hand's breadth outside the box, so nothing of it is seen. */
function ruin(M: Mason, w: number, d: number, h: number, seed: number) {
  const r = rng(seed), low = h < 2, rows = Math.ceil(h / ROW), more = low ? 1 : 9, s0 = seed * 3.7;
  // How high it still stands here: torn to the top of the box at its lowest, a tooth of masonry at its highest.
  const crest = (x: number, z: number) => low ? h + 0.3 * wob(x * 0.7 + s0, 1, z * 0.7) : h + 2.7 * Math.max(0, (seed % 2 ? x : -x) / w + 0.42 + z / d * 0.3) ** 1.6 + wob(x * 1.9, s0, z * 1.9) * 0.4;
  M.box(-w / 2 - 0.03, w / 2 + 0.03, -0.3, h + 0.02, -d / 2 - 0.03, d / 2 + 0.03, { mat: CORE, bevel: 0, worn: 0, step: 9 });
  M.end(0.3);
  for (let k = 0; k < 4; k++) {
    const L = k % 2 ? d : w, D = (k % 2 ? w : d) / 2, long = L >= (k % 2 ? w : d), a = k * Math.PI / 2, c = Math.cos(a), s = Math.sin(a), at = (x: number, z: number) => crest(x * c + z * s, -x * s + z * c);
    const stands = new Uint8Array(400).fill(1), cell = (q: number) => Math.round((q + L / 2 + 1) * 6); // what each brick over the top has to rest on
    M.yawed(a, 0, 0, () => {
      for (let j = -1; j < rows + more; j++) {
        const y = j * ROW, base = j < 1, half = L / 2 + (base ? 0.26 : 0.1); const next = new Uint8Array(400); let x = -half; while (x < half - 0.05) {
          const b = Math.min(half, x + 0.43 * (1 + Math.floor(r() * 3)) * (low ? 1.5 : 1) * (base ? 1.5 : 1)), m = (x + b) / 2, over = y > h - 0.1, hurt = wob(m * 0.9 + s0 + k * 9, y * 0.8, 4), corner = L / 2 - Math.abs(m) < 0.5 ? 0.25 : 0, gone = over ? y + ROW * 0.5 > at(m, D) : !base && (hurt + corner * (y / h) > 0.5 || r() < 0.05), e = b >= half - 0.5 && b < half ? half : b;
          let rest = 0, need = 0; for (let q = cell(x); q < cell(e); q++) { need++; rest += stands[q]; }
          if (!gone && (!over || rest > need * 0.65)) { next.fill(1, cell(x), cell(e)); const band = !low && long && k % 2 === 0 && y > 0.2 && y < 2.4 || low && k % 2 === 0 && y > 0.2, glazed = band && hurt < 0.22, out = base ? 0.24 + r() * 0.08 : 0.1 + r() * (glazed ? 0.025 : 0.07) - Math.max(0, hurt) * 0.06 + (low || base ? 0 : (L / 2 - Math.abs(m) < 0.55 ? 0.17 : 0) + (j === 8 || j === rows - 2 ? 0.16 : 0) + (r() < 0.12 ? 0.1 : 0)), shade = low || base || out > 0.2 ? 1 : 0.62; M.box(x + 0.008, e - 0.008, y + 0.006, y + ROW - 0.006, over ? D - 0.5 - r() * 0.3 : D - 0.06, D + out, { mat: base || !low && j === 8 || !low && j === rows - 2 ? STONE : glazed ? GLAZE : BRICK, side: base ? STONE : BRICK, bevel: low || y > 3 ? 0 : glazed ? 0.02 : 0.05, worn: glazed ? 0.006 : 0.03, step: 9, back: over, ao: shade }); M.end(0.3); }
          x = e;
        }
        if (y > h - 0.45) stands.set(next);
      }
    });
  }
  // The heart of the wall heaves up between its faces; what fell lies at its foot.
  const n = Math.max(2, Math.round(w / 1.6)); for (let i = 0; i < n; i++) { const x = -w / 2 + (i + 0.5) * w / n, t = low ? h + 0.16 : Math.max(h + 0.2, crest(x, 0) - 0.25); M.lump(x - w / n * 0.62, x + w / n * 0.62, h - 0.4, t, -d * 0.42, d * 0.42, CORE, 0.3, 2); M.end(0.3); }
  const f = low ? 16 : 13; for (let i = 0; i < f; i++) { const sx = r() < 0.5 ? -1 : 1, onX = r() < w / (w + d), g = 0.1 + r() * 0.16, x = onX ? (r() - 0.5) * w : sx * (w / 2 + 0.3 + r() * 0.35), z = onX ? sx * (d / 2 + 0.3 + r() * 0.35) : (r() - 0.5) * d; M.yawed(r() * 3, x, z, () => M.box(x - g * 1.6, x + g * 1.6, -0.03, g * 1.2, z - g, z + g, { mat: r() < 0.25 ? GLAZE : r() < 0.5 ? STONE : BRICK, bevel: 0.05, worn: 0.05, step: 9, back: false })); M.end(0.3); }
  for (let i = 0; i < n + 2; i++) { const sz = i % 2 ? 1 : -1, x = (r() - 0.5) * w; M.lump(x - 0.8, x + 0.8, -0.25, 0.16 + r() * 0.16, sz * (d / 2 + 0.22) - 0.45, sz * (d / 2 + 0.22) + 0.45, CORE, 0.25, 2); M.end(0.3); } // drifts
}
/** The wall of the well itself where it still stands: great blocks between buttresses, corbelled out over a man's head, broken along the top and hung with ice. `inner` is the face the court sees. */
function cliff(M: Mason, w: number, d: number, h: number, floor: number, inner: number, seed: number) {
  const r = rng(seed), H = 1.32, long = w > 40, top = (u: number) => h + 0.4 + 6.5 * Math.max(0, wob(u * 0.17 + seed, 3, 5) + 0.25) + wob(u * 0.7, seed, 2) * 1.2; M.box(-w / 2 - 0.02, w / 2 + 0.02, floor - 22, h + 0.02, -d / 2 - 0.02, d / 2 + 0.02, { mat: CORE, bevel: 0, worn: 0, step: 9 }); M.end(0.3);
  for (const k of long ? [inner] : [inner, 1]) { const L = k % 2 ? d : w, D = (k % 2 ? w : d) / 2, a = k * Math.PI / 2, at = (x: number) => k % 2 ? top((k === 1 ? 1 : -1) * w / 2) : top(inner ? -x : x), lo = k === 1 ? -15 : 0; M.yawed(a, 0, 0, () => {
    for (let j = lo; j < 17; j++) { const y = floor + j * H; let x = -L / 2 - 0.2; while (x < L / 2) { let b = x + (long ? 3.2 + r() * 2.6 : 1.5 + r() * 2); if (b > L / 2 - 0.9) b = L / 2 + 0.2; const m = (x + b) / 2, over = y > h - 0.2, rib = Math.abs(((m + 60) % 6.5) - 3.25) < 1.15, high = j > 2, corbel = j === 3 || j === 8; if (long && Math.abs(m) > 32 && y < h - 2 || over ? y + H * 0.5 > at(m) || !over : high && r() < 0.07) { x = b; continue; } const out = (high || j < -1 ? (rib ? 1.15 : 0.22) + (corbel ? 0.4 : 0) : rib ? 0.3 : 0.12) + r() * 0.12; M.box(x + 0.015, b - 0.015, y + 0.01, y + H - 0.01, over ? D - 2.2 : D - 0.1, D + out, { mat: corbel || j < 1 ? STONE : BRICK, side: corbel ? STONE : BRICK, bevel: 0, worn: 0.09, step: 9, back: over, ao: rib || corbel ? 1 : 0.7 }); M.end(0.3); x = b; } }
    // Ice hanging from the corbels, in clusters.
    for (let i = 0; i < L * (long ? 0.5 : 0.8); i++) { const x = (r() - 0.5) * L, y = floor + (r() < 0.5 ? 4 : 9) * H - H, l = 0.7 + 2.2 * Math.max(0, wob(x * 0.6, seed, k)) + r() * 0.5, q = 0.1 + l * 0.09, z = D + 0.55 + r() * 0.5; for (let e = 0; e < 5; e++) { const p = e / 5 * 6.2832, o = (e + 1) / 5 * 6.2832; M.tri(new Vector3(x + Math.cos(p) * q, y, z + Math.sin(p) * q), new Vector3(x + Math.cos(o) * q, y, z + Math.sin(o) * q), new Vector3(x, y - l, z), ICE, [1, 1, 1], [0, 0, 0], new Vector3(Math.cos((p + o) / 2), 0.1, Math.sin((p + o) / 2)).normalize()); } M.end(0.3); }
  }); }
  for (let i = 0; i < 7; i++) { const x = -w / 2 + (i + 0.5) * w / 7; M.lump(x - w / 11, x + w / 11, h - 1, Math.max(h + 0.5, top(x) - 1.6), -d * 0.46, d * 0.4, CORE, 0.35, 2); M.end(0.3); }
}
/** The broken walls that stand on the court and along its sides, whatever the level has put there: one mesh for them all. */
export class Walls {
  root = new Group();
  constructor(g: Nimrod, sim: Sim) {
    const M = new Mason(71), iA: number[] = [], iB: number[] = []; let n = 0;
    for (const s of sim.level.solids) {
      if (s.off || s.lie) continue; const p = g.mine(s.c), h = s.h.y * 2, great = s.skin === 'none' && h > 30; if (great ? Math.abs(p.x) > 45 : s.skin !== 'masonry' || Math.abs(p.x) > 33 || p.z < 20 || p.z > 52 || h > 9) continue;
      const side = s.h.z > s.h.x, from = M.p.length / 3; (great ? cliff(M, 2 * (side ? s.h.z : s.h.x), 2 * (side ? s.h.x : s.h.z), h, s.h.y - p.y, side && p.x < 0 ? 0 : 2, 40 + n) : ruin(M, 2 * (side ? s.h.z : s.h.x), 2 * (side ? s.h.x : s.h.z), h, 5 + n * 3));
      for (let i = from; i < M.p.length / 3; i++) { iA.push(p.x, p.y - s.h.y, p.z, s.yaw - g.spec.yaw + (side ? Math.PI / 2 : 0)); iB.push(((n * 5 + 1) % 16) / 16); } n++;
    }
    if (!n) return; const geo = M.geometry(); geo.setAttribute('iA', new BufferAttribute(new Float32Array(iA), 4)); geo.setAttribute('iB', new BufferAttribute(new Float32Array(iB), 1));
    const mat = burnt(() => { const A = attribute('iA', 'vec4'), pos = attribute('position', 'vec3'), up = vec3(0, 1, 0), f = (v: Q) => turn(v, up, A.w); return { pos: f(pos).add(A.xyz), X: f(vec3(1, 0, 0)), Y: up, P: pos, seed: attribute('iB', 'float'), edge: attribute('aMt', 'vec3').z.mul(0.4) }; }, { name: 'walls', snow: true, thin: true });
    this.root.add(put(geo, mat, false));
  }
}
