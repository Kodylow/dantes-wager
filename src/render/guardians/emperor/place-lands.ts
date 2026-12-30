import { DoubleSide, Group, Matrix4, Mesh, Quaternion, Vector3 } from 'three/webgpu';
import type { Emperor } from '../../../sim/guardians/emperor.ts';
import { G } from '../../../sim/guardians/emperor/sphere.ts';
import { LANDS, W, type Kind, type Land } from '../../../sim/guardians/emperor/land.ts';
import { calm, mesh, sm, tsl, type N, type Warp } from './body-kit.ts';
import { coat, sculpture, type Piece } from './body-grown.ts';
const { cross, normalize, uniform, vec3, vec4 } = tsl;

/** "All the land, that whilom here emerged, / For fear of him made of the sea a veil" (34.122-123): the pieces of it on the little ball, drawn where `land.ts` has them. Each is a grown sculpture (tools/assets/giant.py) in its own frame, y out from the ice; the shader lays it round the ball as `Ball.local` counts, so that he stands on what he sees.
 *  They are children of the ball and turn with it. All are made at loading; one sculpture serves all of its kind. */
const NAMES: Record<Kind, string> = { back: 'land-back', whirl: 'land-whirl', wave: 'land-wave', arch: 'land-arch', tor: 'land-tor', stack: 'land-stack' }, ICE: Partial<Record<Kind, true>> = { whirl: true, wave: true };
const rad = uniform(G.r0) as N;
/** Lays flat ground round the ball: straight lines through the middle stay straight. */
const round: Warp = { put(p) { return normalize(vec3(p.x.div(rad), 1, p.z.div(rad))).mul(p.y.add(rad)).sub(vec3(0, rad, 0)); }, get turn() { const p = tsl.positionGeometry as N, d = normalize(vec3(p.x.div(rad), 1, p.z.div(rad))) as N; return normalize(vec4(cross(vec3(0, 1, 0), d), d.y.add(1))); } } as Warp;

export async function lands(): Promise<Map<Kind, Piece> | null> { if (!LANDS) return null; const K = Object.keys(NAMES) as Kind[], all = await Promise.all(K.map(k => sculpture(NAMES[k]))); return new Map(K.map((k, i) => [k, all[i]])); }
export class Fled {
  readonly root = new Group(); private each: Mesh[] = []; private m = new Matrix4(); private x = new Vector3(); private y = new Vector3(); private z = new Vector3(); private a = new Vector3(); private spin = new Quaternion();
  constructor(all: Map<Kind, Piece>, list: readonly Land[]) {
    this.root.name = 'emperor-lands'; const skins = new Map([...all].map(([k, P]) => { const m = coat(P, { warp: round, frost: ICE[k] ? 0.15 : 0.55, grain: 2.4, bounce: ICE[k] ? 0.45 : 0.25, rub: ICE[k] ? 0.35 : 0.9, /* One that sweeps past the lens is let through it, grain by grain. */ mask: () => tsl.length(tsl.cameraPosition.sub(tsl.positionWorld)).sub(2.5).div(3.5).greaterThan(tsl.fract(tsl.dot(tsl.screenCoordinate.xy, tsl.vec2(0.06711056, 0.00583715)).fract().mul(52.9829189))) }); m.side = DoubleSide; return [k, calm(m)] as const; }));
    for (const w of list) { const o = mesh(all.get(w.kind)!.geometry, skins.get(w.kind)!, `land${w.id}`, true); o.visible = false; this.each.push(o); this.root.add(o); }
  }
  /** `come`: how far the ball has come together, 0 to 1. `gone`: seconds since it burst, or -1. */
  update(g: Emperor, come: number, gone: number) {
    const B = g.ball; rad.value = B.r; for (const w of B.lands) {
      const o = this.each[w.id]; if (w.state === 'waits' || w.state === 'torn' && w.t > 4) { o.visible = false; continue; } o.visible = true;
      this.y.set(w.n.x, w.n.y, w.n.z); this.z.set(w.f.x, w.f.y, w.f.z); this.x.crossVectors(this.y, this.z).normalize(); this.z.crossVectors(this.x, this.y); o.quaternion.setFromRotationMatrix(this.m.makeBasis(this.x, this.y, this.z));
      const at = o.position.copy(this.y).multiplyScalar(B.r - 0.06), from = this.a.set(w.from.x, w.from.y, w.from.z); let far = (1 - sm(come * 1.2 - 0.2 * (w.id % 3) / 3)) * 90, roll = far * 0.012, t = -1, size = 1;
      if (w.state === 'falls') { const left = Math.max(0, w.due - w.t); far = left * W.v; roll = left * 0.55; }
      // It strikes, sinks in, and comes up again a little.
      if (w.state === 'lies' && w.t < 0.5 && w.id > 3) at.addScaledVector(this.y, -0.5 * Math.sin(Math.min(1, w.t / 0.5) * Math.PI)); at.addScaledVector(from, far);
      if (w.state === 'torn') { t = w.t; from.set(w.fling.x, w.fling.y, w.fling.z); } else if (gone > 0) { t = gone; from.copy(this.y); }
      if (t >= 0) { at.addScaledVector(from, t * 24 + t * t * 5); roll = t * (1 + (w.id % 3) * 0.35); size = 1 - sm((t - 2.6) / 1.4); }
      if (roll) o.quaternion.premultiply(this.spin.setFromAxisAngle(this.x.addScaledVector(this.z, (w.id % 3 - 1) * 0.6).normalize(), roll * (w.id % 2 ? 1 : -1))); o.scale.setScalar(Math.max(0.001, size));
    }
  }
}
