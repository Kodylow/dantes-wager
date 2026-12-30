import { describe, expect, it } from 'vitest';
import { Quaternion, Vector3 } from 'three/webgpu';
import { Aloft, type Air } from './aloft.ts';
import { P } from './skel.ts';
import { Skel } from './skel.ts';

const AIR: Air = { x: 0, y: 0, z: -11, lean: 0, tuck: false, fling: 0, stoop: false, floor: 99 }, UP = new Vector3(0, 1, 0);
const fly = (A: Aloft, secs: number, f: (t: number) => Partial<Air>, each?: (o: Float32Array) => void) => { const k = new Skel(), o = new Float32Array(P.N); for (let i = 0; i < secs * 60; i++) { A.step(k, o, { ...AIR, ...f(i / 60) }, 1 / 60); each?.(o); } return o; };
const head = (A: Aloft) => UP.clone().applyQuaternion(A.q);
describe('a man with nothing under him', () => {
  it('lies along the wind, head first and a little raised', () => { const A = new Aloft(); fly(A, 2, () => ({})); const h = head(A); expect(h.z).toBeLessThan(-0.9); expect(h.y).toBeGreaterThan(0.05); expect(Math.abs(h.x)).toBeLessThan(0.05); });
  it('follows it up and down', () => { const up = new Aloft(), down = new Aloft(); fly(up, 2, () => ({ y: 8 })); fly(down, 2, () => ({ y: -8 })); expect(head(up).y).toBeGreaterThan(0.6); expect(head(down).y).toBeLessThan(-0.35); });
  it('rolls into a turn, and to the side he leans', () => { for (const lean of [-1, 1]) { const A = new Aloft(); fly(A, 1, () => ({ lean })); const back = new Vector3(0, 0, 1).applyQuaternion(A.q); expect(Math.sign(back.x)).toBe(lean); expect(Math.abs(back.x)).toBeGreaterThan(0.5); } });
  it('goes over once and comes out as he went in', () => { const A = new Aloft(), B = new Aloft(); fly(A, 1, () => ({})); fly(B, 1, () => ({})); A.spin(1); let far = 0; fly(A, 1.6, () => ({}), () => { far = Math.max(far, A.q.angleTo(B.q)); }); fly(B, 1.6, () => ({})); expect(far).toBeGreaterThan(2.8); expect(A.q.angleTo(B.q)).toBeLessThan(0.03); });
  it('has his feet under him again before he lands from a fling', () => { const A = new Aloft(); fly(A, 1, () => ({})); fly(A, 1.2, t => ({ fling: 1.3 - t, y: 5 - 13 * t })); expect(head(A).y).toBeGreaterThan(0.95); for (let i = 0; i < 20; i++) A.rest(1 / 60); expect(A.on).toBe(0); expect(A.q.angleTo(new Quaternion())).toBe(0); });
  it('keeps every hand and foot within reach of him, whatever the wind does', () => { const A = new Aloft(); let far = 0; fly(A, 12, t => ({ x: 9 * Math.sin(t * 7), y: 9 * Math.cos(t * 5), lean: Math.sin(t * 7), tuck: Math.sin(t * 2) > 0, fling: Math.sin(t) > 0.8 ? 1 : 0 }), o => { for (let i = 12; i < 24; i++) { expect(Number.isFinite(o[i])).toBe(true); far = Math.max(far, Math.abs(o[i])); } }); expect(far).toBeLessThan(2.2); });
});
