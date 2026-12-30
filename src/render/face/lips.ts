/** How a mouth moves for each recorded line, made from the recording itself by tools/voice/lips.py: thirty pictures a second, a byte for each of LIPS. One file holds a canto. */
import { LIPS } from './controls.ts';

const FPS = 30, N = LIPS.length, packs = new Map<string, Promise<void>>(), lines = new Map<string, Uint8Array>();
/** Asks for the canto a line belongs to. Safe to call again. Without the file he speaks with a shut mouth, as before. */
export function fetchLips(key: string): Promise<void> {
  const canto = key.split('.')[0]!; let p = packs.get(canto); if (typeof document === 'undefined') return Promise.resolve();
  if (!p) packs.set(canto, p = fetch(new URL(`assets/face/lips/${canto}.bin`, new URL(import.meta.env.BASE_URL, document.baseURI)).href).then(r => { if (!r.ok) throw new Error(`${r.status}`); return r.arrayBuffer(); }).then(open).catch(e => { console.warn('No lips for canto', canto, e); }));
  return p;
}
/** Four bytes say how long the table is; then the table (where each line starts, how many bytes it has); then the lines. */
export function open(a: ArrayBuffer) { const n = new DataView(a).getUint32(0, true), at = JSON.parse(new TextDecoder().decode(new Uint8Array(a, 4, n))) as Record<string, [number, number]>; for (const [k, [from, len]] of Object.entries(at)) lines.set(k, new Uint8Array(a, 4 + n + from, len)); }
export const has = (key: string) => lines.has(key);
const out = new Float32Array(N);
/** The mouth `t` seconds into a line, or null before it, after it, or when nobody recorded it. The same array every time. */
export function lipsAt(key: string, t: number): Float32Array | null {
  const d = lines.get(key); if (!d) return null; const f = t * FPS, last = d.length / N - 1; if (f < 0 || f > last) return null;
  const i = Math.min(last - 1, Math.floor(f)), k = f - i; if (i < 0) return null; for (let c = 0; c < N; c++) out[c] = (d[i * N + c]! * (1 - k) + d[(i + 1) * N + c]! * k) / 255; return out;
}
