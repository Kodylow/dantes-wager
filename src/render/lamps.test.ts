import { describe, expect, it } from 'vitest';
import { BoxGeometry, Group, InstancedMesh, Matrix4, Mesh, MeshBasicNodeMaterial, PerspectiveCamera, Scene } from 'three/webgpu';
import { stirring } from './lamps.ts';
const box = (cast = true) => { const m = new Mesh(new BoxGeometry(), new MeshBasicNodeMaterial()); m.castShadow = cast; return m; }, eye = new PerspectiveCamera();
describe('who stands in the light of a fire', () => {
  it('counts what never moves, and finds a body once at its root however many parts it has', () => {
    const s = new Scene(), wall = box(), man = new Group(); wall.userData.still = true; man.userData.dozes = true; man.position.set(3, 0, 4); man.add(box(), box()); s.add(wall, man, box(false));
    const q = stirring(s, eye); expect([q.still, q.at.length, q.anywhere]).toEqual([1, 1, false]); expect(q.at[0]!.center.toArray()).toEqual([3, 0, 4]); man.visible = false; expect(stirring(s, eye).at).toEqual([]);
  });
  it('keeps a lamp face busy at the instance positions, even far from the prototype', () => {
    const scene = new Scene(), mesh = new InstancedMesh(new BoxGeometry(), new MeshBasicNodeMaterial(), 1);
    mesh.castShadow = true; mesh.position.x = 5; mesh.setMatrixAt(0, new Matrix4().makeTranslation(20, 3, -2));
    scene.add(mesh); scene.updateMatrixWorld(true);
    expect(stirring(scene, eye).at[0].center.toArray()).toEqual([25, 3, -2]);
    mesh.setMatrixAt(0, new Matrix4().makeTranslation(-30, 3, -2)); mesh.computeBoundingSphere();
    expect(stirring(scene, eye).at[0].center.toArray()).toEqual([-25, 3, -2]);
  });
  it('asks a crowd where each of it stands, and takes what has no bounds to be anywhere', () => {
    const s = new Scene(), crowd = box(); crowd.frustumCulled = false; crowd.userData.places = (put: (x: number, y: number, z: number) => void) => { put(1, 0, 1); put(2, 0, 2); }; s.add(crowd); expect(stirring(s, eye).at.map(b => b.center.x)).toEqual([1, 2]);
    const loose = box(); s.add(loose); s.updateMatrixWorld(true); expect(stirring(s, eye).at.length).toBe(3); expect(stirring(s, eye).anywhere).toBe(false); loose.frustumCulled = false; expect(stirring(s, eye).anywhere).toBe(true);
    loose.layers.set(5); expect(stirring(s, eye).anywhere).toBe(false);
  });
});
