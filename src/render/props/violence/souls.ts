import { Group } from 'three/webgpu';
import { Crowd, paceOf, type Soul } from '../../assets/crowd.ts';
import { ready, type BodyId, type CreatureId } from '../../assets/index.ts';

/** The bodies of this level: the damned and the centaurs. Sculpted and moved from recordings (src/render/assets). */
export { paceOf, type Soul };
/** Many of one kind. Without its file there is nobody, and the console has said why. */
export class Many {
  root = new Group(); private crowd: Crowd | null = null;
  constructor(souls: Soul[], o: { body?: BodyId | CreatureId; clips?: string[]; shadow?: boolean } = {}) { const body = o.body ?? 'shade-far'; if (!ready(body)) return; this.crowd = new Crowd(souls, { body, clips: o.clips }); this.crowd.mesh.castShadow = !!o.shadow; this.root.add(this.crowd.mesh); }
  move(i: number, to: Partial<Soul>) { this.crowd?.move(i, to); }
  live(t: number) { this.crowd?.update(t); }
}
