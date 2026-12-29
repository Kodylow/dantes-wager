/** The night sky at the end: a few thousand stars and a pale river of them. The same sky every time. */
export function stars(canvas: HTMLCanvasElement, still: boolean): () => void {
  const c = canvas.getContext('2d')!; let s = 1300, id = 0, live = true, sky: HTMLCanvasElement | null = null, k = 1; const r = () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const tint = ['255,250,240', '214,226,255', '255,232,200', '235,240,255'], big = Array.from({ length: 34 }, () => ({ x: r(), y: r(), m: 0.45 + r() ** 3 * 1.1, c: tint[Math.floor(r() * 4)], p: r() * 6.28, v: 0.5 + r() * 0.9 }));
  const dust = Array.from({ length: 3600 }, (_, i) => { const u = r(), near = i % 3 ? (r() + r() + r() - 1.5) * 0.34 : r() * 2 - 1; return { x: u, y: i % 3 ? 0.86 - u * 0.72 + near : r(), m: 0.25 + r() ** 5 * 1.25, a: 0.18 + r() * 0.6, c: tint[Math.floor(r() * 4)] }; });
  const size = () => {
    k = Math.min(2, devicePixelRatio); const w = canvas.width = Math.max(1, innerWidth * k), h = canvas.height = Math.max(1, innerHeight * k); sky = document.createElement('canvas'); sky.width = w; sky.height = h; const g = sky.getContext('2d')!;
    const b = g.createLinearGradient(0, 0, 0, h); b.addColorStop(0, '#03050c'); b.addColorStop(0.65, '#081022'); b.addColorStop(1, '#152038'); g.fillStyle = b; g.fillRect(0, 0, w, h);
    g.globalCompositeOperation = 'lighter'; for (let i = 0; i < 26; i++) { const u = i / 25, x = u * w, y = (0.86 - u * 0.72 + Math.sin(i * 2.1) * 0.03) * h, R = (0.13 + 0.05 * Math.sin(i * 1.7)) * Math.max(w, h), q = g.createRadialGradient(x, y, 0, x, y, R); q.addColorStop(0, 'rgba(120,136,180,.05)'); q.addColorStop(1, 'rgba(120,136,180,0)'); g.fillStyle = q; g.fillRect(0, 0, w, h); }
    for (const d of dust) { g.fillStyle = `rgba(${d.c},${d.a})`; g.beginPath(); g.arc(d.x * w, d.y * h, d.m * k * 0.8, 0, 6.29); g.fill(); } if (still) draw(0);
  };
  const draw = (t: number) => {
    const w = canvas.width, h = canvas.height; c.globalCompositeOperation = 'source-over'; c.drawImage(sky!, 0, 0); c.globalCompositeOperation = 'lighter';
    for (const b of big) { const a = still ? 0.8 : 0.72 + 0.28 * Math.sin(t / 1000 * b.v + b.p), x = b.x * w, y = b.y * h, R = b.m * k * 8, q = c.createRadialGradient(x, y, 0, x, y, R); q.addColorStop(0, `rgba(${b.c},${a})`); q.addColorStop(0.16, `rgba(${b.c},${a * 0.32})`); q.addColorStop(1, `rgba(${b.c},0)`); c.fillStyle = q; c.fillRect(x - R, y - R, R * 2, R * 2); if (b.m > 0.85) { c.fillStyle = `rgba(${b.c},${a * 0.7})`; const L = R * 1.7, n = k * 0.6; for (const [dx, dy] of [[L, n], [n, L]]) { c.beginPath(); c.moveTo(x - dx, y); c.lineTo(x, y - dy); c.lineTo(x + dx, y); c.lineTo(x, y + dy); c.fill(); } } }
  };
  const loop = (t: number) => { if (!live) return; draw(t); id = requestAnimationFrame(loop); }; size(); addEventListener('resize', size); if (!still) id = requestAnimationFrame(loop);
  return () => { live = false; cancelAnimationFrame(id); removeEventListener('resize', size); };
}
