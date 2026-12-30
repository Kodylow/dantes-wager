/** Whoever fights, flat black on white: the test of a pose. */
import { Color, MeshBasicNodeMaterial, Scene, type Camera, type Mesh, type Object3D, type WebGPURenderer } from 'three/webgpu';
export function black(g: { r: WebGPURenderer; me: { root: Object3D }; rail: { cam: Camera } }) {
  const ink = new MeshBasicNodeMaterial({ color: 0x000000, fog: false }); let scene: Object3D = g.me.root; while (scene.parent) scene = scene.parent; const world = scene as Scene, white = new Color(0xffffff);
  /** Someone with hips. */ const bodies = () => { const all = new Set<Object3D>(); world.traverse(o => { if (o.name === 'Hips') { let p: Object3D = o; while (p.parent && p.parent !== world && !/^(foes|bodies)$/.test(p.parent.name) && p.parent.children.length < 12) p = p.parent; all.add(p); } }); return all; };
  return () => {
    const keep = new Set<Object3D>(); for (const b of bodies()) { b.traverse(o => keep.add(o)); for (let p = b.parent; p; p = p.parent) keep.add(p); }
    const hid: Object3D[] = []; world.traverse(o => { if (!keep.has(o) && o.visible && ((o as Mesh).isMesh || (o as { isSprite?: boolean }).isSprite || (o as { isLine?: boolean }).isLine || (o as { isPoints?: boolean }).isPoints)) { o.visible = false; hid.push(o); } });
    const sky = world.background, fog = world.fog, was = world.overrideMaterial, nodes = world as unknown as { backgroundNode: unknown; fogNode: unknown }, bn = nodes.backgroundNode, fn = nodes.fogNode; world.background = white; world.fog = null; nodes.backgroundNode = null; nodes.fogNode = null; world.overrideMaterial = ink;
    g.r.setRenderTarget(null); g.r.render(world, g.rail.cam); world.background = sky; world.fog = fog; nodes.backgroundNode = bn; nodes.fogNode = fn; world.overrideMaterial = was; for (const o of hid) o.visible = true;
  };
}
