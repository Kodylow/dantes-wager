import { Group, Mesh, PlaneGeometry, type Object3D } from 'three/webgpu';
import type { Sim } from '../../sim/sim.ts';
import type { PropSet } from './types.ts';
import { actors } from './styx/actors.ts';
import { Cue } from './styx/cue.ts';
import { dis } from './styx/dis.ts';
import { marsh } from './styx/marsh.ts';
import { mistMat } from './styx/mats.ts';
import { solids } from './styx/world.ts';

/** One prop dresses the whole level: it reads the level's solids and the story, and draws both. */
const props: PropSet = {
  'styx.world': rand => {
    const g = new Group(), cue = new Cue(), eye = new Mesh(new PlaneGeometry(0.01, 0.01), mistMat);
    // The first thing drawn hands us the camera; the cue reads the running shot from where it stands.
    eye.frustumCulled = false; eye.onBeforeRender = (_r, _s, cam) => { if ((cam as { isPerspectiveCamera?: boolean }).isPerspectiveCamera) cue.cam = cam; }; eye.position.y = -30;
    const parts: Object3D[] = [solids(rand), marsh(rand), dis(rand, cue), actors(rand, cue)];
    g.userData.tick = (_t: number, _dt: number, sim?: Sim) => cue.update(sim);
    g.add(eye, ...parts); return g;
  },
};
export default props;
