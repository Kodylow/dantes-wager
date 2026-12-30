/** Sparks going up in front of the title. One small canvas, a few dozen strokes. */
interface Spark { x: number; y: number; vy: number; s: number; p: number; r: number; life: number; age: number }
export class Embers {
  readonly root = document.createElement('canvas'); private g = this.root.getContext('2d')!; private l: Spark[] = []; private t = 0; private w = 0; private hgt = 0; private seed = 7; private n: number;
  constructor(n = 46) { this.n = n; this.root.className = 'embers'; this.root.setAttribute('aria-hidden', 'true'); }
  private rnd() { this.seed = (this.seed * 16807) % 2147483647; return this.seed / 2147483647; }
  private born(first: boolean): Spark { const near = this.rnd() ** 3; return { x: this.rnd(), y: first ? this.rnd() : 1.04, vy: 0.035 + 0.1 * this.rnd() + near * 0.12, s: 0.3 + this.rnd(), p: this.rnd() * 6.28, r: 0.7 + near * 2.6, life: 5 + this.rnd() * 7, age: first ? this.rnd() * 5 : 0 }; }
  update(dt: number) {
    const c = this.root, w = c.clientWidth, H = c.clientHeight; if (!w) return; if (w !== this.w || H !== this.hgt) { this.w = c.width = w; this.hgt = c.height = H; } this.t += dt; while (this.l.length < this.n) this.l.push(this.born(this.t < 0.2));
    const g = this.g; g.clearRect(0, 0, w, H); g.globalCompositeOperation = 'lighter'; g.lineCap = 'round';
    this.l.forEach((q, i) => {
      q.age += dt; q.y -= q.vy * dt; const gust = Math.sin(this.t * 0.7 + q.y * 5) * 0.03 + Math.sin(this.t * 1.9 * q.s + q.p) * 0.018; q.x += (0.012 + gust) * dt; if (q.age > q.life || q.y < -0.05) { this.l[i] = this.born(false); return; }
      const u = q.age / q.life, a = Math.min(1, q.age * 1.5) * (1 - u) ** 0.7 * (0.65 + 0.35 * Math.sin(this.t * 9 * q.s + q.p)); g.strokeStyle = `rgba(255,${Math.round(190 - 110 * u)},${Math.round(90 - 70 * u)},${(a * 0.9).toFixed(3)})`; g.lineWidth = q.r; const x = q.x * w, y = q.y * H; g.beginPath(); g.moveTo(x, y); g.lineTo(x - gust * 120, y + q.r * 2.4); g.stroke();
    });
  }
}
