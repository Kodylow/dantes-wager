import { BufferAttribute, BufferGeometry } from 'three/webgpu';
/** A stroke alphabet after Roman capitals, so the inscription is real stone and needs no font. Units: cap height 1.
 *  Each stroke is a polyline; `A:` is an arc cx,cy,rx,ry,from,to in degrees. A trailing `t` marks a thin stroke. */
const G: Record<string, [number, string[]]> = {
  A: [0.86, ['0,0 .43,1t', '.43,1 .86,0', '.17,.36 .7,.36t']], B: [0.62, ['.08,0 .08,1', 'A:.08,.76,.38,.24,90,-90', 'A:.08,.27,.5,.27,90,-90']],
  C: [0.84, ['A:.48,.5,.46,.5,52,308']], D: [0.84, ['.08,0 .08,1', 'A:.08,.5,.72,.5,90,-90']], E: [0.58, ['.08,0 .08,1', '.08,1 .54,1t', '.08,.52 .46,.52t', '.08,0 .56,0t']],
  F: [0.54, ['.08,0 .08,1', '.08,1 .54,1t', '.08,.52 .44,.52t']], G: [0.88, ['A:.48,.5,.46,.5,52,300', '.8,.06 .8,.42']], H: [0.82, ['.08,0 .08,1', '.74,0 .74,1', '.08,.52 .74,.52t']],
  I: [0.2, ['.1,0 .1,1']], J: [0.34, ['.24,1 .24,.02 .02,-.18']], K: [0.72, ['.08,0 .08,1', '.08,.46 .62,1t', '.24,.6 .74,0']], L: [0.56, ['.08,0 .08,1', '.08,0 .56,0t']],
  M: [0.98, ['.06,0 .14,1t', '.14,1 .49,.06', '.49,.06 .84,1t', '.84,1 .92,0']], N: [0.84, ['.08,0 .08,1t', '.08,1 .76,0', '.76,0 .76,1t']], O: [0.98, ['A:.49,.5,.47,.5,0,360']],
  P: [0.6, ['.08,0 .08,1', 'A:.08,.74,.46,.26,90,-90']], Q: [0.98, ['A:.49,.5,.47,.5,0,360', '.5,.08 1,-.2']], R: [0.7, ['.08,0 .08,1', 'A:.08,.75,.44,.25,90,-90', '.3,.5 .72,0']],
  S: [0.56, ['A:.29,.76,.22,.24,40,250', 'A:.28,.26,.25,.26,70,-140']], T: [0.74, ['.37,0 .37,1', '0,1 .74,1t']], U: [0.8, ['.08,1 .08,.32', 'A:.4,.32,.32,.32,180,360', '.72,.32 .72,1t']],
  V: [0.8, ['0,1 .4,0', '.4,0 .8,1t']], W: [1.14, ['0,1 .3,0', '.3,0 .57,1t', '.57,1 .84,0', '.84,0 1.14,1t']], Y: [0.76, ['0,1 .38,.48', '.38,.48 .76,1t', '.38,.48 .38,0']],
  ',': [0.2, ['.12,.06 .02,-.16t']], '.': [0.2, ['.06,.03 .14,.03']], ';': [0.2, ['.12,.06 .02,-.16t', '.06,.5 .14,.5']], '!': [0.22, ['.11,.3 .11,1', '.07,.03 .15,.03']], ' ': [0.36, []],
};
const strokes = (c: string): { p: [number, number][]; w: number }[] => (G[c] ?? G[' '])[1].map(s => {
  if (s.startsWith('A:')) { const [cx, cy, rx, ry, a, b] = s.slice(2).split(',').map(Number), n = Math.ceil(Math.abs(b - a) / 24); return { p: Array.from({ length: n + 1 }, (_, i) => { const t = (a + (b - a) * i / n) * Math.PI / 180; return [cx + Math.cos(t) * rx, cy + Math.sin(t) * ry] as [number, number]; }), w: 1 }; }
  const thin = s.endsWith('t'); return { p: (thin ? s.slice(0, -1) : s).split(' ').map(q => q.split(',').map(Number) as [number, number]), w: thin ? 0.62 : 1 };
});
export const width = (t: string) => [...t.toUpperCase()].reduce((a, c) => a + (G[c] ?? G[' '])[0] + 0.17, -0.17);
/** One line of text centred on x = 0, baseline y = 0, standing proud of z = 0 as a chisel ridge `depth` high; `flat` gives only the outline behind it. */
export function carve(text: string, cap: number, half: number, depth: number, flat = false): BufferGeometry {
  const v: number[] = []; let x = -width(text) / 2;
  const quad = (a: number[], b: number[], c: number[], d: number[]) => v.push(...a, ...b, ...c, ...a, ...c, ...d);
  for (const c of text.toUpperCase()) {
    for (const s of strokes(c)) for (let i = 0; i < s.p.length - 1; i++) {
      const [ax, ay] = s.p[i], [bx, by] = s.p[i + 1], l = Math.hypot(bx - ax, by - ay) || 1, tx = (bx - ax) / l, ty = (by - ay) / l, w = half * (flat ? Math.max(0.8, s.w) + 0.75 : s.w);
      // Ends flare a little, as a chisel leaves them.
      const P = (px: number, py: number, k: number, e: number, z: number) => [(x + px + tx * e - ty * k) * cap, (py + ty * e + tx * k) * cap, z], e0 = i ? half * 0.3 : half * 0.6, e1 = i < s.p.length - 2 ? half * 0.3 : half * 0.6, f0 = i ? w : w * 1.45, f1 = i < s.p.length - 2 ? w : w * 1.45;
      const a1 = P(ax, ay, f0, -e0, 0), a2 = P(ax, ay, -f0, -e0, 0), b1 = P(bx, by, f1, e1, 0), b2 = P(bx, by, -f1, e1, 0);
      if (flat) { quad(a2, b2, b1, a1); continue; }
      const m0 = P(ax, ay, 0, i ? 0 : half * 0.5, depth), m1 = P(bx, by, 0, i < s.p.length - 2 ? 0 : -half * 0.5, depth);
      quad(a2, b2, m1, m0); quad(m0, m1, b1, a1); v.push(...a1, ...a2, ...m0, ...b2, ...b1, ...m1);
    }
    x += (G[c] ?? G[' '])[0] + 0.17;
  }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(v), 3)); g.computeVertexNormals(); return g;
}
