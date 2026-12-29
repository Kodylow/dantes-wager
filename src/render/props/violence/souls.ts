import { Frustum, Group, Matrix4, Sphere, type PerspectiveCamera } from 'three/webgpu';
import { Crowd, paceOf, type Soul } from '../../assets/crowd.ts';
import { marksOf, ready, type BodyId, type CreatureId } from '../../assets/index.ts';

/** The bodies of this level: the damned and the centaurs. Sculpted and moved from recordings (src/render/assets). */
export { paceOf, type Soul };

/** What the camera sees, set each frame by whoever knows the camera. Until then everyone is drawn. */
const view = { on: false, eye: [0, 0, 0] as [number, number, number], cone: new Frustum() }, m4 = new Matrix4(), ball = new Sphere();
export function look(cam: PerspectiveCamera): void { const e = cam.matrixWorld.elements; view.on = true; view.eye = [e[12]!, e[13]!, e[14]!]; view.cone.setFromProjectionMatrix(m4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse), cam.coordinateSystem, cam.reversedDepth); }

/** Past this many metres, for a man of common size, the plain body stands in for the full one. */
const PLAIN = 24;
/** Those of one crowd who are drawn this frame, packed to the front of its buffers. */
class Shown {
  readonly crowd: Crowd; private n = 0;
  constructor(souls: Soul[], body: BodyId | CreatureId, clips: string[], shadow: boolean) { this.crowd = new Crowd(souls.map(s => ({ ...s })), { body, clips }); this.crowd.mesh.castShadow = shadow; }
  begin() { this.n = 0; }
  put(s: Soul) { this.crowd.move(this.n++, s); }
  end(t: number) { (this.crowd.mesh.geometry as unknown as { instanceCount: number }).instanceCount = Math.max(1, this.n); this.crowd.mesh.visible = this.n > 0; this.crowd.update(t); }
}

/** Many of one kind. Without its file there is nobody, and the console has said why. */
export class Many {
  root = new Group(); private souls: Soul[]; private full: Shown | null = null; private plain: Shown | null = null; private reach: number;
  constructor(souls: Soul[], o: { body?: BodyId | CreatureId; clips?: string[]; shadow?: boolean } = {}) {
    const body = o.body ?? 'shade-far', clips = [...new Set([...souls.map(s => s.clip), ...o.clips ?? []])]; this.reach = o.shadow ? 7 : 1;
    // Each keeps his own moment of the clip, whichever place in the buffers he is given.
    this.souls = souls.map((s, i) => ({ ...s, at: s.at ?? (i * .61803) % 1 * (marksOf(s.clip)?.dur ?? 1) })); if (!ready(body)) return;
    this.full = new Shown(this.souls, body, clips, !!o.shadow); this.root.add(this.full.crowd.mesh);
    if (body === 'shade' && ready('shade-far')) { this.plain = new Shown(this.souls, 'shade-far', clips, false); this.root.add(this.plain.crowd.mesh); }
  }
  move(i: number, to: Partial<Soul>) { Object.assign(this.souls[i]!, to); }
  live(t: number) {
    if (!this.full) return; this.full.begin(); this.plain?.begin(); this.root.updateWorldMatrix(true, false);
    for (const s of this.souls) {
      const size = s.size ?? 1; ball.center.set(s.x, s.y + size, s.z).applyMatrix4(this.root.matrixWorld); ball.radius = 2.2 * size + this.reach; const c = ball.center, e = view.eye;
      if (view.on && !view.cone.intersectsSphere(ball)) continue;
      (this.plain && view.on && Math.hypot(c.x - e[0], c.y - e[1], c.z - e[2]) > PLAIN * size ? this.plain : this.full).put(s);
    }
    this.full.end(t); this.plain?.end(t);
  }
}
