import { BoxGeometry, Group, InstancedMesh, Matrix4, MeshStandardNodeMaterial, Vector3 } from 'three/webgpu';
import type { GeryonFall } from '../../sim/guardians/geryon-fall.ts';
import type { GuardianRig } from './index.ts';
import type { Sim } from '../../sim/sim.ts';
export function geryonFallRig(g: GeryonFall, _sim: Sim): GuardianRig { const root = new Group(), a = new InstancedMesh(new BoxGeometry(3, 3, 0.9), new MeshStandardNodeMaterial({ color: 0x888888 }), 74), m = new Matrix4(), x = new Vector3(); root.add(a); a.frustumCulled = false; return { root, update() { [g.a, g.b].forEach((s, k) => s.p.forEach((p, i) => { const t = s.way(i), u = s.up[i]; x.crossVectors(u as Vector3, t as Vector3); m.makeBasis(x, new Vector3(u.x, u.y, u.z), new Vector3(t.x, t.y, t.z)).setPosition(p.x, p.y, p.z); a.setMatrixAt(k * 37 + i, m); })); a.instanceMatrix.needsUpdate = true; } }; }
