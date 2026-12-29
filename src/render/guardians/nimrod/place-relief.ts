import { DataTexture, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping, RGBAFormat } from 'three/webgpu';

/** Low relief in the manner of the Processional Way: a striding lion, an archer drawing, a hunter with his spear, between bands of rosettes. One picture three times as wide as it is high.
 *  Every part of a figure is cut as a flat shape and then swelled from its outline, as a mason rounds it, so near limbs stand over far ones. Red and green: slope; blue: height; alpha: a figure stands here. */
const W = 1536, H = 512;
type Draw = (c: CanvasRenderingContext2D) => void;
const poly = (c: CanvasRenderingContext2D, p: number[], shut = true) => { // a smooth line through points
  const n = p.length / 2, at = (i: number) => shut ? [p[((i + n) % n) * 2], p[((i + n) % n) * 2 + 1]] : [p[Math.min(n - 1, Math.max(0, i)) * 2], p[Math.min(n - 1, Math.max(0, i)) * 2 + 1]];
  c.beginPath(); c.moveTo(p[0], p[1]); for (let i = 0; i < (shut ? n : n - 1); i++) { const a = at(i - 1), b = at(i), d = at(i + 1), e = at(i + 2); c.bezierCurveTo(b[0] + (d[0] - a[0]) / 6, b[1] + (d[1] - a[1]) / 6, d[0] - (e[0] - b[0]) / 6, d[1] - (e[1] - b[1]) / 6, d[0], d[1]); } if (shut) c.closePath();
};
const fill = (...p: number[]): Draw => c => { poly(c, p); c.fill(); }, line = (w: number, ...p: number[]): Draw => c => { c.lineWidth = w; poly(c, p, false); c.stroke(); };
/** [base height, height it swells by, pixels over which it swells, how to draw it]. Cuts have a negative swell. */
type Part = [number, number, number, Draw];

