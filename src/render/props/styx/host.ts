import { BufferGeometry, Euler, Float32BufferAttribute, Group, InstancedMesh, type Mesh, MeshStandardNodeMaterial, Object3D } from 'three/webgpu';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { COME, PARLEY, SHUT } from '../../../story/styx/refused.ts';
import { ease, type Cue } from './cue.ts';

/** Those who come to the front when the gate is shut in Virgil's face (8.82–116): grown figures, near enough to be looked at. The thousand behind them are bodies.ts. Only that scene shows these. */
type Place = [x: number, y: number, z: number, yaw: number, size: number];
const S = Math.PI, X = -84, FACE = -322;
/** Along the edges of the galleries: who sits on his heels (2) and who stands. */
const rows: Place[][] = [[], [], []];
for (const [y, a, step, z] of [[32.3, 40, 2.9, FACE + 1.25], [21.9, 28, 2.7, FACE + 1.6]]) for (let x = -a, i = 0; x <= a; x += step, i++) { if (y < 22 && Math.abs(x) < 6.4) continue; const j = Math.sin(i * 12.9898 + y) * 43758.5453, r = j - Math.floor(j); rows[r < 0.42 ? 2 : r < 0.76 ? 0 : 1].push([X + x + r * 0.7, y, z, S + (x / a) * 0.5 + (r - 0.5) * 0.3, 1.05 + r * 0.4]); }
/** The three who talk with him, and what each is. */
const three: [kind: number, at: Place][] = [[1, [X + 0.1, 3, FACE - 0.4, S, 1.6]], [0, [X - 2.5, 3, FACE + 0.5, S + 0.35, 1.45]], [0, [X + 2.6, 3, FACE + 0.3, S - 0.4, 1.4]]];

export function host(cue: Cue): Group {
  const g = new Group(), mat = new MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.72, metalness: 0, side: 2 }), blank = new BufferGeometry(); for (const n of ['position', 'normal']) blank.setAttribute(n, new Float32BufferAttribute(new Array(9).fill(0), 3)); blank.setAttribute('color', new Float32BufferAttribute(new Array(12).fill(0), 4)); blank.setIndex([0, 1, 2]);
  const kinds = rows.map((r, k) => { const m = new InstancedMesh(blank, mat, r.length + three.filter(t => t[0] === k).length); m.frustumCulled = false; g.add(m); return m; }), o = new Object3D(), e = new Euler();
  const put = (m: InstancedMesh, i: number, [x, y, z, yaw, size]: Place, lean = 0, sway = 0) => { o.position.set(x, y, z); o.quaternion.setFromEuler(e.set(lean, yaw + sway, 0, 'YXZ')); o.scale.setScalar(Math.max(0.001, size)); o.updateMatrix(); m.setMatrixAt(i, o.matrix); };
  g.userData.ready = new GLTFLoader().loadAsync('assets/places/styx/fallen.glb').then(f => f.scene.traverse(q => { const m = q as Mesh; if (m.isMesh) kinds['abc'.indexOf(m.name.slice(-1))].geometry = m.geometry; }), err => console.error('the fallen could not be fetched', err));
  g.userData.tick = (t: number) => {
    g.visible = cue.id === 'styx.refused'; if (!g.visible) return; const q = cue.shot + cue.u, sec = cue.secs;
    rows.forEach((r, k) => r.forEach((p, i) => put(kinds[k], i, p, 0.05 + 0.05 * Math.sin(t * 0.7 + i * 2.4), 0.09 * Math.sin(t * 0.43 + i * 1.7))));
    // They come out as far as the sill, lean over him while he talks, and all at once are inside again.
    const out = ease(q, COME - 0.1, COME + 0.22), flee = cue.shot > SHUT.shot ? 1 : cue.shot === SHUT.shot ? Math.min(1, Math.max(0, sec - 0.1) / 0.6) ** 1.6 : 0, lean = ease(q, PARLEY + 0.1, PARLEY + 0.5) * 0.14; const n = rows.map(r => r.length);
    three.forEach(([k, [x, y, z, yaw, size]], i) => put(kinds[k], n[k]++, [x + (X - x) * 0.6 * flee, y + Math.sin(Math.min(1, flee * 1.4) * S) * 0.8, z - 7 * (1 - out) - 9 * flee, yaw, flee >= 1 || q < COME - 0.1 ? 0 : size], lean + 0.03 * Math.sin(t * 0.9 + i * 2) - 0.35 * Math.sin(flee * S), 0.06 * Math.sin(t * 0.5 + i * 3)));
    for (const m of kinds) m.instanceMatrix.needsUpdate = true;
  };
  return g;
}