// The lion walks to the right in a field 768 by 512.
const LION: Part[] = [
  [0.1, 0.22, 16, line(17, 128, 232, 92, 250, 74, 300, 70, 352, 92, 384, 112, 376)], [0.12, 0.2, 14, fill(104, 366, 128, 372, 134, 396, 112, 408, 94, 392)],
  [0.08, 0.28, 24, fill(196, 270, 250, 282, 246, 330, 258, 372, 300, 404, 322, 424, 318, 436, 262, 436, 246, 418, 214, 372, 196, 330)], // far hind leg, forward
  [0.08, 0.28, 24, fill(470, 270, 530, 284, 520, 336, 494, 378, 470, 408, 482, 424, 474, 436, 424, 436, 428, 410, 452, 366, 464, 320)], // far fore leg, back
  [0.2, 0.52, 60, fill(120, 226, 170, 196, 250, 196, 340, 206, 420, 196, 500, 180, 560, 214, 566, 274, 530, 316, 450, 318, 360, 306, 270, 296, 206, 312, 150, 306, 118, 268)], // trunk
  [0.3, 0.42, 34, fill(120, 226, 176, 204, 222, 234, 226, 292, 190, 332, 160, 360, 146, 396, 176, 420, 172, 436, 112, 436, 104, 414, 118, 368, 122, 324, 108, 276)], // near hind leg
  [0.3, 0.42, 32, fill(486, 220, 552, 232, 572, 292, 566, 344, 584, 392, 624, 416, 628, 436, 566, 436, 544, 412, 524, 356, 500, 316, 478, 270)], // near fore leg, reaching
  [0.42, 0.46, 46, fill(452, 176, 500, 132, 562, 112, 612, 126, 622, 176, 600, 232, 588, 296, 546, 330, 506, 306, 474, 262, 450, 220)], // mane
  [0.62, 0.36, 26, fill(560, 126, 602, 112, 642, 124, 668, 146, 694, 158, 698, 178, 668, 184, 640, 182, 662, 200, 684, 210, 676, 226, 640, 228, 600, 214, 572, 182)], // head, roaring
  [0.7, 0.24, 9, fill(560, 108, 580, 94, 594, 110, 586, 130, 566, 130)],
  ...Array.from({ length: 33 }, (_, i): Part => { const r = i % 5, k = Math.floor(i / 5), x = 470 + r * 24 + (k % 2) * 11 - k * 1.5, y = 148 + k * 25 + r * 2; return [0.84 + k * 0.012, 0.24, 8, c => { c.beginPath(); c.moveTo(x - 8, y - 10); c.quadraticCurveTo(x + 14, y - 8, x + 9, y + 9); c.quadraticCurveTo(x + 2, y + 17, x - 3, y + 14); c.quadraticCurveTo(x + 2, y, x - 8, y - 10); c.fill(); }]; }), // locks
  [0, -0.3, 5, line(6, 640, 183, 664, 192, 688, 194)], [0, -0.3, 4, line(5, 622, 146, 634, 142, 644, 148)], [0, -0.16, 5, line(6, 196, 218, 226, 252, 214, 300)], [0, -0.16, 5, line(6, 300, 222, 306, 262, 290, 290)], [0, -0.14, 5, line(5, 340, 226, 346, 262, 334, 292)], [0, -0.14, 5, line(5, 380, 224, 388, 262, 376, 294)], [0, -0.16, 5, line(5, 560, 330, 556, 356, 570, 384)], [0, -0.16, 5, line(5, 138, 330, 146, 356, 134, 384)],
  ...[596, 610, 146, 158, 288, 302, 446, 458].map((x): Part => [0, -0.22, 3, line(4, x, 422, x + 4, 436)]),
];
// A bearded man in a fringed robe, 384 by 512, striding right. `bow` or a spear.
const man = (bow: boolean): Part[] => [
  [0.08, 0.3, 18, fill(150, 330, 196, 336, 176, 392, 142, 430, 118, 440, 96, 438, 100, 424, 126, 404, 140, 372)], [0.14, 0.36, 18, fill(196, 330, 240, 334, 256, 384, 262, 420, 296, 430, 296, 442, 236, 442, 232, 414, 212, 376)],
  ...(bow ? [[0.1, 0.24, 7, line(11, 300, 66, 330, 108, 340, 170, 330, 236, 300, 280)], [0.1, 0.1, 3, line(4, 300, 66, 214, 172, 300, 280)], [0.3, 0.2, 4, line(7, 214, 172, 372, 172)], [0.3, 0.2, 5, fill(356, 160, 380, 172, 356, 184)]] : [[0.12, 0.24, 6, line(10, 60, 268, 368, 128)], [0.2, 0.3, 8, fill(330, 134, 374, 112, 376, 128, 344, 154)]]) as Part[],
  [0.2, 0.44, 40, fill(158, 142, 226, 138, 244, 176, 230, 238, 246, 300, 262, 352, 196, 366, 132, 356, 146, 296, 158, 236, 146, 184)], // robe
  [0.34, 0.34, 15, bow ? fill(206, 146, 232, 152, 300, 164, 318, 160, 320, 184, 296, 186, 226, 182, 204, 172) : fill(200, 148, 230, 156, 268, 186, 296, 158, 312, 166, 282, 210, 262, 210, 208, 180)], // fore arm
  [0.44, 0.36, 15, bow ? fill(164, 148, 190, 154, 184, 172, 156, 186, 208, 166, 220, 176, 156, 206, 130, 196, 140, 164) : fill(164, 148, 188, 156, 168, 196, 136, 226, 148, 240, 128, 250, 108, 230, 142, 186)], // string arm
  [0.4, 0.44, 24, fill(176, 74, 212, 66, 232, 86, 244, 104, 232, 112, 236, 132, 226, 162, 200, 164, 184, 138, 170, 118)], [0.6, 0.3, 11, fill(166, 78, 178, 50, 196, 24, 210, 52, 232, 78, 200, 84)], // head and beard, tall cap
  ...Array.from({ length: 9 }, (_, i): Part => [0.62, 0.24, 6, c => { c.beginPath(); c.arc(204 + (i % 3) * 11, 120 + Math.floor(i / 3) * 13, 6, 0, 7); c.fill(); }]), ...Array.from({ length: 5 }, (_, i): Part => [0.6, 0.24, 6, c => { c.beginPath(); c.arc(170 + (i % 2) * 5, 92 + i * 12, 7, 0, 7); c.fill(); }]),
  [0, -0.3, 5, line(6, 150, 236, 192, 244, 232, 236)], [0, -0.3, 5, line(6, 150, 248, 192, 256, 234, 248)], [0, -0.26, 5, line(6, 138, 336, 196, 346, 256, 334)], ...Array.from({ length: 9 }, (_, i): Part => [0, -0.22, 3, line(4, 142 + i * 13.5, 342, 140 + i * 14, 358)]), [0, -0.18, 4, line(5, 172, 156, 206, 200, 228, 234)], [0, -0.18, 4, line(5, 178, 262, 168, 330)], [0, -0.18, 4, line(5, 212, 262, 222, 330)], [0, -0.3, 3, line(4, 216, 92, 228, 92)],
];

let made: DataTexture | null = null;
export function relief(): DataTexture {
  if (made) return made; const h = new Float32Array(W * H), fig = new Uint8Array(W * H), cv = document.createElement('canvas'), c = cv.getContext('2d', { willReadFrequently: true })!; cv.width = 768; cv.height = H; c.fillStyle = c.strokeStyle = '#fff'; c.lineCap = c.lineJoin = 'round';
  const lay = (parts: Part[], x0: number, w: number) => {
    const d = new Float32Array(w * H); for (const [base, swell, r, draw] of parts) {
      c.clearRect(0, 0, 768, H); draw(c); const px = c.getImageData(0, 0, w, H).data; for (let i = 0; i < d.length; i++) d[i] = px[i * 4 + 3] > 127 ? 1e4 : 0;
      for (let y = 1; y < H - 1; y++) for (let x = 1; x < w - 1; x++) { const i = y * w + x; if (d[i]) d[i] = Math.min(d[i], d[i - 1] + 1, d[i - w] + 1, d[i - w - 1] + 1.414, d[i - w + 1] + 1.414); }
      for (let y = H - 2; y > 0; y--) for (let x = w - 2; x > 0; x--) { const i = y * w + x; if (d[i]) d[i] = Math.min(d[i], d[i + 1] + 1, d[i + w] + 1, d[i + w + 1] + 1.414, d[i + w - 1] + 1.414); }
      for (let y = 0; y < H; y++) for (let x = 0; x < w; x++) { const q = d[y * w + x]; if (!q || q > 9e3) continue; const u = Math.min(1, q / r), k = Math.sqrt(u * (2 - u)), i = y * W + x0 + x; if (swell < 0) { if (h[i] > 0) h[i] += swell * k * 0.6; } else { h[i] = Math.max(h[i], base * Math.min(1, q / 3) + swell * k); fig[i] = 1; } }
    }
  };
  lay(LION, 0, 768); lay(man(true), 768, 384); lay(man(false), 1152, 384);
  // Bands above and below: a fillet and rosettes.
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const b = y < 34 ? y : y > H - 48 ? H - 1 - y : -1; if (b < 0) continue; const i = y * W + x, s = 48, u = (x % s) - s / 2, v = b - 18, r = Math.hypot(u, v), a = Math.atan2(v, u), ros = r < 4 ? 0.5 : r < 14 ? 0.38 * Math.abs(Math.cos(a * 4)) ** 0.6 + 0.05 : r > 15 && r < 17 ? 0.3 : 0; if (!fig[i] || y < 34) h[i] = b < 3 || b > 31 ? 0.4 : ros; if (!fig[i]) fig[i] = 0; }
  const f = new Float32Array(h); for (let n = 0; n < 2; n++) { for (let y = 1; y < H - 1; y++) for (let x = 0; x < W; x++) { const i = y * W + x, l = y * W + (x + W - 1) % W, r = y * W + (x + 1) % W; f[i] = (h[i] * 2 + h[l] + h[r] + h[i - W] + h[i + W]) / 6; } h.set(f); }
  const out = new Uint8Array(W * H * 4), at = (x: number, y: number) => h[Math.min(H - 1, Math.max(0, y)) * W + (x + W) % W], e = (q: number) => Math.max(0, Math.min(255, 127.5 + q * 640));
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = ((H - 1 - y) * W + x) * 4; out[i] = e(at(x + 1, y) - at(x - 1, y)); out[i + 1] = e(at(x, y - 1) - at(x, y + 1)); out[i + 2] = Math.max(0, Math.min(255, h[y * W + x] * 255)); out[i + 3] = fig[y * W + x] * 255; }
  const t = made = new DataTexture(out, W, H, RGBAFormat); t.wrapS = t.wrapT = RepeatWrapping; t.magFilter = LinearFilter; t.minFilter = LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t;
}
